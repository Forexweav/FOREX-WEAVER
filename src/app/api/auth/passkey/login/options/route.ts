import { eq, or } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { generateAuthenticationOptions } from "@simplewebauthn/server";
import { getDb } from "@/db";
import { passkeys, users } from "@/db/schema";
import { rateLimit } from "@/lib/auth-service";
import { clientContext } from "@/lib/session";
import { createWebAuthnChallenge } from "@/lib/webauthn-challenges";
import { webAuthnConfig } from "@/lib/webauthn-config";

export const runtime = "nodejs";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json() as { identifier?: unknown };
    const identifier = typeof body.identifier === "string" ? body.identifier.trim().toLowerCase() : "";
    if (!identifier || identifier.length > 254) return NextResponse.json({ error: "Enter your username or email first" }, { status: 400 });
    const db = getDb();
    const context = await clientContext();
    if ((context.ip && !(await rateLimit(db, `passkey-options-ip:${context.ip}`, 30, 900))) ||
        !(await rateLimit(db, `passkey-options:${identifier}`, 8, 900))) {
      return NextResponse.json({ error: "Too many attempts. Please wait and try again." }, { status: 429 });
    }
    const [user] = await db.select().from(users)
      .where(or(eq(users.emailLower, identifier), eq(users.usernameLower, identifier)))
      .limit(1);
    const credentials = user && user.status === "active"
      ? await db.select({ credentialId: passkeys.credentialId, transports: passkeys.transports })
          .from(passkeys).where(eq(passkeys.userId, user.id))
      : [];
    if (!user || user.status !== "active" || credentials.length === 0) {
      return NextResponse.json({ error: "Passkey login failed. Check your details or use your password instead." }, { status: 401 });
    }
    const config = webAuthnConfig();
    const challenge = await createWebAuthnChallenge("authentication", user.id);
    const options = await generateAuthenticationOptions({
      rpID: config.rpId,
      challenge,
      allowCredentials: credentials.map((credential) => ({
        id: credential.credentialId,
        transports: credential.transports as never,
      })),
      userVerification: "required",
    });
    return NextResponse.json(options, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("Passkey authentication options failed", error);
    return NextResponse.json({ error: "Could not start passkey login" }, { status: 500 });
  }
}
