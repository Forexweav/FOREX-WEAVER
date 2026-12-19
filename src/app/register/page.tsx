import Link from "next/link";
import { Shell } from "@/components/Shell";
import { ActionForm, Field } from "@/components/ActionForm";
import { registerAction } from "@/app/actions";

export const metadata = { title: "Create account" };

export default async function Register({ searchParams }: { searchParams: Promise<{ ref?: string }> }) {
  const { ref } = await searchParams;
  return (
    <Shell>
      <div className="mx-auto max-w-md">
        <h1 className="mb-1 text-2xl font-bold">Create your account</h1>
        <p className="mb-4 text-slate-700 dark:text-slate-300">Free DEMO access for everyone. No payment required.</p>
        <div className="card">
          <ActionForm action={registerAction} submit="Create account">
            <Field label="Username" name="username" autoComplete="username" maxLength={32} hint="3–32 letters, numbers, dot, dash or underscore" />
            <Field label="Email" name="email" type="email" autoComplete="email" />
            <Field label="Password" name="password" type="password" autoComplete="new-password" hint="At least 10 characters" />
            <input type="hidden" name="ref" value={ref ?? ""} />
            <p className="text-xs text-slate-600 dark:text-slate-400">By creating an account you accept that trading involves risk of loss.</p>
          </ActionForm>
        </div>
        <p className="mt-4 text-center text-sm">Already registered? <Link className="underline" href="/login">Log in</Link></p>
      </div>
    </Shell>
  );
}
