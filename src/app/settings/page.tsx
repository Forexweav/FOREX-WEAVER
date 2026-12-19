import Link from "next/link";
import { eq } from "drizzle-orm";
import { Shell } from "@/components/Shell";
import { ActionForm, Field } from "@/components/ActionForm";
import { changePasswordAction, deleteAccountAction } from "@/app/actions";
import { saveTradingPreferencesAction } from "./trading-actions";
import { requireUser } from "@/lib/guard";
import { getDb, schema } from "@/db";

export const dynamic = "force-dynamic";
export const metadata = { title: "Settings" };

type PreferenceRow = {
  fixedLot: string;
  dailyLossLimitMinor: number;
  dailyProfitTargetMinor: number | null;
  pauseOnTarget: boolean;
};

function dollars(minor: number | null | undefined, fallback: number) {
  return ((minor ?? fallback) / 100).toFixed(2);
}

function TradingPreferenceForm({ engine, row }: { engine: "swing" | "scalping"; row?: PreferenceRow }) {
  const isSwing = engine === "swing";
  const ceiling = isSwing ? 10 : 5;
  return (
    <section className="card">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-lg font-semibold">{isSwing ? "Swing" : "Scalping"}</h3>
        <span className="rounded-full bg-amber-100 px-3 py-1 text-xs font-semibold text-amber-900 dark:bg-amber-950 dark:text-amber-200">Engine disabled</span>
      </div>
      <p className="mb-4 text-sm text-slate-600 dark:text-slate-400">
        {isSwing ? "Set your preferred fixed lot and personal risk preferences for the Swing engine." : "You may save preferences, but Scalping remains locked until you provide and approve its exact strategy rules."}
      </p>
      <ActionForm action={saveTradingPreferencesAction} submit={`Save ${isSwing ? "Swing" : "Scalping"} preferences`}>
        <input type="hidden" name="engine" value={engine} />
        <Field label="Preferred fixed lot size" name="fixedLot" type="number" defaultValue={row?.fixedLot ?? "0.01"} hint="Allowed range: 0.01–10.00 lots. This is a saved preference, not an order instruction." />
        <Field label={`Daily loss limit (USD) — maximum $${ceiling}.00`} name="dailyLossLimit" type="number" defaultValue={dollars(row?.dailyLossLimitMinor, ceiling * 100)} hint={`You can lower this limit, but cannot raise it above $${ceiling}.00.`} />
        <Field label="Daily profit target (USD, optional)" name="dailyProfitTarget" type="number" required={false} defaultValue={row?.dailyProfitTargetMinor == null ? "" : dollars(row.dailyProfitTargetMinor, 0)} hint="Leave blank for no target. Reaching a target can be configured to pause new entries when trading is later approved." />
        <label className="flex items-start gap-2 text-sm">
          <input type="checkbox" name="pauseOnTarget" value="true" defaultChecked={row?.pauseOnTarget ?? false} className="mt-1" />
          <span>Pause new entries if the daily profit target is reached (preference only).</span>
        </label>
      </ActionForm>
    </section>
  );
}

export default async function Settings() {
  const user = await requireUser();
  const db = getDb();
  const rows = await db.select().from(schema.engineSettings).where(eq(schema.engineSettings.userId, user.id));
  const byEngine = Object.fromEntries(rows.map((row) => [row.engine, row])) as Partial<Record<"swing" | "scalping", PreferenceRow>>;

  return (
    <Shell user={user}>
      <h1 className="mb-4 text-2xl font-bold">Account settings</h1>
      <section className="mb-5">
        <h2 className="mb-3 text-xl font-semibold">Trading preferences</h2>
        <p className="mb-4 text-sm text-slate-600 dark:text-slate-400">
          DEMO access remains free. These preferences are saved to your account only; they do not connect to Deriv, activate an engine, create a signal, or place a trade. Amounts are in USD.
        </p>
        <div className="grid gap-4 lg:grid-cols-2">
          <TradingPreferenceForm engine="swing" row={byEngine.swing} />
          <TradingPreferenceForm engine="scalping" row={byEngine.scalping} />
        </div>
        <div className="mt-4 rounded-xl border border-amber-300 p-4 text-sm dark:border-amber-800">
          <h3 className="font-semibold">Capital-protection limits</h3>
          <ul className="mt-2 list-disc space-y-1 pl-5">
            <li>Swing daily loss limit cannot exceed $10.00.</li>
            <li>Scalping daily loss limit cannot exceed $5.00 and its engine stays disabled pending approved rules.</li>
            <li>The combined daily loss ceiling remains $15.00 and takes priority over individual engine limits.</li>
            <li>Neither preference can enable live trading or order execution.</li>
          </ul>
        </div>
      </section>
      <div className="grid gap-4 lg:grid-cols-2">
        <section className="card">
          <h2 className="mb-3 text-lg font-semibold">Account</h2>
          <dl className="space-y-1 text-sm">
            <div><dt className="inline font-medium">Email: </dt><dd className="inline">{user.email} {user.emailVerifiedAt ? "(verified)" : "(not verified)"}</dd></div>
            <div><dt className="inline font-medium">Role: </dt><dd className="inline capitalize">{user.role}</dd></div>
          </dl>
        </section>
        <section className="card">
          <h2 className="mb-3 text-lg font-semibold">Change password</h2>
          <ActionForm action={changePasswordAction} submit="Change password">
            <Field label="Current password" name="current" type="password" autoComplete="current-password" />
            <Field label="New password" name="next" type="password" autoComplete="new-password" hint="At least 10 characters. You will be signed out everywhere." />
          </ActionForm>
        </section>
        <section className="card">
          <h2 className="mb-2 text-lg font-semibold">Your data</h2>
          <p className="mb-3 text-sm">Download a copy of your account data. Passwords and broker credentials are never included.</p>
          <Link href="/api/me/export" prefetch={false} className="btn-secondary" download>Download my data (JSON)</Link>
        </section>
        <section className="card border-red-300 dark:border-red-800">
          <h2 className="mb-2 text-lg font-semibold text-red-800 dark:text-red-300">Delete account</h2>
          <p className="mb-3 text-sm">This permanently removes your profile and settings. Payment records, if any, are kept in anonymised form for accounting.</p>
          <ActionForm action={deleteAccountAction} submit="Delete my account" danger>
            <Field label="Password" name="password" type="password" autoComplete="current-password" />
            <Field label="Type DELETE to confirm" name="confirm" />
          </ActionForm>
        </section>
      </div>
    </Shell>
  );
}
