import { count, desc, eq, isNotNull } from "drizzle-orm";
import { getDb, schema } from "@/db";
import { Shell } from "@/components/Shell";
import { requireOwner } from "@/lib/guard";

export const dynamic = "force-dynamic";
export const metadata = { title: "Owner administration" };

const dateLabel = (value: Date | null | undefined) =>
  value ? new Intl.DateTimeFormat("en", { dateStyle: "medium", timeStyle: "short" }).format(value) : "—";

export default async function AdminDashboard() {
  const owner = await requireOwner();
  const db = getDb();

  const [
    [usersTotal], [activeUsers], [suspendedUsers], [verifiedUsers],
    [developerUsers], [pendingFeedback], [activeKillSwitches],
    recentUsers, recentAudit, workers, heartbeats,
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
  ]);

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
        <p className="text-xs font-semibold uppercase tracking-widest text-emerald-600 dark:text-emerald-400">Restricted · Owner only</p>
        <h1 className="mt-1 text-2xl font-bold">Platform administration</h1>
        <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">Read-only overview. Account, payment, withdrawal and trading controls are not enabled here.</p>
      </div>

      <section aria-label="Platform overview" className="grid grid-cols-2 gap-3 sm:grid-cols-3">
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
          const fresh = heartbeat && Date.now() - heartbeat.getTime() <= 120_000;
          return <div key={host.id} className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3 last:border-0 last:pb-0 dark:border-slate-800"><div><p className="font-medium">{host.name}</p><p className="text-xs text-slate-500">Last heartbeat: {dateLabel(heartbeat)}</p></div><span className={fresh && host.active ? "rounded-full bg-emerald-100 px-2 py-1 text-xs font-semibold text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300" : "rounded-full bg-amber-100 px-2 py-1 text-xs font-semibold text-amber-800 dark:bg-amber-950 dark:text-amber-300"}>{!host.active ? "Disabled" : fresh ? "Recent heartbeat" : "Unknown / stale"}</span></div>;
        })}</div> : <p className="text-sm text-slate-600 dark:text-slate-400">No worker hosts have been registered.</p>}
        <p className="mt-3 text-xs text-slate-500">Heartbeat freshness is informational only; a stale or missing heartbeat is never reported as healthy.</p>
      </section>

      <section className="card mt-4">
        <h2 className="mb-3 text-lg font-semibold">Recent audit activity</h2>
        {recentAudit.length ? <ul className="space-y-2">{recentAudit.map((entry, i) => <li key={i} className="flex flex-wrap justify-between gap-2 border-b border-slate-100 pb-2 text-sm last:border-0 dark:border-slate-800"><span><span className="font-medium">{entry.action}</span>{entry.targetType ? <span className="text-slate-500"> · {entry.targetType}</span> : null}</span><time className="text-xs text-slate-500">{dateLabel(entry.createdAt)}</time></li>)}</ul> : <p className="text-sm text-slate-600 dark:text-slate-400">No audit events recorded yet.</p>}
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
