import { eq } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { generateRegistrationOptions, verifyRegistrationResponse, type RegistrationResponseJSON } from "@simplewebauthn/server";
import { getDb } from "@/db";
import { passkeys } from "@/db/schema";
import { getCurrentUser, hasPasskeyReauth, clientContext } from "@/lib/session";
import { rateLimit } from "@/lib/auth-service";
import { webAuthnConfig } from "@/lib/webauthn-config";
import { createWebAuthnChallenge, consumeWebAuthnChallenge, isValidWebAuthnChallenge } from "@/lib/webauthn-challenges";

export const runtime = "nodejs";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Sign in required" }, { status: 401 });
  if (!(await hasPasskeyReauth(user.id))) return NextResponse.json({ error: "Verify your password first" }, { status: 403 });
  try {
    const db = getDb();
    const context = await clientContext();
    if ((context.ip && !(await rateLimit(db, `passkey-register-options-ip:${context.ip}`, 20, 900))) ||
        !(await rateLimit(db, `passkey-register-options-user:${user.id}`, 10, 900))) {
      return NextResponse.json({ error: "Too many attempts. Please wait and try again." }, { status: 429 });
    }
    const config = webAuthnConfig();
    const existing = await db.select({ credentialId: passkeys.credentialId, transports: passkeys.transports })
      .from(passkeys).where(eq(passkeys.userId, user.id));
    const challenge = await createWebAuthnChallenge("registration", user.id);
    const options = await generateRegistrationOptions({
      rpName: config.rpName,
      rpID: config.rpId,
      userID: Buffer.from(user.id.replace(/-/g, ""), "hex"),
      userName: user.username,
      userDisplayName: user.username,
      challenge,
      attestationType: "none",
      excludeCredentials: existing.map((item) => ({
        id: item.credentialId,
        transports: item.transports as never,
      })),
      authenticatorSelection: {
        residentKey: "preferred",
        userVerification: "required",
      },
      supportedAlgorithmIDs: [-7, -257],
    });
    return NextResponse.json(options, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("Passkey registration options failed", error);
    return NextResponse.json({ error: "Could not start passkey setup" }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Sign in required" }, { status: 401 });
  if (!(await hasPasskeyReauth(user.id))) return NextResponse.json({ error: "Verify your password first" }, { status: 403 });
  try {
    const response = await request.json() as RegistrationResponseJSON;
    if (!response || typeof response.id !== "string" || typeof response.response?.clientDataJSON !== "string") {
      return NextResponse.json({ error: "Invalid passkey response" }, { status: 400 });
    }
    const db = getDb();
    const context = await clientContext();
    if ((context.ip && !(await rateLimit(db, `passkey-register-verify-ip:${context.ip}`, 20, 900))) ||
        !(await rateLimit(db, `passkey-register-verify-user:${user.id}`, 10, 900))) {
      return NextResponse.json({ error: "Too many attempts. Please wait and try again." }, { status: 429 });
    }
    const config = webAuthnConfig();
    const verification = await verifyRegistrationResponse({
      response,
      expectedChallenge: async (challenge) => isValidWebAuthnChallenge(db, Buffer.from(challenge, "base64url").toString("utf8"), "registration", user.id),
      expectedOrigin: config.origin,
      expectedRPID: config.rpId,
      requireUserVerification: true,
      supportedAlgorithmIDs: [-7, -257],
    });
    if (!verification.verified || !verification.registrationInfo) {
      return NextResponse.json({ error: "Passkey verification failed" }, { status: 400 });
    }
    const { credential, credentialDeviceType, credentialBackedUp } = verification.registrationInfo;
    const clientData = JSON.parse(Buffer.from(response.response.clientDataJSON, "base64url").toString("utf8")) as { challenge?: string };
    const consumed = await consumeWebAuthnChallenge(db, Buffer.from(clientData.challenge ?? "", "base64url").toString("utf8"), "registration", user.id);
    if (!consumed) return NextResponse.json({ error: "This passkey request expired or was already used" }, { status: 409 });
    await db.insert(passkeys).values({
      userId: user.id,
      credentialId: credential.id,
      publicKey: Buffer.from(credential.publicKey).toString("base64url"),
      counter: String(credential.counter),
      transports: credential.transports ?? [],
      deviceType: credentialDeviceType,
      backedUp: credentialBackedUp,
      name: "This device",
    });
    return NextResponse.json({ verified: true });
  } catch (error) {
    console.error("Passkey registration verification failed", error);
    return NextResponse.json({ error: "Passkey could not be verified. Please try again." }, { status: 400 });
  }
}
