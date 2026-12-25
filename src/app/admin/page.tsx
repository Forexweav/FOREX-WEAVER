import { count, desc, eq, isNotNull } from "drizzle-orm";
import Link from "next/link";
import { ActionForm, Field, TextArea } from "@/components/ActionForm";
import { publishAnnouncementAdminAction, updateFeedbackAdminAction, updatePlatformSettingAdminAction } from "@/app/admin/actions";
import { getDb, schema } from "@/db";
import { Shell } from "@/components/Shell";
import { DeveloperInviteForm } from "@/components/DeveloperInviteForm";
import { requireOwner } from "@/lib/guard";

export const dynamic = "force-dynamic";
export const metadata = { title: "Developer 1 Control Room" };

const dateLabel = (value: Date | null | undefined) =>
  value ? new Intl.DateTimeFormat("en", { dateStyle: "medium", timeStyle: "short" }).format(value) : "—";

export default async function AdminDashboard() {
  const owner = await requireOwner();
  const db = getDb();

  const [
    [usersTotal], [activeUsers], [suspendedUsers], [verifiedUsers],
    [developerUsers], [pendingFeedback], [activeKillSwitches],
    recentUsers, recentAudit, workers, heartbeats, feedbackItems, announcements, settings,
  ] = await Promise.all([
    db.select({ value: count() }).from(schema.users),
    db.select({ value: count() }).from(schema.users).where(eq(schema.users.status, "active")),
    db.select({ value: count() }).from(schema.users).where(eq(schema.users.status, "suspended")),
    db.select({ value: count() }).from(schema.users).where(isNotNull(schema.users.emailVerifiedAt)),
    db.select({ value: count() }).from(schema.users).where(eq(schema.users.role, "developer")),
    db.select({ value: count() }).from(schema.feedback).where(eq(schema.feedback.status, "pending")),
    db.select({ value: count() }).from(schema.killSwitches).where(eq(schema.killSwitches.active, true)),
    db.select({ id: schema.users.id, username: schema.users.username, accountId: schema.users.accountId, role: schema.users.role, status: schema.users.status, emailVerifiedAt: schema.users.emailVerifiedAt }).from(schema.users).orderBy(desc(schema.users.createdAt)).limit(12),
    db.select({ action: schema.auditLogs.action, targetType: schema.auditLogs.targetType, createdAt: schema.auditLogs.createdAt }).from(schema.auditLogs).orderBy(desc(schema.auditLogs.createdAt)).limit(10),
    db.select({ id: schema.workerHosts.id, name: schema.workerHosts.name, active: schema.workerHosts.active }).from(schema.workerHosts).orderBy(schema.workerHosts.name),
    db.select({ hostId: schema.workerHeartbeats.hostId, receivedAt: schema.workerHeartbeats.receivedAt }).from(schema.workerHeartbeats),
    db.select({ id: schema.feedback.id, username: schema.users.username, category: schema.feedback.category, rating: schema.feedback.rating, body: schema.feedback.body, status: schema.feedback.status, adminResponse: schema.feedback.adminResponse, createdAt: schema.feedback.createdAt }).from(schema.feedback).innerJoin(schema.users, eq(schema.feedback.userId, schema.users.id)).orderBy(desc(schema.feedback.createdAt)).limit(20),
    db.select({ id: schema.announcements.id, title: schema.announcements.title, body: schema.announcements.body, createdAt: schema.announcements.createdAt }).from(schema.announcements).orderBy(desc(schema.announcements.createdAt)).limit(10),
    db.select({ key: schema.platformSettings.key, value: schema.platformSettings.value }).from(schema.platformSettings),
  ]);

  const developerSlotRows = await db.select({
    slot: schema.developerSlots.slot,
    invitedEmail: schema.developerSlots.invitedEmail,
    inviteExpiresAt: schema.developerSlots.inviteExpiresAt,
    claimedByUserId: schema.developerSlots.claimedByUserId,
    claimedUsername: schema.users.username,
    claimedEmail: schema.users.email,
  }).from(schema.developerSlots)
    .leftJoin(schema.users, eq(schema.developerSlots.claimedByUserId, schema.users.id))
    .orderBy(schema.developerSlots.slot);

  const heartbeatByHost = new Map(heartbeats.map((h) => [h.hostId, h.receivedAt]));
  const fmt = (n: number) => n.toLocaleString("en");
  const metrics = [
    ["Total accounts", usersTotal.value],
    ["Active accounts", activeUsers.value],
    ["Suspended accounts", suspendedUsers.value],
    ["Developer accounts", developerUsers.value],
    ["Pending feedback", pendingFeedback.value],
    ["Active kill switches", activeKillSwitches.value],
  ] as const;

  return (
    <Shell user={owner}>
      <div className="mb-5">
        <p className="text-xs font-semibold uppercase tracking-widest text-emerald-600 dark:text-emerald-400">Restricted · Developer 1 only</p>
        <h1 className="mt-1 text-2xl font-bold">Platform administration</h1>
        <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">Owner tools for account oversight, feedback, announcements and support details. Payment, withdrawal and trading controls remain disabled.</p>
      </div>

      <section className="card mt-4 flex flex-wrap items-center justify-between gap-3"><div><h2 className="font-semibold">User management</h2><p className="text-sm text-slate-600 dark:text-slate-400">Search accounts, inspect details and manage safe access controls.</p></div><Link className="btn" href="/admin/users">Open user directory</Link></section>

      <section className="card mt-3 flex flex-wrap items-center justify-between gap-3"><div><h2 className="font-semibold">Platform operations</h2><p className="text-sm text-slate-600 dark:text-slate-400">Read-only monitoring for trading infrastructure, payments, withdrawals, referrals and community.</p></div><Link className="btn" href="/admin/operations">Open operations centre</Link></section>

      <section className="card mt-3 flex flex-wrap items-center justify-between gap-3"><div><h2 className="font-semibold">Risk &amp; safety</h2><p className="text-sm text-slate-600 dark:text-slate-400">Review loss limits, engine locks, worker telemetry and kill-switch scopes without changing controls.</p></div><Link className="btn" href="/admin/risk-safety">Open risk &amp; safety centre</Link></section>


      <section className="card mt-4 border-emerald-500/40 bg-gradient-to-br from-slate-950 to-slate-900 text-white shadow-xl">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div><p className="text-xs font-semibold uppercase tracking-[0.22em] text-emerald-300">Forex Weaver · Command Centre</p><h2 className="mt-1 text-xl font-bold">Developer 1 Control Room</h2><p className="mt-1 max-w-2xl text-sm text-slate-300">A restricted workspace for platform oversight, developer access and operational safety.</p></div>
          <span className="rounded-full border border-emerald-400/40 px-3 py-1 text-xs font-semibold text-emerald-200">DEVELOPER 1 · SUPER ADMIN</span>
        </div>
        <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
          <Link href="/admin/users" className="rounded-xl border border-white/15 bg-white/5 p-3 text-sm hover:bg-white/10">User directory <span className="block text-xs text-slate-400">Accounts &amp; access →</span></Link>
          <Link href="/admin/operations" className="rounded-xl border border-white/15 bg-white/5 p-3 text-sm hover:bg-white/10">Operations <span className="block text-xs text-slate-400">Platform status →</span></Link>
          <Link href="/admin/risk-safety" className="rounded-xl border border-white/15 bg-white/5 p-3 text-sm hover:bg-white/10">Risk &amp; safety <span className="block text-xs text-slate-400">Safety overview →</span></Link>
          <Link href="#platform-overview" className="rounded-xl border border-white/15 bg-white/5 p-3 text-sm hover:bg-white/10">Overview <span className="block text-xs text-slate-400">Platform totals →</span></Link>
          <Link href="#feedback" className="rounded-xl border border-white/15 bg-white/5 p-3 text-sm hover:bg-white/10">Feedback <span className="block text-xs text-slate-400">Review submissions →</span></Link>
          <Link href="#support-settings" className="rounded-xl border border-white/15 bg-white/5 p-3 text-sm hover:bg-white/10">Support settings <span className="block text-xs text-slate-400">Contact details →</span></Link>
          <Link href="#developer-slots" className="rounded-xl border border-white/15 bg-white/5 p-3 text-sm hover:bg-white/10">Developer access <span className="block text-xs text-slate-400">Manage team →</span></Link>
        </div>
      </section>

      <section id="developer-slots" className="card mt-4 scroll-mt-4">
        <div className="flex flex-wrap items-start justify-between gap-2"><div><p className="text-xs font-semibold uppercase tracking-widest text-emerald-600 dark:text-emerald-400">Restricted team access</p><h2 className="text-lg font-bold">Developer slots 1–5</h2><p className="mt-1 text-sm text-slate-600 dark:text-slate-400">Five permanent developer places in total. Developer 1 is the sole Super Admin; Developers 2–5 have restricted access. Each invitation is unique, slot-bound, expires after 7 days and can be used once.</p></div><span className="rounded-lg bg-slate-100 px-3 py-2 text-xs font-semibold dark:bg-slate-800">{developerSlotRows.filter((x) => x.claimedByUserId).length}/5 claimed</span></div>
        <div className="mt-4 grid gap-3 lg:grid-cols-2">
          {developerSlotRows.map((slot) => <article key={slot.slot} className="rounded-xl border border-slate-200 p-3 dark:border-slate-700">
            <div className="flex items-center justify-between gap-2"><h3 className="font-semibold">{slot.slot === 1 ? "Developer 1 · Super Admin" : `Developer ${slot.slot}`}</h3><span className={slot.claimedByUserId ? "rounded-full bg-emerald-100 px-2 py-1 text-xs font-semibold text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200" : "rounded-full bg-slate-100 px-2 py-1 text-xs font-semibold text-slate-700 dark:bg-slate-800 dark:text-slate-300"}>{slot.claimedByUserId ? "Claimed" : slot.inviteExpiresAt && slot.inviteExpiresAt > new Date() ? "Invite active" : "Available"}</span></div>
            {slot.claimedByUserId ? <p className="mt-2 text-sm">{slot.claimedUsername} <span className="text-slate-500">· {slot.claimedEmail}</span></p> : <div className="mt-3">
              <DeveloperInviteForm slot={slot.slot} defaultEmail={slot.invitedEmail} />
            </div>}
            {slot.claimedByUserId ? <p className="mt-2 text-xs text-slate-500">Use user management to review this developer's permissions.</p> : slot.inviteExpiresAt ? <p className="mt-2 text-xs text-slate-500">Previous link expires: {dateLabel(slot.inviteExpiresAt)}. Generating a new link invalidates the old one.</p> : <p className="mt-2 text-xs text-slate-500">No active invitation.</p>}
          </article>)}
        </div>
        <p className="mt-3 text-xs text-slate-500">Invitation tokens are stored as hashes and shown only when generated. Developer permissions never grant owner-admin access. Public DEMO access remains free.</p>
      </section>

      <section id="platform-overview" aria-label="Platform overview" className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {metrics.map(([label, value]) => (
          <article className="card" key={label}>
            <p className="text-xs font-medium text-slate-600 dark:text-slate-400">{label}</p>
            <p className="mt-2 text-2xl font-bold tabular-nums">{fmt(value)}</p>
          </article>
        ))}
      </section>

      <section className="card mt-4">
        <h2 className="text-lg font-semibold">Account verification</h2>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">{fmt(verifiedUsers.value)} accounts have a verified email address.</p>
      </section>

      <section className="card mt-4">
        <h2 className="mb-3 text-lg font-semibold">Recent accounts</h2>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[560px] text-left text-sm">
            <thead><tr className="border-b border-slate-200 text-xs text-slate-500 dark:border-slate-700"><th className="py-2 pr-3">Account</th><th className="py-2 pr-3">Role</th><th className="py-2 pr-3">Status</th><th className="py-2">Email verified</th></tr></thead>
            <tbody>{recentUsers.map((u) => <tr key={u.id} className="border-b border-slate-100 last:border-0 dark:border-slate-800"><td className="py-3 pr-3"><span className="block font-medium">{u.username}</span><span className="font-mono text-xs text-slate-500">{u.accountId}</span></td><td className="py-3 pr-3 capitalize">{u.role}</td><td className="py-3 pr-3 capitalize">{u.status}</td><td className="py-3">{u.emailVerifiedAt ? "Yes" : "No"}</td></tr>)}</tbody>
          </table>
        </div>
      </section>

      <section className="card mt-4">
        <h2 className="mb-3 text-lg font-semibold">Worker host monitoring</h2>
        {workers.length ? <div className="space-y-3">{workers.map((host) => {
          const heartbeat = heartbeatByHost.get(host.id);
          return <div key={host.id} className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3 last:border-0 last:pb-0 dark:border-slate-800"><div><p className="font-medium">{host.name}</p><p className="text-xs text-slate-500">Last heartbeat recorded: {dateLabel(heartbeat)}</p></div><span className={host.active ? "rounded-full bg-slate-100 px-2 py-1 text-xs font-semibold text-slate-700 dark:bg-slate-800 dark:text-slate-300" : "rounded-full bg-amber-100 px-2 py-1 text-xs font-semibold text-amber-800 dark:bg-amber-950 dark:text-amber-300"}>{host.active ? (heartbeat ? "Enabled · heartbeat recorded" : "Enabled · unknown health") : "Disabled"}</span></div>;
        })}</div> : <p className="text-sm text-slate-600 dark:text-slate-400">No worker hosts have been registered.</p>}
        <p className="mt-3 text-xs text-slate-500">A recorded heartbeat timestamp is not a health guarantee; missing telemetry is shown as unknown.</p>
      </section>

      <section className="card mt-4">
        <h2 className="mb-3 text-lg font-semibold">Recent audit activity</h2>
        {recentAudit.length ? <ul className="space-y-2">{recentAudit.map((entry, i) => <li key={i} className="flex flex-wrap justify-between gap-2 border-b border-slate-100 pb-2 text-sm last:border-0 dark:border-slate-800"><span><span className="font-medium">{entry.action}</span>{entry.targetType ? <span className="text-slate-500"> · {entry.targetType}</span> : null}</span><time className="text-xs text-slate-500">{dateLabel(entry.createdAt)}</time></li>)}</ul> : <p className="text-sm text-slate-600 dark:text-slate-400">No audit events recorded yet.</p>}
      </section>


      <section id="feedback" className="card mt-4">
        <h2 className="mb-3 text-lg font-semibold">Feedback moderation</h2>
        {feedbackItems.length ? <div className="space-y-4">{feedbackItems.map((item) => <article key={item.id} className="rounded-xl border border-slate-200 p-3 dark:border-slate-700">
          <div className="flex flex-wrap items-center justify-between gap-2"><p className="font-semibold">{item.username} · {item.category.replaceAll("_", " ")}</p><span className="text-xs text-slate-500">{dateLabel(item.createdAt)}</span></div>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">Rating: {item.rating}/5</p>
          <p className="mt-2 whitespace-pre-wrap text-sm">{item.body}</p>
          <ActionForm action={updateFeedbackAdminAction} submit="Save feedback update">
            <input type="hidden" name="feedbackId" value={item.id} />
            <div><label htmlFor={`feedback-status-${item.id}`} className="label">Feedback status</label><select id={`feedback-status-${item.id}`} name="status" defaultValue={item.status} className="input"><option value="pending">Pending</option><option value="in_progress">In progress</option><option value="resolved">Resolved</option></select></div>
            <div><label htmlFor={`feedback-response-${item.id}`} className="label">Admin response (optional)</label><textarea id={`feedback-response-${item.id}`} name="adminResponse" defaultValue={item.adminResponse ?? ""} maxLength={5000} rows={3} className="input" /></div>
          </ActionForm>
        </article>)}</div> : <p className="text-sm text-slate-600 dark:text-slate-400">No feedback has been submitted.</p>}
      </section>

      <section className="card mt-4">
        <h2 className="mb-3 text-lg font-semibold">Publish an announcement</h2>
        <p className="mb-3 text-sm text-slate-600 dark:text-slate-400">Publishing creates an announcement record. It does not send email or WhatsApp messages.</p>
        <ActionForm action={publishAnnouncementAdminAction} submit="Publish announcement">
          <Field label="Announcement title" name="title" maxLength={160} />
          <TextArea label="Announcement message" name="body" maxLength={10000} rows={5} />
        </ActionForm>
        <h3 className="mb-2 mt-5 font-semibold">Recent announcements</h3>
        {announcements.length ? <ul className="space-y-3">{announcements.map((item) => <li key={item.id} className="border-b border-slate-100 pb-3 last:border-0 dark:border-slate-800"><p className="font-medium">{item.title}</p><p className="mt-1 whitespace-pre-wrap text-sm text-slate-600 dark:text-slate-400">{item.body}</p><p className="mt-1 text-xs text-slate-500">{dateLabel(item.createdAt)}</p></li>)}</ul> : <p className="text-sm text-slate-500">No announcements published yet.</p>}
      </section>

      <section id="support-settings" className="card mt-4">
        <h2 className="mb-2 text-lg font-semibold">Community and support settings</h2>
        <p className="mb-3 text-sm text-slate-600 dark:text-slate-400">Set real contact details when ready. Blank values remain unset; no links are invented.</p>
        {(["support_email", "whatsapp_group_url", "telegram_group_url"] as const).map((key) => {
          const current = settings.find((item) => item.key === key)?.value ?? "";
          const label = key === "support_email" ? "Support email" : key === "whatsapp_group_url" ? "WhatsApp group invite URL" : "Telegram group URL";
          return <div key={key} className="mb-4 last:mb-0"><ActionForm action={updatePlatformSettingAdminAction} submit="Save setting"><input type="hidden" name="key" value={key} /><div><label htmlFor={`setting-${key}`} className="label">{label}</label><input id={`setting-${key}`} name="value" type="text" defaultValue={current} maxLength={320} className="input" /></div></ActionForm></div>;
        })}
      </section>

      <section className="card mt-4 border-amber-300 dark:border-amber-800">
        <h2 className="text-lg font-semibold">Safety controls</h2>
        <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-slate-700 dark:text-slate-300">
          <li>Live trading and order placement remain disabled.</li>
          <li>Scalping remains disabled pending approved strategy rules.</li>
          <li>Payments, deposits and withdrawals are not actionable from this dashboard.</li>
          <li>Kill-switch state is displayed for monitoring; no switch can be changed here.</li>
        </ul>
      </section>
    </Shell>
  );
}
