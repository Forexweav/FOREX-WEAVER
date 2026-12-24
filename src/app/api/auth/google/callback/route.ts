import { and, eq } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/db";
import { authAccounts, users } from "@/db/schema";
import { safeEqual } from "@/lib/crypto";
import { createSession } from "@/lib/auth-service";
import { clientContext, getCurrentUser, hasGoogleLinkReauth } from "@/lib/session";
import { appUrl } from "@/lib/email";

export const runtime = "nodejs";

type GoogleProfile = {
  sub?: string;
  email?: string;
  email_verified?: boolean;
};

function back(request: NextRequest, query: string) {
  const response = NextResponse.redirect(new URL(query, request.url));
  response.headers.set("Cache-Control", "no-store");
  response.headers.set("Referrer-Policy", "no-referrer");
  response.cookies.set("fw_google_state", "", { path: "/api/auth/google", maxAge: 0 });
  response.cookies.set("fw_google_intent", "", { path: "/api/auth/google", maxAge: 0 });
  response.cookies.set("fw_google_verifier", "", { path: "/api/auth/google", maxAge: 0 });
  return response;
}

export async function GET(request: NextRequest) {
  const state = request.nextUrl.searchParams.get("state") ?? "";
  const expectedState = request.cookies.get("fw_google_state")?.value ?? "";
  const intent = request.cookies.get("fw_google_intent")?.value;
  const codeVerifier = request.cookies.get("fw_google_verifier")?.value;
  const code = request.nextUrl.searchParams.get("code");
  if (intent !== "login" && intent !== "link") {
    return back(request, "/login?google=invalid_request");
  }
  if (!state || !expectedState || !safeEqual(state, expectedState) || !code || !codeVerifier) {
    return back(request, "/login?google=invalid_request");
  }

  const clientId = process.env.GOOGLE_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
  if (!clientId || !clientSecret) return back(request, "/login?google=not_configured");

  const redirectUri = `${appUrl()}/api/auth/google/callback`;
  try {
    const tokenResponse = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "content-type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        code,
        client_id: clientId,
        client_secret: clientSecret,
        redirect_uri: redirectUri,
        grant_type: "authorization_code",
        code_verifier: codeVerifier,
      }),
      cache: "no-store",
    });
    if (!tokenResponse.ok) return back(request, "/login?google=verification_failed");
    const tokenData = (await tokenResponse.json()) as { access_token?: string; token_type?: string };
    if (!tokenData.access_token || tokenData.token_type?.toLowerCase() !== "bearer") {
      return back(request, "/login?google=verification_failed");
    }

    const profileResponse = await fetch("https://www.googleapis.com/oauth2/v3/userinfo", {
      headers: { authorization: `Bearer ${tokenData.access_token}` },
      cache: "no-store",
    });
    if (!profileResponse.ok) return back(request, "/login?google=verification_failed");
    const profile = (await profileResponse.json()) as GoogleProfile;
    if (!profile.sub || !profile.email || profile.email_verified !== true) {
      return back(request, "/login?google=email_unverified");
    }

    const db = getDb();
    if (intent === "link") {
      const current = await getCurrentUser();
      if (!current) return back(request, "/login?google=sign_in_first");
      if (!(await hasGoogleLinkReauth(current.id))) return back(request, "/settings?google=reauth_required");
      const [existing] = await db
        .select({ userId: authAccounts.userId })
        .from(authAccounts)
        .where(and(eq(authAccounts.provider, "google"), eq(authAccounts.providerAccountId, profile.sub)))
        .limit(1);
      if (existing && existing.userId !== current.id) return back(request, "/settings?google=already_linked");
      if (!existing) {
        await db.insert(authAccounts).values({
          userId: current.id,
          provider: "google",
          providerAccountId: profile.sub,
          emailAtLink: profile.email.toLowerCase(),
        });
      }
      const response = back(request, "/settings?google=linked");
      response.cookies.set("fw_google_state", "", { path: "/api/auth/google", maxAge: 0 });
      response.cookies.set("fw_google_intent", "", { path: "/api/auth/google", maxAge: 0 });
      response.cookies.set("fw_google_verifier", "", { path: "/api/auth/google", maxAge: 0 });
      response.cookies.set("fw_google_reauth", "", { path: "/", maxAge: 0 });
      return response;
    }

    const [identity] = await db
      .select({ user: users })
      .from(authAccounts)
      .innerJoin(users, eq(users.id, authAccounts.userId))
      .where(and(eq(authAccounts.provider, "google"), eq(authAccounts.providerAccountId, profile.sub)))
      .limit(1);
    if (!identity?.user || identity.user.status !== "active") {
      const [emailOwner] = await db.select({ id: users.id }).from(users).where(eq(users.emailLower, profile.email.toLowerCase())).limit(1);
      return back(request, emailOwner ? "/login?google=link_required" : "/register?google=signup_with_password_first");
    }

    const ctx = await clientContext();
    const session = await createSession(db, identity.user.id, ctx);
    const response = back(request, "/dashboard");
    response.cookies.set("fw_google_state", "", { path: "/api/auth/google", maxAge: 0 });
    response.cookies.set("fw_google_intent", "", { path: "/api/auth/google", maxAge: 0 });
    response.cookies.set("fw_google_verifier", "", { path: "/api/auth/google", maxAge: 0 });
    response.cookies.set("fw_session", session.token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      expires: session.expiresAt,
      maxAge: 30 * 86400,
    });
    return response;
  } catch (error) {
    console.error("Google OAuth callback failed", error);
    return back(request, "/login?google=verification_failed");
  }
}
