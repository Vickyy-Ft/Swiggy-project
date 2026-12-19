import type { CartPricing, Coupon, CouponQuote } from "@/lib/types";

/**
 * Prototype pricing assumptions (whole rupees). The fee is editable in the
 * student's setup; the 5% tax is fixed sample logic. Neither is real Swiggy
 * pricing and the live adapter would return real fees with the cart.
 */
export interface PricingAssumptions {
  /** Combined delivery + platform fee in rupees. */
  deliveryFee: number;
  taxRate: number;
}

export const DEFAULT_PRICING: PricingAssumptions = { deliveryFee: 15, taxRate: 0.05 };

/** Backwards-compatible defaults used in fixtures and copy. */
export const DELIVERY_FEE = DEFAULT_PRICING.deliveryFee;
export const TAX_RATE = DEFAULT_PRICING.taxRate;

const NOT_APPLICABLE: CouponQuote = {
  applicable: false,
  discount: 0,
  deliveryWaived: false,
  savings: 0,
};

/** Quote a coupon against a food subtotal. `allVeg` = every cart item is veg. */
export function quoteCoupon(
  coupon: Coupon,
  subtotal: number,
  allVeg: boolean,
  assumptions: PricingAssumptions = DEFAULT_PRICING,
): CouponQuote {
  if (subtotal < coupon.minSubtotal) return NOT_APPLICABLE;
  if (coupon.requiresVeg && !allVeg) return NOT_APPLICABLE;

  let discount = 0;
  if (coupon.discountType === "flat") {
    discount = Math.min(coupon.value, subtotal);
  } else {
    const raw = Math.round((subtotal * coupon.value) / 100);
    discount = Math.min(raw, coupon.maxDiscount ?? raw, subtotal);
  }

  const deliveryWaived = coupon.waivesDeliveryFee === true;
  const savings = discount + (deliveryWaived ? assumptions.deliveryFee : 0);
  if (discount <= 0 && !deliveryWaived) return NOT_APPLICABLE;

  return { applicable: true, discount, deliveryWaived, savings };
}

/** Compute the full cart bill for a subtotal and optional coupon. */
export function priceCart(
  itemSubtotal: number,
  coupon: Coupon | null,
  allVeg: boolean,
  assumptions: PricingAssumptions = DEFAULT_PRICING,
): CartPricing {
  const quote = coupon ? quoteCoupon(coupon, itemSubtotal, allVeg, assumptions) : NOT_APPLICABLE;
  const discount = quote.applicable ? quote.discount : 0;
  const deliveryFee = quote.applicable && quote.deliveryWaived ? 0 : assumptions.deliveryFee;
  const taxable = Math.max(0, itemSubtotal - discount);
  const taxes = Math.round(taxable * assumptions.taxRate);
  const toPay = Math.max(0, itemSubtotal - discount + deliveryFee + taxes);
  const savings = discount + (quote.applicable && quote.deliveryWaived ? assumptions.deliveryFee : 0);

  return { itemSubtotal, discount, deliveryFee, taxes, toPay, savings };
}

export interface BestCoupon {
  coupon: Coupon;
  quote: CouponQuote;
}

/** Pick the coupon with the highest rupee savings; deterministic tie-break by code. */
export function chooseBestCoupon(
  coupons: Coupon[],
  subtotal: number,
  allVeg: boolean,
  assumptions: PricingAssumptions = DEFAULT_PRICING,
): BestCoupon | null {
  const ranked = coupons
    .map((coupon) => ({ coupon, quote: quoteCoupon(coupon, subtotal, allVeg, assumptions) }))
    .filter((entry) => entry.quote.applicable)
    .sort(
      (a, b) =>
        b.quote.savings - a.quote.savings ||
        b.quote.discount - a.quote.discount ||
        a.coupon.code.localeCompare(b.coupon.code),
    );
  return ranked[0] ?? null;
}
