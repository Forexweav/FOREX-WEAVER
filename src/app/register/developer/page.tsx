import { notFound } from "next/navigation";
import { Shell } from "@/components/Shell";
import { ActionForm, Field } from "@/components/ActionForm";
import { registerDeveloperAction } from "@/app/actions";
import Link from "next/link";
import { TermsContent } from "@/components/TermsContent";

export const metadata = { title: "Developer registration", robots: { index: false, follow: false } };

/** Private link: /register/developer?invite=CODE . Without an invite parameter the page does not exist. */
export default async function DeveloperRegister({ searchParams }: { searchParams: Promise<{ invite?: string }> }) {
  const { invite } = await searchParams;
  if (!invite) notFound();
  return (
    <Shell>
      <div className="mx-auto max-w-md">
        <h1 className="mb-4 text-2xl font-bold">Developer account</h1>
        <div className="card mb-4">
          <h2 className="mb-3 text-lg font-semibold">Please read before accepting this invitation</h2>
          <TermsContent />
        </div>
        <div className="card">
          <ActionForm action={registerDeveloperAction} submit="Create developer account">
            <input type="hidden" name="invite" value={invite} />
            <Field label="Username" name="username" autoComplete="username" maxLength={32} />
            <Field label="Email address (must match the invitation, if assigned)" name="email" type="email" autoComplete="email" />
            <Field label="Password" name="password" type="password" autoComplete="new-password" hint="At least 10 characters" />
            <label className="flex items-start gap-3 pt-2 text-sm text-slate-700 dark:text-slate-300"><input className="mt-1" type="checkbox" name="termsAccepted" value="yes" required /><span>I have read and agree to the <Link className="underline" href="/terms" target="_blank" rel="noreferrer">Terms and Conditions</Link>.</span></label>

          </ActionForm>
        </div>
      </div>
    </Shell>
  );
}
