import Link from "next/link";
import { Shell } from "@/components/Shell";
import { requireUser } from "@/lib/guard";

export const dynamic = "force-dynamic";

const CAPABILITIES = [
  { key: "view_users", title: "User directory", description: "Read-only account directory. Private account details and owner controls remain restricted." },
  { key: "manage_feedback", title: "Feedback management", description: "Review and manage user feedback within the permission-scoped workspace." },
  { key: "publish_announcements", title: "Announcements", description: "Prepare and publish platform announcements when this permission is assigned." },
  { key: "view_platform_status", title: "Platform status", description: "View operational status without access to secrets, credentials or owner controls." },
] as const;

export default async function DeveloperWorkspacePage() {
  const user = await requireUser();
  if (user.role !== "developer") {
    return <Shell user={user}><section className="card"><h1 className="text-xl font-bold">Developer workspace</h1><p className="mt-2 text-sm text-slate-600 dark:text-slate-400">This workspace is reserved for authorized developer accounts.</p><Link href="/dashboard" className="btn-secondary mt-4 inline-flex">Return to dashboard</Link></section></Shell>;
  }
  const assigned = new Set(Array.isArray(user.permissions) ? user.permissions : []);
  return <Shell user={user}>
    <div className="mb-6">
      <p className="text-xs font-semibold uppercase tracking-[0.2em] text-blue-600 dark:text-blue-400">FOREX WEAVER · DEVELOPER ACCESS</p>
      <h1 className="mt-2 text-3xl font-bold">Developer workspace</h1>
      <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">Welcome, {user.username}. Your access is limited to the capabilities assigned by the owner.</p>
    </div>
    <section className="card mb-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div><h2 className="text-lg font-semibold">Your access</h2><p className="mt-1 text-sm text-slate-500">Only the permissions below are assigned to this account.</p></div>
        <span className="rounded-full border border-blue-200 px-3 py-1 text-xs font-semibold text-blue-700 dark:border-blue-900 dark:text-blue-300">{assigned.size} of {CAPABILITIES.length} enabled</span>
      </div>
      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        {CAPABILITIES.map((capability) => {
          const enabled = assigned.has(capability.key);
          return <article key={capability.key} className="rounded-xl border border-slate-200 p-4 dark:border-slate-700">
            <div className="flex items-center justify-between gap-2"><h3 className="font-semibold">{capability.title}</h3><span className={enabled ? "rounded-full bg-emerald-100 px-2 py-1 text-xs font-semibold text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300" : "rounded-full bg-slate-100 px-2 py-1 text-xs font-semibold text-slate-600 dark:bg-slate-800 dark:text-slate-300"}>{enabled ? "Assigned" : "Not assigned"}</span></div>
            <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">{capability.description}</p>\n            {enabled && capability.key === "view_users" && <Link href="/developer/users" className="mt-3 inline-flex text-sm font-semibold text-blue-600 underline dark:text-blue-400">Open restricted directory →</Link>}
          </article>;
        })}
      </div>
    </section>
    <section className="card border-amber-200 dark:border-amber-900">
      <h2 className="font-semibold">Access boundary</h2>
      <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">Developer access does not include the owner Admin Centre, billing and payout controls, account suspension, developer invitations, broker credentials, or trading controls. Permission-specific tools will be exposed only behind matching server-side checks.</p>
      <p className="mt-3 text-xs text-slate-500">If a permission is missing or incorrect, ask the owner to update your access.</p>
    </section>
  </Shell>;
}
