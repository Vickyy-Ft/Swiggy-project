import type { CartPricing, Coupon, CouponQuote } from "@/lib/types";

/** Sample pricing assumptions (whole rupees). */
export const DELIVERY_FEE = 15;
export const TAX_RATE = 0.05;

const NOT_APPLICABLE: CouponQuote = {
  applicable: false,
  discount: 0,
  deliveryWaived: false,
  savings: 0,
};

/** Quote a coupon against a food subtotal. `allVeg` = every cart item is veg. */
export function quoteCoupon(coupon: Coupon, subtotal: number, allVeg: boolean): CouponQuote {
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
  const savings = discount + (deliveryWaived ? DELIVERY_FEE : 0);
  if (discount <= 0 && !deliveryWaived) return NOT_APPLICABLE;

  return { applicable: true, discount, deliveryWaived, savings };
}

/** Compute the full cart bill for a subtotal and optional coupon. */
export function priceCart(
  itemSubtotal: number,
  coupon: Coupon | null,
  allVeg: boolean,
): CartPricing {
  const quote = coupon ? quoteCoupon(coupon, itemSubtotal, allVeg) : NOT_APPLICABLE;
  const discount = quote.applicable ? quote.discount : 0;
  const deliveryFee = quote.applicable && quote.deliveryWaived ? 0 : DELIVERY_FEE;
  const taxable = Math.max(0, itemSubtotal - discount);
  const taxes = Math.round(taxable * TAX_RATE);
  const toPay = Math.max(0, itemSubtotal - discount + deliveryFee + taxes);
  const savings = discount + (quote.applicable && quote.deliveryWaived ? DELIVERY_FEE : 0);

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
): BestCoupon | null {
  const ranked = coupons
    .map((coupon) => ({ coupon, quote: quoteCoupon(coupon, subtotal, allVeg) }))
    .filter((entry) => entry.quote.applicable)
    .sort(
      (a, b) =>
        b.quote.savings - a.quote.savings ||
        b.quote.discount - a.quote.discount ||
        a.coupon.code.localeCompare(b.coupon.code),
    );
  return ranked[0] ?? null;
}
