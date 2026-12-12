import { eq } from "drizzle-orm";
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
  const sub = acct?.subscription;
  const [risk] = await db.select().from(schema.accountRiskSettings).where(eq(schema.accountRiskSettings.userId, user.id));
  const engines = await db.select().from(schema.engineSettings).where(eq(schema.engineSettings.userId, user.id));
  const e = Object.fromEntries(engines.map((x) => [x.engine, x]));

  let subText = "No subscription";
  if (sub?.status === "permanent") subText = "Permanent developer access";
  else if (sub?.status === "trial" && sub.trialEndsAt) {
    const days = Math.ceil((sub.trialEndsAt.getTime() - Date.now()) / 86_400_000);
    subText = days > 0 ? `Free trial — ${days} day${days === 1 ? "" : "s"} left` : "Free trial ended";
  } else if (sub) subText = sub.status === "active" ? "Active" : "Expired";

  return (
    <Shell user={user}>
      <h1 className="mb-4 text-2xl font-bold">Welcome, {acct?.profile?.displayName ?? user.username}</h1>

      {!user.emailVerifiedAt && (
        <div className="card mb-4 border-amber-300 bg-amber-50 dark:border-amber-700 dark:bg-amber-950">
          <p className="mb-3 text-sm">Please verify your email address. We sent a link when you registered.</p>
          <ActionForm action={resendVerificationAction} submit="Resend verification email"><span /></ActionForm>
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-3">
        <section className="card"><h2 className="text-sm font-medium text-slate-600 dark:text-slate-400">Account ID</h2><p className="mt-1 font-mono text-lg">{user.accountId}</p></section>
        <section className="card"><h2 className="text-sm font-medium text-slate-600 dark:text-slate-400">Subscription</h2><p className="mt-1 text-lg">{subText}</p></section>
        <section className="card"><h2 className="text-sm font-medium text-slate-600 dark:text-slate-400">Account mode</h2><p className="mt-1 text-lg font-semibold uppercase">{risk?.activeMode ?? "demo"}</p></section>
      </div>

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
