"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { eq } from "drizzle-orm";
import { getDb, schema } from "@/db";
import type { FormState } from "@/app/actions";
import { getCurrentUser } from "@/lib/session";

const value = (form: FormData, key: string) => String(form.get(key) ?? "").trim();

function moneyToMinor(input: string, optional = false): number | null {
  if (optional && input === "") return null;
  if (!/^(?:0|[1-9]\\d{0,5})(?:\\.\\d{1,2})?$/.test(input)) throw new Error("Enter a valid USD amount with up to two decimal places.");
  const amount = Math.round(Number(input) * 100);
  if (!Number.isSafeInteger(amount) || amount < 1 || amount > 10_000_000) throw new Error("Amount must be between $0.01 and $100,000.00.");
  return amount;
}

export async function saveTradingPreferencesAction(_: FormState, form: FormData): Promise<FormState> {
  const user = await getCurrentUser();
  if (!user) redirect("/login");

  try {
    const engine = value(form, "engine");
    if (engine !== "swing" && engine !== "scalping") throw new Error("Invalid trading engine.");

    const lot = value(form, "fixedLot");
    if (!/^(?:0\\.\\d{1,2}|[1-9]\\d?(?:\\.\\d{1,2})?)$/.test(lot)) throw new Error("Enter a lot size from 0.01 to 10.00, using up to two decimal places.");
    const lotNumber = Number(lot);
    if (!Number.isFinite(lotNumber) || lotNumber < 0.01 || lotNumber > 10) throw new Error("Lot size must be between 0.01 and 10.00.");

    const loss = moneyToMinor(value(form, "dailyLossLimit"));
    const target = moneyToMinor(value(form, "dailyProfitTarget"), true);
    const ceiling = engine === "swing" ? 1000 : 500;
    if (loss === null || loss > ceiling) throw new Error(engine === "swing"
      ? "Swing daily loss limit must be between $0.01 and $10.00."
      : "Scalping daily loss limit must be between $0.01 and $5.00.");

    const db = getDb();
    await db.insert(schema.engineSettings).values({
      userId: user.id,
      engine,
      enabled: false,
      lotMode: "fixed",
      fixedLot: lotNumber.toFixed(2),
      dailyLossLimitMinor: loss,
      dailyProfitTargetMinor: target,
      pauseOnTarget: value(form, "pauseOnTarget") === "true",
    }).onConflictDoUpdate({
      target: [schema.engineSettings.userId, schema.engineSettings.engine],
      set: {
        lotMode: "fixed",
        fixedLot: lotNumber.toFixed(2),
        dailyLossLimitMinor: loss,
        dailyProfitTargetMinor: target,
        pauseOnTarget: value(form, "pauseOnTarget") === "true",
        updatedAt: new Date(),
      },
    });

    revalidatePath("/settings");
    revalidatePath("/dashboard");
    return { ok: "Trading preferences saved. Trading engines remain disabled." };
  } catch (error) {
    return { error: error instanceof Error ? error.message : "Unable to save preferences. Please try again." };
  }
}
