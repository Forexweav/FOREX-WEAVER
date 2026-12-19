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
                [28,12,150,18,145],[42,35,205,145,198],[56,90,255,198,250],[70,150,315,250,302],[84,240,355,302,345],[98,300,380,345,360],
                [112,335,395,360,378],[126,340,405,378,392],[140,315,385,392,335],[154,290,370,335,305],[168,285,380,305,360],[182,330,410,360,395],
                [196,345,420,395,375],[210,315,400,375,330],[224,285,375,330,300],[238,270,360,300,315],[252,280,365,315,340],
                [266,250,345,340,265],[280,220,325,265,235],[294,195,305,235,210],[308,165,285,210,180],[322,135,265,180,150],[336,120,250,150,130],
                [350,125,270,130,205],[364,170,315,205,270],[378,220,340,270,310],[392,250,355,310,330],[406,270,365,330,300],
                [420,245,350,300,275],[434,220,330,275,240],[448,205,315,240,220],[462,190,305,220,250],[476,215,325,250,285],
                [490,250,350,285,315],[504,270,365,315,340],[518,280,375,340,300],[532,230,345,300,260],[546,210,325,260,235],
                [560,190,310,235,210],[574,180,300,210,245],[588,210,330,245,280],[602,240,350,280,310],[616,260,365,310,335],
                [630,285,385,335,360],[644,305,400,360,330],[658,270,370,330,300],[672,245,350,300,275],[686,220,330,275,250],
                [700,205,315,250,230],[714,195,310,230,265],[728,220,340,265,300],[742,250,365,300,330],[756,285,405,330,390],
                [770,325,445,390,430],[784,355,465,430,405],[798,300,440,405,335],[812,220,390,335,245],[826,135,330,245,160],[840,55,270,160,85]
              ].map(([x, high, low, open, close], i) => {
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
