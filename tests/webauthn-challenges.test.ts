import { describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";
import * as schema from "@/db/schema";
import { sha256Hex } from "@/lib/crypto";
import { consumeWebAuthnChallenge, isValidWebAuthnChallenge } from "@/lib/webauthn-challenges";
import { makeTestDb } from "./helpers";

describe("WebAuthn challenge lifecycle", () => {
  it("accepts a fresh challenge only for its purpose and user binding", async () => {
    const db = await makeTestDb();
    const challenge = "fresh-authentication-challenge";
    await db.insert(schema.webauthnChallenges).values({
      challengeHash: sha256Hex(challenge),
      purpose: "authentication",
      userId: null,
      expiresAt: new Date(Date.now() + 60_000),
    });

    expect(await isValidWebAuthnChallenge(db, challenge, "authentication", null)).toBe(true);
    expect(await isValidWebAuthnChallenge(db, challenge, "registration", null)).toBe(false);
    expect(await isValidWebAuthnChallenge(db, challenge, "authentication", "00000000-0000-4000-8000-000000000001")).toBe(false);
    expect(await isValidWebAuthnChallenge(db, "", "authentication", null)).toBe(false);
    expect(await isValidWebAuthnChallenge(db, "x".repeat(257), "authentication", null)).toBe(false);
  });

  it("rejects expired challenges", async () => {
    const db = await makeTestDb();
    const challenge = "expired-authentication-challenge";
    await db.insert(schema.webauthnChallenges).values({
      challengeHash: sha256Hex(challenge),
      purpose: "authentication",
      userId: null,
      expiresAt: new Date(Date.now() - 1_000),
    });

    expect(await isValidWebAuthnChallenge(db, challenge, "authentication", null)).toBe(false);
    expect(await consumeWebAuthnChallenge(db, challenge, "authentication", null)).toBe(false);
  });

  it("consumes a valid challenge once and rejects replay", async () => {
    const db = await makeTestDb();
    const challenge = "single-use-authentication-challenge";
    await db.insert(schema.webauthnChallenges).values({
      challengeHash: sha256Hex(challenge),
      purpose: "authentication",
      userId: null,
      expiresAt: new Date(Date.now() + 60_000),
    });

    expect(await consumeWebAuthnChallenge(db, challenge, "authentication", null)).toBe(true);
    expect(await consumeWebAuthnChallenge(db, challenge, "authentication", null)).toBe(false);
    expect(await isValidWebAuthnChallenge(db, challenge, "authentication", null)).toBe(false);

    const [row] = await db.select().from(schema.webauthnChallenges).where(
      eq(schema.webauthnChallenges.challengeHash, sha256Hex(challenge)),
    );
    expect(row.consumedAt).toBeInstanceOf(Date);
  });

  it("allows only one concurrent consumer of the same challenge", async () => {
    const db = await makeTestDb();
    const challenge = "concurrent-authentication-challenge";
    await db.insert(schema.webauthnChallenges).values({
      challengeHash: sha256Hex(challenge),
      purpose: "authentication",
      userId: null,
      expiresAt: new Date(Date.now() + 60_000),
    });

    const results = await Promise.all(
      Array.from({ length: 8 }, () => consumeWebAuthnChallenge(db, challenge, "authentication", null)),
    );
    expect(results.filter(Boolean)).toHaveLength(1);
  });
});
