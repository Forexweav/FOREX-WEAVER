import Link from "next/link";
import { Shell } from "@/components/Shell";
import { ActionForm, Field } from "@/components/ActionForm";
import { changePasswordAction, deleteAccountAction, reauthenticateGoogleLinkAction, reauthenticatePasskeyAction } from "@/app/actions";
import { requireUser } from "@/lib/guard";
import { GoogleAuthButton } from "@/components/GoogleAuthButton";
import { getDb } from "@/db";
import { authAccounts } from "@/db/schema";
import { and, eq } from "drizzle-orm";
import { hasGoogleLinkReauth, hasPasskeyReauth } from "@/lib/session";
import { PasskeyManager } from "@/components/PasskeyManager";

export const dynamic = "force-dynamic";
export const metadata = { title: "Settings" };

export default async function Settings({ searchParams }: { searchParams: Promise<{ google?: string }> }) {
  const user = await requireUser();
  const sp = await searchParams;
  const [googleAccount] = await getDb().select({ email: authAccounts.emailAtLink }).from(authAccounts).where(and(eq(authAccounts.userId, user.id), eq(authAccounts.provider, "google"))).limit(1);
  const googleLinkReauthenticated = await hasGoogleLinkReauth(user.id);
  const passkeyReauthenticated = await hasPasskeyReauth(user.id);
  const googleMessages: Record<string, string> = {
    linked: "Google account connected successfully.",
    already_linked: "That Google account is already connected to another Forex Weaver account.",
    reauth_required: "Please verify your password before connecting Google.",
  };
  return (
    <Shell user={user}>
      <h1 className="mb-4 text-2xl font-bold">Account settings</h1>
      {sp.google && googleMessages[sp.google] && <p role="status" className="mb-4 rounded-lg bg-green-50 p-3 text-sm text-green-800 dark:bg-green-950 dark:text-green-200">{googleMessages[sp.google]}</p>}
      <div className="grid gap-4 lg:grid-cols-2">
        <section className="card">
          <h2 className="mb-3 text-lg font-semibold">Account</h2>
          <dl className="space-y-1 text-sm">
            <div><dt className="inline font-medium">Email: </dt><dd className="inline">{user.email} {user.emailVerifiedAt ? "(verified)" : "(not verified)"}</dd></div>
            <div><dt className="inline font-medium">Role: </dt><dd className="inline capitalize">{user.role}</dd></div>
          </dl>
        </section>
        <section className="card">
          <h2 className="mb-3 text-lg font-semibold">Google sign-in</h2>
          <p className="mb-3 text-sm">Connect Google to sign in without entering your password. You must be signed in to link it; matching email addresses are never linked automatically.</p>
          {googleAccount ? <p className="mb-3 text-sm text-green-700 dark:text-green-300">Connected: {googleAccount.email ?? "Google account"}</p> : googleLinkReauthenticated ? <GoogleAuthButton intent="link" /> : <ActionForm action={reauthenticateGoogleLinkAction} submit="Verify password to connect Google"><Field label="Current password" name="password" type="password" autoComplete="current-password" /></ActionForm>}
        </section>
        <section className="card">
          <h2 className="mb-3 text-lg font-semibold">Fingerprint and passkey sign-in</h2>
          <PasskeyManager enabled={passkeyReauthenticated} />
          {!passkeyReauthenticated && (
            <div className="mt-4 border-t border-slate-200 pt-4 dark:border-slate-700">
              <ActionForm action={reauthenticatePasskeyAction} submit="Verify password to manage passkeys">
                <Field label="Current password" name="password" type="password" autoComplete="current-password" />
              </ActionForm>
            </div>
          )}
        </section>
        <section className="card">
          <h2 className="mb-3 text-lg font-semibold">Change password</h2>
          <ActionForm action={changePasswordAction} submit="Change password">
            <Field label="Current password" name="current" type="password" autoComplete="current-password" />
            <Field label="New password" name="next" type="password" autoComplete="new-password" hint="At least 10 characters. You will be signed out everywhere." />
          </ActionForm>
        </section>
        <section className="card">
          <h2 className="mb-2 text-lg font-semibold">Your data</h2>
          <p className="mb-3 text-sm">Download a copy of your account data. Passwords and broker credentials are never included.</p>
          <Link href="/api/me/export" prefetch={false} className="btn-secondary" download>Download my data (JSON)</Link>
        </section>
        <section className="card border-red-300 dark:border-red-800">
          <h2 className="mb-2 text-lg font-semibold text-red-800 dark:text-red-300">Delete account</h2>
          <p className="mb-3 text-sm">This permanently removes your profile and settings. Payment records, if any, are kept in anonymised form for accounting.</p>
          <ActionForm action={deleteAccountAction} submit="Delete my account" danger>
            <Field label="Password" name="password" type="password" autoComplete="current-password" />
            <Field label='Type DELETE to confirm' name="confirm" />
          </ActionForm>
        </section>
      </div>
    </Shell>
  );
}
