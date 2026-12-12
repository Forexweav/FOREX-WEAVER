import Link from "next/link";
import { Shell } from "@/components/Shell";
import { ActionForm, Field } from "@/components/ActionForm";
import { loginAction } from "@/app/actions";

export const metadata = { title: "Log in" };

export default async function Login({ searchParams }: { searchParams: Promise<{ reset?: string; changed?: string }> }) {
  const sp = await searchParams;
  return (
    <Shell>
      <div className="mx-auto max-w-md">
        <h1 className="mb-4 text-2xl font-bold">Log in</h1>
        {(sp.reset || sp.changed) && <p role="status" className="mb-4 rounded-lg bg-green-50 p-3 text-sm text-green-800 dark:bg-green-950 dark:text-green-200">Password updated. Please log in with your new password.</p>}
        <div className="card">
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
