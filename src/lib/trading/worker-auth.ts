import { createHmac } from "node:crypto";
import { and, eq, lt } from "drizzle-orm";
import * as schema from "@/db/schema";
import type { AnyDb } from "@/lib/auth-service";
import { decryptSecret, encryptSecret, randomToken, safeEqual, sha256Hex } from "@/lib/crypto";

const { workerHosts, workerNonces } = schema;

export const MAX_CLOCK_SKEW_SECONDS = 300;

/** Creates a host. The secret is returned ONCE and never again; only its ciphertext is stored. */
export async function createWorkerHost(db: AnyDb, name: string) {
  const secret = randomToken(32);
  const [host] = await db.insert(workerHosts).values({ name, secretCiphertext: encryptSecret(secret) }).returning({ id: workerHosts.id, name: workerHosts.name });
  return { hostId: host.id, name: host.name, secret };
}

/** What a worker computes: HMAC-SHA256 over timestamp, nonce, method, path and a hash of the body. */
export function signRequest(secret: string, p: { timestamp: number; nonce: string; method: string; path: string; body: string }) {
  const msg = [p.timestamp, p.nonce, p.method.toUpperCase(), p.path, sha256Hex(p.body)].join("\n");
  return createHmac("sha256", secret).update(msg).digest("hex");
}

export type WorkerAuthResult = { ok: true; hostId: string } | { ok: false; status: 401 | 403; error: string };

export async function authenticateWorker(
  db: AnyDb,
  req: { hostId: string; timestamp: number; nonce: string; signature: string; method: string; path: string; body: string },
  now: Date = new Date(),
): Promise<WorkerAuthResult> {
  const deny = (error = "Unauthorized"): WorkerAuthResult => ({ ok: false, status: 401, error });
  if (!/^[0-9a-f-]{36}$/i.test(req.hostId) || !/^[A-Za-z0-9_-]{16,64}$/.test(req.nonce)) return deny();
  if (!Number.isFinite(req.timestamp) || Math.abs(now.getTime() / 1000 - req.timestamp) > MAX_CLOCK_SKEW_SECONDS) return deny("Request timestamp outside allowed window");

  const [host] = await db.select().from(workerHosts).where(eq(workerHosts.id, req.hostId)).limit(1);
  if (!host) return deny();
  const expected = signRequest(decryptSecret(host.secretCiphertext), req);
  if (!safeEqual(expected, req.signature)) return deny();
  if (!host.active) return { ok: false, status: 403, error: "Host is disabled" };

  // Replay protection: the unique (host, nonce) index makes a second use fail.
  const inserted = await db.insert(workerNonces).values({ hostId: host.id, nonce: req.nonce }).onConflictDoNothing().returning({ n: workerNonces.nonce });
  if (!inserted.length) return deny("Nonce already used");
  await db.delete(workerNonces).where(and(eq(workerNonces.hostId, host.id), lt(workerNonces.createdAt, new Date(now.getTime() - 2 * MAX_CLOCK_SKEW_SECONDS * 1000))));
  await db.update(workerHosts).set({ lastSeenAt: now }).where(eq(workerHosts.id, host.id));
  return { ok: true, hostId: host.id };
}
