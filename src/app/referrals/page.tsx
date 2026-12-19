import { desc, eq, sql } from "drizzle-orm";
import { getDb, schema } from "@/db";
import { Shell } from "@/components/Shell";
import { requireUser } from "@/lib/guard";
import { appUrl } from "@/lib/email";

export const dynamic = "force-dynamic";
export const metadata = { title: "Referrals" };

export default async function ReferralsPage() {
  const user = await requireUser();
  const db = getDb();
  const link = `${appUrl()}/register?ref=${encodeURIComponent(user.referralCode)}`;
  const people = await db.select({
    username: schema.users.username,
    createdAt: schema.referrals.createdAt,
    flagged: schema.referrals.flagged,
  }).from(schema.referrals)
    .innerJoin(schema.users, eq(schema.users.id, schema.referrals.referredUserId))
    .where(eq(schema.referrals.referrerUserId, user.id))
    .orderBy(desc(schema.referrals.createdAt)).limit(100);
  const totals = await db.select({
    status: schema.commissions.status,
    amount: sql<number>`coalesce(sum(${schema.commissions.amountMinor}), 0)::int`,
    count: sql<number>`count(*)::int`,
  }).from(schema.commissions)
    .innerJoin(schema.referrals, eq(schema.referrals.id, schema.commissions.referralId))
    .where(eq(schema.referrals.referrerUserId, user.id))
    .groupBy(schema.commissions.status);
  const amount = (minor: number) => `$${(minor / 100).toFixed(2)}`;
  return (
    <Shell user={user}>
      <h1 className="mb-2 text-2xl font-bold">Your referrals</h1>
      <p className="mb-5 text-sm text-slate-600 dark:text-slate-400">Invite people to create their own free DEMO account.</p>
      <section className="card mb-4">
        <h2 className="font-semibold">Your referral link</h2>
        <p className="my-3 break-all rounded-lg bg-slate-100 p-3 font-mono text-sm dark:bg-slate-800">{link}</p>
        <p className="text-xs text-slate-500">Share this link. Referral activity does not create guaranteed income.</p>
      </section>
      <section className="grid gap-3 sm:grid-cols-2">
        <div className="card"><p className="text-sm text-slate-500">Registered referrals</p><p className="mt-1 text-2xl font-bold">{people.length}</p></div>
        <div className="card"><p className="text-sm text-slate-500">Commission records</p><p className="mt-1 text-2xl font-bold">{totals.reduce((n, x) => n + x.count, 0)}</p></div>
      </section>
      <section className="card mt-4">
        <h2 className="mb-3 font-semibold">Recorded commissions</h2>
        {totals.length === 0 ? <p className="text-sm text-slate-500">No commissions have been recorded. The affiliate plan and eligibility rules must be approved before earnings can be generated.</p> : <div className="space-y-2">{totals.map((item) => <div className="flex justify-between gap-3 text-sm" key={item.status}><span className="capitalize">{item.status}</span><span>{amount(item.amount)} ({item.count})</span></div>)}</div>}
      </section>
      <section className="card mt-4">
        <h2 className="mb-3 font-semibold">People who joined</h2>
        {people.length === 0 ? <p className="text-sm text-slate-500">No one has joined through your link yet.</p> : <ul className="divide-y divide-slate-200 dark:divide-slate-700">{people.map((person, i) => <li className="flex justify-between gap-3 py-3 text-sm" key={i}><span>{person.username}{person.flagged ? " · under review" : ""}</span><time className="text-slate-500">{person.createdAt.toLocaleDateString()}</time></li>)}</ul>}
      </section>
    </Shell>
  );
}
