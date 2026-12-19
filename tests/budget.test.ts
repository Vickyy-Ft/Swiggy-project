import { describe, expect, it } from "vitest";
import {
  MAX_NUDGES_PER_WEEK,
  canSendNudge,
  effectiveMealCap,
  estimatedPayableNoCoupon,
  fitsBudget,
  remainingBudget,
} from "@/lib/budget/budget";
import {
  DELIVERY_FEE,
  TAX_RATE,
  chooseBestCoupon,
  priceCart,
  quoteCoupon,
} from "@/lib/budget/coupons";
import { MOCK_COUPONS } from "@/lib/seed/swiggy";
import type { Coupon } from "@/lib/types";

const [MESS50, VEG25, FREEDEL] = MOCK_COUPONS;

describe("budget caps and monthly remaining", () => {
  it("computes remaining monthly budget and never goes negative", () => {
    expect(remainingBudget(2500, 1640)).toBe(860);
    expect(remainingBudget(1800, 980)).toBe(820);
    expect(remainingBudget(1800, 1800)).toBe(0);
    expect(remainingBudget(1800, 2400)).toBe(0);
  });

  it("caps the per-meal cap by the remaining monthly budget", () => {
    const aarav = { perMealCap: 120, monthlyBudget: 2500 };
    expect(effectiveMealCap(aarav, 1640)).toBe(120);
    expect(effectiveMealCap(aarav, 2400)).toBe(100);
    expect(effectiveMealCap(aarav, 2500)).toBe(0);
    expect(effectiveMealCap(aarav, 3000)).toBe(0);

    const rohan = { perMealCap: 99, monthlyBudget: 1800 };
    expect(effectiveMealCap(rohan, 980)).toBe(99);
  });

  it("estimates the no-coupon payable amount conservatively", () => {
    expect(estimatedPayableNoCoupon(109)).toBe(109 + 15 + 5);
    expect(estimatedPayableNoCoupon(120)).toBe(120 + 15 + 6);
    expect(estimatedPayableNoCoupon(79)).toBe(79 + 15 + 4);
  });

  it("rejects any item whose payable total exceeds the per-meal cap even when the monthly budget allows it", () => {
    const profile = { perMealCap: 120, monthlyBudget: 2500, assumedFees: 15 };
    expect(fitsBudget({ payable: 77, profile, spentThisMonth: 1640 })).toBe(true);
    expect(fitsBudget({ payable: 120, profile, spentThisMonth: 1640 })).toBe(true);
    // ₹121 payable does not fit even though it is well under the monthly budget.
    expect(fitsBudget({ payable: 121, profile, spentThisMonth: 1640 })).toBe(false);
  });

  it("rejects payables above what is left this month even under the per-meal cap", () => {
    const profile = { perMealCap: 200, monthlyBudget: 1000, assumedFees: 15 };
    // Remaining ₹100: payable 100 fits; payable 101 does not.
    expect(fitsBudget({ payable: 80, profile, spentThisMonth: 900 })).toBe(true);
    expect(fitsBudget({ payable: 100, profile, spentThisMonth: 900 })).toBe(true);
    expect(fitsBudget({ payable: 101, profile, spentThisMonth: 900 })).toBe(false);
    // Remaining ₹80: payable 80 fits; payable 81 does not.
    expect(fitsBudget({ payable: 80, profile, spentThisMonth: 920 })).toBe(true);
    expect(fitsBudget({ payable: 81, profile, spentThisMonth: 920 })).toBe(false);
    // Nothing fits once the monthly budget is spent.
    expect(fitsBudget({ payable: 60, profile, spentThisMonth: 1000 })).toBe(false);
  });
});

describe("nudge quota and eligibility", () => {
  it("defaults to at most two nudges per student per week", () => {
    expect(MAX_NUDGES_PER_WEEK).toBe(2);
    expect(
      canSendNudge({ probability: 0.65, nudgesThisWeek: 0, alreadyNudgedMeal: false }),
    ).toEqual({ allowed: true, reason: "ok" });
    expect(
      canSendNudge({ probability: 0.65, nudgesThisWeek: 1, alreadyNudgedMeal: false }),
    ).toEqual({ allowed: true, reason: "ok" });
    expect(
      canSendNudge({ probability: 0.65, nudgesThisWeek: 2, alreadyNudgedMeal: false }),
    ).toEqual({ allowed: false, reason: "quota-reached" });
  });

  it("blocks below-threshold and already-nudged meals", () => {
    expect(
      canSendNudge({ probability: 0.59, nudgesThisWeek: 0, alreadyNudgedMeal: false }),
    ).toEqual({ allowed: false, reason: "below-threshold" });
    expect(
      canSendNudge({ probability: 0.6, nudgesThisWeek: 0, alreadyNudgedMeal: false }),
    ).toEqual({ allowed: true, reason: "ok" });
    expect(
      canSendNudge({ probability: 0.9, nudgesThisWeek: 0, alreadyNudgedMeal: true }),
    ).toEqual({ allowed: false, reason: "already-nudged" });
    expect(
      canSendNudge({ probability: 0.9, nudgesThisWeek: 2, alreadyNudgedMeal: true }),
    ).toEqual({ allowed: false, reason: "already-nudged" });
    expect(
      canSendNudge({ probability: 0.3, nudgesThisWeek: 5, alreadyNudgedMeal: false }),
    ).toEqual({ allowed: false, reason: "below-threshold" });
  });

  it("accepts a configurable weekly nudge limit", () => {
    expect(
      canSendNudge({
        probability: 0.8,
        nudgesThisWeek: 2,
        nudgeLimit: 3,
        alreadyNudgedMeal: false,
      }),
    ).toEqual({ allowed: true, reason: "ok" });
    expect(
      canSendNudge({
        probability: 0.8,
        nudgesThisWeek: 1,
        nudgeLimit: 1,
        alreadyNudgedMeal: false,
      }),
    ).toEqual({ allowed: false, reason: "quota-reached" });
    expect(
      canSendNudge({
        probability: 0.8,
        nudgesThisWeek: 0,
        nudgeLimit: 0,
        alreadyNudgedMeal: false,
      }),
    ).toEqual({ allowed: false, reason: "quota-reached" });
  });
});

describe("coupon quotes", () => {
  it("exposes the three sample coupons", () => {
    expect(MOCK_COUPONS.map((coupon) => coupon.code)).toEqual(["MESS50", "VEG25", "FREEDEL"]);
    expect(DELIVERY_FEE).toBe(15);
    expect(TAX_RATE).toBe(0.05);
  });

  it("quotes MESS50 only from ₹99 subtotal", () => {
    expect(quoteCoupon(MESS50, 98, true).applicable).toBe(false);
    expect(quoteCoupon(MESS50, 99, true)).toEqual({
      applicable: true,
      discount: 50,
      deliveryWaived: false,
      savings: 50,
    });
    expect(quoteCoupon(MESS50, 139, false).discount).toBe(50);
  });

  it("quotes VEG25 only on fully veg carts, rounded and capped at ₹40", () => {
    expect(quoteCoupon(VEG25, 78, true).applicable).toBe(false);
    expect(quoteCoupon(VEG25, 139, false).applicable).toBe(false);
    expect(quoteCoupon(VEG25, 79, true)).toEqual({
      applicable: true,
      discount: 20,
      deliveryWaived: false,
      savings: 20,
    });
    expect(quoteCoupon(VEG25, 199, true).discount).toBe(40);
    expect(quoteCoupon(VEG25, 160, true).discount).toBe(40);
  });

  it("quotes FREEDEL as a delivery-fee waiver with zero discount", () => {
    expect(quoteCoupon(FREEDEL, 59, true).applicable).toBe(false);
    expect(quoteCoupon(FREEDEL, 60, true)).toEqual({
      applicable: true,
      discount: 0,
      deliveryWaived: true,
      savings: 15,
    });
    expect(quoteCoupon(FREEDEL, 120, false).applicable).toBe(true);
  });
});

describe("cart pricing", () => {
  it("prices Meera's ₹139 veg bowl with MESS50 at ₹108", () => {
    expect(priceCart(139, MESS50, true)).toEqual({
      itemSubtotal: 139,
      discount: 50,
      deliveryFee: 15,
      taxes: 4,
      toPay: 108,
      savings: 50,
    });
  });

  it("prices Aarav's ₹109 non-veg roll with MESS50 at ₹77", () => {
    expect(priceCart(109, MESS50, false)).toEqual({
      itemSubtotal: 109,
      discount: 50,
      deliveryFee: 15,
      taxes: 3,
      toPay: 77,
      savings: 50,
    });
  });

  it("prices Rohan's ₹89 dosa with VEG25 at ₹85", () => {
    expect(priceCart(89, VEG25, true)).toEqual({
      itemSubtotal: 89,
      discount: 22,
      deliveryFee: 15,
      taxes: 3,
      toPay: 85,
      savings: 22,
    });
  });

  it("waives delivery with FREEDEL and charges full fees with no coupon", () => {
    expect(priceCart(100, FREEDEL, true)).toEqual({
      itemSubtotal: 100,
      discount: 0,
      deliveryFee: 0,
      taxes: 5,
      toPay: 105,
      savings: 15,
    });
    expect(priceCart(100, null, true)).toEqual({
      itemSubtotal: 100,
      discount: 0,
      deliveryFee: 15,
      taxes: 5,
      toPay: 120,
      savings: 0,
    });
  });

  it("ignores VEG25 when the cart is not fully veg", () => {
    expect(priceCart(79, VEG25, false)).toEqual({
      itemSubtotal: 79,
      discount: 0,
      deliveryFee: 15,
      taxes: 4,
      toPay: 98,
      savings: 0,
    });
  });
});

describe("best coupon selection", () => {
  it("picks the coupon with the highest rupee savings", () => {
    expect(chooseBestCoupon(MOCK_COUPONS, 139, true)?.coupon.code).toBe("MESS50");
    expect(chooseBestCoupon(MOCK_COUPONS, 89, true)?.coupon.code).toBe("VEG25");
    expect(chooseBestCoupon(MOCK_COUPONS, 80, true)?.coupon.code).toBe("VEG25");
    expect(chooseBestCoupon(MOCK_COUPONS, 79, true)?.coupon.code).toBe("VEG25");
    expect(chooseBestCoupon(MOCK_COUPONS, 65, true)?.coupon.code).toBe("FREEDEL");
    expect(chooseBestCoupon(MOCK_COUPONS, 59, true)).toBeNull();
    expect(chooseBestCoupon(MOCK_COUPONS, 109, false)?.coupon.code).toBe("MESS50");
    expect(chooseBestCoupon(MOCK_COUPONS, 79, false)?.coupon.code).toBe("FREEDEL");
    expect(chooseBestCoupon([], 139, true)).toBeNull();
  });

  it("breaks savings ties deterministically by coupon code", () => {
    const base: Omit<Coupon, "code"> = {
      title: "Flat ₹20 off",
      description: "Test coupon",
      minSubtotal: 0,
      discountType: "flat",
      value: 20,
      maxDiscount: null,
    };
    const beta: Coupon = { ...base, code: "BETA20" };
    const alpha: Coupon = { ...base, code: "ALPHA20" };
    const best = chooseBestCoupon([beta, alpha], 100, true);
    expect(best?.coupon.code).toBe("ALPHA20");
    expect(best?.quote.savings).toBe(20);
  });
});
