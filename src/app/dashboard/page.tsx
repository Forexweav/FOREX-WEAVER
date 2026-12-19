import { desc, eq, inArray } from "drizzle-orm";
import Link from "next/link";
import { getDb, schema } from "@/db";
import { Shell } from "@/components/Shell";
import { ActionForm } from "@/components/ActionForm";
import { resendVerificationAction } from "@/app/actions";
import { requireUser } from "@/lib/guard";
import { getAccount } from "@/lib/account-service";
import { TypewriterWelcome } from "@/components/TypewriterWelcome";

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
              <p className="text-sm font-semibold tracking-wide text-slate-100 sm:text-lg">Gold / U.S. Dollar · 1h · OANDA</p>
              <p className="mt-1 text-[10px] font-semibold tracking-[0.22em] text-sky-300 sm:text-xs">XAUUSD · SMC PRICE ACTION EXAMPLE</p>
            </div>
            <span className="text-[10px] font-medium tracking-widest text-slate-500">EDUCATIONAL ANIMATION</span>
          </div>
          <svg aria-label="XAUUSD one-hour SMC reference animation showing MSS, liquidity sweep, POI and long position" role="img" viewBox="0 0 900 500" preserveAspectRatio="xMidYMid meet" className="smc-structure-chart block h-auto w-full">
            <defs>
              <linearGradient id="smc-poi-fill" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor="#38bdf8" stopOpacity=".10"/><stop offset="1" stopColor="#38bdf8" stopOpacity=".26"/></linearGradient>
              <linearGradient id="smc-long-fill" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor="#0284c7" stopOpacity=".08"/><stop offset=".55" stopColor="#0ea5e9" stopOpacity=".32"/><stop offset="1" stopColor="#0f172a" stopOpacity=".5"/></linearGradient>
              <filter id="smc-glow"><feGaussianBlur stdDeviation="5" result="blur"/><feMerge><feMergeNode in="blur"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
            </defs>
            <rect x="1" y="1" width="898" height="498" fill="#020304" stroke="#17212b"/>
            <g className="smc-grid" stroke="#64748b" strokeOpacity=".18" strokeWidth="1">
              <path d="M0 55H900 M0 105H900 M0 155H900 M0 205H900 M0 255H900 M0 305H900 M0 355H900 M0 405H900 M60 0V500 M130 0V500 M200 0V500 M270 0V500 M340 0V500 M410 0V500 M480 0V500 M550 0V500 M620 0V500 M690 0V500 M760 0V500 M830 0V500"/>
            </g>
            <path className="smc-price-guide" d="M0 95H900"/>
            <g className="smc-candles">
              {[
                // Hand-traced silhouette from the supplied XAUUSD reference: selloff, base,
                // rally to the first high, uneven range, sweep and final bullish expansion.
                [28,12,145,18,138],[36,30,190,138,185],[44,80,250,185,242],[52,150,315,242,306],[60,235,355,306,345],
                [68,300,382,345,366],[76,338,400,366,382],[84,350,410,382,394],[92,360,414,394,386],
                [100,345,402,386,358],[108,330,390,358,340],[116,315,385,340,326],[124,305,390,326,372],
                [132,340,420,372,405],[140,320,398,405,335],[148,295,375,335,305],[156,280,360,305,290],
                [164,265,355,290,310],[172,300,380,310,365],[180,325,405,365,392],[188,345,415,392,378],
                [196,315,395,378,330],[204,285,375,330,300],[212,270,365,300,280],[220,250,350,280,265],
                [228,235,340,265,245],[236,215,325,245,225],[244,195,310,225,205],[252,175,295,205,185],
                [260,155,280,185,165],[268,135,265,165,145],[276,120,250,145,128],[284,112,245,128,118],
                [292,118,270,118,205],[300,170,315,205,265],[308,220,345,265,305],[316,250,360,305,330],
                [324,270,375,330,350],[332,285,385,350,365],[340,300,395,365,340],[348,275,375,340,315],
                [356,255,360,315,290],[364,235,345,290,265],[372,220,330,265,245],[380,205,320,245,225],
                [388,195,315,225,210],[396,180,300,210,195],[404,190,315,195,250],[412,220,340,250,290],
                [420,250,360,290,320],[428,270,375,320,340],[436,285,390,340,305],[444,255,365,305,275],
                [452,235,350,275,255],[460,220,335,255,235],[468,205,325,235,215],[476,190,315,215,245],
                [484,210,335,245,280],[492,240,355,280,305],[500,255,365,305,330],[508,275,380,330,350],
                [516,295,395,350,370],[524,310,410,370,345],[532,285,385,345,315],[540,260,365,315,290],
                [548,245,350,290,270],[556,225,335,270,245],[564,210,325,245,225],[572,195,315,225,250],
                [580,220,340,250,285],[588,250,360,285,310],[596,270,375,310,335],[604,290,395,335,360],
                [612,315,415,360,390],[620,345,435,390,420],[628,370,455,420,440],[636,390,470,440,410],
                [644,350,445,410,365],[652,305,420,365,325],[660,260,390,325,275],[668,210,355,275,225],
                [676,160,320,225,175],[684,115,285,175,130],[692,75,250,130,90],[700,45,220,90,60]
              ].map(([x, high, low, open, close], i) => {              ].map(([x, high, low, open, close], i) => {
                const bullish = close < open;
                const bodyY = Math.min(open, close);
                const bodyHeight = Math.max(5, Math.abs(open - close));
                return <g key={x} className={"smc-candle " + (bullish ? "is-bullish" : "is-bearish")} style={{ animationDelay: (i * 0.105) + "s" }}>
                  <path className="smc-wick" d={"M" + x + " " + high + "V" + low}/>
                  <rect className="smc-body" x={x - 3.5} y={bodyY} width="7" height={bodyHeight} rx=".8"/>
                </g>;
              })}
            </g>
            <g className="smc-mss"><path d="M145 285H225 M225 285V260"/><text x="150" y="275">MSS</text></g>
            <g className="smc-equal-lows"><path d="M90 405H205"/><circle cx="110" cy="405" r="3"/><circle cx="190" cy="405" r="3"/><text x="118" y="425">xxx</text></g>
            <g className="smc-sweep"><path className="smc-sweep-stem" d="M770 405V465"/><circle className="smc-sweep-ring" cx="770" cy="465" r="13"/><circle cx="770" cy="465" r="3"/><text x="690" y="452">SWEEP</text></g>
            <g className="smc-poi"><rect x="205" y="365" width="590" height="92" fill="url(#smc-poi-fill)" stroke="#38bdf8" strokeOpacity=".9" strokeWidth="1.5"/><text x="500" y="420" textAnchor="middle">POI</text></g>
            <g className="smc-dollar-level"><path d="M260 300H700"/><text x="480" y="318" textAnchor="middle">$  💰  💰  $</text></g>
            <g className="smc-long-tool">
              <rect x="805" y="95" width="55" height="370" fill="url(#smc-long-fill)" stroke="#38bdf8" strokeOpacity=".6"/>
              <path d="M795 95H875 M795 365H875 M795 465H875"/>
              <path className="smc-entry-line" d="M795 365H875"/>
              <text x="832" y="120" textAnchor="middle">TP</text><text x="832" y="350" textAnchor="middle">LONG</text><text x="832" y="390" textAnchor="middle">ENTRY</text><text x="832" y="450" textAnchor="middle">SL</text>
            </g>
            <g className="smc-symbol"><rect x="755" y="82" width="78" height="25" rx="5" fill="#075985" stroke="#38bdf8"/><text x="794" y="99" textAnchor="middle">XAUUSD</text></g>
            <g className="smc-brand"><text x="500" y="482" textAnchor="middle">F❼ℜᴏᴇˣ ᵂᴇᴬｖᴱʀ</text></g>
          </svg>
          <TypewriterWelcome />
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
