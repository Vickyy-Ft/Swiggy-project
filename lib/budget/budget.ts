import { DELIVERY_FEE, TAX_RATE } from "@/lib/budget/coupons";
import { NUDGE_THRESHOLD } from "@/lib/skip/model";
import type { Profile } from "@/lib/types";

/** Max nudges per student per week. Configurable; default 2. */
export const MAX_NUDGES_PER_WEEK = 2;

export function remainingBudget(monthlyBudget: number, spentThisMonth: number): number {
  return Math.max(0, monthlyBudget - spentThisMonth);
}

/**
 * Per-meal cap can never exceed what is left of the monthly budget.
 * Applies to the food subtotal before coupons.
 */
export function effectiveMealCap(
  profile: Pick<Profile, "perMealCap" | "monthlyBudget">,
  spentThisMonth: number,
): number {
  return Math.max(0, Math.min(profile.perMealCap, remainingBudget(profile.monthlyBudget, spentThisMonth)));
}

/** Conservative no-coupon payable estimate used to keep monthly budget safe. */
export function estimatedPayableNoCoupon(price: number): number {
  return price + DELIVERY_FEE + Math.round(price * TAX_RATE);
}

export interface CandidateBudgetCheck {
  price: number;
  profile: Pick<Profile, "perMealCap" | "monthlyBudget">;
  spentThisMonth: number;
}

/** Hard guard used on every candidate before it can become a pick. */
export function fitsBudget({ price, profile, spentThisMonth }: CandidateBudgetCheck): boolean {
  const remaining = remainingBudget(profile.monthlyBudget, spentThisMonth);
  if (price > profile.perMealCap) return false;
  if (price > remaining) return false;
  return estimatedPayableNoCoupon(price) <= remaining;
}

export type NudgeBlockReason = "ok" | "below-threshold" | "quota-reached" | "already-nudged";

export interface NudgeEligibilityArgs {
  probability: number;
  nudgesThisWeek: number;
  nudgeLimit?: number;
  alreadyNudgedMeal: boolean;
}

/** Validate inputs, then check threshold + weekly quota + duplicate guard. */
export type NudgeEligibility =
  | { allowed: true; reason: "ok" }
  | { allowed: false; reason: Exclude<NudgeBlockReason, "ok"> };

export function canSendNudge({
  probability,
  nudgesThisWeek,
  nudgeLimit = MAX_NUDGES_PER_WEEK,
  alreadyNudgedMeal,
}: NudgeEligibilityArgs): NudgeEligibility {
  if (alreadyNudgedMeal) return { allowed: false, reason: "already-nudged" };
  if (probability < NUDGE_THRESHOLD) return { allowed: false, reason: "below-threshold" };
  if (nudgesThisWeek >= nudgeLimit) return { allowed: false, reason: "quota-reached" };
  return { allowed: true, reason: "ok" };
}
