import { and, eq, gt, isNull, lt } from "drizzle-orm";
import { getDb } from "@/db";
import { webauthnChallenges } from "@/db/schema";
import type { AnyDb } from "@/lib/auth-service";
import { randomToken, sha256Hex } from "@/lib/crypto";

export type WebAuthnChallengePurpose = "registration" | "authentication";

const CHALLENGE_TTL_MS = 5 * 60_000;

/**
 * Persist only a hash of a fresh, high-entropy challenge.
 * A null userId is reserved for discoverable-credential authentication.
 */
export async function createWebAuthnChallenge(
  purpose: WebAuthnChallengePurpose,
  userId: string | null,
): Promise<string> {
  const db = getDb();
  await db.delete(webauthnChallenges).where(lt(webauthnChallenges.expiresAt, new Date()));
  const challenge = randomToken(32);
  await db.insert(webauthnChallenges).values({
    challengeHash: sha256Hex(challenge),
    purpose,
    userId,
    expiresAt: new Date(Date.now() + CHALLENGE_TTL_MS),
  });
  return challenge;
}

/**
 * Atomically consumes a matching challenge once. Concurrent/replayed responses
 * cannot both succeed because only the first UPDATE can set consumedAt.
 */
export async function consumeWebAuthnChallenge(
  db: AnyDb,
  challenge: string,
  purpose: WebAuthnChallengePurpose,
  userId: string | null,
): Promise<boolean> {
  if (!challenge || challenge.length > 256) return false;
  const userBinding = userId === null
    ? isNull(webauthnChallenges.userId)
    : eq(webauthnChallenges.userId, userId);
  const consumed = await db
    .update(webauthnChallenges)
    .set({ consumedAt: new Date() })
    .where(and(
      eq(webauthnChallenges.challengeHash, sha256Hex(challenge)),
      eq(webauthnChallenges.purpose, purpose),
      userBinding,
      isNull(webauthnChallenges.consumedAt),
      gt(webauthnChallenges.expiresAt, new Date()),
    ))
    .returning({ id: webauthnChallenges.id });
  return consumed.length === 1;
}

/** Check challenge binding during cryptographic verification; consume only after success. */
export async function isValidWebAuthnChallenge(
  db: AnyDb,
  challenge: string,
  purpose: WebAuthnChallengePurpose,
  userId: string | null,
): Promise<boolean> {
  if (!challenge || challenge.length > 256) return false;
  const userBinding = userId === null
    ? isNull(webauthnChallenges.userId)
    : eq(webauthnChallenges.userId, userId);
  const rows = await db
    .select({ id: webauthnChallenges.id })
    .from(webauthnChallenges)
    .where(and(
      eq(webauthnChallenges.challengeHash, sha256Hex(challenge)),
      eq(webauthnChallenges.purpose, purpose),
      userBinding,
      isNull(webauthnChallenges.consumedAt),
      gt(webauthnChallenges.expiresAt, new Date()),
    ))
    .limit(1);
  return rows.length === 1;
}
