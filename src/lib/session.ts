import { cookies, headers } from "next/headers";
import { createHmac } from "node:crypto";
import { safeEqual } from "./crypto";
import { getDb } from "@/db";
import { validateSession, SESSION_DAYS } from "./auth-service";

const COOKIE = "fw_session";

export async function setSessionCookie(token: string, expiresAt: Date) {
  (await cookies()).set(COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    expires: expiresAt,
    maxAge: SESSION_DAYS * 86400,
  });
}
export async function clearSessionCookie() {
  (await cookies()).delete(COOKIE);
}
export async function getSessionToken() {
  return (await cookies()).get(COOKIE)?.value;
}
export async function getCurrentUser() {
  return validateSession(getDb(), await getSessionToken());
}
export async function hasGoogleLinkReauth(userId: string) {
  const secret = process.env.AUTH_REAUTH_SECRET ?? "";
  if (secret.length < 32) return false;
  const value = (await cookies()).get("fw_google_reauth")?.value ?? "";
  const [storedUserId, expiresRaw, signature] = value.split(".");
  const expires = Number(expiresRaw);
  if (storedUserId !== userId || !Number.isSafeInteger(expires) || expires <= Date.now() || expires > Date.now() + 5 * 60_000 || !signature) return false;
  const payload = `${storedUserId}.${expiresRaw}`;
  const expected = createHmac("sha256", secret).update(payload).digest("base64url");
  return safeEqual(signature, expected);
}

export async function clientContext() {
  const h = await headers();
  // Only trust x-forwarded-for when running behind your own reverse proxy (see docs/DEPLOYMENT.md).
  const ip = h.get("x-forwarded-for")?.split(",")[0]?.trim() || h.get("x-real-ip") || undefined;
  return { ip, userAgent: h.get("user-agent") ?? undefined };
}

export async function hasPasskeyReauth(userId: string) {
  const secret = process.env.AUTH_REAUTH_SECRET ?? "";
  if (secret.length < 32) return false;
  const value = (await cookies()).get("fw_passkey_reauth")?.value ?? "";
  const [storedUserId, expiresRaw, signature] = value.split(".");
  const expires = Number(expiresRaw);
  if (storedUserId !== userId || !Number.isSafeInteger(expires) || expires <= Date.now() || expires > Date.now() + 5 * 60_000 || !signature) return false;
  const payload = `${storedUserId}.${expiresRaw}`;
  const expected = createHmac("sha256", secret).update(payload).digest("base64url");
  return safeEqual(signature, expected);
}
