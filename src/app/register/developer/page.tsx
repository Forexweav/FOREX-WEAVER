import { notFound } from "next/navigation";
import { Shell } from "@/components/Shell";
import { ActionForm, Field } from "@/components/ActionForm";
import { registerDeveloperAction } from "@/app/actions";

export const metadata = { title: "Developer registration", robots: { index: false, follow: false } };

/** Private link: /register/developer?invite=CODE . Without an invite parameter the page does not exist. */
export default async function DeveloperRegister({ searchParams }: { searchParams: Promise<{ invite?: string }> }) {
  const { invite } = await searchParams;
  if (!invite) notFound();
  return (
    <Shell>
      <div className="mx-auto max-w-md">
        <h1 className="mb-4 text-2xl font-bold">Developer account</h1>
        <div className="card">
          <ActionForm action={registerDeveloperAction} submit="Create developer account">
            <input type="hidden" name="invite" value={invite} />
            <Field label="Username" name="username" autoComplete="username" maxLength={32} />
            <Field label="Email address (must match the invitation, if assigned)" name="email" type="email" autoComplete="email" />
            <Field label="Password" name="password" type="password" autoComplete="new-password" hint="At least 10 characters" />
          </ActionForm>
        </div>
      </div>
    </Shell>
  );
}
