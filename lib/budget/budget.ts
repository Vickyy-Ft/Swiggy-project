import {
  DEFAULT_PRICING,
  priceCart,
  type PricingAssumptions,
} from "@/lib/budget/coupons";
import { NUDGE_THRESHOLD } from "@/lib/skip/model";
import type { Profile } from "@/lib/types";

/** Max nudges per student per week. Configurable; default 2. */
export const MAX_NUDGES_PER_WEEK = 2;

export function remainingBudget(monthlyBudget: number, spentThisMonth: number): number {
  return Math.max(0, monthlyBudget - spentThisMonth);
}

/**
 * Per-meal cap can never exceed what is left of the monthly budget.
 * The cap is compared with the payable total (after coupon, fee and tax).
 */
export function effectiveMealCap(
  profile: Pick<Profile, "perMealCap" | "monthlyBudget">,
  spentThisMonth: number,
): number {
  return Math.max(0, Math.min(profile.perMealCap, remainingBudget(profile.monthlyBudget, spentThisMonth)));
}

/** Pricing assumptions for a student profile (fee is the editable fee). */
export function pricingForProfile(
  profile: Pick<Profile, "assumedFees">,
): PricingAssumptions {
  return { deliveryFee: Math.max(0, profile.assumedFees), taxRate: DEFAULT_PRICING.taxRate };
}

/** Conservative no-coupon payable estimate used to keep monthly budget safe. */
export function estimatedPayableNoCoupon(
  price: number,
  assumptions: PricingAssumptions = DEFAULT_PRICING,
): number {
  const taxes = Math.round(price * assumptions.taxRate);
  return price + assumptions.deliveryFee + taxes;
}

export interface CandidateBudgetCheck {
  /** What the student pays after coupon, delivery/platform fee and tax. */
  payable: number;
  profile: Pick<Profile, "perMealCap" | "monthlyBudget" | "assumedFees">;
  spentThisMonth: number;
}

/** Hard guard used on every candidate before it can become a pick. */
export function fitsBudget({ payable, profile, spentThisMonth }: CandidateBudgetCheck): boolean {
  const remaining = remainingBudget(profile.monthlyBudget, spentThisMonth);
  const cap = effectiveMealCap(profile, spentThisMonth);
  return payable <= cap && payable <= remaining;
}

/** Payable for a one-item cart with an optional coupon, using the profile's fee. */
export function payableForItem(
  price: number,
  coupon: Parameters<typeof priceCart>[1],
  isVeg: boolean,
  profile: Pick<Profile, "assumedFees">,
): number {
  return priceCart(price, coupon, isVeg, pricingForProfile(profile)).toPay;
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
