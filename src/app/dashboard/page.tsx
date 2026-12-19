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
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2 px-1 text-left">
            <span className="text-xs font-semibold tracking-[0.22em] text-slate-400 sm:text-sm">EUR / USD · 1H · SMC STRUCTURE</span>
            <span className="text-[10px] font-medium tracking-widest text-slate-500">EDUCATIONAL ANIMATION</span>
          </div>
          <svg aria-label="Animated SMC example showing equal-low liquidity, a sweep, bullish break of structure, point of interest, dollar level and long position tool" role="img" viewBox="0 0 900 370" preserveAspectRatio="xMidYMid meet" className="smc-structure-chart block h-auto w-full">
            <defs>
              <linearGradient id="smc-poi-fill" x1="0" x2="0" y1="0" y2="1">
                <stop offset="0" stopColor="#94a3b8" stopOpacity=".12" />
                <stop offset="1" stopColor="#94a3b8" stopOpacity=".28" />
              </linearGradient>
              <linearGradient id="smc-profit-fill" x1="0" x2="0" y1="0" y2="1">
                <stop offset="0" stopColor="#22c55e" stopOpacity=".30" />
                <stop offset="1" stopColor="#22c55e" stopOpacity=".10" />
              </linearGradient>
              <linearGradient id="smc-stop-fill" x1="0" x2="0" y1="0" y2="1">
                <stop offset="0" stopColor="#ef4444" stopOpacity=".10" />
                <stop offset="1" stopColor="#ef4444" stopOpacity=".26" />
              </linearGradient>
            </defs>
            <rect x="2" y="2" width="896" height="364" rx="8" fill="#05070b" stroke="#334155" strokeOpacity=".55" />
            <g className="smc-grid" stroke="#475569" strokeOpacity=".22" strokeWidth="1">
              <path d="M20 70H880 M20 130H880 M20 190H880 M20 250H880 M20 310H880 M100 18V350 M200 18V350 M300 18V350 M400 18V350 M500 18V350 M600 18V350 M700 18V350 M800 18V350" />
            </g>

            <g className="smc-candles">
              {[
                [48,190,230,198,216],[70,205,248,218,238],[92,225,264,242,226],
                [114,212,250,228,244],[136,230,276,246,264],[158,244,280,266,252],
                [180,232,268,252,236],[202,230,280,238,260],[224,242,278,260,248],
                [246,230,284,250,270],[268,246,320,274,252],[290,228,264,252,236],
                [312,210,244,236,218],[334,190,228,218,198],[356,168,210,198,178],
                [378,150,190,178,158],[400,142,182,158,174],[422,154,198,174,190],
                [444,172,218,190,210],[466,194,238,210,228],[488,212,254,228,244],
                [510,220,256,244,226],[532,194,236,226,204],[554,172,214,204,182],
                [576,156,194,182,166],[598,142,180,166,150],[620,130,168,150,138],
                [642,128,170,138,156],[664,144,186,156,172]
              ].map(([x, high, low, open, close], i) => {
                const bullish = close < open;
                const bodyY = Math.min(open, close);
                const bodyHeight = Math.max(9, Math.abs(open - close));
                return (
                  <g key={x} className={"smc-candle " + (bullish ? "is-bullish" : "is-bearish")} style={{ animationDelay: (i * 0.23) + "s" }}>
                    <path className="smc-wick" d={"M" + x + " " + high + "V" + low} />
                    <rect className="smc-body" x={x - 4} y={bodyY} width="8" height={bodyHeight} rx="1" />
                  </g>
                );
              })}
            </g>

            <g className="smc-equal-lows">
              <path d="M112 280H270" />
              <circle cx="158" cy="280" r="3.5" />
              <circle cx="202" cy="280" r="3.5" />
              <text x="112" y="267">EQUAL LOWS / LIQUIDITY</text>
            </g>
            <g className="smc-sweep">
              <path className="smc-sweep-stem" d="M268 280V320" />
              <circle className="smc-sweep-ring" cx="268" cy="320" r="12" />
              <circle cx="268" cy="320" r="3.5" />
              <text x="282" y="326">LIQUIDITY SWEEP</text>
            </g>

            <g className="smc-bos">
              <path d="M292 207H386" />
              <path className="smc-bos-tick" d="M386 207V195" />
              <text x="390" y="198">BOS</text>
            </g>

            <g className="smc-poi">
              <rect x="430" y="222" width="158" height="48" rx="2" fill="url(#smc-poi-fill)" stroke="#cbd5e1" strokeOpacity=".8" />
              <text x="509" y="251" textAnchor="middle">POI</text>
            </g>

            <g className="smc-dollar-level">
              <path d="M594 242H710" />
              <text x="594" y="262">$　$　$　$</text>
            </g>

            <g className="smc-long-tool">
              <rect x="738" y="70" width="112" height="153" rx="2" fill="url(#smc-profit-fill)" stroke="#22c55e" strokeOpacity=".75" />
              <rect x="738" y="223" width="112" height="82" rx="2" fill="url(#smc-stop-fill)" stroke="#ef4444" strokeOpacity=".75" />
              <path d="M720 70H870 M710 223H875 M720 305H870" />
              <text x="794" y="98" textAnchor="middle">TAKE PROFIT</text>
              <text x="794" y="213" textAnchor="middle">LONG</text>
              <text x="794" y="291" textAnchor="middle">STOP LOSS</text>
              <text x="794" y="239" textAnchor="middle">ENTRY</text>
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
