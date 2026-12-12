import { cookies, headers } from "next/headers";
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
export async function clientContext() {
  const h = await headers();
  // Only trust x-forwarded-for when running behind your own reverse proxy (see docs/DEPLOYMENT.md).
  const ip = h.get("x-forwarded-for")?.split(",")[0]?.trim() || h.get("x-real-ip") || undefined;
  return { ip, userAgent: h.get("user-agent") ?? undefined };
}
