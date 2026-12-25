import { beforeAll, describe, expect, it } from "vitest";
import { and, eq } from "drizzle-orm";
import * as schema from "@/db/schema";
import { registerUser, DEFAULT_LOSS_LIMITS_MINOR } from "@/lib/auth-service";
import { checkDemoAccount, mayPlaceOrder, ORDER_PLACEMENT_SUPPORTED, REAL_TRADING_SUPPORTED, SCALPING_SUPPORTED } from "@/lib/trading/policy";
import { tradingEntitlement } from "@/lib/trading/entitlement";
import { clearKillSwitch, isTradingBlocked, setKillSwitch } from "@/lib/trading/killswitch";
import { authenticateWorker, createWorkerHost, signRequest, MAX_CLOCK_SKEW_SECONDS } from "@/lib/trading/worker-auth";
import { buildControlState, recordHeartbeat } from "@/lib/trading/worker-api";
import { goodPassword, makeTestDb } from "./helpers";

let db: Awaited<ReturnType<typeof makeTestDb>>;
beforeAll(async () => {
  db = await makeTestDb();
  process.env.CREDENTIAL_ENCRYPTION_KEY = "cd".repeat(32);
});
const mk = (n: string) => registerUser(db, { username: `m3_user_${n}`, email: `m3${n}@example.com`, password: goodPassword }, { termsAccepted: true, termsVersion: "2026-12-25-v1", termsSource: "public_signup" });
const rejects = async (p: PromiseLike<unknown>, constraint?: string) => {
  try { await p; return false; } catch (e) {
    if (!constraint) return true;
    const msg = JSON.stringify(e, Object.getOwnPropertyNames(e as object)) + String(e);
    return msg.includes(constraint);
  }
};

describe("policy constants", () => {
  it("real trading, order placement and scalping are unsupported in code", () => {
    expect(REAL_TRADING_SUPPORTED).toBe(false);
    expect(ORDER_PLACEMENT_SUPPORTED).toBe(false);
    expect(SCALPING_SUPPORTED).toBe(false);
    expect(mayPlaceOrder().allowed).toBe(false);
  });
  it("environment variables cannot enable them", () => {
    process.env.REAL_TRADING_ENABLED = "true"; process.env.ORDER_PLACEMENT_ENABLED = "true";
    expect(mayPlaceOrder().allowed).toBe(false);
    expect(REAL_TRADING_SUPPORTED).toBe(false);
    delete process.env.REAL_TRADING_ENABLED; delete process.env.ORDER_PLACEMENT_ENABLED;
  });
});

describe("demo account gate (fails closed)", () => {
  const env = { DEMO_SERVER_ALLOWLIST: "Deriv-Demo" } as unknown as NodeJS.ProcessEnv;
  it("accepts only an allowlisted server that the terminal reports as demo", () => {
    expect(checkDemoAccount({ server: "Deriv-Demo", tradeMode: "demo" }, env).ok).toBe(true);
  });
  it("refuses real, contest, unknown and missing trade modes", () => {
    for (const tradeMode of ["real", "contest", "weird", undefined]) {
      expect(checkDemoAccount({ server: "Deriv-Demo", tradeMode }, env).ok).toBe(false);
    }
  });
  it("refuses non-allowlisted servers, near-miss names and an empty allowlist", () => {
    for (const server of ["Deriv-Server", "deriv-demo", "Deriv-Demo ", "Deriv-Demo2", ""]) {
      expect(checkDemoAccount({ server, tradeMode: "demo" }, env).ok).toBe(false);
    }
    const empty = { DEMO_SERVER_ALLOWLIST: " , " } as unknown as NodeJS.ProcessEnv;
    expect(checkDemoAccount({ server: "Deriv-Demo", tradeMode: "demo" }, empty).ok).toBe(false);
  });
});

describe("database locks cannot be bypassed", () => {
  it("rejects a REAL mt5 account row", async () => {
    const { user } = await mk("1");
    expect(await rejects(db.insert(schema.mt5Accounts).values({ userId: user.id, login: "1", server: "S", mode: "real", credentialsCiphertext: "x" }), "mt5_accounts_demo_only")).toBe(true);
    expect(await rejects(db.insert(schema.mt5Accounts).values({ userId: user.id, login: "1", server: "S", mode: "demo", credentialsCiphertext: "x" }))).toBe(false);
  });
  it("rejects switching risk settings to REAL or recording a real-mode confirmation", async () => {
    const { user } = await mk("2");
    const upd = (v: Partial<typeof schema.accountRiskSettings.$inferInsert>) => db.update(schema.accountRiskSettings).set(v).where(eq(schema.accountRiskSettings.userId, user.id));
    expect(await rejects(upd({ activeMode: "real" }), "account_risk_settings_demo_only")).toBe(true);
    expect(await rejects(upd({ realModeConfirmedAt: new Date() }), "account_risk_settings_demo_only")).toBe(true);
  });
  it("rejects enabling scalping, approving a scalping rule set, and scalping signals", async () => {
    const { user } = await mk("3");
    expect(await rejects(db.update(schema.engineSettings).set({ enabled: true }).where(and(eq(schema.engineSettings.userId, user.id), eq(schema.engineSettings.engine, "scalping"))), "engine_settings_scalping_disabled")).toBe(true);
    // swing may be enabled (signal-only); it places no orders
    await db.update(schema.engineSettings).set({ enabled: true }).where(eq(schema.engineSettings.id, (await db.select().from(schema.engineSettings).where(eq(schema.engineSettings.userId, user.id))).find((e) => e.engine === "swing")!.id));
    expect(await rejects(db.insert(schema.ruleSetVersions).values({ engine: "scalping", name: "s", version: 1, status: "approved", approvedByUserId: user.id, approvedAt: new Date() }), "rule_set_scalping_not_approved")).toBe(true);
    expect(await rejects(db.insert(schema.ruleSetVersions).values({ engine: "scalping", name: "s", version: 2, status: "draft" }))).toBe(false);
    expect(await rejects(db.insert(schema.signals).values({ userId: user.id, engine: "scalping", symbol: "X", direction: "BUY", state: "armed", setupKey: "k" }), "signals_swing_only")).toBe(true);
  });
  it("requires an approver and time for any approved swing rule set", async () => {
    expect(await rejects(db.insert(schema.ruleSetVersions).values({ engine: "swing", name: "swing-smc", version: 1, status: "approved" }), "rule_set_approval_recorded")).toBe(true);
    expect(await rejects(db.insert(schema.ruleSetVersions).values({ engine: "swing", name: "swing-smc", version: 1, status: "draft" }))).toBe(false);
  });
  it("blocks malformed signals and keeps signals idempotent by setup key", async () => {
    const { user } = await mk("4");
    const base = { userId: user.id, engine: "swing" as const, symbol: "XAUUSD", state: "armed" as const, setupKey: "setup-1" };
    expect(await rejects(db.insert(schema.signals).values({ ...base, direction: "LONG" }), "signals_direction_valid")).toBe(true);
    await db.insert(schema.signals).values({ ...base, direction: "BUY" });
    expect(await rejects(db.insert(schema.signals).values({ ...base, direction: "BUY" }))).toBe(true);
  });
  it("keeps the original default daily loss limits", async () => {
    expect(DEFAULT_LOSS_LIMITS_MINOR).toEqual({ swing: 1000, scalping: 500, combined: 1500 });
    const { user } = await mk("5");
    const e = await db.select().from(schema.engineSettings).where(eq(schema.engineSettings.userId, user.id));
    expect(Object.fromEntries(e.map((x) => [x.engine, x.dailyLossLimitMinor]))).toEqual({ swing: 1000, scalping: 500 });
    const [r] = await db.select().from(schema.accountRiskSettings).where(eq(schema.accountRiskSettings.userId, user.id));
    expect(r.combinedDailyLossMinor).toBe(1500);
  });
});

describe("subscription entitlement never closes positions", () => {
  const now = new Date("2026-06-01T00:00:00Z");
  const past = new Date("2026-05-01T00:00:00Z"), future = new Date("2026-07-01T00:00:00Z");
  const cases: [string, Parameters<typeof tradingEntitlement>[0], boolean][] = [
    ["none", null, false], ["permanent", { status: "permanent" }, true],
    ["trial active", { status: "trial", trialEndsAt: future }, true], ["trial ended", { status: "trial", trialEndsAt: past }, false],
    ["trial no end date", { status: "trial" }, false],
    ["active", { status: "active", currentPeriodEnd: future }, true], ["active lapsed", { status: "active", currentPeriodEnd: past }, false],
    ["expired", { status: "expired" }, false], ["cancelled", { status: "cancelled" }, false],
  ];
  it.each(cases)("%s -> new entries %s", (_n, sub, expected) => {
    const e = tradingEntitlement(sub, now);
    expect(e.canOpenNewEntries).toBe(expected);
    expect(e.closeExistingPositions).toBe(false);
    expect(e.manageExistingPositions).toBe(true);
  });
});

describe("kill switches", () => {
  it("block by scope and clear; unrelated contexts stay unblocked", async () => {
    const { user: a } = await mk("10"); const { user: b } = await mk("11");
    const host = await createWorkerHost(db, "ks-host");
    expect((await isTradingBlocked(db, { userId: a.id, hostId: host.hostId, engine: "swing" })).blocked).toBe(false);
    const us = await setKillSwitch(db, { scope: "user", userId: a.id }, "test", null);
    expect((await isTradingBlocked(db, { userId: a.id })).blocked).toBe(true);
    expect((await isTradingBlocked(db, { userId: b.id })).blocked).toBe(false);
    await clearKillSwitch(db, us.id, null);
    expect((await isTradingBlocked(db, { userId: a.id })).blocked).toBe(false);
    const g = await setKillSwitch(db, { scope: "global" }, "stop all", null);
    expect((await isTradingBlocked(db, { userId: b.id, engine: "swing" })).blocked).toBe(true);
    await clearKillSwitch(db, g.id, null);
    const es = await setKillSwitch(db, { scope: "engine", engine: "swing" }, "swing off", null);
    expect((await isTradingBlocked(db, { userId: b.id, engine: "swing" })).blocked).toBe(true);
    expect((await isTradingBlocked(db, { userId: b.id, engine: "scalping" })).blocked).toBe(false);
    await clearKillSwitch(db, es.id, null);
    const hs = await setKillSwitch(db, { scope: "host", hostId: host.hostId }, "host off", null);
    expect((await isTradingBlocked(db, { hostId: host.hostId })).blocked).toBe(true);
    expect((await isTradingBlocked(db, { userId: b.id })).blocked).toBe(false);
    await clearKillSwitch(db, hs.id, null);
  });
  it("rejects a kill switch whose scope and fields disagree", async () => {
    expect(await rejects(db.insert(schema.killSwitches).values({ scope: "user", reason: "no user" }), "kill_switches_scope_valid")).toBe(true);
    expect(await rejects(db.insert(schema.killSwitches).values({ scope: "global", engine: "swing", reason: "extra" }), "kill_switches_scope_valid")).toBe(true);
  });
  it("fails closed when the database cannot be read", async () => {
    const broken = { select: () => { throw new Error("db down"); } } as unknown as typeof db;
    expect(await isTradingBlocked(broken, { userId: "x" })).toMatchObject({ blocked: true });
  });
});

describe("worker authentication", () => {
  const sign = (secret: string, hostId: string, o: Partial<{ ts: number; nonce: string; method: string; path: string; body: string }> = {}) => {
    const p = { timestamp: o.ts ?? Math.floor(Date.now() / 1000), nonce: o.nonce ?? Math.random().toString(36).slice(2).padEnd(20, "x"), method: o.method ?? "POST", path: o.path ?? "/api/worker/heartbeat", body: o.body ?? "{}" };
    return { hostId, ...p, signature: signRequest(secret, p) };
  };
  it("stores only ciphertext of the secret", async () => {
    const h = await createWorkerHost(db, "cipher-host");
    const [row] = await db.select().from(schema.workerHosts).where(eq(schema.workerHosts.id, h.hostId));
    expect(row.secretCiphertext).not.toContain(h.secret);
  });
  it("accepts a valid signature and rejects tampering, wrong secret, unknown host and bad timestamps", async () => {
    const h = await createWorkerHost(db, "auth-host");
    expect((await authenticateWorker(db, sign(h.secret, h.hostId))).ok).toBe(true);
    const tampered = sign(h.secret, h.hostId); tampered.body = '{"x":1}';
    expect((await authenticateWorker(db, tampered)).ok).toBe(false);
    const otherPath = sign(h.secret, h.hostId); otherPath.path = "/api/worker/control";
    expect((await authenticateWorker(db, otherPath)).ok).toBe(false);
    expect((await authenticateWorker(db, sign("wrong-secret", h.hostId))).ok).toBe(false);
    expect((await authenticateWorker(db, sign(h.secret, "00000000-0000-0000-0000-000000000000"))).ok).toBe(false);
    const old = Math.floor(Date.now() / 1000) - MAX_CLOCK_SKEW_SECONDS - 10;
    expect((await authenticateWorker(db, sign(h.secret, h.hostId, { ts: old }))).ok).toBe(false);
    expect((await authenticateWorker(db, sign(h.secret, h.hostId, { ts: NaN }))).ok).toBe(false);
  });
  it("rejects a replayed request and a disabled host", async () => {
    const h = await createWorkerHost(db, "replay-host");
    const req = sign(h.secret, h.hostId);
    expect((await authenticateWorker(db, req)).ok).toBe(true);
    expect(await authenticateWorker(db, req)).toMatchObject({ ok: false, error: "Nonce already used" });
    await db.update(schema.workerHosts).set({ active: false }).where(eq(schema.workerHosts.id, h.hostId));
    expect(await authenticateWorker(db, sign(h.secret, h.hostId))).toMatchObject({ ok: false, status: 403 });
  });
});

describe("worker API isolation", () => {
  it("each host sees only its own assigned accounts; control state carries no credentials and refuses orders", async () => {
    const { user: u1 } = await mk("20"); const { user: u2 } = await mk("21");
    const h1 = await createWorkerHost(db, "iso-1"), h2 = await createWorkerHost(db, "iso-2");
    const [a1] = await db.insert(schema.mt5Accounts).values({ userId: u1.id, login: "111", server: "Deriv-Demo", credentialsCiphertext: "TOP-SECRET-CT-1" }).returning();
    const [a2] = await db.insert(schema.mt5Accounts).values({ userId: u2.id, login: "222", server: "Deriv-Demo", credentialsCiphertext: "TOP-SECRET-CT-2" }).returning();
    await db.insert(schema.terminalAssignments).values([{ hostId: h1.hostId, mt5AccountId: a1.id }, { hostId: h2.hostId, mt5AccountId: a2.id }]);
    const c1 = await buildControlState(db, h1.hostId);
    expect(c1.accounts.map((a) => a.login)).toEqual(["111"]);
    expect(JSON.stringify(c1)).not.toMatch(/TOP-SECRET|credentials|password/i);
    expect(c1.policy).toMatchObject({ realTradingSupported: false, orderPlacementSupported: false, scalpingSupported: false });
    expect(c1.policy.orders.allowed).toBe(false);
    // an account can only be assigned to one host
    expect(await rejects(db.insert(schema.terminalAssignments).values({ hostId: h2.hostId, mt5AccountId: a1.id }))).toBe(true);
  });
  it("heartbeats drop accounts not assigned to the host and log the attempt", async () => {
    const { user } = await mk("22");
    const h = await createWorkerHost(db, "hb-host"), other = await createWorkerHost(db, "hb-other");
    const [mine] = await db.insert(schema.mt5Accounts).values({ userId: user.id, login: "333", server: "Deriv-Demo", credentialsCiphertext: "c" }).returning();
    const [theirs] = await db.insert(schema.mt5Accounts).values({ userId: user.id, login: "444", server: "Deriv-Demo", credentialsCiphertext: "c" }).returning();
    await db.insert(schema.terminalAssignments).values([{ hostId: h.hostId, mt5AccountId: mine.id }, { hostId: other.hostId, mt5AccountId: theirs.id }]);
    expect(await recordHeartbeat(db, h.hostId, { workerVersion: "0.0.1", terminals: [{ accountId: mine.id, connected: true }, { accountId: theirs.id, connected: true }], metrics: { ramMb: 512 } })).toEqual({ ok: true });
    const [hb] = await db.select().from(schema.workerHeartbeats).where(eq(schema.workerHeartbeats.hostId, h.hostId));
    expect((hb.payload as { terminals: unknown[] }).terminals).toHaveLength(1);
    expect((await db.select().from(schema.tradingEvents).where(eq(schema.tradingEvents.hostId, h.hostId))).map((e) => e.kind)).toContain("worker.unassigned_account_reported");
    expect(await recordHeartbeat(db, h.hostId, { nope: true })).toEqual({ ok: false, error: "Invalid heartbeat" });
  });
});
