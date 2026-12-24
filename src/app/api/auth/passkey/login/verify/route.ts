import { and, eq } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { verifyAuthenticationResponse, type AuthenticationResponseJSON } from "@simplewebauthn/server";
import { getDb } from "@/db";
import { passkeys, users } from "@/db/schema";
import { createSession, SESSION_DAYS } from "@/lib/auth-service";
import { clientContext } from "@/lib/session";
import { rateLimit } from "@/lib/auth-service";
import { consumeWebAuthnChallenge, isValidWebAuthnChallenge } from "@/lib/webauthn-challenges";
import { webAuthnConfig } from "@/lib/webauthn-config";

export const runtime = "nodejs";

export async function POST(request: NextRequest) {
  try {
    const response = await request.json() as AuthenticationResponseJSON;
    if (!response || typeof response.id !== "string" || typeof response.response?.clientDataJSON !== "string") {
      return NextResponse.json({ error: "Invalid passkey response" }, { status: 400 });
    }
    const db = getDb();
    const context = await clientContext();
    if (context.ip && !(await rateLimit(db, `passkey-verify-ip:${context.ip}`, 20, 900))) {
      return NextResponse.json({ error: "Too many attempts. Please wait and try again." }, { status: 429 });
    }
    const [passkey] = await db.select().from(passkeys).where(eq(passkeys.credentialId, response.id)).limit(1);
    if (!passkey) return NextResponse.json({ error: "Passkey login failed" }, { status: 401 });
    if (!(await rateLimit(db, `passkey-verify-user:${passkey.userId}`, 10, 900))) {
      return NextResponse.json({ error: "Too many attempts. Please wait and try again." }, { status: 429 });
    }
    const [user] = await db.select().from(users).where(eq(users.id, passkey.userId)).limit(1);
    if (!user || user.status !== "active") return NextResponse.json({ error: "Passkey login failed" }, { status: 401 });
    const config = webAuthnConfig();
    const verification = await verifyAuthenticationResponse({
      response,
      expectedChallenge: async (challenge) => isValidWebAuthnChallenge(db, Buffer.from(challenge, "base64url").toString("utf8"), "authentication", user.id),
      expectedOrigin: config.origin,
      expectedRPID: config.rpId,
      requireUserVerification: true,
      credential: {
        id: passkey.credentialId,
        publicKey: new Uint8Array(Buffer.from(passkey.publicKey, "base64url")),
        counter: Number(passkey.counter),
        transports: passkey.transports as never,
      },
    });
    if (!verification.verified) return NextResponse.json({ error: "Passkey login failed" }, { status: 401 });
    const clientData = JSON.parse(Buffer.from(response.response.clientDataJSON, "base64url").toString("utf8")) as { challenge?: string };
    const consumed = await consumeWebAuthnChallenge(db, Buffer.from(clientData.challenge ?? "", "base64url").toString("utf8"), "authentication", user.id);
    if (!consumed) return NextResponse.json({ error: "This passkey request expired or was already used" }, { status: 409 });
    await db.update(passkeys).set({
      counter: String(verification.authenticationInfo.newCounter),
      lastUsedAt: new Date(),
    }).where(and(eq(passkeys.id, passkey.id), eq(passkeys.userId, user.id)));
    const session = await createSession(db, user.id, context);
    const result = NextResponse.json({ verified: true, redirectTo: "/dashboard" });
    result.cookies.set("fw_session", session.token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      expires: session.expiresAt,
      maxAge: SESSION_DAYS * 86400,
    });
    return result;
  } catch (error) {
    console.error("Passkey authentication verification failed", error);
    return NextResponse.json({ error: "Passkey login failed. Please try again." }, { status: 401 });
  }
}
