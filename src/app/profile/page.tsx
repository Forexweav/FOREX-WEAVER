import { Shell } from "@/components/Shell";
import { ActionForm, Field, TextArea } from "@/components/ActionForm";
import { AvatarPicker } from "@/components/AvatarPicker";
import { updateProfileAction } from "@/app/actions";
import { requireUser } from "@/lib/guard";
import { getAccount } from "@/lib/account-service";
import { getDb } from "@/db";

export const dynamic = "force-dynamic";
export const metadata = { title: "Profile" };

export default async function Profile() {
  const user = await requireUser();
  const acct = await getAccount(getDb(), user.id);
  const p = acct?.profile;
  const avatarSrc = p?.avatarPath ? `/api/avatar/${user.accountId}?v=${p.updatedAt.getTime()}` : null;

  return (
    <Shell user={user}>
      <h1 className="mb-4 text-2xl font-bold">Your profile</h1>
      <div className="card max-w-xl">
        <ActionForm action={updateProfileAction} submit="Save profile" encType="multipart/form-data">
          <AvatarPicker currentSrc={avatarSrc} username={user.username} />
          <Field label="Display name" name="displayName" required={false} defaultValue={p?.displayName ?? ""} maxLength={60} />
          <TextArea label="About you" name="bio" maxLength={500} defaultValue={p?.bio ?? ""} />
          <Field label="Country code (e.g. UG)" name="country" required={false} defaultValue={p?.country ?? ""} maxLength={2} />
        </ActionForm>
      </div>
    </Shell>
  );
}
