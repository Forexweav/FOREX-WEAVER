import { Shell } from "@/components/Shell";
import { requireUser } from "@/lib/guard";

export const dynamic = "force-dynamic";
export const metadata = { title: "Help centre" };

const topics = [
  { title: "DEMO access", body: "Every registered user has permanent free DEMO access. LIVE trading and payment collection are not currently available." },
  { title: "Account security", body: "Use a unique password, verify your email address, and never share your login details or one-time verification links." },
  { title: "Trading status", body: "Forex Weaver is currently in a DEMO-only development stage. MT5 execution and automated order placement are not enabled from this dashboard." },
  { title: "Risk limits", body: "The dashboard displays the configured daily loss limits: Swing $10, Scalping $5 and Combined $15. These are safeguards, not guarantees; slippage and gaps can cause losses to exceed them." },
  { title: "Referrals", body: "Your personal referral link is available in Referrals. Referral counts are informational; commissions are not promised and depend on an owner-approved plan and eligible verified activity." },
  { title: "Profit screenshots", body: "If you share trading results outside this app, hide account numbers, names, email addresses and other private information. User-submitted screenshots are not independently verified." },
];

export default async function HelpPage() {
  const user = await requireUser();
  return (
    <Shell user={user}>
      <h1 className="mb-2 text-2xl font-bold">Help centre</h1>
      <p className="mb-5 text-sm text-slate-600 dark:text-slate-400">Guidance for using Forex Weaver safely.</p>
      <div className="space-y-3">
        {topics.map((topic) => <section className="card" key={topic.title}>
          <h2 className="font-semibold">{topic.title}</h2>
          <p className="mt-2 text-sm leading-relaxed text-slate-700 dark:text-slate-300">{topic.body}</p>
        </section>)}
      </div>
    </Shell>
  );
}
