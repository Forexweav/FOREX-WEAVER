import Link from "next/link";
import { desc, eq } from "drizzle-orm";
import { getDb, schema } from "@/db";
import { Shell } from "@/components/Shell";
import { requireDeveloperPermission } from "@/lib/guard";

export const dynamic = "force-dynamic";

export default async function DeveloperUsersPage() {
  const developer = await requireDeveloperPermission("view_users");
  const users = await getDb().select({
    username: schema.users.username,
    role: schema.users.role,
    status: schema.users.status,
    createdAt: schema.users.createdAt,
  }).from(schema.users)
    .where(eq(schema.users.status, "active"))
    .orderBy(desc(schema.users.createdAt))
    .limit(50);
  return <Shell user={developer}>
    <div className="mb-5"><Link href="/developer" className="text-sm underline">← Developer workspace</Link><h1 className="mt-2 text-2xl font-bold">Active user directory</h1><p className="mt-1 text-sm text-slate-600 dark:text-slate-400">Limited read-only view · latest 50 active accounts. Email addresses, account identifiers and private profile information are not shown.</p></div>
    <section className="card">
      <div className="overflow-x-auto"><table className="w-full min-w-[420px] text-left text-sm">
        <thead><tr className="border-b border-slate-200 text-xs text-slate-500 dark:border-slate-700"><th className="py-2 pr-3">Username</th><th className="py-2 pr-3">Role</th><th className="py-2 pr-3">Status</th><th className="py-2">Joined</th></tr></thead>
        <tbody>{users.map((account) => <tr key={account.username} className="border-b border-slate-100 last:border-0 dark:border-slate-800"><td className="py-3 pr-3 font-medium">{account.username}</td><td className="py-3 pr-3 capitalize">{account.role}</td><td className="py-3 pr-3 capitalize">{account.status.replaceAll("_", " ")}</td><td className="py-3">{new Intl.DateTimeFormat("en", { dateStyle: "medium" }).format(account.createdAt)}</td></tr>)}</tbody>
      </table></div>
      {!users.length && <p className="py-6 text-center text-sm text-slate-500">No active accounts found.</p>}
    </section>
  </Shell>;
}
