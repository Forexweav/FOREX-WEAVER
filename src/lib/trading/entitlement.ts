export type SubscriptionFacts = {
  status: "trial" | "active" | "expired" | "cancelled" | "permanent";
  trialEndsAt?: Date | null;
  currentPeriodEnd?: Date | null;
};

export type Entitlement = {
  canOpenNewEntries: boolean;
  reason: string;
  /** Existing positions are NEVER closed because of subscription state. Always false. */
  closeExistingPositions: false;
  /** Existing positions keep their SL/TP and continue to be managed while the user's terminal runs. */
  manageExistingPositions: true;
};

const keep = { closeExistingPositions: false, manageExistingPositions: true } as const;

/** Decides only whether NEW entries are allowed. Never grants permission to close anything. */
export function tradingEntitlement(sub: SubscriptionFacts | null | undefined, now: Date = new Date()): Entitlement {
  if (!sub) return { ...keep, canOpenNewEntries: false, reason: "No subscription" };
  switch (sub.status) {
    case "permanent":
      return { ...keep, canOpenNewEntries: true, reason: "Permanent developer access" };
    case "trial":
      return sub.trialEndsAt && sub.trialEndsAt > now
        ? { ...keep, canOpenNewEntries: true, reason: "Free trial active" }
        : { ...keep, canOpenNewEntries: false, reason: "Free trial ended" };
    case "active":
      return sub.currentPeriodEnd && sub.currentPeriodEnd > now
        ? { ...keep, canOpenNewEntries: true, reason: "Subscription active" }
        : { ...keep, canOpenNewEntries: false, reason: "Subscription period ended" };
    default:
      return { ...keep, canOpenNewEntries: false, reason: "Subscription not active" };
  }
}
