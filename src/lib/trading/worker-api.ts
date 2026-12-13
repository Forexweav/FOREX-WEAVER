import { eq } from "drizzle-orm";
import { z } from "zod";
import * as schema from "@/db/schema";
import type { AnyDb } from "@/lib/auth-service";
import { activeKillSwitches } from "./killswitch";
import { mayPlaceOrder, ORDER_PLACEMENT_SUPPORTED, REAL_TRADING_SUPPORTED, SCALPING_SUPPORTED } from "./policy";

const { workerHeartbeats, terminalAssignments, mt5Accounts, tradingEvents } = schema;

export const heartbeatSchema = z.object({
  workerVersion: z.string().max(40),
  terminals: z
    .array(z.object({ accountId: z.string().uuid(), connected: z.boolean(), lastError: z.string().max(200).optional() }))
    .max(100),
  /** Free-form resource numbers (RAM/CPU) that M1 will use to size hosts */
  metrics: z.record(z.string().max(40), z.number()).optional(),
});

export async function recordHeartbeat(db: AnyDb, hostId: string, raw: unknown) {
  const parsed = heartbeatSchema.safeParse(raw);
  if (!parsed.success) return { ok: false as const, error: "Invalid heartbeat" };
  // A host may only report accounts assigned to it.
  const assigned = new Set(
    (await db.select({ id: terminalAssignments.mt5AccountId }).from(terminalAssignments).where(eq(terminalAssignments.hostId, hostId))).map((r) => r.id),
  );
  const foreign = parsed.data.terminals.filter((t) => !assigned.has(t.accountId));
  const payload = { ...parsed.data, terminals: parsed.data.terminals.filter((t) => assigned.has(t.accountId)) };
  await db
    .insert(workerHeartbeats)
    .values({ hostId, payload })
    .onConflictDoUpdate({ target: workerHeartbeats.hostId, set: { payload, receivedAt: new Date() } });
  if (foreign.length) {
    await db.insert(tradingEvents).values({ hostId, kind: "worker.unassigned_account_reported", message: `Host reported ${foreign.length} account(s) not assigned to it`, data: { count: foreign.length } });
  }
  return { ok: true as const };
}

/**
 * What a worker is told on each poll. Contains NO credentials in M3 (credential delivery arrives with M4).
 * The worker must stop on any kill switch and must treat missing/failed responses as "do not trade".
 */
export async function buildControlState(db: AnyDb, hostId: string) {
  const accounts = await db
    .select({ accountId: mt5Accounts.id, login: mt5Accounts.login, server: mt5Accounts.server, mode: mt5Accounts.mode })
    .from(terminalAssignments)
    .innerJoin(mt5Accounts, eq(mt5Accounts.id, terminalAssignments.mt5AccountId))
    .where(eq(terminalAssignments.hostId, hostId));
  const switches = await activeKillSwitches(db, { hostId });
  return {
    serverTime: new Date().toISOString(),
    policy: {
      realTradingSupported: REAL_TRADING_SUPPORTED,
      orderPlacementSupported: ORDER_PLACEMENT_SUPPORTED,
      scalpingSupported: SCALPING_SUPPORTED,
      orders: mayPlaceOrder(),
    },
    killSwitchActive: switches.length > 0,
    killSwitches: switches.map((s) => ({ scope: s.scope, reason: s.reason })),
    accounts,
  };
}
