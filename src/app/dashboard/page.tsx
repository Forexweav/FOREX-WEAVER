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
      <section
        className="relative mb-5 min-h-[620px] overflow-hidden rounded-2xl border border-slate-800 bg-black px-3 py-6 text-white shadow-lg sm:min-h-[700px] sm:px-7 sm:py-8"
        aria-labelledby="welcome-title"
      >
        <video
          className="absolute inset-0 h-full w-full object-cover object-top"
          src="/VID-20261219-WA0127.mp4"
          autoPlay
          muted
          loop
          playsInline
          preload="auto"
          aria-hidden="true"
        />
        <div className="absolute inset-0 bg-black/35" aria-hidden="true" />
        <div className="relative z-10 mx-auto max-w-5xl">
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
