import { desc } from "drizzle-orm";
import { Shell } from "@/components/Shell";
import { requireUser } from "@/lib/guard";
import { getDb, schema } from "@/db";

export const dynamic = "force-dynamic";
export const metadata = { title: "Announcements" };

export default async function AnnouncementsPage() {
  const user = await requireUser();
  const items = await getDb().select({
    id: schema.announcements.id,
    title: schema.announcements.title,
    body: schema.announcements.body,
    createdAt: schema.announcements.createdAt,
  }).from(schema.announcements)
    .orderBy(desc(schema.announcements.createdAt))
    .limit(100);

  return (
    <Shell user={user}>
      <div className="mb-5">
        <h1 className="text-2xl font-bold">Platform announcements</h1>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">Official updates published by the Forex Weaver owner.</p>
      </div>
      {items.length ? <div className="space-y-3">
        {items.map((item) => <article key={item.id} className="card">
          <h2 className="text-lg font-semibold">{item.title}</h2>
          <time className="mt-1 block text-xs text-slate-500">{new Intl.DateTimeFormat("en", { dateStyle: "medium", timeStyle: "short" }).format(item.createdAt)}</time>
          <p className="mt-3 whitespace-pre-wrap text-sm leading-relaxed">{item.body}</p>
        </article>)}
      </div> : <section className="card"><p className="text-sm text-slate-600 dark:text-slate-400">There are no platform announcements yet. New official updates will appear here.</p></section>}
    </Shell>
  );
}
