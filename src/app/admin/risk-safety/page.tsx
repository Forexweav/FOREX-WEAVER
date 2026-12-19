import Link from "next/link";
import { desc, eq } from "drizzle-orm";
import { getDb, schema } from "@/db";
import { Shell } from "@/components/Shell";
import { requireOwner } from "@/lib/guard";

export const dynamic = "force-dynamic";

const dateLabel = (value: Date | null | undefined) =>
  value ? new Intl.DateTimeFormat("en", { dateStyle: "medium", timeStyle: "short" }).format(value) : "—";

function Metric({ label, value, note }: { label: string; value: number | string; note?: string }) {
  return <article className="card"><p className="text-xs font-medium text-slate-500">{label}</p><p className="mt-2 text-2xl font-bold tabular-nums">{typeof value === "number" ? value.toLocaleString("en") : value}</p>{note ? <p className="mt-1 text-xs text-slate-500">{note}</p> : null}</article>;
}

export default async function AdminRiskSafetyPage() {
  const owner = await requireOwner();
  const db = getDb();
  const [engineRows, switchRows, workerRows, recentEvents] = await Promise.all([
    db.select({ username: schema.users.username, engine: schema.engineSettings.engine, enabled: schema.engineSettings.enabled, dailyLossLimitMinor: schema.engineSettings.dailyLossLimitMinor, dailyProfitTargetMinor: schema.engineSettings.dailyProfitTargetMinor, pauseOnTarget: schema.engineSettings.pauseOnTarget, updatedAt: schema.engineSettings.updatedAt })
      .from(schema.engineSettings).innerJoin(schema.users, eq(schema.engineSettings.userId, schema.users.id)).orderBy(schema.users.username, schema.engineSettings.engine),
    db.select({ id: schema.killSwitches.id, scope: schema.killSwitches.scope, hostId: schema.killSwitches.hostId, userId: schema.killSwitches.userId, engine: schema.killSwitches.engine, reason: schema.killSwitches.reason, active: schema.killSwitches.active, createdAt: schema.killSwitches.createdAt, clearedAt: schema.killSwitches.clearedAt })
      .from(schema.killSwitches).orderBy(desc(schema.killSwitches.createdAt)).limit(100),
    db.select({ id: schema.workerHosts.id, name: schema.workerHosts.name, active: schema.workerHosts.active, lastSeenAt: schema.workerHosts.lastSeenAt, heartbeatAt: schema.workerHeartbeats.receivedAt })
      .from(schema.workerHosts).leftJoin(schema.workerHeartbeats, eq(schema.workerHeartbeats.hostId, schema.workerHosts.id)).orderBy(schema.workerHosts.name),
    db.select({ id: schema.tradingEvents.id, username: schema.users.username, hostId: schema.tradingEvents.hostId, kind: schema.tradingEvents.kind, message: schema.tradingEvents.message, createdAt: schema.tradingEvents.createdAt })
      .from(schema.tradingEvents).leftJoin(schema.users, eq(schema.tradingEvents.userId, schema.users.id)).orderBy(desc(schema.tradingEvents.createdAt)).limit(30),
  ]);

  const activeSwitches = switchRows.filter((item) => item.active);
  const activeByScope = ["global", "host", "user", "engine"].map((scope) => ({
    scope,
    count: activeSwitches.filter((item) => item.scope === scope).length,
  }));
  const enabledSettings = engineRows.filter((item) => item.enabled).length;
  const scalpingEnabled = engineRows.filter((item) => item.engine === "scalping" && item.enabled).length;

  return <Shell user={owner}>
    <div className="mb-5">
      <Link href="/admin" className="text-sm underline">← Admin dashboard</Link>
      <p className="mt-2 text-xs font-semibold uppercase tracking-widest text-emerald-600 dark:text-emerald-400">Restricted · Owner only · Read-only</p>
      <h1 className="mt-1 text-2xl font-bold">Risk &amp; safety control centre</h1>
      <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">Review configured risk limits, engine locks, worker telemetry and emergency-stop records. This centre cannot change any setting or activate a trading engine.</p>
    </div>

    <section className="mb-5">
      <h2 className="mb-3 text-lg font-semibold">Safety overview</h2>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Metric label="Engine settings enabled" value={enabledSettings} note="Stored configuration only"/>
        <Metric label="Scalping enabled settings" value={scalpingEnabled} note="Must remain zero under current approval"/>
        <Metric label="Active kill switches" value={activeSwitches.length}/>
        <Metric label="Registered worker hosts" value={workerRows.length}/>
      </div>
    </section>

    <section className="card mb-4">
      <h2 className="mb-2 text-lg font-semibold">Daily loss limits and engine settings</h2>
      <p className="mb-3 text-xs text-slate-500">Amounts are stored in minor units. The current schema does not attach a currency code to engine limits, so values are shown without assuming a currency. These are configured values, not a live daily P/L calculation.</p>
      {engineRows.length ? <div className="overflow-x-auto"><table className="w-full min-w-[760px] text-left text-sm"><thead><tr className="border-b text-xs text-slate-500"><th className="py-2 pr-3">User</th><th className="py-2 pr-3">Engine</th><th className="py-2 pr-3">Engine state</th><th className="py-2 pr-3">Daily loss limit</th><th className="py-2 pr-3">Profit target</th><th className="py-2 pr-3">Pause on target</th><th className="py-2">Updated</th></tr></thead><tbody>{engineRows.map((item, i) => <tr key={i} className="border-b last:border-0"><td className="py-2 pr-3">{item.username}</td><td className="py-2 pr-3 capitalize">{item.engine}</td><td className="py-2 pr-3">{item.enabled ? "Enabled in settings" : "Disabled"}</td><td className="py-2 pr-3 tabular-nums">{item.dailyLossLimitMinor.toLocaleString("en")} minor units</td><td className="py-2 pr-3 tabular-nums">{item.dailyProfitTargetMinor === null ? "Not set" : item.dailyProfitTargetMinor.toLocaleString("en") + " minor units"}</td><td className="py-2 pr-3">{item.pauseOnTarget ? "Yes" : "No"}</td><td className="py-2">{dateLabel(item.updatedAt)}</td></tr>)}</tbody></table></div> : <p className="text-sm text-slate-500">No per-user engine settings are recorded.</p>}
      <p className="mt-3 text-xs text-slate-500">Approved platform defaults remain Swing 1,000 minor units ($10), Scalping 500 ($5), and Combined 1,500 ($15) where USD-cent accounting is configured. Fundamental engine limits remain 500 ($5) where configured. The combined cap takes priority. No limits are edited here.</p>
    </section>

    <section className="mb-5">
      <h2 className="mb-3 text-lg font-semibold">Kill-switch scope summary</h2>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">{activeByScope.map((item) => <Metric key={item.scope} label={item.scope + " scope"} value={item.count} note="Active records"/>)}</div>
    </section>

    <section className="card mb-4">
      <h2 className="mb-2 text-lg font-semibold">Kill-switch register</h2>
      <p className="mb-3 text-xs text-slate-500">Records are displayed for audit visibility only. No activate, clear, edit or delete action is available.</p>
      {switchRows.length ? <div className="overflow-x-auto"><table className="w-full min-w-[680px] text-left text-sm"><thead><tr className="border-b text-xs text-slate-500"><th className="py-2 pr-3">Scope</th><th className="py-2 pr-3">Engine</th><th className="py-2 pr-3">Reason</th><th className="py-2 pr-3">State</th><th className="py-2 pr-3">Created</th><th className="py-2">Cleared</th></tr></thead><tbody>{switchRows.map((item) => <tr key={item.id} className="border-b last:border-0"><td className="py-2 pr-3 capitalize">{item.scope}</td><td className="py-2 pr-3 capitalize">{item.engine ?? "All"}</td><td className="py-2 pr-3">{item.reason}</td><td className="py-2 pr-3">{item.active ? "Active" : "Cleared / inactive"}</td><td className="py-2 pr-3">{dateLabel(item.createdAt)}</td><td className="py-2">{dateLabel(item.clearedAt)}</td></tr>)}</tbody></table></div> : <p className="text-sm text-slate-500">No kill-switch records found.</p>}
    </section>

    <section className="card mb-4">
      <h2 className="mb-3 text-lg font-semibold">Worker host telemetry</h2>
      {workerRows.length ? <div className="space-y-3">{workerRows.map((worker) => <article key={worker.id} className="border-b border-slate-100 pb-3 last:border-0 last:pb-0 dark:border-slate-800"><div className="flex flex-wrap items-center justify-between gap-2"><p className="font-medium">{worker.name}</p><span className="text-xs font-semibold">{worker.active ? "Host enabled" : "Host disabled"}</span></div><p className="mt-1 text-xs text-slate-500">Heartbeat record: {dateLabel(worker.heartbeatAt)} · Last seen field: {dateLabel(worker.lastSeenAt)}</p><p className="mt-1 text-xs text-slate-500">{worker.active && worker.heartbeatAt ? "Telemetry exists; worker health is not independently verified." : "Health status is unknown from available telemetry."}</p></article>)}</div> : <p className="text-sm text-slate-500">No worker hosts registered.</p>}
    </section>

    <section className="card mb-4">
      <h2 className="mb-3 text-lg font-semibold">Recent risk and worker events</h2>
      {recentEvents.length ? <ul className="space-y-3">{recentEvents.map((event) => <li key={event.id} className="border-b border-slate-100 pb-3 last:border-0 last:pb-0 dark:border-slate-800"><div className="flex flex-wrap justify-between gap-2"><p className="font-medium">{event.kind.replaceAll("_", " ")}</p><time className="text-xs text-slate-500">{dateLabel(event.createdAt)}</time></div><p className="mt-1 text-sm">{event.message}</p><p className="mt-1 text-xs text-slate-500">User: {event.username ?? "System / unknown"} · Host reference: {event.hostId ?? "—"}</p></li>)}</ul> : <p className="text-sm text-slate-500">No worker or trading events recorded.</p>}
    </section>

    <section className="card border-amber-300 dark:border-amber-800">
      <h2 className="font-semibold">Controls deliberately locked</h2>
      <ul className="mt-2 list-disc space-y-1 pl-5 text-sm">
        <li>Kill-switch activation, clearing and scope changes are not available.</li>
        <li>Engine settings and daily loss limits cannot be edited here.</li>
        <li>Live trading and order placement remain disabled.</li>
        <li>Scalping remains disabled pending your exact approved rules.</li>
        <li>Worker credentials, signing secrets and MT5 credentials are never displayed.</li>
        <li>Configured settings and heartbeat records are not proof of broker connectivity or healthy execution.</li>
      </ul>
    </section>
  </Shell>;
}
