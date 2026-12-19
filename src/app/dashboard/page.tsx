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
      <section className="mb-5 overflow-hidden rounded-2xl border border-slate-800 bg-black px-3 py-5 text-white shadow-lg sm:px-7 sm:py-7" aria-labelledby="welcome-title">
        <div className="mx-auto max-w-5xl">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2 px-1 text-left">
            <div>
              <p className="text-sm font-semibold tracking-wide text-slate-100 sm:text-lg">Euro / U.S. Dollar · 1h · OANDA</p>
              <p className="mt-1 text-[10px] font-semibold tracking-[0.22em] text-sky-300 sm:text-xs">EURUSD · SMC PRICE ACTION EXAMPLE</p>
            </div>
            <span className="text-[10px] font-medium tracking-widest text-slate-500">EDUCATIONAL ANIMATION</span>
          </div>
          <svg aria-label="EURUSD one-hour SMC example: price forms equal lows, sweeps liquidity into the point of interest, then rallies through break of structure; dollar liquidity marks and a long-position tool appear" role="img" viewBox="0 0 900 470" preserveAspectRatio="xMidYMid meet" className="smc-structure-chart block h-auto w-full">
            <defs>
              <linearGradient id="smc-poi-fill" x1="0" x2="0" y1="0" y2="1">
                <stop offset="0" stopColor="#94a3b8" stopOpacity=".12" />
                <stop offset="1" stopColor="#94a3b8" stopOpacity=".30" />
              </linearGradient>
              <linearGradient id="smc-profit-fill" x1="0" x2="0" y1="0" y2="1">
                <stop offset="0" stopColor="#22c55e" stopOpacity=".30" />
                <stop offset="1" stopColor="#22c55e" stopOpacity=".12" />
              </linearGradient>
              <linearGradient id="smc-stop-fill" x1="0" x2="0" y1="0" y2="1">
                <stop offset="0" stopColor="#ef4444" stopOpacity=".12" />
                <stop offset="1" stopColor="#ef4444" stopOpacity=".28" />
              </linearGradient>
            </defs>
            <rect x="2" y="2" width="896" height="466" rx="8" fill="#05070b" stroke="#334155" strokeOpacity=".55" />
            <g className="smc-grid" stroke="#475569" strokeOpacity=".22" strokeWidth="1">
              <path d="M20 80H880 M20 150H880 M20 220H880 M20 290H880 M20 360H880 M110 18V450 M220 18V450 M330 18V450 M440 18V450 M550 18V450 M660 18V450 M770 18V450" />
            </g>

            <g className="smc-candles">
              {[
                [30,150,250,170,230],[48,200,300,230,280],[66,250,340,280,320],[84,300,380,320,350],
                [102,330,405,350,375],[120,345,410,375,355],[138,320,400,375,345],[156,290,380,345,310],
                [174,250,350,310,270],[192,220,315,270,240],[210,200,290,240,215],[228,205,300,215,260],
                [246,240,330,260,305],[264,285,360,305,335],[282,300,375,335,315],[300,280,355,315,290],
                [318,255,330,290,270],[336,230,310,270,245],[354,215,290,245,225],[372,205,280,225,250],
                [390,225,310,250,285],[408,260,340,285,320],[426,295,365,320,345],[444,310,380,345,325],
                [462,285,360,325,300],[480,260,340,300,275],[498,245,320,275,255],[516,230,310,255,280],
                [534,250,335,280,305],[552,275,355,305,330],[570,295,375,330,350],[588,310,385,350,325],
                [606,285,360,325,300],[624,265,345,300,280],[642,250,330,280,305],[660,275,360,305,335],
                [678,300,390,335,365],[696,330,435,365,405],[714,350,455,405,385],
                [732,340,445,385,365],[750,300,390,365,340],[768,265,360,340,310],[786,235,330,310,280],
                [804,205,300,280,250],[822,175,270,250,220],[840,150,240,220,195]
              ].map(([x, high, low, open, close], i) => {
                const bullish = close < open;
                const bodyY = Math.min(open, close);
                const bodyHeight = Math.max(8, Math.abs(open - close));
                return (
                  <g key={x} className={"smc-candle " + (bullish ? "is-bullish" : "is-bearish")} style={{ animationDelay: (i * 0.14) + "s" }}>
                    <path className="smc-wick" d={"M" + x + " " + high + "V" + low} />
                    <rect className="smc-body" x={x - 4} y={bodyY} width="8" height={bodyHeight} rx="1" />
                  </g>
                );
              })}
            </g>

            <g className="smc-equal-lows">
              <path d="M100 405H290" />
              <circle cx="120" cy="405" r="3.5" />
              <circle cx="264" cy="405" r="3.5" />
              <text x="105" y="393">EQUAL LOWS / LIQUIDITY</text>
            </g>

            <g className="smc-sweep">
              <path className="smc-sweep-stem" d="M714 405V452" />
              <circle className="smc-sweep-ring" cx="714" cy="452" r="12" />
              <circle cx="714" cy="452" r="3.5" />
              <text x="570" y="447">LIQUIDITY SWEEP</text>
            </g>

            <g className="smc-bos">
              <path d="M155 235H255" />
              <path className="smc-bos-tick" d="M255 235V220" />
              <text x="263" y="225">BOS</text>
            </g>

            <g className="smc-poi">
              <rect x="145" y="365" width="610" height="78" rx="2" fill="url(#smc-poi-fill)" stroke="#cbd5e1" strokeOpacity=".8" />
              <text x="450" y="410" textAnchor="middle">POI</text>
            </g>

            <g className="smc-dollar-level">
              <path d="M285 315H625" />
              <text x="430" y="305" textAnchor="middle">$　$　$　$</text>
            </g>

            <g className="smc-long-tool">
              <rect x="760" y="82" width="76" height="233" rx="2" fill="url(#smc-profit-fill)" stroke="#22c55e" strokeOpacity=".75" />
              <rect x="760" y="315" width="76" height="116" rx="2" fill="url(#smc-stop-fill)" stroke="#ef4444" strokeOpacity=".75" />
              <path d="M744 82H850 M744 315H850 M744 431H850" />
              <text x="798" y="110" textAnchor="middle">TP</text>
              <text x="798" y="300" textAnchor="middle">LONG</text>
              <text x="798" y="382" textAnchor="middle">SL</text>
              <text x="798" y="330" textAnchor="middle">ENTRY</text>
            </g>
          </svg>
          <div className="welcome-copy mx-auto max-w-5xl px-1 pt-4 text-center">
            <h1 id="welcome-title" className="welcome-line welcome-line-1 text-2xl font-extrabold leading-tight tracking-tight sm:text-4xl">WELCOME TO 𝐅❼ℜᴏᴇˣ ᵂᴇᴬｖᴱʀ 📊</h1>
            <p className="welcome-line welcome-line-2 mt-3 text-base font-bold tracking-wide text-sky-200 sm:text-2xl">WHERE STRATEGY MEETS MARKET IMPACTS 📉📊📈</p>
            <p className="welcome-line welcome-line-3 mt-6 text-lg font-extrabold tracking-wide sm:text-2xl">MASTER YOUR MIND. MASTER YOUR TRADING.</p>
            <p className="welcome-line welcome-line-4 mt-4 text-base leading-relaxed text-slate-200 sm:text-xl">The market rewards discipline, not desperation.</p>
            <p className="welcome-line welcome-line-5 mt-4 text-base leading-relaxed text-slate-100 sm:text-xl">Control your emotions. Respect your strategy. Protect your capital.</p>
            <p className="welcome-line welcome-line-6 mt-2 text-base leading-relaxed text-slate-100 sm:text-xl">Never let fear, greed or impatience make your decisions.</p>
            <p className="welcome-line welcome-line-7 mt-4 text-base leading-relaxed text-slate-100 sm:text-xl">Every trade does not need to be a winner. Every decision must follow a plan.</p>
            <p className="welcome-line welcome-line-8 mt-4 text-base leading-relaxed text-slate-100 sm:text-xl">Stay patient. Stay disciplined. Trade with purpose. Your greatest trading advantage is self-control.</p>
            <p className="welcome-line welcome-line-9 mt-5 text-lg font-extrabold tracking-wide text-sky-300 sm:text-2xl">DISCIPLINE BUILDS CONSISTENCY. 💎</p>
          </div>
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
