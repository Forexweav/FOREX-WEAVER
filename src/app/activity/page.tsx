import { desc, eq } from "drizzle-orm";
import { getDb, schema } from "@/db";
import { Shell } from "@/components/Shell";
import { requireUser } from "@/lib/guard";

export const dynamic = "force-dynamic";
export const metadata = { title: "Trading activity" };

const dateLabel = (value: Date | null | undefined) =>
  value ? new Intl.DateTimeFormat("en", { dateStyle: "medium", timeStyle: "short" }).format(value) : "—";

function pnlLabel(minor: number | null, currency: string | null) {
  if (minor === null) return "Not recorded";
  if (!currency || !/^[A-Z]{3}$/.test(currency)) return `${minor < 0 ? "−" : ""}${(Math.abs(minor) / 100).toFixed(2)} (currency unavailable)`;
  return new Intl.NumberFormat("en", { style: "currency", currency }).format(minor / 100);
}

export default async function ActivityPage() {
  const user = await requireUser();
  const db = getDb();
  const [trades, signals] = await Promise.all([
    db.select({
      id: schema.tradeLog.id,
      engine: schema.tradeLog.engine,
      symbol: schema.tradeLog.symbol,
      direction: schema.tradeLog.direction,
      volume: schema.tradeLog.volume,
      openedAt: schema.tradeLog.openedAt,
      closedAt: schema.tradeLog.closedAt,
      realizedPnlMinor: schema.tradeLog.realizedPnlMinor,
      currency: schema.mt5Accounts.currency,
    }).from(schema.tradeLog)
      .leftJoin(schema.mt5Accounts, eq(schema.tradeLog.mt5AccountId, schema.mt5Accounts.id))
      .where(eq(schema.tradeLog.userId, user.id))
      .orderBy(desc(schema.tradeLog.openedAt))
      .limit(50),
    db.select({
      id: schema.signals.id,
      engine: schema.signals.engine,
      symbol: schema.signals.symbol,
      direction: schema.signals.direction,
      state: schema.signals.state,
      detectedAt: schema.signals.detectedAt,
    }).from(schema.signals)
      .where(eq(schema.signals.userId, user.id))
      .orderBy(desc(schema.signals.detectedAt))
      .limit(50),
  ]);

  return <Shell user={user}>
    <div className="mb-5">
      <h1 className="text-2xl font-bold">Trading activity</h1>
      <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">A read-only view of trade records and signal events recorded for your account. It does not show live broker positions or guarantee that a trade is currently open.</p>
    </div>
    <section className="mb-7">
      <h2 className="mb-3 text-lg font-semibold">Recorded trades</h2>
      {trades.length === 0 ? <p className="card text-sm text-slate-500">No trade records are available yet.</p> : <div className="space-y-3">{trades.map((trade) => <article key={trade.id} className="card">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div><p className="font-semibold">{trade.symbol} · {trade.direction.toUpperCase()}</p><p className="mt-1 text-xs text-slate-500">{trade.engine.toUpperCase()} · Volume {trade.volume}</p></div>
          <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold dark:bg-slate-800">{trade.closedAt ? "Recorded closed" : "No close recorded"}</span>
        </div>
        <dl className="mt-3 grid grid-cols-2 gap-3 text-sm">
          <div><dt className="text-xs text-slate-500">Opened</dt><dd>{dateLabel(trade.openedAt)}</dd></div>
          <div><dt className="text-xs text-slate-500">Closed</dt><dd>{dateLabel(trade.closedAt)}</dd></div>
          <div className="col-span-2"><dt className="text-xs text-slate-500">Recorded realized P/L</dt><dd className="font-semibold tabular-nums">{pnlLabel(trade.realizedPnlMinor, trade.currency)}</dd></div>
        </dl>
      </article>)}</div>}
    </section>
    <section>
      <h2 className="mb-3 text-lg font-semibold">Signal history</h2>
      {signals.length === 0 ? <p className="card text-sm text-slate-500">No signal events are available yet.</p> : <div className="space-y-3">{signals.map((signal) => <article key={signal.id} className="card flex flex-wrap items-center justify-between gap-3">
        <div><p className="font-semibold">{signal.symbol} · {signal.direction.toUpperCase()}</p><p className="mt-1 text-xs text-slate-500">{signal.engine.toUpperCase()} · {dateLabel(signal.detectedAt)}</p></div>
        <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold capitalize dark:bg-slate-800">{signal.state.replaceAll("_", " ")}</span>
      </article>)}</div>}
    </section>
    <p className="mt-5 text-xs text-slate-500">Showing up to 50 most recent records in each section. Records are sourced from Forex Weaver's database; broker-side reconciliation is not yet available in this dashboard.</p>
  </Shell>;
}
