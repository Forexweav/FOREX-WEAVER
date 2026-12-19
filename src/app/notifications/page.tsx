import { and, desc, eq, isNull, sql } from "drizzle-orm";
import { Shell } from "@/components/Shell";
import { requireUser } from "@/lib/guard";
import { getDb, schema } from "@/db";
import { markAllNotificationsReadAction, markNotificationReadAction } from "./actions";

export const dynamic = "force-dynamic";
export const metadata = { title: "Notifications" };

export default async function NotificationsPage() {
  const user = await requireUser();
  const db = getDb();
  const [items, [unread]] = await Promise.all([
    db.select({
      id: schema.notifications.id,
      type: schema.notifications.type,
      body: schema.notifications.body,
      readAt: schema.notifications.readAt,
      createdAt: schema.notifications.createdAt,
    }).from(schema.notifications)
      .where(eq(schema.notifications.userId, user.id))
      .orderBy(desc(schema.notifications.createdAt))
      .limit(100),
    db.select({ count: sql<number>`count(*)::int` }).from(schema.notifications)
      .where(and(eq(schema.notifications.userId, user.id), isNull(schema.notifications.readAt))),
  ]);

  return (
    <Shell user={user}>
      <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">Notifications</h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">{unread.count} unread · showing your latest {items.length} updates</p>
        </div>
        {unread.count > 0 && <form action={markAllNotificationsReadAction}><button className="btn-secondary" type="submit">Mark all as read</button></form>}
      </div>
      {items.length ? <div className="space-y-3">
        {items.map((item) => <article key={item.id} className={item.readAt ? "card opacity-80" : "card border-blue-300 dark:border-blue-800"}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="font-semibold capitalize">{item.type.replaceAll("_", " ")}</p>
            <span className={item.readAt ? "text-xs text-slate-500" : "text-xs font-semibold text-blue-700 dark:text-blue-300"}>{item.readAt ? "Read" : "Unread"}</span>
          </div>
          <p className="mt-2 whitespace-pre-wrap text-sm">{item.body}</p>
          <time className="mt-2 block text-xs text-slate-500">{new Intl.DateTimeFormat("en", { dateStyle: "medium", timeStyle: "short" }).format(item.createdAt)}</time>
          {!item.readAt && <form action={markNotificationReadAction} className="mt-3">
            <input type="hidden" name="notificationId" value={item.id} />
            <button className="text-sm font-semibold text-blue-700 underline dark:text-blue-300" type="submit">Mark as read</button>
          </form>}
        </article>)}
      </div> : <section className="card"><p className="text-sm text-slate-600 dark:text-slate-400">You have no notifications yet. Important account updates will appear here.</p></section>}
    </Shell>
  );
}
