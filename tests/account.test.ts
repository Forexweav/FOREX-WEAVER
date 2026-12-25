import { beforeAll, describe, expect, it } from "vitest";
import { mkdtemp } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { eq } from "drizzle-orm";
import * as schema from "@/db/schema";
import { registerUser, validateSession, login } from "@/lib/auth-service";
import { sha256Hex } from "@/lib/crypto";
import { changePassword, deleteAccount, exportUserData, updateProfile } from "@/lib/account-service";
import { MAX_IMAGE_BYTES, readImage, saveImage, sniffImage, UploadError } from "@/lib/uploads";
import { goodPassword, makeTestDb } from "./helpers";

let db: Awaited<ReturnType<typeof makeTestDb>>;
beforeAll(async () => {
  db = await makeTestDb();
  process.env.UPLOAD_DIR = await mkdtemp(path.join(tmpdir(), "fw-up-"));
});
const mk = (n: string) => registerUser(db, { username: `acct_${n}`, email: `a${n}@example.com`, password: goodPassword }, { termsAccepted: true, termsVersion: "2026-12-25-v1", termsSource: "public_signup" });

const PNG = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.alloc(32)]);

describe("profile and uploads", () => {
  it("updates profile fields with validation", async () => {
    const { user } = await mk("1");
    await updateProfile(db, user.id, { displayName: "Ada", bio: "Swing trader", country: "ug" });
    const [p] = await db.select().from(schema.profiles).where(eq(schema.profiles.userId, user.id));
    expect(p).toMatchObject({ displayName: "Ada", country: "UG" });
    await expect(updateProfile(db, user.id, { bio: "x".repeat(501) })).rejects.toMatchObject({ code: "validation" });
  });

  it("accepts real images and rejects disguised or oversized files", async () => {
    expect(sniffImage(PNG)?.ext).toBe("png");
    expect(sniffImage(Buffer.from("<svg onload=alert(1)>"))).toBeNull();
    expect(sniffImage(Buffer.from("MZ\x90\x00 fake.png"))).toBeNull();
    await expect(saveImage(Buffer.from("<html>"), "avatars")).rejects.toBeInstanceOf(UploadError);
    await expect(saveImage(Buffer.concat([PNG, Buffer.alloc(MAX_IMAGE_BYTES)]), "avatars")).rejects.toThrow(/2 MB/);
    const rel = await saveImage(PNG, "avatars");
    expect(rel).toMatch(/^avatars\/[\w-]+\.png$/);
    expect((await readImage(rel))?.mime).toBe("image/png");
    expect(await readImage("../../etc/passwd")).toBeNull();
  });
});

describe("password change, export, deletion", () => {
  it("changes password only with the current one and signs out other sessions", async () => {
    const { user } = await mk("2");
    const { session } = await login(db, { identifier: "a2@example.com", password: goodPassword });
    await expect(changePassword(db, user.id, "wrong-wrong-wrong", "new-password-123")).rejects.toMatchObject({ code: "invalid_credentials" });
    await changePassword(db, user.id, goodPassword, "new-password-123");
    expect(await validateSession(db, session.token)).toBeNull();
  });

  it("exports user data without password hash or credentials", async () => {
    const { user } = await mk("3");
    await db.insert(schema.mt5Accounts).values({ userId: user.id, login: "123", server: "Deriv-Demo", credentialsCiphertext: "SECRET-CIPHERTEXT" });
    const data = await exportUserData(db, user.id);
    const json = JSON.stringify(data);
    expect(json).not.toContain("argon2");
    expect(json).not.toContain("SECRET-CIPHERTEXT");
    expect(data!.mt5Accounts[0]).toMatchObject({ login: "123", server: "Deriv-Demo" });
    expect(data!.engineSettings).toHaveLength(2);
  });

  it("deletes an account completely when there is no payment history", async () => {
    const { user } = await mk("4");
    await expect(deleteAccount(db, user.id, "wrong-wrong-wrong")).rejects.toMatchObject({ code: "invalid_credentials" });
    expect(await deleteAccount(db, user.id, goodPassword)).toEqual({ anonymised: false });
    expect(await db.select().from(schema.users).where(eq(schema.users.id, user.id))).toHaveLength(0);
    expect(await db.select().from(schema.engineSettings).where(eq(schema.engineSettings.userId, user.id))).toHaveLength(0);
  });

  it("anonymises instead of deleting when payments exist, and frees the email", async () => {
    const { user } = await mk("5");
    await db.insert(schema.payments).values({ userId: user.id, category: "subscription", method: "mtn_momo", reference: "FWREF-1", amountMinor: 3000 });
    expect(await deleteAccount(db, user.id, goodPassword)).toEqual({ anonymised: true });
    const [row] = await db.select().from(schema.users).where(eq(schema.users.id, user.id));
    expect(row.status).toBe("pending_deletion");
    expect(row.email).toMatch(/@deleted\.invalid$/);
    await expect(login(db, { identifier: "a5@example.com", password: goodPassword })).rejects.toMatchObject({ code: "invalid_credentials" });
    await expect(mk("5")).resolves.toBeTruthy(); // email can be registered again
  });

  it("frees a developer slot when a developer deletes their account", async () => {
    const env = { OWNER_EMAIL: "own@example.com" } as unknown as NodeJS.ProcessEnv;
    const token = "developer-slot-token-for-account-deletion-test";
    await db.update(schema.developerSlots).set({ invitedEmail: "own@example.com", inviteTokenHash: sha256Hex(token), inviteExpiresAt: new Date(Date.now() + 60_000) }).where(eq(schema.developerSlots.slot, 1));
    const { user } = await registerUser(db, { username: "dev_free", email: "own@example.com", password: goodPassword }, { developerInviteCode: token, env, termsAccepted: true, termsVersion: "2026-12-25-v1", termsSource: "developer_invite" });
    await db.update(schema.users).set({ role: "developer" }).where(eq(schema.users.id, user.id)); // owner deletion is blocked separately
    await deleteAccount(db, user.id, goodPassword);
    const slots = await db.select().from(schema.developerSlots);
    expect(slots.filter((s) => s.claimedByUserId)).toHaveLength(0);
  });
});
