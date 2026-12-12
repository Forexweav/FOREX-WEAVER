import Link from "next/link";
import { Shell } from "@/components/Shell";
import { ActionForm, Field } from "@/components/ActionForm";
import { changePasswordAction, deleteAccountAction } from "@/app/actions";
import { requireUser } from "@/lib/guard";

export const dynamic = "force-dynamic";
export const metadata = { title: "Settings" };

export default async function Settings() {
  const user = await requireUser();
  return (
    <Shell user={user}>
      <h1 className="mb-4 text-2xl font-bold">Account settings</h1>
      <div className="grid gap-4 lg:grid-cols-2">
        <section className="card">
          <h2 className="mb-3 text-lg font-semibold">Account</h2>
          <dl className="space-y-1 text-sm">
            <div><dt className="inline font-medium">Email: </dt><dd className="inline">{user.email} {user.emailVerifiedAt ? "(verified)" : "(not verified)"}</dd></div>
            <div><dt className="inline font-medium">Role: </dt><dd className="inline capitalize">{user.role}</dd></div>
          </dl>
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
