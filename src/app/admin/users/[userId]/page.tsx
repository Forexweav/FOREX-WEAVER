import Link from "next/link";
import { notFound } from "next/navigation";
import { desc, eq } from "drizzle-orm";
import { getDb, schema } from "@/db";
import { Shell } from "@/components/Shell";
import { ActionForm } from "@/components/ActionForm";
import { requireOwner } from "@/lib/guard";
import { updateDeveloperPermissionsAdminAction, updateUserStatusAdminAction } from "@/app/admin/user-actions";

export const dynamic = "force-dynamic";
const PERMISSIONS = [
  ["view_users", "View user directory"],
  ["manage_feedback", "Manage feedback"],
  ["publish_announcements", "Publish announcements"],
  ["view_platform_status", "View platform status"],
] as const;

export default async function AdminUserDetailPage({ params }: { params: Promise<{ userId: string }> }) {
  const owner = await requireOwner();
  const { userId } = await params;
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(userId)) notFound();
  const db = getDb();
  const [user] = await db.select({
    id: schema.users.id, accountId: schema.users.accountId, username: schema.users.username,
    email: schema.users.email, role: schema.users.role, status: schema.users.status,
    permissions: schema.users.permissions, emailVerifiedAt: schema.users.emailVerifiedAt,
    registeredViaDeveloperLink: schema.users.registeredViaDeveloperLink, createdAt: schema.users.createdAt,
    updatedAt: schema.users.updatedAt,
  }).from(schema.users).where(eq(schema.users.id, userId)).limit(1);
  if (!user) notFound();
  const [profile] = await db.select({ displayName: schema.profiles.displayName, country: schema.profiles.country, bio: schema.profiles.bio }).from(schema.profiles).where(eq(schema.profiles.userId, userId)).limit(1);
  const activity = await db.select({ action: schema.auditLogs.action, targetType: schema.auditLogs.targetType, createdAt: schema.auditLogs.createdAt }).from(schema.auditLogs).where(eq(schema.auditLogs.targetId, userId)).orderBy(desc(schema.auditLogs.createdAt)).limit(15);
  const isOwnerAccount = user.role === "owner";
  return <Shell user={owner}>
    <div className="mb-5"><Link href="/admin/users" className="text-sm underline">← All users</Link><p className="mt-2 text-xs font-semibold uppercase tracking-widest text-slate-500">Account details</p><h1 className="mt-1 text-2xl font-bold">{user.username}</h1><p className="font-mono text-sm text-slate-500">{user.accountId}</p></div>
    <section className="card">
      <h2 className="mb-3 text-lg font-semibold">Account information</h2>
      <dl className="grid gap-3 text-sm sm:grid-cols-2">
        <div><dt className="text-slate-500">Email</dt><dd className="break-all font-medium">{user.email}</dd></div>
        <div><dt className="text-slate-500">Role</dt><dd className="font-medium capitalize">{user.role}</dd></div>
        <div><dt className="text-slate-500">Status</dt><dd className="font-medium capitalize">{user.status.replaceAll("_", " ")}</dd></div>
        <div><dt className="text-slate-500">Email verification</dt><dd className="font-medium">{user.emailVerifiedAt ? "Verified" : "Not verified"}</dd></div>
        <div><dt className="text-slate-500">Registration method</dt><dd className="font-medium">{user.registeredViaDeveloperLink ? "Private developer invitation" : "Public registration"}</dd></div>
        <div><dt className="text-slate-500">Registered</dt><dd className="font-medium">{new Intl.DateTimeFormat("en", { dateStyle: "medium", timeStyle: "short" }).format(user.createdAt)}</dd></div>
        <div><dt className="text-slate-500">Last profile/account update</dt><dd className="font-medium">{new Intl.DateTimeFormat("en", { dateStyle: "medium", timeStyle: "short" }).format(user.updatedAt)}</dd></div>
        <div><dt className="text-slate-500">Display name</dt><dd className="font-medium">{profile?.displayName || "—"}</dd></div>
        <div><dt className="text-slate-500">Country</dt><dd className="font-medium">{profile?.country || "—"}</dd></div>
      </dl>
      {profile?.bio && <div className="mt-3 border-t border-slate-100 pt-3 dark:border-slate-800"><p className="text-xs text-slate-500">Bio</p><p className="mt-1 whitespace-pre-wrap text-sm">{profile.bio}</p></div>}
    </section>

    <section className="card mt-4">
      <h2 className="mb-3 text-lg font-semibold">Recent account activity</h2>
      {activity.length ? <ul className="space-y-3">{activity.map((item, index) => <li key={index} className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-2 text-sm last:border-0 dark:border-slate-800"><span><span className="font-medium">{item.action}</span>{item.targetType && <span className="text-slate-500"> · {item.targetType}</span>}</span><time className="text-xs text-slate-500">{new Intl.DateTimeFormat("en", { dateStyle: "medium", timeStyle: "short" }).format(item.createdAt)}</time></li>)}</ul> : <p className="text-sm text-slate-500">No account activity has been recorded.</p>}
    </section>

    {!isOwnerAccount && user.status !== "pending_deletion" && <section className="card mt-4">
      <h2 className="mb-2 text-lg font-semibold">Account access</h2>
      <p className="mb-3 text-sm text-slate-600 dark:text-slate-400">Suspending revokes all existing sessions. Reactivating does not restore old sessions; the user must sign in again.</p>
      {user.status === "active" ? <ActionForm action={updateUserStatusAdminAction} submit="Suspend account" danger><input type="hidden" name="userId" value={user.id}/><input type="hidden" name="status" value="suspended"/><div><label htmlFor="confirmation" className="label">Type SUSPEND to confirm</label><input id="confirmation" name="confirmation" className="input" autoComplete="off" required/></div></ActionForm> : <ActionForm action={updateUserStatusAdminAction} submit="Reactivate account"><input type="hidden" name="userId" value={user.id}/><input type="hidden" name="status" value="active"/></ActionForm>}
    </section>}

    {user.role === "developer" && <section className="card mt-4">
      <h2 className="mb-2 text-lg font-semibold">Developer permissions</h2>
      <p className="mb-3 text-sm text-slate-600 dark:text-slate-400">These permission flags are stored for future scoped features only. They do not grant access to the owner dashboard or bypass owner authorization.</p>
      <ActionForm action={updateDeveloperPermissionsAdminAction} submit="Save developer permissions">
        <input type="hidden" name="userId" value={user.id}/>
        <div className="space-y-3">{PERMISSIONS.map(([value, label]) => <label key={value} className="flex items-center gap-3 text-sm"><input type="checkbox" name="permissions" value={value} defaultChecked={user.permissions.includes(value)} className="size-4 rounded border-slate-300"/><span>{label}</span></label>)}</div>
      </ActionForm>
    </section>}
    {isOwnerAccount && <section className="card mt-4 border-amber-300 dark:border-amber-800"><p className="text-sm">This is an owner account. Suspension and developer permission changes are intentionally unavailable.</p></section>}
  </Shell>;
}
