import { and, eq, isNull, or } from "drizzle-orm";
import * as schema from "@/db/schema";
import type { AnyDb } from "@/lib/auth-service";

const { killSwitches, auditLogs } = schema;

export type KillScope =
  | { scope: "global" }
  | { scope: "host"; hostId: string }
  | { scope: "user"; userId: string }
  | { scope: "engine"; engine: "swing" | "scalping" };

export async function setKillSwitch(db: AnyDb, target: KillScope, reason: string, actorUserId: string | null) {
  const [row] = await db
    .insert(killSwitches)
    .values({
      scope: target.scope,
      hostId: target.scope === "host" ? target.hostId : null,
      userId: target.scope === "user" ? target.userId : null,
      engine: target.scope === "engine" ? target.engine : null,
      reason: reason.slice(0, 300),
      createdByUserId: actorUserId,
    })
    .returning();
  await db.insert(auditLogs).values({ actorUserId, action: "killswitch.set", targetType: "kill_switch", targetId: row.id, metadata: { scope: target.scope, reason } });
  return row;
}

export async function clearKillSwitch(db: AnyDb, id: string, actorUserId: string | null) {
  await db.update(killSwitches).set({ active: false, clearedAt: new Date() }).where(eq(killSwitches.id, id));
  await db.insert(auditLogs).values({ actorUserId, action: "killswitch.clear", targetType: "kill_switch", targetId: id });
}

export type BlockContext = { userId?: string; hostId?: string; engine?: "swing" | "scalping" };

/** Fails closed: if anything matching is active, trading is blocked. Any error is treated as blocked by callers. */
export async function activeKillSwitches(db: AnyDb, ctx: BlockContext) {
  const rows = await db
    .select()
    .from(killSwitches)
    .where(
      and(
        eq(killSwitches.active, true),
        or(
          eq(killSwitches.scope, "global"),
          ctx.hostId ? and(eq(killSwitches.scope, "host"), eq(killSwitches.hostId, ctx.hostId)) : undefined,
          ctx.userId ? and(eq(killSwitches.scope, "user"), eq(killSwitches.userId, ctx.userId)) : undefined,
          ctx.engine ? and(eq(killSwitches.scope, "engine"), eq(killSwitches.engine, ctx.engine), isNull(killSwitches.userId)) : undefined,
        ),
      ),
    );
  return rows;
}

export async function isTradingBlocked(db: AnyDb, ctx: BlockContext): Promise<{ blocked: boolean; reasons: string[] }> {
  try {
    const rows = await activeKillSwitches(db, ctx);
    return { blocked: rows.length > 0, reasons: rows.map((r) => `${r.scope}: ${r.reason}`) };
  } catch {
    return { blocked: true, reasons: ["Kill-switch state could not be read; failing closed"] };
  }
}
