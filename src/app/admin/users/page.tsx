import Link from "next/link";
import { and, count, desc, ilike, or, eq } from "drizzle-orm";
import { getDb, schema } from "@/db";
import { Shell } from "@/components/Shell";
import { requireOwner } from "@/lib/guard";

export const dynamic = "force-dynamic";
const PAGE_SIZE = 20;

export default async function AdminUsersPage({ searchParams }: { searchParams: Promise<{ q?: string; status?: string; page?: string }> }) {
  const owner = await requireOwner();
  const params = await searchParams;
  const q = (params.q ?? "").trim().slice(0, 80);
  const status = ["active", "suspended", "pending_deletion"].includes(params.status ?? "") ? params.status! : "all";
  const page = Math.max(1, Math.min(10000, Number.parseInt(params.page ?? "1", 10) || 1));
  const filters = [];
  if (q) {
    const term = `%${q.replace(/[%_\\]/g, "\\$&")}%`;
    filters.push(or(ilike(schema.users.username, term), ilike(schema.users.email, term), ilike(schema.users.accountId, term))!);
  }
  if (status !== "all") filters.push(eq(schema.users.status, status as "active" | "suspended" | "pending_deletion"));
  const where = filters.length ? and(...filters) : undefined;
  const db = getDb();
  const [[total], users] = await Promise.all([
    db.select({ value: count() }).from(schema.users).where(where),
    db.select({ id: schema.users.id, accountId: schema.users.accountId, username: schema.users.username, email: schema.users.email, role: schema.users.role, status: schema.users.status, createdAt: schema.users.createdAt })
      .from(schema.users).where(where).orderBy(desc(schema.users.createdAt)).limit(PAGE_SIZE).offset((page - 1) * PAGE_SIZE),
  ]);
  const pages = Math.max(1, Math.ceil(total.value / PAGE_SIZE));
  const query = (next: number) => `/admin/users?q=${encodeURIComponent(q)}&status=${status}&page=${next}`;
  return <Shell user={owner}>
    <div className="mb-5"><Link href="/admin" className="text-sm underline">← Admin dashboard</Link><h1 className="mt-2 text-2xl font-bold">User management</h1><p className="mt-1 text-sm text-slate-600 dark:text-slate-400">{total.value.toLocaleString("en")} matching accounts · read-only directory with separately audited controls</p></div>
    <form method="get" className="card mb-4 grid gap-3 sm:grid-cols-[1fr_180px_auto]">
      <div><label htmlFor="q" className="label">Search username, email or account ID</label><input id="q" name="q" defaultValue={q} maxLength={80} className="input" placeholder="Search accounts"/></div>
      <div><label htmlFor="status" className="label">Account status</label><select id="status" name="status" defaultValue={status} className="input"><option value="all">All statuses</option><option value="active">Active</option><option value="suspended">Suspended</option><option value="pending_deletion">Pending deletion</option></select></div>
      <div className="flex items-end"><button className="btn w-full">Search</button></div>
    </form>
    <section className="card">
      {users.length ? <div className="overflow-x-auto"><table className="w-full min-w-[680px] text-left text-sm"><thead><tr className="border-b border-slate-200 text-xs text-slate-500 dark:border-slate-700"><th className="py-2 pr-3">Account</th><th className="py-2 pr-3">Email</th><th className="py-2 pr-3">Role</th><th className="py-2 pr-3">Status</th><th className="py-2">Registered</th></tr></thead><tbody>{users.map((u) => <tr key={u.id} className="border-b border-slate-100 last:border-0 dark:border-slate-800"><td className="py-3 pr-3"><Link className="font-semibold underline" href={`/admin/users/${u.id}`}>{u.username}</Link><span className="block font-mono text-xs text-slate-500">{u.accountId}</span></td><td className="py-3 pr-3">{u.email}</td><td className="py-3 pr-3 capitalize">{u.role}</td><td className="py-3 pr-3 capitalize">{u.status.replaceAll("_", " ")}</td><td className="py-3">{new Intl.DateTimeFormat("en", { dateStyle: "medium" }).format(u.createdAt)}</td></tr>)}</tbody></table></div> : <p className="py-6 text-center text-sm text-slate-500">No matching accounts.</p>}
      <div className="mt-4 flex items-center justify-between gap-3 border-t border-slate-100 pt-3 text-sm dark:border-slate-800"><span>Page {page} of {pages}</span><div className="flex gap-2">{page > 1 && <Link className="btn-secondary" href={query(page - 1)}>Previous</Link>}{page < pages && <Link className="btn-secondary" href={query(page + 1)}>Next</Link>}</div></div>
    </section>
  </Shell>;
}
