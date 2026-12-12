import { Shell } from "@/components/Shell";
import { ActionForm, Field } from "@/components/ActionForm";
import { forgotPasswordAction } from "@/app/actions";

export const metadata = { title: "Reset password" };

export default function Forgot() {
  return (
    <Shell>
      <div className="mx-auto max-w-md">
        <h1 className="mb-4 text-2xl font-bold">Reset your password</h1>
        <div className="card">
          <ActionForm action={forgotPasswordAction} submit="Send reset link">
            <Field label="Email" name="email" type="email" autoComplete="email" />
          </ActionForm>
        </div>
      </div>
    </Shell>
  );
}
