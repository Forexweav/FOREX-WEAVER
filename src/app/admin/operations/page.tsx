import Link from "next/link";
import { count, desc, eq, isNull, sql } from "drizzle-orm";
import { getDb, schema } from "@/db";
import { Shell } from "@/components/Shell";
import { requireOwner } from "@/lib/guard";

export const dynamic = "force-dynamic";
const dateLabel = (value: Date | null | undefined) =>
  value ? new Intl.DateTimeFormat("en", { dateStyle: "medium", timeStyle: "short" }).format(value) : "—";
const money = (minor: number, currency: string) =>
  new Intl.NumberFormat("en", { style: "currency", currency: /^[A-Z]{3}$/.test(currency) ? currency : "USD" }).format(minor / 100);

function Metric({ label, value, note }: { label: string; value: number | string; note?: string }) {
  return <article className="card"><p className="text-xs font-medium text-slate-500">{label}</p><p className="mt-2 text-2xl font-bold tabular-nums">{typeof value === "number" ? value.toLocaleString("en") : value}</p>{note && <p className="mt-1 text-xs text-slate-500">{note}</p>}</article>;
}

export default async function AdminOperationsPage() {
  const owner = await requireOwner();
  const db = getDb();
  const [
    [mt5Total], [demoAccounts], [realAccounts], [connectedAccounts],
    [enabledEngines], [swingEnabled], [scalpingEnabled], [openTradeLogs], [tradeLogsTotal],
    [pendingPayments], [verifiedPayments], [disputedPayments], [pendingWithdrawals], [requestedWithdrawals],
    [referralTotal], [flaggedReferrals], [pendingCommissions], [unresolvedReports], [profitUploadsTotal],
    [draftRules], [approvedRules], [activeKillSwitches],
    recentPayments, recentWithdrawals, recentTrades, recentSignals, workerRows, recentReferrals,
  ] = await Promise.all([
    db.select({ value: count() }).from(schema.mt5Accounts),
    db.select({ value: count() }).from(schema.mt5Accounts).where(eq(schema.mt5Accounts.mode, "demo")),
    db.select({ value: count() }).from(schema.mt5Accounts).where(eq(schema.mt5Accounts.mode, "real")),
    db.select({ value: count() }).from(schema.mt5Accounts).where(eq(schema.mt5Accounts.status, "connected")),
    db.select({ value: count() }).from(schema.engineSettings).where(eq(schema.engineSettings.enabled, true)),
    db.select({ value: count() }).from(schema.engineSettings).where(sql`${schema.engineSettings.enabled} = true and ${schema.engineSettings.engine} = 'swing'`),
    db.select({ value: count() }).from(schema.engineSettings).where(sql`${schema.engineSettings.enabled} = true and ${schema.engineSettings.engine} = 'scalping'`),
    db.select({ value: count() }).from(schema.tradeLog).where(isNull(schema.tradeLog.closedAt)),
    db.select({ value: count() }).from(schema.tradeLog),
    db.select({ value: count() }).from(schema.payments).where(eq(schema.payments.status, "pending")),
    db.select({ value: count() }).from(schema.payments).where(eq(schema.payments.status, "verified")),
    db.select({ value: count() }).from(schema.payments).where(eq(schema.payments.status, "disputed")),
    db.select({ value: count() }).from(schema.withdrawals).where(eq(schema.withdrawals.status, "requested")),
    db.select({ value: count() }).from(schema.withdrawals).where(eq(schema.withdrawals.status, "approved")),
    db.select({ value: count() }).from(schema.referrals),
    db.select({ value: count() }).from(schema.referrals).where(eq(schema.referrals.flagged, true)),
    db.select({ value: count() }).from(schema.commissions).where(eq(schema.commissions.status, "pending")),
    db.select({ value: count() }).from(schema.contentReports).where(isNull(schema.contentReports.resolvedAt)),
    db.select({ value: count() }).from(schema.profitUploads),
    db.select({ value: count() }).from(schema.ruleSetVersions).where(eq(schema.ruleSetVersions.status, "draft")),
    db.select({ value: count() }).from(schema.ruleSetVersions).where(eq(schema.ruleSetVersions.status, "approved")),
    db.select({ value: count() }).from(schema.killSwitches).where(eq(schema.killSwitches.active, true)),
    db.select({ id: schema.payments.id, username: schema.users.username, category: schema.payments.category, method: schema.payments.method, amountMinor: schema.payments.amountMinor, currency: schema.payments.currency, status: schema.payments.status, createdAt: schema.payments.createdAt }).from(schema.payments).innerJoin(schema.users, eq(schema.payments.userId, schema.users.id)).orderBy(desc(schema.payments.createdAt)).limit(10),
    db.select({ id: schema.withdrawals.id, username: schema.users.username, kind: schema.withdrawals.kind, amountMinor: schema.withdrawals.amountMinor, method: schema.withdrawals.method, status: schema.withdrawals.status, createdAt: schema.withdrawals.createdAt }).from(schema.withdrawals).innerJoin(schema.users, eq(schema.withdrawals.userId, schema.users.id)).orderBy(desc(schema.withdrawals.createdAt)).limit(10),
    db.select({ id: schema.tradeLog.id, username: schema.users.username, engine: schema.tradeLog.engine, symbol: schema.tradeLog.symbol, direction: schema.tradeLog.direction, volume: schema.tradeLog.volume, realizedPnlMinor: schema.tradeLog.realizedPnlMinor, openedAt: schema.tradeLog.openedAt, closedAt: schema.tradeLog.closedAt }).from(schema.tradeLog).innerJoin(schema.users, eq(schema.tradeLog.userId, schema.users.id)).orderBy(desc(schema.tradeLog.openedAt)).limit(12),
    db.select({ id: schema.signals.id, username: schema.users.username, engine: schema.signals.engine, symbol: schema.signals.symbol, state: schema.signals.state, createdAt: schema.signals.createdAt, expiresAt: schema.signals.expiresAt }).from(schema.signals).innerJoin(schema.users, eq(schema.signals.userId, schema.users.id)).orderBy(desc(schema.signals.createdAt)).limit(10),
    db.select({ id: schema.workerHosts.id, name: schema.workerHosts.name, active: schema.workerHosts.active, heartbeatAt: schema.workerHeartbeats.receivedAt }).from(schema.workerHosts).leftJoin(schema.workerHeartbeats, eq(schema.workerHeartbeats.hostId, schema.workerHosts.id)).orderBy(schema.workerHosts.name),
    db.select({ id: schema.referrals.id, referrer: schema.users.username, flagged: schema.referrals.flagged, createdAt: schema.referrals.createdAt }).from(schema.referrals).innerJoin(schema.users, eq(schema.referrals.referrerUserId, schema.users.id)).orderBy(desc(schema.referrals.createdAt)).limit(10),
  ]);

  return <Shell user={owner}>
    <div className="mb-5"><Link href="/admin" className="text-sm underline">← Admin dashboard</Link><p className="mt-2 text-xs font-semibold uppercase tracking-widest text-emerald-600 dark:text-emerald-400">Restricted · Owner only · Read-only</p><h1 className="mt-1 text-2xl font-bold">Platform operations</h1><p className="mt-2 text-sm text-slate-600 dark:text-slate-400">Monitoring for trading infrastructure, payment records, withdrawals, referrals and community reports. This page does not execute financial or trading actions.</p></div>

    <section className="mb-5"><h2 className="mb-3 text-lg font-semibold">Trading infrastructure</h2><div className="grid grid-cols-2 gap-3 sm:grid-cols-3"><Metric label="Connected MT5 accounts" value={connectedAccounts.value}/><Metric label="Registered MT5 accounts" value={mt5Total.value}/><Metric label="DEMO accounts" value={demoAccounts.value}/><Metric label="REAL-mode records" value={realAccounts.value} note="Read-only visibility; no LIVE access is enabled by this page."/><Metric label="Enabled engine settings" value={enabledEngines.value}/><Metric label="Swing enabled settings" value={swingEnabled.value}/><Metric label="Scalping enabled settings" value={scalpingEnabled.value}/><Metric label="Unclosed trade-log rows" value={openTradeLogs.value} note="Database log only; not a live-position confirmation."/><Metric label="Trade-log records" value={tradeLogsTotal.value}/><Metric label="Active kill switches" value={activeKillSwitches.value}/></div></section>

    <section className="card mb-4"><h2 className="mb-3 text-lg font-semibold">Worker hosts</h2>{workerRows.length ? <div className="space-y-3">{workerRows.map((w) => <div key={w.id} className="flex flex-wrap justify-between gap-2 border-b border-slate-100 pb-3 text-sm last:border-0 dark:border-slate-800"><div><p className="font-medium">{w.name}</p><p className="text-xs text-slate-500">Heartbeat recorded: {dateLabel(w.heartbeatAt)}</p></div><span className="text-xs font-semibold">{w.active ? (w.heartbeatAt ? "Enabled · health not independently verified" : "Enabled · health unknown") : "Disabled"}</span></div>)}</div> : <p className="text-sm text-slate-500">No worker hosts registered.</p>}</section>

    <section className="card mb-4"><h2 className="mb-3 text-lg font-semibold">Recent signal activity</h2>{recentSignals.length ? <div className="overflow-x-auto"><table className="w-full min-w-[600px] text-left text-sm"><thead><tr className="border-b text-xs text-slate-500"><th className="py-2 pr-3">User</th><th className="py-2 pr-3">Engine</th><th className="py-2 pr-3">Symbol</th><th className="py-2 pr-3">State</th><th className="py-2">Created</th></tr></thead><tbody>{recentSignals.map((x) => <tr key={x.id} className="border-b last:border-0"><td className="py-2 pr-3">{x.username}</td><td className="py-2 pr-3 capitalize">{x.engine}</td><td className="py-2 pr-3">{x.symbol}</td><td className="py-2 pr-3">{x.state}</td><td className="py-2">{dateLabel(x.createdAt)}</td></tr>)}</tbody></table></div> : <p className="text-sm text-slate-500">No signal records found.</p>}</section>

    <section className="card mb-4"><h2 className="mb-3 text-lg font-semibold">Recorded trade activity</h2>{recentTrades.length ? <div className="overflow-x-auto"><table className="w-full min-w-[720px] text-left text-sm"><thead><tr className="border-b text-xs text-slate-500"><th className="py-2 pr-3">User</th><th className="py-2 pr-3">Engine</th><th className="py-2 pr-3">Symbol</th><th className="py-2 pr-3">Side</th><th className="py-2 pr-3">Volume</th><th className="py-2 pr-3">Realized P/L</th><th className="py-2">Opened / closed</th></tr></thead><tbody>{recentTrades.map((x) => <tr key={x.id} className="border-b last:border-0"><td className="py-2 pr-3">{x.username}</td><td className="py-2 pr-3 capitalize">{x.engine}</td><td className="py-2 pr-3">{x.symbol}</td><td className="py-2 pr-3">{x.direction}</td><td className="py-2 pr-3">{x.volume}</td><td className="py-2 pr-3">{x.realizedPnlMinor === null ? "—" : money(x.realizedPnlMinor, "USD")}</td><td className="py-2">{dateLabel(x.openedAt)}<span className="block text-xs text-slate-500">Closed: {dateLabel(x.closedAt)}</span></td></tr>)}</tbody></table></div> : <p className="text-sm text-slate-500">No trade-log records found.</p>}<p className="mt-2 text-xs text-slate-500">These are stored application records, not broker-confirmed live positions or independently verified performance.</p></section>

    <section className="mb-5"><h2 className="mb-3 text-lg font-semibold">Payments and withdrawals</h2><div className="mb-3 grid grid-cols-2 gap-3 sm:grid-cols-4"><Metric label="Pending payments" value={pendingPayments.value}/><Metric label="Verified payments" value={verifiedPayments.value}/><Metric label="Disputed payments" value={disputedPayments.value}/><Metric label="Requested withdrawals" value={requestedWithdrawals.value}/><Metric label="Approved withdrawals" value={pendingWithdrawals.value}/></div>
      <div className="card mb-3"><h3 className="mb-2 font-semibold">Recent payment records</h3>{recentPayments.length ? <div className="overflow-x-auto"><table className="w-full min-w-[600px] text-left text-sm"><thead><tr className="border-b text-xs text-slate-500"><th className="py-2 pr-3">User</th><th className="py-2 pr-3">Category</th><th className="py-2 pr-3">Method</th><th className="py-2 pr-3">Amount</th><th className="py-2 pr-3">Status</th><th className="py-2">Date</th></tr></thead><tbody>{recentPayments.map((x) => <tr key={x.id} className="border-b last:border-0"><td className="py-2 pr-3">{x.username}</td><td className="py-2 pr-3">{x.category.replaceAll("_", " ")}</td><td className="py-2 pr-3">{x.method.replaceAll("_", " ")}</td><td className="py-2 pr-3">{money(x.amountMinor, x.currency)}</td><td className="py-2 pr-3 capitalize">{x.status}</td><td className="py-2">{dateLabel(x.createdAt)}</td></tr>)}</tbody></table></div> : <p className="text-sm text-slate-500">No payment records found.</p>}</div>
      <div className="card"><h3 className="mb-2 font-semibold">Recent withdrawal records</h3>{recentWithdrawals.length ? <div className="overflow-x-auto"><table className="w-full min-w-[580px] text-left text-sm"><thead><tr className="border-b text-xs text-slate-500"><th className="py-2 pr-3">User</th><th className="py-2 pr-3">Kind</th><th className="py-2 pr-3">Method</th><th className="py-2 pr-3">Amount</th><th className="py-2 pr-3">Status</th><th className="py-2">Date</th></tr></thead><tbody>{recentWithdrawals.map((x) => <tr key={x.id} className="border-b last:border-0"><td className="py-2 pr-3">{x.username}</td><td className="py-2 pr-3">{x.kind.replaceAll("_", " ")}</td><td className="py-2 pr-3">{x.method.replaceAll("_", " ")}</td><td className="py-2 pr-3">{money(x.amountMinor, "USD")}</td><td className="py-2 pr-3 capitalize">{x.status}</td><td className="py-2">{dateLabel(x.createdAt)}</td></tr>)}</tbody></table></div> : <p className="text-sm text-slate-500">No withdrawal records found.</p>}<p className="mt-2 text-xs text-slate-500">Wallet addresses and mobile-money destinations are intentionally not displayed.</p></div>
    </section>

    <section className="mb-5"><h2 className="mb-3 text-lg font-semibold">Referrals and commissions</h2><div className="mb-3 grid grid-cols-2 gap-3 sm:grid-cols-4"><Metric label="Referral records" value={referralTotal.value}/><Metric label="Flagged referrals" value={flaggedReferrals.value}/><Metric label="Pending commissions" value={pendingCommissions.value}/></div><div className="card">{recentReferrals.length ? <div className="overflow-x-auto"><table className="w-full min-w-[480px] text-left text-sm"><thead><tr className="border-b text-xs text-slate-500"><th className="py-2 pr-3">Referrer</th><th className="py-2 pr-3">Fraud flag</th><th className="py-2">Date</th></tr></thead><tbody>{recentReferrals.map((x) => <tr key={x.id} className="border-b last:border-0"><td className="py-2 pr-3">{x.referrer}</td><td className="py-2 pr-3">{x.flagged ? "Flagged for review" : "Not flagged"}</td><td className="py-2">{dateLabel(x.createdAt)}</td></tr>)}</tbody></table></div> : <p className="text-sm text-slate-500">No referral records found.</p>}</div></section>

    <section className="mb-5"><h2 className="mb-3 text-lg font-semibold">Community and strategy oversight</h2><div className="grid grid-cols-2 gap-3 sm:grid-cols-4"><Metric label="Profit uploads" value={profitUploadsTotal.value} note="User-submitted, not independently verified."/><Metric label="Unresolved content reports" value={unresolvedReports.value}/><Metric label="Draft strategy versions" value={draftRules.value}/><Metric label="Approved strategy versions" value={approvedRules.value}/></div></section>

    <section className="card border-amber-300 dark:border-amber-800"><h2 className="font-semibold">Safety boundaries</h2><ul className="mt-2 list-disc space-y-1 pl-5 text-sm"><li>This is monitoring only. No payment verification, refunds, withdrawals, commission approvals or payouts can be performed here.</li><li>No MT5 credentials, wallet addresses, mobile-money destinations, provider transaction IDs or worker secrets are displayed.</li><li>Live trading and order placement remain disabled; engine settings and stored trade logs are not proof of active trading.</li><li>Scalping remains disabled pending your exact approved rules. Kill switches are visible elsewhere but cannot be changed here.</li><li>REAL-mode records, if any, are shown as database configuration only and do not enable live access.</li></ul></section>
  </Shell>;
}
