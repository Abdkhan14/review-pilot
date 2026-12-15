import type { Business } from "@prisma/client";
import { countOf, shortDate } from "@/lib/format";
import { isDailyCapped } from "@/lib/handoff";
import type { AppLimits } from "@/lib/settings";

export type Plan = "assisted" | "basic" | "trial" | "inactive";

/** The plans an owner buys through Stripe. */
export type PaidPlan = "basic" | "assisted";

export function isPaidPlan(value: string | undefined): value is PaidPlan {
  return value === "basic" || value === "assisted";
}

export type PlanCardState =
  | "trial"
  | "basic"
  | "assisted"
  | "ending"
  | "past_due"
  | "fell_back"
  | "sponsored"
  | "inactive";

export type ScanOutcome = "drafts" | "google" | "daily_cap" | "inactive";

export type PlanFields = Pick<
  Business,
  | "sponsoredPlan"
  | "subscriptionStatus"
  | "cancelAtPeriodEnd"
  | "basicPaidAt"
  | "trialStartedAt"
  | "trialGenerations"
  | "trialHandoffs"
>;

type TrialLimits = Pick<AppLimits, "trial.generationLimit" | "trial.handoffLimit">;

export const PLAN_PRICES = {
  basic: { price: "$20", period: "once", short: "$20" },
  assisted: { price: "$5", period: "/ month", short: "$5/mo" },
} as const;

/** Values of Business.sponsoredPlan, a plan an admin gives for free. */
export const SPONSORED_PLAN = { basic: "BASIC", assisted: "ASSISTED" } as const;

export type SponsoredPlan = (typeof SPONSORED_PLAN)[keyof typeof SPONSORED_PLAN];

/** Display names for Business.sponsoredPlan values. */
export const SPONSORED_PLAN_NAMES: Record<string, "Basic" | "Assisted"> = {
  [SPONSORED_PLAN.basic]: "Basic",
  [SPONSORED_PLAN.assisted]: "Assisted",
};

/** Stripe keeps a past-due subscription running while it retries the card. */
export function isLiveSubscription(status: string | null): boolean {
  return status === "active" || status === "past_due";
}

/** Whether the owner has already paid for `plan` on this QR, so checking out again would double-charge. */
export function hasPaidFor(b: Pick<PlanFields, "basicPaidAt" | "subscriptionStatus">, plan: PaidPlan): boolean {
  return plan === "basic" ? b.basicPaidAt !== null : isLiveSubscription(b.subscriptionStatus);
}

function hasBasic(b: PlanFields): boolean {
  return b.sponsoredPlan === SPONSORED_PLAN.basic || b.basicPaidAt !== null;
}

/** Trial generations and handoffs still available, never below zero. */
export function trialRemaining(b: PlanFields, limits: TrialLimits) {
  return {
    generations: Math.max(0, limits["trial.generationLimit"] - b.trialGenerations),
    handoffs: Math.max(0, limits["trial.handoffLimit"] - b.trialHandoffs),
  };
}

function trialActive(b: PlanFields, limits: TrialLimits): boolean {
  if (!b.trialStartedAt) return false;
  const left = trialRemaining(b, limits);
  return left.generations > 0 && left.handoffs > 0;
}

/** What a scan of this QR does right now. Assisted beats Basic, which beats the trial. */
export function effectivePlan(b: PlanFields, limits: TrialLimits): Plan {
  if (b.sponsoredPlan === SPONSORED_PLAN.assisted || isLiveSubscription(b.subscriptionStatus)) return "assisted";
  if (hasBasic(b)) return "basic";
  if (trialActive(b, limits)) return "trial";
  return "inactive";
}

/** Which version of the plan card the owner sees. */
export function planCardState(b: PlanFields, limits: TrialLimits): PlanCardState {
  if (b.subscriptionStatus === "past_due") return "past_due";
  if (b.subscriptionStatus === "active") return b.cancelAtPeriodEnd ? "ending" : "assisted";
  if (b.sponsoredPlan) return "sponsored";
  if (hasBasic(b)) return b.subscriptionStatus === "canceled" ? "fell_back" : "basic";
  return trialActive(b, limits) ? "trial" : "inactive";
}

/** Why the QR is on its plan, for the admin page, e.g. "subscription active". */
export function planReason(b: PlanFields & Pick<Business, "currentPeriodEnd">, limits: TrialLimits): string {
  switch (planCardState(b, limits)) {
    case "assisted":
      return "subscription active";
    case "ending":
      return b.currentPeriodEnd ? `subscription ends ${shortDate(b.currentPeriodEnd)}` : "subscription ending";
    case "past_due":
      return "card failed, Stripe retrying";
    case "sponsored":
      return "sponsored";
    case "basic":
      return "one-time payment";
    case "fell_back":
      return "Assisted ended, Basic paid";
    case "trial": {
      const left = trialRemaining(b, limits);
      return `trial, ${countOf(left.generations, "generation")} and ${countOf(left.handoffs, "handoff")} left`;
    }
    case "inactive":
      return b.trialStartedAt ? "trial used up" : "never had a plan";
  }
}

/** What the scan page shows, given the plan and today's handoffs against the QR's cap. */
export function scanOutcome(plan: Plan, handoffsToday: number, cap: number | null): ScanOutcome {
  switch (plan) {
    case "basic":
      return "google";
    case "inactive":
      return "inactive";
    case "trial":
      return "drafts";
    case "assisted":
      return cap !== null && isDailyCapped(handoffsToday, cap) ? "daily_cap" : "drafts";
  }
}

/** Shop notes and menu items only feed drafts, so only these plans have a use for them. */
export function writesDrafts(plan: Plan): boolean {
  return plan === "assisted" || plan === "trial";
}

/** Test scans skip all counting, so only the QR's owner or an admin may run one. */
export function canTestScan(
  user: { id: string; role: string | null } | null,
  b: Pick<Business, "ownerId">,
): boolean {
  if (!user) return false;
  return user.role === "admin" || user.id === b.ownerId;
}
