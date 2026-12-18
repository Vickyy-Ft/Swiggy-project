import { canSendNudge, effectiveMealCap, fitsBudget, remainingBudget } from "@/lib/budget/budget";
import { chooseBestCoupon } from "@/lib/budget/coupons";
import { formatRupees, mealKey, messHeading } from "@/lib/format";
import { CAMPUS } from "@/lib/seed/swiggy";
import { predictMealSkip } from "@/lib/skip/model";
import type {
  AdapterMode,
  Cart,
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
  const args: SearchMenuArgs = { query: slot, maxPrice: cap, maxEtaMin: MAX_ETA_MIN };
  if (profile.diet === "veg") args.vegFilter = true;
  if (profile.highProtein) args.minProteinG = HIGH_PROTEIN_MIN_G;
  return args;
}

export function isCandidateForProfile(
  item: { price: number; isVeg: boolean; proteinG: number | null; etaMin: number },
  profile: Profile,
  spentThisMonth: number,
): boolean {
  if (profile.diet === "veg" && !item.isVeg) return false;
  if (profile.highProtein && (item.proteinG == null || item.proteinG < HIGH_PROTEIN_MIN_G)) return false;
  if (item.etaMin > MAX_ETA_MIN) return false;
  // Hard budget guard: never recommend above the meal cap or remaining monthly budget.
  return fitsBudget({ price: item.price, profile, spentThisMonth });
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
): string {
  if (profile.highProtein && item.proteinG != null && item.proteinG >= 24) {
    return `${item.proteinG} g protein — a filling ${mealWordFor(slot)} under ${formatRupees(cap)}`;
  }
  if (item.rating >= 4.5) {
    return index === 0
      ? `Top-rated pick that still fits your ${formatRupees(cap)} cap`
      : `Rated ${item.rating} — a dependable switch from mess`;
  }
  if (item.price <= cap * 0.8) {
    return `Leaves ${formatRupees(cap - item.price)} of your meal cap untouched`;
  }
  if (index > 0) {
    return `A different kitchen, still ${item.etaMin} min away`;
  }
  return `Fits your cap at ${formatRupees(item.price)} and arrives in ${item.etaMin} min`;
}

/**
 * Rank candidates deterministically, preferring different kitchens for picks
 * 1–3 (falls back to the same kitchen only if fewer than 3 kitchens exist).
 */
export function selectPicks(
  candidates: MenuItem[],
  profile: Profile,
  spentThisMonth: number,
  count = 3,
  slot: Slot = "dinner",
): RescuePick[] {
  const cap = effectiveMealCap(profile, spentThisMonth);
  const ranked = candidates
    .filter((item) => isCandidateForProfile(item, profile, spentThisMonth))
    .map((item) => ({ item, score: scoreItem(item, profile) }))
    .sort(
      (a, b) =>
        b.score - a.score ||
        b.item.rating - a.item.rating ||
        a.item.price - b.item.price ||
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

  return chosen.map(({ item }, index) => ({
    item,
    reason: reasonForPick(item, profile, cap, index, slot),
  }));
}

function nudgeCopyFor(dish: MenuDish, pick: RescuePick | undefined, cap: number, slot: Slot): string {
  const heading = messHeading(slot);
  if (!pick) {
    return `${heading} is ${dish.name}. Nothing fits your ${formatRupees(cap)} cap right now.`;
  }
  return `${heading} is ${dish.name}. Your usual ${CATEGORY_NOUN[pick.item.category]} under ${formatRupees(cap)}?`;
}

function cardCopyFor(dish: MenuDish, picks: RescuePick[], coupon: Coupon | null, cap: number): string {
  if (picks.length === 0) {
    return `No rescue fits under ${formatRupees(cap)} right now. Raise your per-meal cap in setup or skip the rescue.`;
  }
  const couponText = coupon ? `, with ${coupon.code} already applied` : "";
  return `Skip the ${dish.name} queue — ${picks.length} ${picks.length === 1 ? "pick" : "picks"} under ${formatRupees(cap)}${couponText}.`;
}

/**
 * Rule-based rescue agent. Shares the same tool surface and guardrails the
 * LLM tool-calling loop uses in M2. Never places an order.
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

  traced.flushTrace();
  const search = await traced.adapter.searchMenu(buildSearchArgs(profile, spentThisMonth, slot));
  const picks = selectPicks(search.items, profile, spentThisMonth, 3, slot);

  const makeResult = (
    extra: Pick<RescueResult, "picks" | "coupon" | "cart" | "savings" | "budgetLeftAfter" | "trace">,
  ): RescueResult => ({
    mealKey: key,
    day,
    slot,
    dish,
    prediction,
    nudgeCopy: nudgeCopyFor(dish, extra.picks[0], cap, slot),
    cardCopy: cardCopyFor(dish, extra.picks, extra.coupon, cap),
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
  const { coupons } = await traced.adapter.fetchFoodCoupons({
    restaurantId: top.item.restaurantId,
    addressId: DEMO_ADDRESS_ID,
  });
  await traced.adapter.updateFoodCart({
    restaurantId: top.item.restaurantId,
    addressId: DEMO_ADDRESS_ID,
    cartItems: [{ menuItemId: top.item.id, quantity: 1 }],
  });
  const best = chooseBestCoupon(coupons, top.item.price, top.item.isVeg);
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
 * so "choose this instead" produces a full, honest trace.
 */
export async function restagePick(traced: TracedAdapter, pick: RescuePick): Promise<RestageOutcome> {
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
  const best = chooseBestCoupon(coupons, pick.item.price, pick.item.isVeg);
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
