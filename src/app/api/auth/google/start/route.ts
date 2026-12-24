import { createHash } from "node:crypto";
import { randomToken } from "@/lib/crypto";
import { getCurrentUser, hasGoogleLinkReauth } from "@/lib/session";
import { appUrl } from "@/lib/email";
import { NextRequest, NextResponse } from "next/server";

export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  const clientId = process.env.GOOGLE_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
  if (!clientId || !clientSecret) {
    return NextResponse.redirect(new URL("/login?google=not_configured", request.url));
  }

  const intent = request.nextUrl.searchParams.get("intent") === "link" ? "link" : "login";
  if (intent === "link") {
    const user = await getCurrentUser();
    if (!user) return NextResponse.redirect(new URL("/login?google=sign_in_first", request.url));
    if (!(await hasGoogleLinkReauth(user.id))) return NextResponse.redirect(new URL("/settings?google=reauth_required", request.url));
  }

  const state = randomToken(32);
  const codeVerifier = randomToken(48);
  const codeChallenge = createHash("sha256").update(codeVerifier).digest("base64url");
  const redirectUri = `${appUrl()}/api/auth/google/callback`;
  const target = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  target.search = new URLSearchParams({
    client_id: clientId,
    redirect_uri: redirectUri,
    response_type: "code",
    scope: "openid email profile",
    state,
    code_challenge: codeChallenge,
    code_challenge_method: "S256",
    prompt: "select_account",
  }).toString();

  const response = NextResponse.redirect(target);
  const cookieOptions = {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax" as const,
    path: "/api/auth/google",
    maxAge: 10 * 60,
  };
  response.cookies.set("fw_google_state", state, cookieOptions);
  response.cookies.set("fw_google_intent", intent, cookieOptions);
  response.cookies.set("fw_google_verifier", codeVerifier, cookieOptions);
  return response;
}
