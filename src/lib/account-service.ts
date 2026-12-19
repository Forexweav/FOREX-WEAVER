import { eq } from "drizzle-orm";
import * as schema from "@/db/schema";
import { AuthError, destroyAllSessions, type AnyDb } from "./auth-service";
import { hashPassword, verifyPassword } from "./password";
import { randomToken } from "./crypto";
import { profileSchema } from "./validation";
import { deleteImage } from "./uploads";

const { users, profiles, subscriptions, engineSettings, accountRiskSettings, profitUploads, feedback, referrals, payments, auditLogs, mt5Accounts } = schema;

export async function getAccount(db: AnyDb, userId: string) {
  const [row] = await db
    .select({ user: users, profile: profiles, subscription: subscriptions })
    .from(users)
    .leftJoin(profiles, eq(profiles.userId, users.id))
    .leftJoin(subscriptions, eq(subscriptions.userId, users.id))
    .where(eq(users.id, userId))
    .limit(1);
  return row ?? null;
}

export async function updateProfile(db: AnyDb, userId: string, raw: unknown) {
  const parsed = profileSchema.safeParse(raw);
  if (!parsed.success) throw new AuthError("validation", "Check the profile fields", parsed.error.flatten());
  await db
    .insert(profiles)
    .values({ userId, ...parsed.data })
    .onConflictDoUpdate({ target: profiles.userId, set: { ...parsed.data, updatedAt: new Date() } });
}

export async function setAvatar(db: AnyDb, userId: string, path: string) {
  const [old] = await db.select({ p: profiles.avatarPath }).from(profiles).where(eq(profiles.userId, userId));
  await db.update(profiles).set({ avatarPath: path, updatedAt: new Date() }).where(eq(profiles.userId, userId));
  await deleteImage(old?.p);
}

export async function changePassword(db: AnyDb, userId: string, current: string, next: string) {
  const { passwordSchema } = await import("./validation");
  const parsed = passwordSchema.safeParse(next);
  if (!parsed.success) throw new AuthError("validation", "New password does not meet requirements", parsed.error.flatten());
  const [u] = await db.select().from(users).where(eq(users.id, userId));
  if (!u || !(await verifyPassword(u.passwordHash, current))) throw new AuthError("invalid_credentials", "Current password is incorrect");
  await db.update(users).set({ passwordHash: await hashPassword(next), updatedAt: new Date() }).where(eq(users.id, userId));
  await destroyAllSessions(db, userId);
  await db.insert(auditLogs).values({ actorUserId: userId, action: "password.change", targetType: "user", targetId: userId });
}

/**
 * Data export (privacy control). Includes everything the user owns; never includes password hashes,
 * session tokens or broker credentials (MT5 rows list only login/server/mode/status).
 */
export async function exportUserData(db: AnyDb, userId: string) {
  const acct = await getAccount(db, userId);
  if (!acct) return null;
  const { passwordHash: _ph, ...user } = acct.user;
  void _ph;
  const [risk] = await db.select().from(accountRiskSettings).where(eq(accountRiskSettings.userId, userId));
  const engines = await db.select().from(engineSettings).where(eq(engineSettings.userId, userId));
  const mt5 = await db
    .select({ login: mt5Accounts.login, server: mt5Accounts.server, mode: mt5Accounts.mode, status: mt5Accounts.status, createdAt: mt5Accounts.createdAt })
    .from(mt5Accounts)
    .where(eq(mt5Accounts.userId, userId));
  return {
    exportedAt: new Date().toISOString(),
    user,
    profile: acct.profile,
    subscription: acct.subscription,
    riskSettings: risk ?? null,
    engineSettings: engines,
    mt5Accounts: mt5,
    profitUploads: await db.select().from(profitUploads).where(eq(profitUploads.userId, userId)),
    feedback: await db.select().from(feedback).where(eq(feedback.userId, userId)),
    referralsMade: await db.select().from(referrals).where(eq(referrals.referrerUserId, userId)),
    payments: await db.select().from(payments).where(eq(payments.userId, userId)),
  };
}

/**
 * Account deletion. Requires the password. Accounts with payment history are anonymised instead of
 * removed so financial records stay intact for refunds, disputes and accounting; everything else cascades.
 */
export async function deleteAccount(db: AnyDb, userId: string, password: string) {
  const [u] = await db.select().from(users).where(eq(users.id, userId));
  if (!u || !(await verifyPassword(u.passwordHash, password))) throw new AuthError("invalid_credentials", "Password is incorrect");
  if (u.role === "owner") throw new AuthError("validation", "The owner account cannot be deleted from here");

  const [prof] = await db.select().from(profiles).where(eq(profiles.userId, userId));
  const uploads = await db.select({ p: profitUploads.filePath }).from(profitUploads).where(eq(profitUploads.userId, userId));
  const hasPayments = (await db.select({ id: payments.id }).from(payments).where(eq(payments.userId, userId)).limit(1)).length > 0;

  await db.transaction(async (tx) => {
    await tx.update(schema.developerSlots).set({ claimedByUserId: null, email: null, invitedEmail: null, inviteTokenHash: null, inviteExpiresAt: null }).where(eq(schema.developerSlots.claimedByUserId, userId));
    if (hasPayments) {
      const tag = `deleted-${randomToken(6).toLowerCase()}`;
      await tx.delete(schema.sessions).where(eq(schema.sessions.userId, userId));
      await tx.delete(schema.mt5Accounts).where(eq(schema.mt5Accounts.userId, userId));
      await tx.delete(profitUploads).where(eq(profitUploads.userId, userId));
      await tx.delete(feedback).where(eq(feedback.userId, userId));
      await tx.update(profiles).set({ displayName: null, bio: null, avatarPath: null, country: null }).where(eq(profiles.userId, userId));
      await tx
        .update(users)
        .set({
          username: tag, usernameLower: tag, email: `${tag}@deleted.invalid`, emailLower: `${tag}@deleted.invalid`,
          passwordHash: await hashPassword(randomToken()), status: "pending_deletion", emailVerifiedAt: null, updatedAt: new Date(),
        })
        .where(eq(users.id, userId));
    } else {
      await tx.delete(users).where(eq(users.id, userId));
    }
    await tx.insert(auditLogs).values({ actorUserId: null, action: "account.delete", targetType: "user", targetId: u.accountId, metadata: { anonymised: hasPayments } });
  });

  await deleteImage(prof?.avatarPath);
  for (const f of uploads) await deleteImage(f.p);
  return { anonymised: hasPayments };
}
