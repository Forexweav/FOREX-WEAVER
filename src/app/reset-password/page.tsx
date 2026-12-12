import { Shell } from "@/components/Shell";
import { ActionForm, Field } from "@/components/ActionForm";
import { resetPasswordAction } from "@/app/actions";

export const metadata = { title: "Choose a new password", robots: { index: false } };

export default async function Reset({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  const { token } = await searchParams;
  return (
    <Shell>
      <div className="mx-auto max-w-md">
        <h1 className="mb-4 text-2xl font-bold">Choose a new password</h1>
        <div className="card">
          <ActionForm action={resetPasswordAction} submit="Update password">
            <input type="hidden" name="token" value={token ?? ""} />
            <Field label="New password" name="password" type="password" autoComplete="new-password" hint="At least 10 characters" />
          </ActionForm>
        </div>
      </div>
    </Shell>
  );
}
