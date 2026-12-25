"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getDb } from "@/db";
import {
  AuthError, destroySession, login, registerUser, requestPasswordReset, resetPassword, verifyEmail,
} from "@/lib/auth-service";
import { changePassword, deleteAccount, setAvatar, updateProfile } from "@/lib/account-service";
import { appUrl, sendEmail } from "@/lib/email";
import { clearSessionCookie, clientContext, getCurrentUser, getSessionToken, setSessionCookie } from "@/lib/session";
import { saveImage, UploadError } from "@/lib/uploads";
import { createSession } from "@/lib/auth-service";
import { TERMS_VERSION } from "@/lib/terms-version";

export type FormState = { error?: string; ok?: string; fieldErrors?: Record<string, string[] | undefined>; values?: Record<string, string> } | null;

const str = (f: FormData, k: string) => String(f.get(k) ?? "");

const SECRET_FIELDS = new Set(["password", "current", "next", "confirm", "token", "invite"]);

/** Non-secret submitted values, handed back so the form keeps what the user typed after an error. */
function keep(f: FormData): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [k, v] of f.entries()) if (typeof v === "string" && !SECRET_FIELDS.has(k)) out[k] = v;
  return out;
}

function fail(e: unknown, f: FormData): FormState {
  const values = keep(f);
  if (e instanceof AuthError) {
    const fe = (e.details as { fieldErrors?: Record<string, string[]> } | undefined)?.fieldErrors;
    return { error: e.message, fieldErrors: fe, values };
  }
  if (e instanceof UploadError) return { error: e.message, values };
  console.error(e);
  return { error: "Something went wrong. Please try again.", values };
}

async function sendVerification(email: string, token: string) {
  await sendEmail(email, "Verify your Forex Weaver email", `Confirm your email:\n${appUrl()}/verify-email?token=${token}\n\nThis link expires in 24 hours.`);
}

async function doRegister(f: FormData, developerInviteCode?: string): Promise<FormState> {
  if (str(f, "termsAccepted") !== "yes") return { error: "Please read and accept the Terms and Conditions before creating your account.", values: keep(f) };
  const db = getDb();
  const ctx = await clientContext();
  try {
    const { user, verifyToken } = await registerUser(
      db,
      { username: str(f, "username"), email: str(f, "email"), password: str(f, "password"), ref: str(f, "ref") || undefined },
      { ip: ctx.ip, developerInviteCode, termsAccepted: true, termsVersion: TERMS_VERSION, termsSource: developerInviteCode ? "developer_invite" : "public_signup" },
    );
    await sendVerification(user.email, verifyToken).catch(console.error);
    const s = await createSession(db, user.id, ctx);
    await setSessionCookie(s.token, s.expiresAt);
  } catch (e) {
    return fail(e, f);
  }
  redirect("/dashboard");
}

export async function registerAction(_: FormState, f: FormData) {
  return doRegister(f);
}
export async function registerDeveloperAction(_: FormState, f: FormData) {
  return doRegister(f, str(f, "invite"));
}

export async function loginAction(_: FormState, f: FormData): Promise<FormState> {
  try {
    const ctx = await clientContext();
    const { session } = await login(getDb(), { identifier: str(f, "identifier"), password: str(f, "password") }, ctx);
    await setSessionCookie(session.token, session.expiresAt);
  } catch (e) {
    return fail(e, f);
  }
  redirect("/dashboard");
}

export async function logoutAction() {
  await destroySession(getDb(), await getSessionToken());
  await clearSessionCookie();
  redirect("/login");
}

export async function forgotPasswordAction(_: FormState, f: FormData): Promise<FormState> {
  const ctx = await clientContext();
  try {
    const r = await requestPasswordReset(getDb(), str(f, "email"), ctx);
    if (r) await sendEmail(r.user.email, "Reset your Forex Weaver password", `Reset your password:\n${appUrl()}/reset-password?token=${r.token}\n\nThis link expires in 1 hour. If you didn't ask for this, ignore this email.`);
  } catch (e) {
    console.error(e);
  }
  // Same response whether or not the email exists.
  return { ok: "If that email is registered, a reset link is on its way." };
}

export async function resetPasswordAction(_: FormState, f: FormData): Promise<FormState> {
  try {
    await resetPassword(getDb(), str(f, "token"), str(f, "password"));
  } catch (e) {
    return fail(e, f);
  }
  redirect("/login?reset=1");
}

export async function verifyEmailAction(token: string): Promise<boolean> {
  try {
    await verifyEmail(getDb(), token);
    return true;
  } catch {
    return false;
  }
}

export async function resendVerificationAction(_: FormState, __: FormData): Promise<FormState> {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (user.emailVerifiedAt) return { ok: "Your email is already verified." };
  const { rateLimit, issueEmailToken } = await import("@/lib/auth-service");
  const db = getDb();
  if (!(await rateLimit(db, `resend:${user.id}`, 3, 3600))) return { error: "Please wait before requesting another email." };
  await sendVerification(user.email, await issueEmailToken(db, user.id, "verify_email", 60 * 24));
  return { ok: "Verification email sent." };
}

export async function updateProfileAction(_: FormState, f: FormData): Promise<FormState> {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  try {
    await updateProfile(getDb(), user.id, {
      displayName: str(f, "displayName") || undefined,
      bio: str(f, "bio") || undefined,
      country: str(f, "country") || undefined,
    });
    // The profile picker offers both gallery and camera inputs; use whichever contains a selected file.
    const file = f.getAll("avatar").find((value): value is File => value instanceof File && value.size > 0);
    if (file) await setAvatar(getDb(), user.id, await saveImage(Buffer.from(await file.arrayBuffer()), "avatars"));
    revalidatePath("/profile");
    return { ok: "Profile saved." };
  } catch (e) {
    return fail(e, f);
  }
}

export async function changePasswordAction(_: FormState, f: FormData): Promise<FormState> {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  try {
    await changePassword(getDb(), user.id, str(f, "current"), str(f, "next"));
  } catch (e) {
    return fail(e, f);
  }
  await clearSessionCookie();
  redirect("/login?changed=1");
}

export async function deleteAccountAction(_: FormState, f: FormData): Promise<FormState> {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (str(f, "confirm") !== "DELETE") return { error: "Type DELETE to confirm.", values: keep(f) };
  try {
    await deleteAccount(getDb(), user.id, str(f, "password"));
  } catch (e) {
    return fail(e, f);
  }
  await clearSessionCookie();
  redirect("/?deleted=1");
}
