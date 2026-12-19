import { redirect } from "next/navigation";
import { desc, eq } from "drizzle-orm";
import { getDb, schema } from "@/db";
import { Shell } from "@/components/Shell";
import { requireUser } from "@/lib/guard";

export const dynamic = "force-dynamic";
export const metadata = { title: "Feedback" };

async function submitFeedback(formData: FormData) {
  "use server";
  const user = await requireUser();
  const category = String(formData.get("category") ?? "");
  const body = String(formData.get("body") ?? "").trim();
  const rating = Number(formData.get("rating"));
  const allowed = ["general", "feature_suggestion", "bug_report", "trading_problem", "payment_problem", "performance_complaint"];
  if (!allowed.includes(category) || !Number.isInteger(rating) || rating < 1 || rating > 5 || body.length < 5 || body.length > 4000) {
    redirect("/feedback?error=invalid");
  }
  await getDb().insert(schema.feedback).values({
    userId: user.id,
    category: category as "general" | "feature_suggestion" | "bug_report" | "trading_problem" | "payment_problem" | "performance_complaint",
    rating,
    body,
  });
  redirect("/feedback?sent=1");
}

export default async function FeedbackPage({ searchParams }: { searchParams: Promise<{ sent?: string; error?: string }> }) {
  const user = await requireUser();
  const params = await searchParams;
  const items = await getDb().select({
    id: schema.feedback.id,
    category: schema.feedback.category,
    rating: schema.feedback.rating,
    body: schema.feedback.body,
    status: schema.feedback.status,
    adminResponse: schema.feedback.adminResponse,
    createdAt: schema.feedback.createdAt,
  }).from(schema.feedback).where(eq(schema.feedback.userId, user.id)).orderBy(desc(schema.feedback.createdAt)).limit(20);
  return (
    <Shell user={user}>
      <h1 className="mb-2 text-2xl font-bold">Feedback</h1>
      <p className="mb-5 text-sm text-slate-600 dark:text-slate-400">Send feedback to the Forex Weaver team and review your recent submissions.</p>
      {params.sent && <p role="status" className="mb-4 rounded-lg bg-green-50 p-3 text-sm text-green-800 dark:bg-green-950 dark:text-green-200">Your feedback was submitted.</p>}
      {params.error && <p role="alert" className="mb-4 rounded-lg bg-red-50 p-3 text-sm text-red-800 dark:bg-red-950 dark:text-red-200">Please check the category, rating and message, then try again.</p>}
      <form action={submitFeedback} className="card mb-5 max-w-2xl space-y-4">
        <div>
          <label className="label" htmlFor="category">Category</label>
          <select className="input" id="category" name="category" required>
            <option value="general">General</option><option value="feature_suggestion">Feature suggestion</option><option value="bug_report">Bug report</option><option value="trading_problem">Trading problem</option><option value="payment_problem">Payment problem</option><option value="performance_complaint">Performance complaint</option>
          </select>
        </div>
        <div>
          <label className="label" htmlFor="rating">Rating</label>
          <select className="input" id="rating" name="rating" required defaultValue="5">
            <option value="5">5 — Excellent</option><option value="4">4 — Good</option><option value="3">3 — Average</option><option value="2">2 — Poor</option><option value="1">1 — Very poor</option>
          </select>
        </div>
        <div>
          <label className="label" htmlFor="body">Your message</label>
          <textarea className="input min-h-32" id="body" name="body" minLength={5} maxLength={4000} required />
        </div>
        <button className="btn" type="submit">Submit feedback</button>
      </form>
      <h2 className="mb-3 text-lg font-semibold">Your recent feedback</h2>
      {items.length === 0 ? <p className="card text-sm text-slate-600 dark:text-slate-400">You have not submitted feedback yet.</p> : <div className="space-y-3">{items.map((item) => <article className="card" key={item.id}>
        <div className="flex flex-wrap justify-between gap-2"><span className="font-semibold capitalize">{item.category.replaceAll("_", " ")}</span><span className="text-xs text-slate-500">{item.status.replaceAll("_", " ")}</span></div>
        <p className="mt-2 whitespace-pre-wrap text-sm">{item.body}</p><p className="mt-2 text-xs text-slate-500">Rating: {item.rating}/5 · {item.createdAt.toLocaleDateString()}</p>
        {item.adminResponse && <div className="mt-3 rounded-lg bg-slate-100 p-3 text-sm dark:bg-slate-800"><strong>Team response</strong><p className="mt-1 whitespace-pre-wrap">{item.adminResponse}</p></div>}
      </article>)}</div>}
    </Shell>
  );
}
