import { and, eq, gt, isNull, or, sql } from "drizzle-orm";
import type { PgDatabase } from "drizzle-orm/pg-core";
import * as schema from "@/db/schema";
import { randomCode, randomToken, sha256Hex } from "./crypto";
import { hashPassword, verifyPassword } from "./password";
import { registerSchema, loginSchema } from "./validation";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type AnyDb = PgDatabase<any, typeof schema>;

const { users, profiles, sessions, emailTokens, subscriptions, engineSettings, accountRiskSettings, referrals, rateLimits, developerSlots, auditLogs, termsAcceptances } = schema;

export const SESSION_DAYS = 30;
export const MAX_DEVELOPER_ACCOUNTS = 5; // including the owner

/** Original default daily loss limits, in cents. These are daily limits, not per-trade risk. */
export const DEFAULT_LOSS_LIMITS_MINOR = { swing: 1000, scalping: 500, combined: 1500 } as const;

export class AuthError extends Error {
  constructor(
    public code:
      | "validation"
      | "taken"
      | "invalid_credentials"
      | "suspended"
      | "rate_limited"
      | "invalid_invite"
      | "developer_slots_full"
      | "invalid_token",
    message: string,
    public details?: unknown,
  ) {
    super(message);
  }
}

const addDays = (d: Date, days: number) => new Date(d.getTime() + days * 86_400_000);

// ---------- Rate limiting ----------
/** Fixed-window counter shared across app instances. Returns false when the limit is exceeded. */
export async function rateLimit(db: AnyDb, key: string, max: number, windowSeconds: number): Promise<boolean> {
  const rows = await db
    .insert(rateLimits)
    .values({ key, count: 1 })
    .onConflictDoUpdate({
      target: rateLimits.key,
      set: {
        count: sql`CASE WHEN ${rateLimits.windowStart} < now() - make_interval(secs => ${windowSeconds}) THEN 1 ELSE ${rateLimits.count} + 1 END`,
        windowStart: sql`CASE WHEN ${rateLimits.windowStart} < now() - make_interval(secs => ${windowSeconds}) THEN now() ELSE ${rateLimits.windowStart} END`,
      },
    })
    .returning({ count: rateLimits.count });
  return rows[0].count <= max;
}

// ---------- Developer access ----------
export function developerEmailAllowlist(env: NodeJS.ProcessEnv = process.env): string[] {
  const set = new Set<string>();
  if (env.OWNER_EMAIL) set.add(env.OWNER_EMAIL.trim().toLowerCase());
  for (const e of (env.DEVELOPER_ALLOWLIST ?? "").split(",")) if (e.trim()) set.add(e.trim().toLowerCase());
  if (set.size > MAX_DEVELOPER_ACCOUNTS) {
    throw new Error(`Developer allowlist has ${set.size} emails; the maximum is ${MAX_DEVELOPER_ACCOUNTS} including the owner`);
  }
  return [...set];
}

// ---------- Registration ----------
export type RegisterContext = {
  ip?: string;
  /** Present only on the private developer registration route */
  developerInviteCode?: string;
  env?: NodeJS.ProcessEnv;
  termsAccepted?: boolean;
  termsVersion?: string;
  termsSource?: "public_signup" | "developer_invite";
};

export async function registerUser(db: AnyDb, rawInput: unknown, ctx: RegisterContext = {}) {
  const env = ctx.env ?? process.env;
  const parsed = registerSchema.safeParse(rawInput);
  if (!parsed.success) throw new AuthError("validation", "Invalid registration details", parsed.error.flatten());
  const input = parsed.data;
  if (!ctx.termsAccepted || !ctx.termsVersion || !ctx.termsSource) {
    throw new AuthError("validation", "You must accept the current Terms and Conditions before registering");
  }
  const isDeveloperRoute = ctx.developerInviteCode !== undefined;

  if (ctx.ip && !(await rateLimit(db, `register:${ctx.ip}`, 10, 3600))) {
    throw new AuthError("rate_limited", "Too many sign-ups from this network. Try again later.");
  }

  let role: "owner" | "developer" | "subscriber" = "subscriber";
  if (isDeveloperRoute && (!ctx.developerInviteCode || ctx.developerInviteCode.length < 32 || ctx.developerInviteCode.length > 128)) {
    throw new AuthError("invalid_invite", "This invitation is not valid");
  }

  const passwordHash = await hashPassword(input.password);
  return db.transaction(async (tx) => {
    const clash = await tx
      .select({ id: users.id })
      .from(users)
      .where(or(eq(users.emailLower, input.email), eq(users.usernameLower, input.username.toLowerCase())))
      .limit(1);
    if (clash.length) throw new AuthError("taken", "That username or email is not available");

    // Each invitation is bound to one slot and consumed atomically exactly once.
    let slot: number | null = null;
    if (isDeveloperRoute) {
      const [invitation] = await tx.select({
        slot: developerSlots.slot,
        invitedEmail: developerSlots.invitedEmail,
      }).from(developerSlots)
        .where(and(
          eq(developerSlots.inviteTokenHash, sha256Hex(ctx.developerInviteCode!)),
          isNull(developerSlots.claimedByUserId),
          gt(developerSlots.inviteExpiresAt, new Date()),
        )).for("update").limit(1);
      if (!invitation) throw new AuthError("invalid_invite", "This invitation is invalid, expired or already used");
      if (invitation.invitedEmail && invitation.invitedEmail !== input.email) {
        throw new AuthError("invalid_invite", "This invitation was issued for a different email address");
      }
      slot = invitation.slot;
      role = env.OWNER_EMAIL && env.OWNER_EMAIL.trim().toLowerCase() === input.email ? "owner" : "developer";
    }

    let referrer: { id: string } | undefined;
    if (!isDeveloperRoute && input.ref) {
      [referrer] = await tx.select({ id: users.id }).from(users).where(eq(users.referralCode, input.ref.toUpperCase())).limit(1);
    }

    const [user] = await tx
      .insert(users)
      .values({
        accountId: `FW-${randomCode(8)}`,
        username: input.username,
        usernameLower: input.username.toLowerCase(),
        email: input.email,
        emailLower: input.email,
        passwordHash,
        role,
        referralCode: randomCode(8),
        referredByUserId: referrer?.id ?? null,
        registeredViaDeveloperLink: isDeveloperRoute,
      })
      .returning();

    if (slot !== null) {
      await tx.update(developerSlots).set({ claimedByUserId: user.id, email: user.emailLower, inviteTokenHash: null, inviteExpiresAt: null }).where(eq(developerSlots.slot, slot));
    }

    await tx.insert(profiles).values({ userId: user.id, displayName: input.username });
    await tx.insert(termsAcceptances).values({
      userId: user.id,
      termsVersion: ctx.termsVersion!,
      source: ctx.termsSource!,
      ip: ctx.ip ?? null,
    });

    // DEMO access is permanently free for every account. LIVE access remains separately locked.
    await tx.insert(subscriptions).values({ userId: user.id, status: "permanent" });

    // Trading defaults: DEMO mode, engines disabled, original daily loss limits.
    await tx.insert(accountRiskSettings).values({ userId: user.id, combinedDailyLossMinor: DEFAULT_LOSS_LIMITS_MINOR.combined });
    await tx.insert(engineSettings).values([
      { userId: user.id, engine: "swing", dailyLossLimitMinor: DEFAULT_LOSS_LIMITS_MINOR.swing },
      { userId: user.id, engine: "scalping", dailyLossLimitMinor: DEFAULT_LOSS_LIMITS_MINOR.scalping },
    ]);

    if (referrer) {
      const ipHash = ctx.ip ? sha256Hex(`ip:${ctx.ip}`) : null;
      let flagged = false;
      if (ipHash) {
        const same = await tx
          .select({ n: sql<number>`count(*)::int` })
          .from(referrals)
          .where(and(eq(referrals.referrerUserId, referrer.id), eq(referrals.signupIpHash, ipHash)));
        flagged = same[0].n >= 2; // repeated sign-ups from one network for the same referrer
      }
      await tx.insert(referrals).values({ referrerUserId: referrer.id, referredUserId: user.id, signupIpHash: ipHash, flagged });
    }

    await tx.insert(auditLogs).values({
      actorUserId: user.id,
      action: isDeveloperRoute ? "register.developer" : "register",
      targetType: "user",
      targetId: user.id,
      ip: ctx.ip ?? null,
      metadata: { role },
    });

    const verifyToken = await issueEmailToken(tx as unknown as AnyDb, user.id, "verify_email", 60 * 24);
    return { user, verifyToken };
  });
}

// ---------- Email tokens ----------
export async function issueEmailToken(db: AnyDb, userId: string, type: "verify_email" | "reset_password", ttlMinutes: number) {
  const token = randomToken();
  await db.insert(emailTokens).values({
    userId,
    type,
    tokenHash: sha256Hex(token),
    expiresAt: new Date(Date.now() + ttlMinutes * 60_000),
  });
  return token;
}

/** Single-use: the UPDATE only succeeds once, even under concurrent requests. */
export async function consumeEmailToken(db: AnyDb, token: string, type: "verify_email" | "reset_password") {
  const rows = await db
    .update(emailTokens)
    .set({ usedAt: new Date() })
    .where(
      and(
        eq(emailTokens.tokenHash, sha256Hex(token)),
        eq(emailTokens.type, type),
        isNull(emailTokens.usedAt),
        gt(emailTokens.expiresAt, new Date()),
      ),
    )
    .returning({ userId: emailTokens.userId });
  if (!rows.length) throw new AuthError("invalid_token", "This link is invalid or has expired");
  return rows[0].userId;
}

export async function verifyEmail(db: AnyDb, token: string) {
  const userId = await consumeEmailToken(db, token, "verify_email");
  await db.update(users).set({ emailVerifiedAt: new Date() }).where(eq(users.id, userId));
  return userId;
}

// ---------- Sessions ----------
export async function createSession(db: AnyDb, userId: string, meta: { ip?: string; userAgent?: string } = {}) {
  const token = randomToken();
  const expiresAt = addDays(new Date(), SESSION_DAYS);
  await db.insert(sessions).values({
    idHash: sha256Hex(token),
    userId,
    expiresAt,
    ip: meta.ip ?? null,
    userAgent: meta.userAgent?.slice(0, 300) ?? null,
  });
  return { token, expiresAt };
}

/** Returns the signed-in user, or null for unknown/expired sessions and suspended accounts. */
export async function validateSession(db: AnyDb, token: string | undefined) {
  if (!token) return null;
  const rows = await db
    .select({ user: users })
    .from(sessions)
    .innerJoin(users, eq(users.id, sessions.userId))
    .where(and(eq(sessions.idHash, sha256Hex(token)), gt(sessions.expiresAt, new Date())))
    .limit(1);
  const user = rows[0]?.user;
  if (!user || user.status !== "active") return null;
  return user;
}

export async function destroySession(db: AnyDb, token: string | undefined) {
  if (token) await db.delete(sessions).where(eq(sessions.idHash, sha256Hex(token)));
}

export async function destroyAllSessions(db: AnyDb, userId: string) {
  await db.delete(sessions).where(eq(sessions.userId, userId));
}

// ---------- Login ----------
// Precomputed so unknown users cost the same time as known ones (avoids user enumeration by timing).
const DUMMY_HASH_PROMISE = hashPassword("not-a-real-password-for-timing");

export async function login(db: AnyDb, rawInput: unknown, ctx: { ip?: string; userAgent?: string } = {}) {
  const parsed = loginSchema.safeParse(rawInput);
  if (!parsed.success) throw new AuthError("invalid_credentials", "Incorrect username/email or password");
  const { identifier, password } = parsed.data;
  const id = identifier.toLowerCase();

  const okIp = ctx.ip ? await rateLimit(db, `login-ip:${ctx.ip}`, 30, 900) : true;
  const okId = await rateLimit(db, `login-id:${id}`, 8, 900);
  if (!okIp || !okId) throw new AuthError("rate_limited", "Too many attempts. Please wait 15 minutes and try again.");

  const [user] = await db
    .select()
    .from(users)
    .where(or(eq(users.emailLower, id), eq(users.usernameLower, id)))
    .limit(1);

  const valid = await verifyPassword(user?.passwordHash ?? (await DUMMY_HASH_PROMISE), password);
  if (!user || !valid) throw new AuthError("invalid_credentials", "Incorrect username/email or password");
  if (user.status !== "active") throw new AuthError("suspended", "This account is suspended. Contact the administrator.");

  const session = await createSession(db, user.id, ctx);
  await db.insert(auditLogs).values({ actorUserId: user.id, action: "login", targetType: "user", targetId: user.id, ip: ctx.ip ?? null });
  return { user, session };
}

// ---------- Password recovery ----------
/** Always resolves quietly so callers can't learn which emails are registered. */
export async function requestPasswordReset(db: AnyDb, emailRaw: string, ctx: { ip?: string } = {}) {
  const email = emailRaw.trim().toLowerCase();
  if (!(await rateLimit(db, `reset:${email}`, 3, 3600))) return null;
  if (ctx.ip && !(await rateLimit(db, `reset-ip:${ctx.ip}`, 10, 3600))) return null;
  const [user] = await db.select().from(users).where(eq(users.emailLower, email)).limit(1);
  if (!user || user.status !== "active") return null;
  const token = await issueEmailToken(db, user.id, "reset_password", 60);
  return { user, token };
}

export async function resetPassword(db: AnyDb, token: string, newPassword: string) {
  const { passwordSchema } = await import("./validation");
  const parsed = passwordSchema.safeParse(newPassword);
  if (!parsed.success) throw new AuthError("validation", "Password does not meet requirements", parsed.error.flatten());
  const userId = await consumeEmailToken(db, token, "reset_password");
  await db.update(users).set({ passwordHash: await hashPassword(newPassword), updatedAt: new Date() }).where(eq(users.id, userId));
  await destroyAllSessions(db, userId); // sign out everywhere after a reset
  await db.insert(auditLogs).values({ actorUserId: userId, action: "password.reset", targetType: "user", targetId: userId });
}
