import { desc, eq, inArray } from "drizzle-orm";
import Link from "next/link";
import { getDb, schema } from "@/db";
import { Shell } from "@/components/Shell";
import { ActionForm } from "@/components/ActionForm";
import { resendVerificationAction } from "@/app/actions";
import { requireUser } from "@/lib/guard";
import { getAccount } from "@/lib/account-service";

export const dynamic = "force-dynamic";
export const metadata = { title: "Dashboard" };

const money = (minor: number) => `$${(minor / 100).toFixed(2)}`;

export default async function Dashboard() {
  const user = await requireUser();
  const db = getDb();
  const acct = await getAccount(db, user.id);
  const [risk] = await db.select().from(schema.accountRiskSettings).where(eq(schema.accountRiskSettings.userId, user.id));
  const engines = await db.select().from(schema.engineSettings).where(eq(schema.engineSettings.userId, user.id));
  const latestAnnouncements = await db.select({ id: schema.announcements.id, title: schema.announcements.title, body: schema.announcements.body, createdAt: schema.announcements.createdAt }).from(schema.announcements).orderBy(desc(schema.announcements.createdAt)).limit(5);
  const latestNotifications = await db.select({ id: schema.notifications.id, body: schema.notifications.body, createdAt: schema.notifications.createdAt }).from(schema.notifications).where(eq(schema.notifications.userId, user.id)).orderBy(desc(schema.notifications.createdAt)).limit(5);
  const supportSettings = await db.select({ key: schema.platformSettings.key, value: schema.platformSettings.value }).from(schema.platformSettings).where(inArray(schema.platformSettings.key, ["support_email", "whatsapp_group_url", "telegram_group_url"]));
  const support = Object.fromEntries(supportSettings.map((item) => [item.key, item.value]));
  const e = Object.fromEntries(engines.map((x) => [x.engine, x]));

  const subText = "Free DEMO access — no subscription required";

  return (
    <Shell user={user}>
      <section className="relative mb-5 overflow-hidden min-h-[430px] rounded-2xl border border-slate-700 bg-black px-4 py-10 text-center text-white shadow-lg sm:px-8 sm:py-12" aria-labelledby="welcome-title">
        <svg aria-hidden="true" viewBox="0 0 900 340" preserveAspectRatio="none" className="welcome-chart pointer-events-none absolute inset-0 h-full w-full">
          <defs>
            <linearGradient id="welcome-poi-fill" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor="#64748b" stopOpacity=".12" /><stop offset="1" stopColor="#94a3b8" stopOpacity=".28" /></linearGradient>
            <linearGradient id="welcome-target-fill" x1="0" x2="1"><stop offset="0" stopColor="#22c55e" stopOpacity=".10" /><stop offset="1" stopColor="#22c55e" stopOpacity=".28" /></linearGradient>
          </defs>
          <g className="welcome-grid" stroke="#64748b" strokeOpacity=".25" strokeWidth="1">
            <path d="M0 68H900 M0 136H900 M0 204H900 M0 272H900 M150 0V340 M300 0V340 M450 0V340 M600 0V340 M750 0V340" />
          </g>
          <rect className="welcome-target-zone" x="650" y="28" width="170" height="250" rx="2" fill="url(#welcome-target-fill)" stroke="#22c55e" strokeOpacity=".65" />
          <rect className="welcome-poi-zone" x="130" y="276" width="520" height="48" rx="2" fill="url(#welcome-poi-fill)" stroke="#94a3b8" strokeOpacity=".8" />
          <rect className="welcome-risk-zone" x="650" y="278" width="170" height="46" fill="#64748b" fillOpacity=".25" stroke="#94a3b8" strokeOpacity=".55" />
          <path className="welcome-level welcome-bos" d="M25 112H218 M250 32H795" />
          <path className="welcome-level welcome-liquidity" d="M455 244H610" />
          <path className="welcome-price-path" d="M20 278 L48 112 L145 309 L250 32 L285 142 L330 82 L375 190 L420 125 L465 244 L510 170 L550 246 L580 195 L620 248 L650 286 L815 12" />
          <path className="welcome-sweep-path" d="M650 286 L815 12" />
          {[
            [30,112,278,278,112],[72,112,210,145,205],[145,160,309,180,290],
            [190,230,290,290,230],[250,32,142,142,32],[285,82,150,95,140],
            [330,82,190,190,82],[375,125,220,140,205],[420,125,244,244,125],
            [465,170,260,180,250],[510,170,246,246,175],[550,195,270,205,255],
            [580,195,248,248,202],[620,230,286,250,278],[660,245,286,278,250],
            [700,170,270,260,185],[740,100,230,220,112],[780,12,145,135,22]
          ].map(([x, high, low, open, close], i) => {
            const bullish = close < open;
            const bodyY = Math.min(open, close);
            const bodyHeight = Math.max(5, Math.abs(open - close));
            return <g key={x} className={`welcome-candle ${bullish ? "is-bullish" : "is-bearish"}`} style={{ animationDelay: `${i * 0.32}s` }}>
              <path d={`M${x} ${high}V${low}`} />
              <rect x={x - 5} y={bodyY} width="10" height={bodyHeight} rx="1" />
            </g>;
          })}
          <g className="welcome-liquidity-marks" fill="#fbbf24" fontSize="13" fontWeight="700">
            <text x="475" y="263">＄　💰　💰　＄</text>
          </g>
          <g className="welcome-chart-labels" fontSize="12" fontWeight="800">
            <text x="28" y="101" className="label-bos-one">BOS</text>
            <text x="540" y="22" className="label-bos-two">BOS ↑</text>
            <text x="350" y="316" className="label-poi">POI</text>
            <text x="460" y="235" className="label-liquidity">LIQUIDITY / EQUAL LOWS</text>
            <text x="653" y="300" className="label-sweep">LIQUIDITY SWEEP</text>
            <text x="555" y="185" className="label-pullback">PULLBACK</text>
            <text x="748" y="16" className="label-continuation">CONTINUATION ↑</text>
          </g>
        </svg>
        <div className="welcome-copy relative z-10 mx-auto max-w-5xl">
          <h1 id="welcome-title" className="welcome-line welcome-line-1 text-2xl font-extrabold leading-tight tracking-tight sm:text-4xl">WELCOME TO 𝐅❼ℜᴏᴇˣ ᵂᴇᴬｖᴱʀ 📊</h1>
          <p className="welcome-line welcome-line-2 mt-4 text-base font-bold tracking-wide text-sky-200 sm:text-2xl">WHERE STRATEGY MEETS MARKET IMPACTS 📉📊📈</p>
          <p className="welcome-line welcome-line-3 mt-8 text-lg font-extrabold tracking-wide sm:text-2xl">MASTER YOUR MIND. MASTER YOUR TRADING.</p>
          <p className="welcome-line welcome-line-4 mt-5 text-base leading-relaxed text-slate-200 sm:text-xl">The market rewards discipline, not desperation.</p>
          <p className="welcome-line welcome-line-5 mt-6 text-base leading-relaxed text-slate-100 sm:text-xl">Control your emotions. Respect your strategy. Protect your capital.</p>
          <p className="welcome-line welcome-line-6 mt-2 text-base leading-relaxed text-slate-100 sm:text-xl">Never let fear, greed or impatience make your decisions.</p>
          <p className="welcome-line welcome-line-7 mt-6 text-base leading-relaxed text-slate-100 sm:text-xl">Every trade does not need to be a winner. Every decision must follow a plan.</p>
          <p className="welcome-line welcome-line-8 mt-6 text-base leading-relaxed text-slate-100 sm:text-xl">Stay patient. Stay disciplined. Trade with purpose. Your greatest trading advantage is self-control.</p>
          <p className="welcome-line welcome-line-9 mt-8 text-lg font-extrabold tracking-wide text-sky-300 sm:text-2xl">DISCIPLINE BUILDS CONSISTENCY. 💎</p>
        </div>
      </section>

      {!user.emailVerifiedAt && (
        <div className="card mb-4 border-amber-300 bg-amber-50 dark:border-amber-700 dark:bg-amber-950">
          <p className="mb-3 text-sm">Please verify your email address. We sent a link when you registered.</p>
          <ActionForm action={resendVerificationAction} submit="Resend verification email"><span /></ActionForm>
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-3">
        <section className="card"><h2 className="text-sm font-medium text-slate-600 dark:text-slate-400">Account ID</h2><p className="mt-1 font-mono text-lg">{user.accountId}</p></section>
        <section className="card"><h2 className="text-sm font-medium text-slate-600 dark:text-slate-400">Access</h2><p className="mt-1 text-lg">{subText}</p></section>
        <section className="card"><h2 className="text-sm font-medium text-slate-600 dark:text-slate-400">Trading environment</h2><p className="mt-1 text-lg font-semibold uppercase">DEMO ONLY</p></section>
      </div>

      {(support.support_email || support.whatsapp_group_url || support.telegram_group_url) && <section className="card mt-4" aria-labelledby="support-links">
        <h2 id="support-links" className="text-lg font-semibold">Help and support</h2>
        <div className="mt-3 flex flex-wrap gap-3 text-sm">{support.support_email && <a className="underline" href={`mailto:${support.support_email}`}>Email support</a>}{support.whatsapp_group_url && <a className="underline" href={support.whatsapp_group_url} target="_blank" rel="noreferrer">WhatsApp help group</a>}{support.telegram_group_url && <a className="underline" href={support.telegram_group_url} target="_blank" rel="noreferrer">Telegram help group</a>}</div>
      </section>}

      <section className="card mt-4" aria-labelledby="notifications">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 id="notifications" className="text-lg font-semibold">Account updates</h2>
          <Link href="/notifications" className="text-sm font-semibold text-blue-700 underline dark:text-blue-300">Open notification centre</Link>
        </div>
        {latestNotifications.length > 0 ? <ul className="mt-3 space-y-3">{latestNotifications.map((item) => <li key={item.id} className="border-b border-slate-100 pb-3 text-sm last:border-0 dark:border-slate-800"><p>{item.body}</p><time className="mt-1 block text-xs text-slate-500">{new Intl.DateTimeFormat("en", { dateStyle: "medium", timeStyle: "short" }).format(item.createdAt)}</time></li>)}</ul> : <p className="mt-3 text-sm text-slate-600 dark:text-slate-400">No account updates yet.</p>}
      </section>

      {latestAnnouncements.length > 0 && <section className="card mt-4" aria-labelledby="announcements">
        <h2 id="announcements" className="text-lg font-semibold">Platform announcements</h2>
        <div className="mt-3 space-y-3">{latestAnnouncements.map((item) => <article key={item.id} className="border-b border-slate-100 pb-3 last:border-0 dark:border-slate-800"><h3 className="font-semibold">{item.title}</h3><p className="mt-1 whitespace-pre-wrap text-sm text-slate-600 dark:text-slate-400">{item.body}</p><time className="mt-2 block text-xs text-slate-500">{new Intl.DateTimeFormat("en", { dateStyle: "medium" }).format(item.createdAt)}</time></article>)}</div>
      </section>}

      <section className="card mt-4" aria-labelledby="trading">
        <h2 id="trading" className="text-lg font-semibold">Trading</h2>
        <p className="mt-2 rounded-lg bg-slate-100 p-3 text-sm dark:bg-slate-800">
          Deriv MT5 connection and the Swing and Scalping engines are not available yet. They arrive in the next development stage, and nothing is traded on your behalf until then.
        </p>
        <h3 className="mt-4 text-sm font-medium text-slate-600 dark:text-slate-400">Your daily loss limits (maximum per day, not per trade)</h3>
        <dl className="mt-2 grid grid-cols-3 gap-2 text-center">
          <div><dt className="text-xs">Swing</dt><dd className="text-lg font-semibold">{money(e.swing?.dailyLossLimitMinor ?? 1000)}</dd></div>
          <div><dt className="text-xs">Scalping</dt><dd className="text-lg font-semibold">{money(e.scalping?.dailyLossLimitMinor ?? 500)}</dd></div>
          <div><dt className="text-xs">Combined</dt><dd className="text-lg font-semibold">{money(risk?.combinedDailyLossMinor ?? 1500)}</dd></div>
        </dl>
      </section>
    </Shell>
  );
}
