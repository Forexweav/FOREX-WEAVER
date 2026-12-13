/**
 * Stage 2 safety policy. These are CODE constants, not environment settings, so a misconfigured
 * server cannot switch real-money trading or order placement on. Changing them requires a code
 * change that the owner has approved, reviewed and released.
 */
export const REAL_TRADING_SUPPORTED = false as const;
export const ORDER_PLACEMENT_SUPPORTED = false as const;
export const SCALPING_SUPPORTED = false as const;

/**
 * Servers accepted as demo. UNVERIFIED default: the real server names must be confirmed in the
 * M1 read-only test on a Deriv demo account. Exact, case-sensitive match only.
 */
export function demoServerAllowlist(env: NodeJS.ProcessEnv = process.env): string[] {
  const raw = env.DEMO_SERVER_ALLOWLIST ?? "Deriv-Demo";
  return raw.split(",").map((s) => s.trim()).filter(Boolean);
}

export type AccountFacts = {
  server: string;
  /** As reported by the terminal after login. Anything other than "demo" fails closed. */
  tradeMode?: "demo" | "contest" | "real" | string;
};

export type DemoCheck = { ok: true } | { ok: false; reason: string };

/** Lock 2 and 3: used at connect time and again immediately before any order (orders are off in Stage 2). */
export function checkDemoAccount(facts: AccountFacts, env: NodeJS.ProcessEnv = process.env): DemoCheck {
  if (!demoServerAllowlist(env).includes(facts.server)) {
    return { ok: false, reason: `Server "${facts.server}" is not an approved demo server` };
  }
  if (facts.tradeMode === undefined) return { ok: false, reason: "Account type could not be confirmed as demo" };
  if (facts.tradeMode !== "demo") return { ok: false, reason: "The terminal reports this is not a demo account" };
  return { ok: true };
}

/** Single choke point every future order path must call. In Stage 2 it always refuses. */
export function mayPlaceOrder(): { allowed: false; reason: string } {
  return { allowed: false, reason: "Order placement is disabled: signal-only mode until the owner approves entry, stop-loss and take-profit rules" };
}
