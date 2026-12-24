import Link from "next/link";
import { Shell } from "@/components/Shell";
import { ActionForm, Field } from "@/components/ActionForm";
import { loginAction } from "@/app/actions";
import { GoogleAuthButton } from "@/components/GoogleAuthButton";
import { PasskeyLogin } from "@/components/PasskeyLogin";

export const metadata = { title: "Log in" };

export default async function Login({ searchParams }: { searchParams: Promise<{ reset?: string; changed?: string; google?: string }> }) {
  const sp = await searchParams;
  const googleMessages: Record<string, string> = {
    not_configured: "Google sign-in is not configured yet.",
    sign_in_first: "Please sign in before connecting a Google account.",
    invalid_request: "Google sign-in could not be verified. Please try again.",
    verification_failed: "Google sign-in failed. Please try again.",
    email_unverified: "Your Google email must be verified before continuing.",
    link_required: "This Google account is not linked yet. Sign in with your existing password, then connect Google in Account settings.",
    signup_with_password_first: "Create your Forex Weaver account first, then connect Google in Account settings.",
  };
  return (
    <Shell>
      <div className="mx-auto max-w-md">
        <h1 className="mb-4 text-2xl font-bold">Log in</h1>
        {(sp.reset || sp.changed) && <p role="status" className="mb-4 rounded-lg bg-green-50 p-3 text-sm text-green-800 dark:bg-green-950 dark:text-green-200">Password updated. Please log in with your new password.</p>}
        <div className="card">
          {sp.google && googleMessages[sp.google] && <p role="status" className="mb-3 rounded-lg bg-amber-50 p-3 text-sm text-amber-900 dark:bg-amber-950 dark:text-amber-100">{googleMessages[sp.google]}</p>}
          <div className="mb-4"><GoogleAuthButton /></div>\n          <PasskeyLogin />
          <div className="mb-4 text-center text-xs text-slate-500">OR USE YOUR EMAIL AND PASSWORD</div>
          <ActionForm action={loginAction} submit="Log in">
            <Field label="Username or email" name="identifier" autoComplete="username" />
            <Field label="Password" name="password" type="password" autoComplete="current-password" />
          </ActionForm>
        </div>
        <p className="mt-4 text-center text-sm"><Link className="underline" href="/forgot-password">Forgot password?</Link> · <Link className="underline" href="/register">Create account</Link></p>
      </div>
    </Shell>
  );
}
