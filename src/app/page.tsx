import Link from "next/link";
import { redirect } from "next/navigation";
import { Shell } from "@/components/Shell";
import { getCurrentUser } from "@/lib/session";

export const dynamic = "force-dynamic";

export default async function Home({ searchParams }: { searchParams: Promise<{ deleted?: string }> }) {
  const user = await getCurrentUser();
  if (user) redirect("/dashboard");
  const sp = await searchParams;
  return (
    <Shell>
      {sp.deleted && <p role="status" className="mb-4 rounded-lg bg-green-50 p-3 text-green-800 dark:bg-green-950 dark:text-green-200">Your account has been deleted.</p>}
      <section className="py-8 text-center sm:py-16">
        <h1 className="text-3xl font-extrabold tracking-tight sm:text-5xl">Automated Smart Money trading on your own Deriv MT5 account</h1>
        <p className="mx-auto mt-4 max-w-2xl text-lg text-slate-700 dark:text-slate-300">
          Swing and scalping engines, daily loss protection, and control from any phone or computer. You keep ownership of your account and funds.
        </p>
        <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
          <Link href="/register" className="btn w-full sm:w-auto">Get free DEMO access</Link>
          <Link href="/login" className="btn-secondary w-full sm:w-auto">Log in</Link>
        </div>
        <p className="mt-3 text-sm text-slate-600 dark:text-slate-400">Full DEMO access is free for every account. LIVE access is not currently available.</p>
      </section>
      <p className="card text-sm text-slate-700 dark:text-slate-300">
        <strong>Risk warning:</strong> Trading leveraged products carries a high risk of loss. Daily loss limits are safeguards, not guarantees; slippage and gaps can cause losses to exceed them. Past results do not guarantee future results. Forex Weaver does not hold your trading funds.
      </p>
    </Shell>
  );
}
