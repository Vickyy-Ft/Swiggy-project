import {
  canSendNudge,
  effectiveMealCap,
  estimatedPayableNoCoupon,
  fitsBudget,
  pricingForProfile,
  remainingBudget,
} from "@/lib/budget/budget";
import {
  chooseBestCoupon,
  DEFAULT_PRICING,
  priceCart,
  type PricingAssumptions,
} from "@/lib/budget/coupons";
import { formatRupees, mealKey, messHeading } from "@/lib/format";
import { CAMPUS } from "@/lib/seed/swiggy";
import { predictMealSkip } from "@/lib/skip/model";
import type {
  AdapterMode,
  Cart,
  CartPricing,
  Coupon,
  Day,
  MenuDish,
  MenuItem,
  Profile,
  Rating,
  RescuePick,
  RescueResult,
  SkipFeedback,
  SkipHistory,
  SkipPrediction,
  Slot,
  TraceEntry,
  WeekMenu,
} from "@/lib/types";
import { CATEGORY_NOUN } from "@/lib/types";
import type { SearchMenuArgs } from "@/lib/swiggy/adapter";
import type { TracedAdapter } from "@/lib/swiggy/traced";

/** Sample assumptions for the mock search. */
export const MAX_ETA_MIN = 35;
export const HIGH_PROTEIN_MIN_G = 20;
export const DEMO_ADDRESS_ID = CAMPUS.addressId;
/**
 * MOCK-ONLY coarse price headroom so an item whose price is slightly above
 * the cap can still qualify if a coupon brings the payable total under it.
 */
export const SEARCH_PRICE_HEADROOM = 60;
/** How many candidate kitchens we fetch coupons for in the rule-based agent. */
export const COUPON_FETCH_LIMIT = 8;

export type RescueStatus = "nudged" | "no-picks" | "below-threshold" | "quota-reached" | "already-nudged";

export interface RunRescueArgs {
  profile: Profile;
  menu: WeekMenu;
  ratings: Record<string, Rating>;
  history: Record<string, SkipHistory>;
  feedback: Record<string, SkipFeedback>;
  spentThisMonth: number;
  day: Day;
  slot: Slot;
  clockLabel: string;
  nudgesThisWeek: number;
  nudgedMeals: string[];
  nudgeLimit?: number;
  traced: TracedAdapter;
}

export interface RunRescueOutcome {
  status: RescueStatus;
  prediction: SkipPrediction;
  result: RescueResult | null;
  trace: TraceEntry[];
}

export function buildSearchArgs(profile: Profile, spentThisMonth: number, slot: Slot): SearchMenuArgs {
  const cap = effectiveMealCap(profile, spentThisMonth);
  const args: SearchMenuArgs = {
    query: slot,
    // Mock-only coarse filter; the real budget guard uses the payable total below.
    maxPrice: cap + SEARCH_PRICE_HEADROOM,
    maxEtaMin: MAX_ETA_MIN,
  };
  if (profile.diet === "veg") args.vegFilter = true;
  if (profile.highProtein) args.minProteinG = HIGH_PROTEIN_MIN_G;
  return args;
}

export interface PickQuote {
  payable: number;
  coupon: Coupon | null;
  couponSaving: number;
  savings: number;
  pricing: CartPricing;
}

/**
 * Price a single-item rescue cart exactly as the adapter will: best eligible
 * coupon, then delivery/platform fee and tax. The payable total is what the
 * per-meal cap applies to.
 */
export function quotePick(
  item: Pick<MenuItem, "price" | "isVeg">,
  coupons: Coupon[],
  pricing: PricingAssumptions = DEFAULT_PRICING,
): PickQuote {
  const best = chooseBestCoupon(coupons, item.price, item.isVeg, pricing);
  const cartPricing = priceCart(item.price, best?.coupon ?? null, item.isVeg, pricing);
  return {
    payable: cartPricing.toPay,
    coupon: best?.coupon ?? null,
    couponSaving: cartPricing.discount,
    savings: cartPricing.savings,
    pricing: cartPricing,
  };
}

export function isCandidateForProfile(
  item: { price: number; isVeg: boolean; proteinG: number | null; etaMin: number },
  profile: Profile,
  spentThisMonth: number,
  payable?: number,
  pricing?: PricingAssumptions,
): boolean {
  if (profile.diet === "veg" && !item.isVeg) return false;
  if (profile.highProtein && (item.proteinG == null || item.proteinG < HIGH_PROTEIN_MIN_G)) return false;
  if (item.etaMin > MAX_ETA_MIN) return false;
  const total = payable ?? estimatedPayableNoCoupon(item.price, pricing ?? pricingForProfile(profile));
  // Hard guard: the payable total must fit the per-meal cap and remaining monthly budget.
  return fitsBudget({ payable: total, profile, spentThisMonth });
}

/** Deterministic ranking score. Higher is better. */
export function scoreItem(
  item: { price: number; rating: number; proteinG: number | null; etaMin: number },
  profile: Pick<Profile, "highProtein" | "perMealCap">,
): number {
  const proteinWeight = profile.highProtein ? 0.25 : 0.05;
  const protein = (item.proteinG ?? 0) * proteinWeight;
  const cap = Math.max(1, profile.perMealCap);
  const priceFit = (Math.max(0, cap - item.price) / cap) * 4;
  const etaFit = (Math.max(0, MAX_ETA_MIN - item.etaMin) / 17) * 2;
  return Math.round((item.rating * 10 + protein + priceFit + etaFit) * 100) / 100;
}

function mealWordFor(slot: Slot): string {
  if (slot === "lunch") return "lunch";
  if (slot === "breakfast") return "breakfast";
  if (slot === "snacks") return "snack";
  return "dinner";
}

export function reasonForPick(
  item: { price: number; rating: number; proteinG: number | null; etaMin: number },
  profile: Pick<Profile, "highProtein" | "perMealCap">,
  cap: number,
  index: number,
  slot: Slot = "dinner",
  payable: number = estimatedPayableNoCoupon(item.price),
  quote?: Pick<PickQuote, "coupon">,
): string {
  const left = Math.max(0, cap - payable);
  const couponBit = quote?.coupon ? ` after ${quote.coupon.code}` : "";
  if (profile.highProtein && item.proteinG != null && item.proteinG >= 24) {
    return `${item.proteinG} g protein · ${formatRupees(payable)} to pay${couponBit}, under your ${formatRupees(cap)} cap`;
  }
  if (item.rating >= 4.5) {
    return index === 0
      ? `Top-rated pick · ${formatRupees(payable)} to pay${couponBit}, inside your ${formatRupees(cap)} cap`
      : `Rated ${item.rating} · a dependable ${mealWordFor(slot)} switch at ${formatRupees(payable)} to pay`;
  }
  if (index === 0) {
    return `Best fit · ${formatRupees(payable)} to pay${couponBit}, ${formatRupees(left)} under your ${formatRupees(cap)} cap`;
  }
  if (quote?.coupon) {
    return `A different kitchen · ${formatRupees(payable)} to pay after ${quote.coupon.code}, still inside your ${formatRupees(cap)} cap`;
  }
  if (payable <= cap * 0.8) {
    return `Leaves ${formatRupees(left)} of your ${formatRupees(cap)} meal cap untouched at ${formatRupees(payable)} to pay`;
  }
  return `A different kitchen · ${formatRupees(payable)} to pay, ${formatRupees(left)} inside your ${formatRupees(cap)} cap`;
}

export type CouponsByRestaurant = Map<string, Coupon[]>;

/**
 * Fetch coupons for the most promising candidate kitchens. Mock coupons are
 * per restaurant, so this lets every pick card show its true payable total.
 */
export async function fetchCandidateCoupons(
  traced: TracedAdapter,
  candidates: MenuItem[],
  profile: Profile,
  limit: number = COUPON_FETCH_LIMIT,
): Promise<CouponsByRestaurant> {
  const restaurants: string[] = [];
  const ranked = [...candidates].sort(
    (a, b) =>
      scoreItem(b, profile) - scoreItem(a, profile) ||
      b.rating - a.rating ||
      a.price - b.price ||
      a.id.localeCompare(b.id),
  );
  for (const item of ranked) {
    if (!restaurants.includes(item.restaurantId)) restaurants.push(item.restaurantId);
    if (restaurants.length >= limit) break;
  }
  const map: CouponsByRestaurant = new Map();
  for (const restaurantId of restaurants) {
    const { coupons } = await traced.adapter.fetchFoodCoupons({
      restaurantId,
      addressId: DEMO_ADDRESS_ID,
    });
    map.set(restaurantId, coupons);
  }
  return map;
}

/**
 * Rank candidates deterministically by payable-aware fit, preferring
 * different kitchens for picks 1-3 (falls back to the same kitchen only if
 * fewer than 3 kitchens qualify).
 */
export function selectPicks(
  candidates: MenuItem[],
  profile: Profile,
  spentThisMonth: number,
  count = 3,
  slot: Slot = "dinner",
  couponsByRestaurant: CouponsByRestaurant = new Map(),
  pricing: PricingAssumptions = pricingForProfile(profile),
): RescuePick[] {
  const cap = effectiveMealCap(profile, spentThisMonth);
  const ranked = candidates
    .map((item) => {
      const quote = quotePick(item, couponsByRestaurant.get(item.restaurantId) ?? [], pricing);
      return { item, quote, score: scoreItem(item, profile) };
    })
    .filter((entry) =>
      isCandidateForProfile(entry.item, profile, spentThisMonth, entry.quote.payable, pricing),
    )
    .sort(
      (a, b) =>
        b.score - a.score ||
        b.item.rating - a.item.rating ||
        a.quote.payable - b.quote.payable ||
        a.item.id.localeCompare(b.item.id),
    )
    .filter((entry, index, all) => all.findIndex((other) => other.item.id === entry.item.id) === index);

  const chosen: typeof ranked = [];
  const usedRestaurants = new Set<string>();
  for (const entry of ranked) {
    if (chosen.length >= count) break;
    if (!usedRestaurants.has(entry.item.restaurantId)) {
      chosen.push(entry);
      usedRestaurants.add(entry.item.restaurantId);
    }
  }
  for (const entry of ranked) {
    if (chosen.length >= count) break;
    if (!chosen.includes(entry)) chosen.push(entry);
  }

  return chosen.map(({ item, quote }, index) => ({
    item,
    reason: reasonForPick(item, profile, cap, index, slot, quote.payable, quote),
    payable: quote.payable,
    coupon: quote.coupon,
    savings: quote.savings,
    pricing: quote.pricing,
  }));
}

export function nudgeCopyFor(dish: MenuDish, pick: RescuePick | undefined, cap: number, slot: Slot): string {
  const heading = messHeading(slot);
  if (!pick) {
    return `${heading} is ${dish.name}. Nothing fits your ${formatRupees(cap)} cap right now.`;
  }
  const couponBit = pick.coupon ? ` with ${pick.coupon.code}` : "";
  return `${heading} is ${dish.name}. Your usual ${CATEGORY_NOUN[pick.item.category]} comes to ${formatRupees(pick.payable)} to pay${couponBit}, inside your ${formatRupees(cap)} cap.`;
}

export function cardCopyFor(dish: MenuDish, picks: RescuePick[], cap: number): string {
  if (picks.length === 0) {
    return `No rescue fits under ${formatRupees(cap)} payable right now. Raise your per-meal cap or fee assumption in setup, or skip the rescue.`;
  }
  const top = picks[0];
  const couponText = top.coupon ? `, with ${top.coupon.code} already applied` : "";
  return `Skip the ${dish.name} queue - ${picks.length} ${picks.length === 1 ? "pick" : "picks"} under ${formatRupees(cap)} to pay${couponText}, including fees and tax.`;
}

/**
 * Rule-based rescue agent. Shares the same tool surface and guardrails the
 * LLM tool-calling loop uses. Never places an order.
 */
export async function runRescueAgent(args: RunRescueArgs): Promise<RunRescueOutcome> {
  const { profile, menu, ratings, history, feedback, spentThisMonth, day, slot, traced } = args;
  const dish = menu[day][slot];
  const prediction = predictMealSkip({ profile, menu, ratings, history, feedback, day, slot });
  const key = mealKey(day, slot);

  const eligibility = canSendNudge({
    probability: prediction.probability,
    nudgesThisWeek: args.nudgesThisWeek,
    nudgeLimit: args.nudgeLimit,
    alreadyNudgedMeal: args.nudgedMeals.includes(key),
  });
  if (!eligibility.allowed) {
    return { status: eligibility.reason, prediction, result: null, trace: [] };
  }

  const adapterMode: AdapterMode = "simulated";
  const aiLabel = "Rule-based · simulated adapter";
  const remaining = remainingBudget(profile.monthlyBudget, spentThisMonth);
  const cap = effectiveMealCap(profile, spentThisMonth);
  const pricing = pricingForProfile(profile);

  traced.flushTrace();
  traced.setSource("rules", "Rule-based agent · mock adapter");
  const search = await traced.adapter.searchMenu(buildSearchArgs(profile, spentThisMonth, slot));
  const couponsByRestaurant = await fetchCandidateCoupons(traced, search.items, profile);
  const picks = selectPicks(search.items, profile, spentThisMonth, 3, slot, couponsByRestaurant, pricing);

  const makeResult = (
    extra: Pick<RescueResult, "picks" | "coupon" | "cart" | "savings" | "budgetLeftAfter" | "trace">,
  ): RescueResult => ({
    mealKey: key,
    day,
    slot,
    dish,
    prediction,
    nudgeCopy: nudgeCopyFor(dish, extra.picks[0], cap, slot),
    cardCopy: cardCopyFor(dish, extra.picks, cap),
    picks: extra.picks,
    coupon: extra.coupon,
    cart: extra.cart,
    savings: extra.savings,
    budgetLeftBefore: remaining,
    budgetLeftAfter: Math.max(0, remaining - (extra.cart?.pricing.toPay ?? 0)),
    trace: extra.trace,
    adapterMode,
    copySource: "rules",
    aiLabel,
    clockLabel: args.clockLabel,
  });

  if (picks.length === 0) {
    const trace = traced.flushTrace();
    return {
      status: "no-picks",
      prediction,
      result: makeResult({ picks: [], coupon: null, cart: null, savings: 0, budgetLeftAfter: remaining, trace }),
      trace,
    };
  }

  const top = picks[0];
  const coupons = couponsByRestaurant.get(top.item.restaurantId) ?? [];
  const best = chooseBestCoupon(coupons, top.item.price, top.item.isVeg, pricing);
  await traced.adapter.updateFoodCart({
    restaurantId: top.item.restaurantId,
    addressId: DEMO_ADDRESS_ID,
    cartItems: [{ menuItemId: top.item.id, quantity: 1 }],
  });
  if (best) {
    await traced.adapter.applyFoodCoupon({
      couponCode: best.coupon.code,
      addressId: DEMO_ADDRESS_ID,
    });
  }
  const { cart: staged } = await traced.adapter.getFoodCart({ addressId: DEMO_ADDRESS_ID });
  const cart = staged && staged.restaurantId === top.item.restaurantId ? staged : null;
  const trace = traced.flushTrace();

  return {
    status: "nudged",
    prediction,
    result: makeResult({
      picks,
      coupon: cart?.coupon ?? null,
      cart,
      savings: cart?.pricing.savings ?? 0,
      budgetLeftAfter: Math.max(0, remaining - (cart?.pricing.toPay ?? 0)),
      trace,
    }),
    trace,
  };
}

export interface RestageOutcome {
  cart: Cart | null;
  coupon: Coupon | null;
  savings: number;
  trace: TraceEntry[];
}

/**
 * Rebuild the staged cart for a different pick using the same adapter tools,
 * so "choose instead" produces a full, honest trace.
 */
export async function restagePick(
  traced: TracedAdapter,
  pick: RescuePick,
  pricing: PricingAssumptions = DEFAULT_PRICING,
): Promise<RestageOutcome> {
  const { adapter } = traced;
  traced.flushTrace();
  const { coupons } = await adapter.fetchFoodCoupons({
    restaurantId: pick.item.restaurantId,
    addressId: DEMO_ADDRESS_ID,
  });
  await adapter.updateFoodCart({
    restaurantId: pick.item.restaurantId,
    addressId: DEMO_ADDRESS_ID,
    cartItems: [{ menuItemId: pick.item.id, quantity: 1 }],
  });
  const best = chooseBestCoupon(coupons, pick.item.price, pick.item.isVeg, pricing);
  if (best) {
    await adapter.applyFoodCoupon({ couponCode: best.coupon.code, addressId: DEMO_ADDRESS_ID });
  }
  const { cart } = await adapter.getFoodCart({ addressId: DEMO_ADDRESS_ID });
  const trace = traced.flushTrace();
  return {
    cart: cart && cart.restaurantId === pick.item.restaurantId ? cart : null,
    coupon: cart?.coupon ?? null,
    savings: cart?.pricing.savings ?? 0,
    trace,
  };
}
