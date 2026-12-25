import { beforeAll, describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";
import * as schema from "@/db/schema";
import {
  AuthError, consumeEmailToken, createSession, destroySession, login, registerUser, developerEmailAllowlist,
  requestPasswordReset, resetPassword, validateSession, verifyEmail, rateLimit,
} from "@/lib/auth-service";
import { decryptSecret, encryptSecret, sha256Hex } from "@/lib/crypto";
import { goodPassword, makeTestDb } from "./helpers";

let db: Awaited<ReturnType<typeof makeTestDb>>;
beforeAll(async () => { db = await makeTestDb(); });

const publicTermsContext = { termsAccepted: true, termsVersion: "2026-12-25-v1", termsSource: "public_signup" as const };
const developerTermsContext = { termsAccepted: true, termsVersion: "2026-12-25-v1", termsSource: "developer_invite" as const };
const reg = (n: string, extra: Record<string, unknown> = {}) =>
  registerUser(db, { username: `user_${n}`, email: `u${n}@example.com`, password: goodPassword, ...extra }, { ...publicTermsContext, ip: `10.0.0.${n}` });

describe("registration", () => {
  it("creates a subscriber with permanent free DEMO access and original loss defaults", async () => {
    const { user } = await reg("1");
    expect(user.role).toBe("subscriber");
    expect(user.accountId).toMatch(/^FW-[A-Z2-9]{8}$/);
    expect(user.passwordHash).toMatch(/^\$argon2id\$/);
    const [sub] = await db.select().from(schema.subscriptions).where(eq(schema.subscriptions.userId, user.id));
    expect(sub.status).toBe("permanent");
    expect(sub.trialStartsAt).toBeNull();
    expect(sub.trialEndsAt).toBeNull();
    const [risk] = await db.select().from(schema.accountRiskSettings).where(eq(schema.accountRiskSettings.userId, user.id));
    expect(risk.activeMode).toBe("demo");
    expect(risk.combinedDailyLossMinor).toBe(1500);
    const engines = await db.select().from(schema.engineSettings).where(eq(schema.engineSettings.userId, user.id));
    const byEngine = Object.fromEntries(engines.map((e) => [e.engine, e]));
    expect(byEngine.swing.dailyLossLimitMinor).toBe(1000);
    expect(byEngine.scalping.dailyLossLimitMinor).toBe(500);
    expect(engines.every((e) => e.enabled === false)).toBe(true);
    const acceptances = await db.select().from(schema.termsAcceptances).where(eq(schema.termsAcceptances.userId, user.id));
    expect(acceptances).toHaveLength(1);
    expect(acceptances[0].termsVersion).toBe("2026-12-25-v1");
    expect(acceptances[0].source).toBe("public_signup");
  });

  it("rejects duplicate email/username (case-insensitive) and weak passwords", async () => {
    await reg("2");
    await expect(registerUser(db, { username: "no_terms", email: "no-terms@example.com", password: goodPassword })).rejects.toMatchObject({ code: "validation" });
    await expect(registerUser(db, { username: "USER_2", email: "other@example.com", password: goodPassword }, publicTermsContext)).rejects.toMatchObject({ code: "taken" });
    await expect(registerUser(db, { username: "fresh", email: "U2@EXAMPLE.COM", password: goodPassword }, publicTermsContext)).rejects.toMatchObject({ code: "taken" });
    await expect(registerUser(db, { username: "weak", email: "weak@example.com", password: "short" }, publicTermsContext)).rejects.toMatchObject({ code: "validation" });
  });

  it("attributes referrals, ignores unknown codes, and flags repeated sign-ups from one network", async () => {
    const { user: referrer } = await reg("3");
    const ctx = { ...publicTermsContext, ip: "203.0.113.9" };
    for (let i = 0; i < 3; i++) {
      await registerUser(db, { username: `ref_kid_${i}`, email: `kid${i}@example.com`, password: goodPassword, ref: referrer.referralCode }, ctx);
    }
    const rows = await db.select().from(schema.referrals).where(eq(schema.referrals.referrerUserId, referrer.id));
    expect(rows).toHaveLength(3);
    expect(rows.filter((r) => r.flagged)).toHaveLength(1);
    const { user } = await registerUser(db, { username: "badref", email: "badref@example.com", password: goodPassword, ref: "NOPE1234" }, publicTermsContext);
    expect(user.referredByUserId).toBeNull();
  });
});

describe("developer accounts", () => {
  const env = { OWNER_EMAIL: "owner@example.com", DEVELOPER_ALLOWLIST: "d1@example.com,d2@example.com,d3@example.com,d4@example.com" } as unknown as NodeJS.ProcessEnv;
  const tokenFor = (slot: number) => `developer-slot-token-${String(slot).padEnd(24, "x")}`;
  async function issue(slot: number, email: string) {
    const token = tokenFor(slot);
    await db.update(schema.developerSlots).set({ invitedEmail: email, inviteTokenHash: sha256Hex(token), inviteExpiresAt: new Date(Date.now() + 60_000) }).where(eq(schema.developerSlots.slot, slot));
    return token;
  }
  const dev = async (slot: number, email: string) => {
    const token = await issue(slot, email);
    return registerUser(db, { username: `dev_${email.split("@")[0]}`, email, password: goodPassword }, { ...developerTermsContext, developerInviteCode: token, env });
  };

  it("rejects wrong, expired and email-mismatched invitations", async () => {
    const token = await issue(1, "owner@example.com");
    await expect(registerUser(db, { username: "bad_invite", email: "owner@example.com", password: goodPassword }, { ...developerTermsContext, developerInviteCode: "wrong-token-value-that-is-long-enough-to-pass-format", env })).rejects.toMatchObject({ code: "invalid_invite" });
    await expect(registerUser(db, { username: "wrong_email", email: "stranger@example.com", password: goodPassword }, { ...developerTermsContext, developerInviteCode: token, env })).rejects.toMatchObject({ code: "invalid_invite" });
    await db.update(schema.developerSlots).set({ inviteExpiresAt: new Date(Date.now() - 1000) }).where(eq(schema.developerSlots.slot, 1));
    await expect(registerUser(db, { username: "expired", email: "owner@example.com", password: goodPassword }, { ...developerTermsContext, developerInviteCode: token, env })).rejects.toMatchObject({ code: "invalid_invite" });
  });

  it("gives permanent free access, makes the owner an owner, and enforces five one-time slots", async () => {
    const owner = await dev(1, "owner@example.com");
    expect(owner.user.role).toBe("owner");
    for (const [slot, email] of [[2, "d1@example.com"], [3, "d2@example.com"], [4, "d3@example.com"], [5, "d4@example.com"]] as const) {
      const { user } = await dev(slot, email);
      expect(user.role).toBe("developer");
      const [sub] = await db.select().from(schema.subscriptions).where(eq(schema.subscriptions.userId, user.id));
      expect(sub.status).toBe("permanent");
    }
    const slots = await db.select().from(schema.developerSlots);
    expect(slots.filter((slot) => slot.claimedByUserId)).toHaveLength(5);
    await expect(registerUser(db, { username: "dev_sixth", email: "d5@example.com", password: goodPassword }, { ...developerTermsContext, developerInviteCode: tokenFor(6), env })).rejects.toMatchObject({ code: "invalid_invite" });
    await expect(registerUser(db, { username: "replay", email: "replay@example.com", password: goodPassword }, { ...developerTermsContext, developerInviteCode: tokenFor(1), env })).rejects.toMatchObject({ code: "invalid_invite" });
  });

  it("refuses an allowlist larger than five", () => {
    const bad = { ...env, DEVELOPER_ALLOWLIST: "a@x.com,b@x.com,c@x.com,d@x.com,e@x.com" } as NodeJS.ProcessEnv;
    expect(() => developerEmailAllowlist(bad)).toThrow(/maximum is 5/);
  });

  it("public registration never creates a developer", async () => {
    const { user } = await reg("40");
    expect(user.role).toBe("subscriber");
    expect(user.registeredViaDeveloperLink).toBe(false);
  });
});

describe("login and sessions", () => {
  it("logs in by email or username, validates and destroys sessions", async () => {
    const { user } = await reg("5");
    const a = await login(db, { identifier: "U5@example.com", password: goodPassword });
    const b = await login(db, { identifier: "USER_5", password: goodPassword });
    expect(a.user.id).toBe(user.id);
    expect((await validateSession(db, a.session.token))?.id).toBe(user.id);
    expect((await db.select().from(schema.sessions).where(eq(schema.sessions.userId, user.id)))[0].idHash).not.toBe(a.session.token);
    await destroySession(db, a.session.token);
    expect(await validateSession(db, a.session.token)).toBeNull();
    expect(await validateSession(db, b.session.token)).not.toBeNull();
    expect(await validateSession(db, "garbage")).toBeNull();
  });

  it("gives the same error for wrong password and unknown user", async () => {
    await reg("6");
    const wrong = await login(db, { identifier: "u6@example.com", password: "nope-nope-nope" }).catch((e) => e);
    const none = await login(db, { identifier: "ghost@example.com", password: "nope-nope-nope" }).catch((e) => e);
    expect(wrong).toBeInstanceOf(AuthError);
    expect(wrong.message).toBe(none.message);
  });

  it("rate-limits repeated failures", async () => {
    await reg("7");
    let last: unknown;
    for (let i = 0; i < 10; i++) last = await login(db, { identifier: "u7@example.com", password: "bad-bad-bad-bad" }).catch((e) => e);
    expect(last).toMatchObject({ code: "rate_limited" });
    // even the correct password is blocked while limited
    await expect(login(db, { identifier: "u7@example.com", password: goodPassword })).rejects.toMatchObject({ code: "rate_limited" });
  });

  it("blocks suspended accounts, including existing sessions", async () => {
    const { user } = await reg("8");
    const { session } = await login(db, { identifier: "u8@example.com", password: goodPassword });
    await db.update(schema.users).set({ status: "suspended" }).where(eq(schema.users.id, user.id));
    expect(await validateSession(db, session.token)).toBeNull();
    await expect(login(db, { identifier: "u8@example.com", password: goodPassword })).rejects.toMatchObject({ code: "suspended" });
  });

  it("expires sessions", async () => {
    const { user } = await reg("9");
    const { token } = await createSession(db, user.id);
    await db.update(schema.sessions).set({ expiresAt: new Date(Date.now() - 1000) }).where(eq(schema.sessions.userId, user.id));
    expect(await validateSession(db, token)).toBeNull();
  });
});

describe("email verification and password recovery", () => {
  it("verifies email once only", async () => {
    const { user, verifyToken } = await reg("10");
    await verifyEmail(db, verifyToken);
    const [row] = await db.select().from(schema.users).where(eq(schema.users.id, user.id));
    expect(row.emailVerifiedAt).not.toBeNull();
    await expect(verifyEmail(db, verifyToken)).rejects.toMatchObject({ code: "invalid_token" });
  });

  it("resets the password, invalidates the token and signs out every session", async () => {
    const { user } = await reg("11");
    const { session } = await login(db, { identifier: "u11@example.com", password: goodPassword });
    const req = await requestPasswordReset(db, "U11@example.com");
    expect(req).not.toBeNull();
    await resetPassword(db, req!.token, "a-brand-new-passphrase");
    expect(await validateSession(db, session.token)).toBeNull();
    await expect(resetPassword(db, req!.token, "another-passphrase-1")).rejects.toMatchObject({ code: "invalid_token" });
    await expect(login(db, { identifier: "u11@example.com", password: goodPassword })).rejects.toMatchObject({ code: "invalid_credentials" });
    expect((await login(db, { identifier: "u11@example.com", password: "a-brand-new-passphrase" })).user.id).toBe(user.id);
  });

  it("stays silent for unknown emails and rejects expired or wrong-type tokens", async () => {
    expect(await requestPasswordReset(db, "nobody@example.com")).toBeNull();
    const { verifyToken } = await reg("12");
    await expect(consumeEmailToken(db, verifyToken, "reset_password")).rejects.toMatchObject({ code: "invalid_token" });
    await db.update(schema.emailTokens).set({ expiresAt: new Date(Date.now() - 1000) });
    await expect(verifyEmail(db, verifyToken)).rejects.toMatchObject({ code: "invalid_token" });
  });
});

describe("rate limiter and credential encryption", () => {
  it("allows up to the max then blocks", async () => {
    const results = [];
    for (let i = 0; i < 4; i++) results.push(await rateLimit(db, "t:k", 3, 60));
    expect(results).toEqual([true, true, true, false]);
  });

  it("round-trips AES-256-GCM and detects tampering", () => {
    process.env.CREDENTIAL_ENCRYPTION_KEY = "ab".repeat(32);
    const ct = encryptSecret("investor-password");
    expect(ct).not.toContain("investor");
    expect(decryptSecret(ct)).toBe("investor-password");
    const [iv, tag, data] = ct.split(".");
    expect(() => decryptSecret([iv, tag, Buffer.from("x" + data).toString("base64url")].join("."))).toThrow();
  });
});
