"use server";
import { revalidatePath } from "next/cache";
import { and, eq, ne } from "drizzle-orm";
import { getDb, schema } from "@/db";
import { requireOwner } from "@/lib/guard";
import { clientContext } from "@/lib/session";
import type { FormState } from "@/app/actions";
import { canChangeAccountAccess, normalizeDeveloperPermissions } from "@/lib/admin-policy";

const str = (f: FormData, k: string) => String(f.get(k) ?? "").trim();
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

// Stored for future scoped developer workflows only. These do NOT grant access to /admin.

async function audit(actorUserId: string, action: string, targetId: string, metadata: Record<string, unknown>) {
  const ctx = await clientContext();
  await getDb().insert(schema.auditLogs).values({
    actorUserId, action, targetType: "user", targetId, ip: ctx.ip ?? null, metadata,
  });
}

export async function updateUserStatusAdminAction(_: FormState, f: FormData): Promise<FormState> {
  const owner = await requireOwner();
  const userId = str(f, "userId");
  const nextStatus = str(f, "status");
  if (!UUID.test(userId)) return { error: "Invalid account reference." };
  if (userId === owner.id) return { error: "The owner account cannot be suspended here." };
  if (nextStatus !== "active" && nextStatus !== "suspended") return { error: "Choose a valid account status." };
  if (nextStatus === "suspended" && str(f, "confirmation") !== "SUSPEND") {
    return { error: "Type SUSPEND to confirm this account suspension." };
  }

  const db = getDb();
  const result = await db.transaction(async (tx) => {
    const [target] = await tx.select({
      id: schema.users.id, role: schema.users.role, status: schema.users.status,
      username: schema.users.username,
    }).from(schema.users).where(eq(schema.users.id, userId)).limit(1).for("update");
    if (!target) return { error: "Account not found." } as const;
    if (!canChangeAccountAccess({ actorId: owner.id, targetId: target.id, targetRole: target.role, targetStatus: target.status })) return { error: "Owner accounts and accounts pending deletion cannot be changed here." } as const;
    if (target.status === nextStatus) return { error: `Account is already ${nextStatus}.` } as const;

    await tx.update(schema.users).set({ status: nextStatus, updatedAt: new Date() }).where(eq(schema.users.id, userId));
    // Revoke all sessions on suspension. Reactivation therefore requires a fresh login.
    if (nextStatus === "suspended") {
      await tx.delete(schema.sessions).where(eq(schema.sessions.userId, userId));
    }
    await tx.insert(schema.notifications).values({
      userId,
      type: nextStatus === "suspended" ? "account_suspended" : "account_reactivated",
      body: nextStatus === "suspended"
        ? "Your account has been suspended by the platform administrator. Contact support if you believe this is a mistake."
        : "Your account has been reactivated. Please sign in again.",
    });
    const ctx = await clientContext();
    await tx.insert(schema.auditLogs).values({
      actorUserId: owner.id, action: nextStatus === "suspended" ? "admin.user.suspended" : "admin.user.reactivated",
      targetType: "user", targetId: userId, ip: ctx.ip ?? null, metadata: { previousStatus: target.status, nextStatus },
    });
    return { username: target.username } as const;
  });
  if ("error" in result) return { error: result.error };
  revalidatePath("/admin");
  revalidatePath("/admin/users");
  revalidatePath(`/admin/users/${userId}`);
  return { ok: `Account ${result.username} is now ${nextStatus}.` };
}

export async function updateDeveloperPermissionsAdminAction(_: FormState, f: FormData): Promise<FormState> {
  const owner = await requireOwner();
  const userId = str(f, "userId");
  if (!UUID.test(userId)) return { error: "Invalid account reference." };
  if (userId === owner.id) return { error: "Owner permissions cannot be edited as developer permissions." };

  const requested = f.getAll("permissions").map((v) => String(v));
  const permissions = normalizeDeveloperPermissions(requested);
  if (!permissions) return { error: "One or more selected permissions are not supported." };
  const db = getDb();
  const result = await db.transaction(async (tx) => {
    const [target] = await tx.select({ id: schema.users.id, role: schema.users.role })
      .from(schema.users).where(eq(schema.users.id, userId)).limit(1).for("update");
    if (!target) return "missing" as const;
    if (target.role !== "developer") return "not_developer" as const;
    await tx.update(schema.users).set({ permissions, updatedAt: new Date() })
      .where(and(eq(schema.users.id, userId), eq(schema.users.role, "developer"), ne(schema.users.role, "owner")));
    const ctx = await clientContext();
    await tx.insert(schema.auditLogs).values({
      actorUserId: owner.id, action: "admin.developer.permissions.updated",
      targetType: "user", targetId: userId, ip: ctx.ip ?? null, metadata: { permissions },
    });
    return "updated" as const;
  });
  if (result === "missing") return { error: "Account not found." };
  if (result === "not_developer") return { error: "Permissions can only be assigned to developer accounts." };
  revalidatePath("/admin/users");
  revalidatePath(`/admin/users/${userId}`);
  return { ok: "Developer permission settings saved. Owner-only admin access is unchanged." };
}
