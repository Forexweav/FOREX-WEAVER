import { Shell } from "@/components/Shell";
import { ActionForm, Field, TextArea } from "@/components/ActionForm";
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
  return (
    <Shell user={user}>
      <h1 className="mb-4 text-2xl font-bold">Your profile</h1>
      <div className="card max-w-xl">
        <div className="mb-4 flex items-center gap-4">
          {p?.avatarPath ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={`/api/avatar/${user.accountId}?v=${p.updatedAt.getTime()}`} alt="Your profile picture" width={72} height={72} className="h-18 w-18 rounded-full object-cover" style={{ width: 72, height: 72 }} />
          ) : (
            <div aria-hidden className="flex h-[72px] w-[72px] items-center justify-center rounded-full bg-weaver-600 text-2xl font-bold text-white">{user.username[0].toUpperCase()}</div>
          )}
          <div><p className="font-semibold">@{user.username}</p><p className="font-mono text-sm text-slate-600 dark:text-slate-400">{user.accountId}</p></div>
        </div>
        <ActionForm action={updateProfileAction} submit="Save profile" encType="multipart/form-data">
          <Field label="Display name" name="displayName" required={false} defaultValue={p?.displayName ?? ""} maxLength={60} />
          <TextArea label="About you" name="bio" maxLength={500} defaultValue={p?.bio ?? ""} />
          <Field label="Country code (e.g. UG)" name="country" required={false} defaultValue={p?.country ?? ""} maxLength={2} />
          <div>
            <label htmlFor="avatar" className="label">Profile picture</label>
            <input id="avatar" name="avatar" type="file" accept="image/png,image/jpeg,image/webp" className="input" />
            <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">PNG, JPEG or WebP, up to 2 MB.</p>
          </div>
        </ActionForm>
      </div>
    </Shell>
  );
}
