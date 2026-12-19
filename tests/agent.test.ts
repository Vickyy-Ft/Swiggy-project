import { describe, expect, it } from "vitest";
import {
  DEMO_ADDRESS_ID,
  HIGH_PROTEIN_MIN_G,
  MAX_ETA_MIN,
  buildSearchArgs,
  isCandidateForProfile,
  restagePick,
  runRescueAgent,
  scoreItem,
  selectPicks,
  type RunRescueArgs,
} from "@/lib/agent/rescue";
import { effectiveMealCap, fitsBudget } from "@/lib/budget/budget";
import { formatClock, slotForMinutes } from "@/lib/format";
import { rescueResultSchema, traceEntrySchema } from "@/lib/schemas";
import type { SeedPersonaId } from "@/lib/seed/personas";
import { createSeedState } from "@/lib/state/seed";
import {
  ADAPTER_METHOD_TO_TOOL,
  FORBIDDEN_ADAPTER_METHODS,
  FORBIDDEN_ORDER_TOOLS,
  SWIGGY_ADAPTER_TOOLS,
} from "@/lib/swiggy/adapter";
import { createRescueClient } from "@/lib/swiggy/client";
import { createMockSwiggyAdapter } from "@/lib/swiggy/mock";
import type { MenuItem } from "@/lib/types";
import { TRACKING_STAGES } from "@/lib/types";

const EXPECTED_TOOLS = [
  "search_restaurants",
  "search_menu",
  "get_restaurant_menu",
  "fetch_food_coupons",
  "apply_food_coupon",
  "update_food_cart",
  "get_food_cart",
  "track_food_order",
  "get_food_delivery_status",
] as const;

async function runSeed(
  personaId: SeedPersonaId,
  overrides: Partial<RunRescueArgs> = {},
  client = createRescueClient(),
) {
  const state = createSeedState(personaId);
  const slot = slotForMinutes(state.clock.minutes);
  const args: RunRescueArgs = {
    profile: state.profile,
    menu: state.menu,
    ratings: state.ratings,
    history: state.history,
    feedback: state.feedback,
    spentThisMonth: state.spentThisMonth,
    day: state.clock.day,
    slot,
    clockLabel: formatClock(state.clock),
    nudgesThisWeek: 0,
    nudgedMeals: [],
    traced: client.traced,
    ...overrides,
  };
  const outcome = await runRescueAgent(args);
  return { state, slot, args, outcome, client };
}

function makeItem(overrides: Partial<MenuItem> & { id: string }): MenuItem {
  return {
    name: overrides.id,
    restaurantId: "r-a",
    restaurantName: "Kitchen A",
    category: "protein-bowls",
    price: 100,
    isVeg: true,
    proteinG: 25,
    etaMin: 20,
    rating: 4.2,
    description: "Test fixture item",
    slots: ["dinner"],
    tags: ["slot:dinner"],
    ...overrides,
  };
}

describe("rule-based rescue agent", () => {
  it("nudges Aarav at Tue 7:30 PM and stages his top pick with a full trace", async () => {
    const { state, outcome, client } = await runSeed("aarav");

    expect(outcome.status).toBe("nudged");
    expect(outcome.prediction.probability).toBe(0.65);
    expect(outcome.prediction.risk).toBe("high");
    const result = outcome.result;
    expect(result).not.toBeNull();
    if (!result) return;

    expect(rescueResultSchema.safeParse(result).success).toBe(true);
    expect(result.mealKey).toBe("Tue:dinner");
    expect(result.day).toBe("Tue");
    expect(result.slot).toBe("dinner");
    expect(result.dish.name).toBe("Lauki Kofta + Roti");
    expect(result.prediction).toEqual(outcome.prediction);
    expect(result.adapterMode).toBe("simulated");
    expect(result.copySource).toBe("rules");
    expect(result.aiLabel).toBe("Rule-based · simulated adapter");
    expect(result.clockLabel).toBe("Tue 7:30 PM");

    // Top 3 picks: best first, each from a different kitchen, each payable within the cap.
    expect(result.picks).toHaveLength(3);
    expect(result.picks.every((pick) => pick.reason.length > 0)).toBe(true);
    for (const pick of result.picks) {
      // The cap applies to the payable total (after coupon, fee and tax), not item price.
      expect(pick.payable).toBeLessThanOrEqual(120);
      expect(pick.payable).toBe(pick.pricing.toPay);
      expect(pick.coupon).not.toBeNull();
      expect(pick.item.price).toBeGreaterThanOrEqual(60);
      expect(pick.item.etaMin).toBeLessThanOrEqual(MAX_ETA_MIN);
      expect(
        fitsBudget({ payable: pick.payable, profile: state.profile, spentThisMonth: state.spentThisMonth }),
      ).toBe(true);
      expect(
        isCandidateForProfile(pick.item, state.profile, state.spentThisMonth, pick.payable),
      ).toBe(true);
    }
    expect(new Set(result.picks.map((pick) => pick.item.restaurantId)).size).toBe(3);
    expect(result.picks.map((pick) => pick.item.name)).toEqual([
      "Butter Chicken Roll",
      "Ghee Masala Dosa",
      "Grilled Chicken Protein Bowl",
    ]);
    // Grilled Chicken Bowl's item price (₹149) is above the cap but its payable total (₹119) fits.
    expect(result.picks[2].item.price).toBeGreaterThan(120);
    expect(result.picks[2].payable).toBe(119);
    expect(result.picks[0].payable).toBe(77);
    expect(result.picks[1].payable).toBe(85);
    const scores = result.picks.map((pick) => scoreItem(pick.item, state.profile));
    expect(scores[0]).toBeGreaterThan(scores[1]);
    expect(scores[1]).toBeGreaterThan(scores[2]);

    // Coupon and staged cart match the top pick's restaurant.
    const top = result.picks[0];
    expect(result.coupon?.code).toBe("MESS50");
    expect(result.cart).not.toBeNull();
    expect(result.cart?.restaurantId).toBe(top.item.restaurantId);
    expect(result.cart?.restaurantName).toBe("Rolls & Co.");
    expect(result.cart?.items).toEqual([
      {
        menuItemId: "butter-chicken-roll",
        name: "Butter Chicken Roll",
        price: 109,
        quantity: 1,
        isVeg: false,
        proteinG: 26,
      },
    ]);
    expect(result.cart?.coupon?.code).toBe("MESS50");
    expect(result.cart?.pricing).toEqual({
      itemSubtotal: 109,
      discount: 50,
      deliveryFee: 15,
      taxes: 3,
      toPay: 77,
      savings: 50,
    });
    expect(result.savings).toBe(50);
    expect(result.budgetLeftBefore).toBe(860);
    expect(result.budgetLeftAfter).toBe(783);
    expect(result.budgetLeftAfter).toBe(860 - (result.cart?.pricing.toPay ?? 0));

    // Copy names the payable total, not the item price.
    expect(result.nudgeCopy).toBe(
      "Tonight's mess is Lauki Kofta + Roti. Your usual roll comes to ₹77 to pay with MESS50, inside your ₹120 cap.",
    );
    expect(result.cardCopy).toBe(
      "Skip the Lauki Kofta + Roti queue - 3 picks under ₹120 to pay, with MESS50 already applied, including fees and tax.",
    );

    // Trace: search first, coupon fetches, then stage/apply/read; sequential steps and metadata.
    expect(outcome.trace.length).toBeGreaterThanOrEqual(5);
    expect(outcome.trace[0].tool).toBe("search_menu");
    const staging = outcome.trace.slice(-3);
    expect(staging.map((entry) => entry.tool)).toEqual([
      "update_food_cart",
      "apply_food_coupon",
      "get_food_cart",
    ]);
    const couponFetches = outcome.trace.slice(1, -3);
    expect(couponFetches.length).toBeGreaterThanOrEqual(3);
    expect(couponFetches.every((entry) => entry.tool === "fetch_food_coupons")).toBe(true);
    expect(couponFetches[0].args).toEqual({
      restaurantId: "r-rolls-co",
      addressId: DEMO_ADDRESS_ID,
    });
    expect(outcome.trace.map((entry) => entry.step)).toEqual(
      outcome.trace.map((_, index) => index + 1),
    );
    expect(outcome.trace.map((entry) => entry.id)).toEqual(
      outcome.trace.map((_, index) => `trace-${index + 1}`),
    );
    expect(result.trace).toEqual(outcome.trace);
    for (const entry of outcome.trace) {
      expect(traceEntrySchema.safeParse(entry).success).toBe(true);
      expect(entry.mode).toBe("simulated");
      expect(entry.source).toBe("rules");
      expect(entry.sourceLabel).toBe("Rule-based agent · mock adapter");
      expect(entry.ok).toBe(true);
      expect(entry.durationMs).toBeGreaterThanOrEqual(0);
      expect(entry.resultSummary.length).toBeGreaterThan(0);
    }
    // Coarse search ceiling includes coupon headroom above the ₹120 payable cap (mock-only maxPrice).
    expect(outcome.trace[0].args).toEqual({ query: "dinner", maxPrice: 180, maxEtaMin: 35 });
    expect(staging[0].args).toEqual({
      restaurantId: "r-rolls-co",
      addressId: DEMO_ADDRESS_ID,
      cartItems: [{ menuItemId: "butter-chicken-roll", quantity: 1 }],
    });
    expect(staging[1].args).toEqual({
      couponCode: "MESS50",
      addressId: DEMO_ADDRESS_ID,
    });
    expect(staging[2].args).toEqual({ addressId: DEMO_ADDRESS_ID });
    expect(outcome.trace[0].resultSummary).toContain("items matched");
    expect(staging[1].resultSummary).toContain("MESS50");
    expect(staging[2].resultSummary).toContain("₹77");

    // The traced buffer was flushed by the agent, so a second flush is empty.
    expect(client.flushTrace()).toEqual([]);
  });

  it("filters Meera's picks to veg, 20 g+ protein and a ₹140 payable cap at Wed lunch", async () => {
    const { state, outcome } = await runSeed("meera");

    expect(outcome.status).toBe("nudged");
    expect(outcome.prediction.probability).toBe(0.8);
    expect(outcome.prediction.risk).toBe("high");
    const result = outcome.result;
    expect(result).not.toBeNull();
    if (!result) return;

    expect(result.mealKey).toBe("Wed:lunch");
    expect(result.slot).toBe("lunch");
    expect(result.dish.name).toBe("Cabbage Pulao + Raita");

    expect(result.picks).toHaveLength(3);
    expect(new Set(result.picks.map((pick) => pick.item.restaurantId)).size).toBe(3);
    for (const pick of result.picks) {
      expect(pick.item.isVeg).toBe(true);
      expect(pick.item.proteinG).not.toBeNull();
      expect(pick.item.proteinG ?? 0).toBeGreaterThanOrEqual(HIGH_PROTEIN_MIN_G);
      expect(pick.payable).toBeLessThanOrEqual(140);
      expect(pick.item.price).toBeGreaterThanOrEqual(60);
      expect(pick.item.etaMin).toBeLessThanOrEqual(MAX_ETA_MIN);
      expect(
        fitsBudget({
          payable: pick.payable,
          profile: state.profile,
          spentThisMonth: state.spentThisMonth,
        }),
      ).toBe(true);
      expect(
        isCandidateForProfile(pick.item, state.profile, state.spentThisMonth, pick.payable),
      ).toBe(true);
    }
    expect(result.picks.map((pick) => pick.item.name)).toEqual([
      "Paneer Quinoa Bowl",
      "Paneer Tikka Roll",
      "Paneer Butter Masala + Roti",
    ]);
    expect(result.picks[0].reason).toBe(
      "31 g protein · ₹108 to pay after MESS50, under your ₹140 cap",
    );

    expect(result.coupon?.code).toBe("MESS50");
    expect(result.cart?.restaurantId).toBe("r-bowl-theory");
    expect(result.cart?.pricing).toEqual({
      itemSubtotal: 139,
      discount: 50,
      deliveryFee: 15,
      taxes: 4,
      toPay: 108,
      savings: 50,
    });
    expect(result.savings).toBe(50);
    expect(result.budgetLeftBefore).toBe(1750);
    expect(result.budgetLeftAfter).toBe(1642);

    expect(result.nudgeCopy).toBe(
      "Today's lunch is Cabbage Pulao + Raita. Your usual protein bowl comes to ₹108 to pay with MESS50, inside your ₹140 cap.",
    );
    expect(result.cardCopy).toContain("3 picks under ₹140 to pay");
    expect(result.cardCopy).toContain("MESS50");
    expect(result.cardCopy).toContain("including fees and tax");

    expect(outcome.trace[0].tool).toBe("search_menu");
    expect(outcome.trace.slice(-3).map((entry) => entry.tool)).toEqual([
      "update_food_cart",
      "apply_food_coupon",
      "get_food_cart",
    ]);
    // Coarse search ceiling is cap + ₹60 mock-only headroom, with veg and protein filters.
    expect(outcome.trace[0].args).toEqual({
      query: "lunch",
      maxPrice: 200,
      maxEtaMin: 35,
      vegFilter: true,
      minProteinG: 20,
    });
  });

  it("keeps Rohan's picks under his ₹99 payable cap and applies MESS50 to his top pick", async () => {
    const { state, outcome } = await runSeed("rohan");

    expect(outcome.status).toBe("nudged");
    expect(outcome.prediction.probability).toBe(0.68);
    expect(outcome.prediction.risk).toBe("high");
    const result = outcome.result;
    expect(result).not.toBeNull();
    if (!result) return;

    expect(result.mealKey).toBe("Fri:dinner");
    expect(result.dish.name).toBe("Fish Curry + Rice");
    expect(result.picks).toHaveLength(3);
    expect(new Set(result.picks.map((pick) => pick.item.restaurantId)).size).toBe(3);
    for (const pick of result.picks) {
      expect(pick.payable).toBeLessThanOrEqual(99);
      expect(pick.item.price).toBeGreaterThanOrEqual(60);
      expect(
        isCandidateForProfile(pick.item, state.profile, state.spentThisMonth, pick.payable),
      ).toBe(true);
    }
    expect(result.picks.map((pick) => pick.item.name)).toEqual([
      "Butter Chicken Roll",
      "Ghee Masala Dosa",
      "Crispy Chicken Wrap",
    ]);

    // ₹109 roll price is above the ₹99 cap, but ₹77 payable after MESS50 fits.
    expect(result.coupon?.code).toBe("MESS50");
    expect(result.cart?.restaurantId).toBe("r-rolls-co");
    expect(result.cart?.pricing).toEqual({
      itemSubtotal: 109,
      discount: 50,
      deliveryFee: 15,
      taxes: 3,
      toPay: 77,
      savings: 50,
    });
    expect(result.savings).toBe(50);
    expect(result.budgetLeftBefore).toBe(820);
    expect(result.budgetLeftAfter).toBe(743);

    expect(result.cardCopy).toBe(
      "Skip the Fish Curry + Rice queue - 3 picks under ₹99 to pay, with MESS50 already applied, including fees and tax.",
    );
    expect(outcome.trace[0].args).toEqual({ query: "dinner", maxPrice: 159, maxEtaMin: 35 });
    expect(outcome.trace[outcome.trace.length - 2].args).toEqual({
      couponCode: "MESS50",
      addressId: DEMO_ADDRESS_ID,
    });
  });
});

describe("agent guardrails", () => {
  it("does not nudge Meera at Tue dinner or Rohan at Tue dinner (below 0.60)", async () => {
    const meera = await runSeed("meera", {
      day: "Tue",
      slot: "dinner",
      clockLabel: "Tue 7:30 PM",
    });
    expect(meera.outcome.status).toBe("below-threshold");
    expect(meera.outcome.prediction.probability).toBe(0.15);
    expect(meera.outcome.result).toBeNull();
    expect(meera.outcome.trace).toEqual([]);

    const rohan = await runSeed("rohan", {
      day: "Tue",
      slot: "dinner",
      clockLabel: "Tue 7:30 PM",
    });
    expect(rohan.outcome.status).toBe("below-threshold");
    expect(rohan.outcome.prediction.probability).toBe(0.4);
    expect(rohan.outcome.prediction.risk).toBe("medium");
    expect(rohan.outcome.result).toBeNull();
    expect(rohan.outcome.trace).toEqual([]);
  });

  it("blocks a meal that was already nudged and makes no adapter calls", async () => {
    const { outcome } = await runSeed("aarav", { nudgedMeals: ["Tue:dinner"] });
    expect(outcome.status).toBe("already-nudged");
    expect(outcome.result).toBeNull();
    expect(outcome.trace).toEqual([]);
  });

  it("enforces the default 2 nudges/week quota and honours a caller override", async () => {
    const atLimit = await runSeed("aarav", { nudgesThisWeek: 2 });
    expect(atLimit.outcome.status).toBe("quota-reached");
    expect(atLimit.outcome.result).toBeNull();
    expect(atLimit.outcome.trace).toEqual([]);

    const raised = await runSeed("aarav", { nudgesThisWeek: 2, nudgeLimit: 3 });
    expect(raised.outcome.status).toBe("nudged");
    expect(raised.outcome.result?.picks).toHaveLength(3);

    const lowered = await runSeed("aarav", { nudgesThisWeek: 1, nudgeLimit: 1 });
    expect(lowered.outcome.status).toBe("quota-reached");
    expect(lowered.outcome.result).toBeNull();
    expect(lowered.outcome.trace).toEqual([]);
  });

  it("returns a no-picks result without calling cart or coupon-apply tools when nothing fits the cap", async () => {
    const base = createSeedState("aarav");
    const { outcome } = await runSeed("aarav", {
      profile: { ...base.profile, perMealCap: 10 },
    });

    expect(outcome.status).toBe("no-picks");
    expect(outcome.prediction.probability).toBe(0.65);
    const result = outcome.result;
    expect(result).not.toBeNull();
    if (!result) return;

    expect(result.picks).toEqual([]);
    expect(result.coupon).toBeNull();
    expect(result.cart).toBeNull();
    expect(result.savings).toBe(0);
    expect(result.budgetLeftBefore).toBe(860);
    expect(result.budgetLeftAfter).toBe(860);
    expect(result.nudgeCopy).toBe(
      "Tonight's mess is Lauki Kofta + Roti. Nothing fits your ₹10 cap right now.",
    );
    expect(result.cardCopy).toBe(
      "No rescue fits under ₹10 payable right now. Raise your per-meal cap or fee assumption in setup, or skip the rescue.",
    );
    expect(outcome.trace[0].tool).toBe("search_menu");
    expect(outcome.trace[0].step).toBe(1);
    expect(outcome.trace[0].args).toEqual({ query: "dinner", maxPrice: 70, maxEtaMin: 35 });
    expect(outcome.trace[0].resultSummary).toContain("items matched");
    // Cheap items exist under the coarse search ceiling, but none has a payable total under ₹10.
    expect(outcome.trace.slice(1).every((entry) => entry.tool === "fetch_food_coupons")).toBe(true);
    expect(outcome.trace.map((entry) => entry.tool)).not.toContain("update_food_cart");
    expect(outcome.trace.map((entry) => entry.tool)).not.toContain("apply_food_coupon");
    expect(result.trace).toEqual(outcome.trace);
  });

  it("caps search and picks by what is left of the monthly budget, not just the meal cap", async () => {
    const base = createSeedState("aarav");
    // Remaining ₹100 this month, meal cap still ₹120 -> effective cap is ₹100.
    const tight = await runSeed("aarav", {
      profile: { ...base.profile, monthlyBudget: 1740 },
      spentThisMonth: 1640,
    });
    expect(tight.outcome.status).toBe("nudged");
    expect(tight.outcome.result).not.toBeNull();
    if (!tight.outcome.result) return;
    expect(effectiveMealCap(tight.args.profile, tight.args.spentThisMonth)).toBe(100);
    expect(tight.outcome.trace[0].args).toEqual({ query: "dinner", maxPrice: 160, maxEtaMin: 35 });
    expect(tight.outcome.result.picks).toHaveLength(3);
    for (const pick of tight.outcome.result.picks) {
      expect(pick.payable).toBeLessThanOrEqual(100);
      // Payable total after coupon, fee and tax must still fit the remaining budget.
      expect(
        fitsBudget({
          payable: pick.payable,
          profile: tight.args.profile,
          spentThisMonth: tight.args.spentThisMonth,
        }),
      ).toBe(true);
    }
    expect(tight.outcome.result.budgetLeftBefore).toBe(100);
    expect(tight.outcome.result.budgetLeftAfter).toBe(
      100 - (tight.outcome.result.cart?.pricing.toPay ?? 0),
    );
    expect(tight.outcome.result.budgetLeftAfter).toBe(23);

    // Remaining ₹60 -> effective cap ₹60; no payable total fits, so no picks and no staging.
    const exhausted = await runSeed("aarav", {
      profile: { ...base.profile, monthlyBudget: 1700 },
      spentThisMonth: 1640,
    });
    expect(exhausted.outcome.status).toBe("no-picks");
    expect(exhausted.outcome.result?.picks).toEqual([]);
    expect(exhausted.outcome.trace[0].tool).toBe("search_menu");
    expect(exhausted.outcome.trace.map((entry) => entry.tool)).not.toContain("update_food_cart");
    expect(exhausted.outcome.trace[0].args).toEqual({
      query: "dinner",
      maxPrice: 120,
      maxEtaMin: 35,
    });
  });
});

describe("search args and defensive pick selection", () => {
  it("builds profile-aware search args with mock-only coupon headroom and monthly-remainder ceiling", () => {
    const { profile: aarav } = createSeedState("aarav");
    const { profile: meera } = createSeedState("meera");
    const { profile: rohan } = createSeedState("rohan");

    // maxPrice is a coarse mock-only ceiling: effective payable cap + ₹60 coupon headroom.
    expect(buildSearchArgs(aarav, 1640, "dinner")).toEqual({
      query: "dinner",
      maxPrice: 180,
      maxEtaMin: 35,
    });
    expect(buildSearchArgs(meera, 1250, "lunch")).toEqual({
      query: "lunch",
      maxPrice: 200,
      maxEtaMin: 35,
      vegFilter: true,
      minProteinG: 20,
    });
    expect(buildSearchArgs(rohan, 980, "dinner")).toEqual({
      query: "dinner",
      maxPrice: 159,
      maxEtaMin: 35,
    });
    expect(buildSearchArgs(aarav, 2400, "dinner")).toEqual({
      query: "dinner",
      maxPrice: 160,
      maxEtaMin: 35,
    });
  });

  it("filters out over-cap payables, off-diet, low-protein, slow and missing-protein items defensively", () => {
    const { profile: meera } = createSeedState("meera");
    const spent = 1250;
    // With no coupons, payable = price + ₹15 fee + 5% tax, so ₹120+ items exceed the ₹140 cap.
    const candidates: MenuItem[] = [
      makeItem({ id: "ok-cheap", restaurantId: "r-a", price: 99, proteinG: 21, rating: 4.4 }),
      makeItem({ id: "too-pricey", restaurantId: "r-b", price: 141, proteinG: 30, rating: 4.9 }),
      makeItem({ id: "non-veg", restaurantId: "r-c", isVeg: false, price: 99, proteinG: 35, rating: 4.9 }),
      makeItem({ id: "low-protein", restaurantId: "r-d", price: 99, proteinG: 19, rating: 4.9 }),
      makeItem({ id: "null-protein", restaurantId: "r-e", price: 99, proteinG: null, rating: 4.9 }),
      makeItem({ id: "too-slow", restaurantId: "r-f", etaMin: 36, price: 99, proteinG: 30, rating: 4.9 }),
      makeItem({ id: "same-kitchen-top", restaurantId: "r-a", price: 115, proteinG: 28, rating: 4.8 }),
      makeItem({ id: "r-b-valid", restaurantId: "r-b", price: 110, proteinG: 24, rating: 4.5 }),
      makeItem({ id: "r-c-valid", restaurantId: "r-c", price: 118, proteinG: 22, rating: 4.3 }),
    ];

    const picks = selectPicks(candidates, meera, spent);
    expect(picks).toHaveLength(3);
    expect(new Set(picks.map((pick) => pick.item.restaurantId)).size).toBe(3);
    expect(picks.map((pick) => pick.item.id)).toEqual(["same-kitchen-top", "r-b-valid", "r-c-valid"]);
    expect(picks.map((pick) => pick.item.id)).not.toContain("ok-cheap");
    for (const excluded of ["too-pricey", "non-veg", "low-protein", "null-protein", "too-slow"]) {
      expect(picks.map((pick) => pick.item.id)).not.toContain(excluded);
    }
    for (const pick of picks) {
      expect(pick.payable).toBeLessThanOrEqual(140);
      expect(pick.payable).toBe(pick.pricing.toPay);
      expect(isCandidateForProfile(pick.item, meera, spent, pick.payable)).toBe(true);
      expect(pick.reason.length).toBeGreaterThan(0);
    }
    const scores = picks.map((pick) => scoreItem(pick.item, meera));
    expect(scores[0]).toBeGreaterThan(scores[1]);
    expect(scores[1]).toBeGreaterThan(scores[2]);

    // Fewer than 3 kitchens -> falls back to the same kitchen to fill the list.
    const oneKitchen = [
      makeItem({ id: "only-1", restaurantId: "r-solo", price: 99, proteinG: 21 }),
      makeItem({ id: "only-2", restaurantId: "r-solo", price: 89, proteinG: 22, rating: 3.9 }),
    ];
    const fallback = selectPicks(oneKitchen, meera, spent, 3);
    expect(fallback.map((pick) => pick.item.id)).toEqual(["only-1", "only-2"]);

    // Respects a smaller count.
    const two = selectPicks(candidates, meera, spent, 2);
    expect(two).toHaveLength(2);
    expect(two.map((pick) => pick.item.id)).toEqual(["same-kitchen-top", "r-b-valid"]);

    // Diet "any" allows non-veg and doesn't require protein; null protein is fine.
    const { profile: aarav } = createSeedState("aarav");
    const anyPicks = selectPicks(
      [
        makeItem({ id: "non-veg-ok", restaurantId: "r-x", isVeg: false, price: 99, proteinG: null }),
        makeItem({ id: "non-veg-ok-2", restaurantId: "r-y", isVeg: false, price: 100, proteinG: 12 }),
      ],
      aarav,
      1640,
    );
    expect(anyPicks).toHaveLength(2);
    expect(new Set(anyPicks.map((pick) => pick.item.id))).toEqual(
      new Set(["non-veg-ok", "non-veg-ok-2"]),
    );
    expect(anyPicks.every((pick) => !pick.item.isVeg)).toBe(true);
  });
});

describe("switching picks and simulated tracking", () => {
  it("re-stages the cart for another pick through the same adapter tools", async () => {
    const client = createRescueClient();
    const { outcome } = await runSeed("aarav", {}, client);
    expect(outcome.result).not.toBeNull();
    if (!outcome.result) return;
    expect(client.flushTrace()).toEqual([]);

    const second = outcome.result.picks[1];
    expect(second.item.name).toBe("Ghee Masala Dosa");
    const restaged = await restagePick(client.traced, second);

    expect(restaged.cart).not.toBeNull();
    expect(restaged.cart?.restaurantId).toBe("r-ammas-tiffin");
    expect(restaged.cart?.restaurantName).toBe("Amma's Tiffin Room");
    expect(restaged.cart?.items[0]).toMatchObject({ menuItemId: "ghee-masala-dosa", quantity: 1 });
    expect(restaged.coupon?.code).toBe("VEG25");
    expect(restaged.savings).toBe(22);
    expect(restaged.cart?.pricing).toEqual({
      itemSubtotal: 89,
      discount: 22,
      deliveryFee: 15,
      taxes: 3,
      toPay: 85,
      savings: 22,
    });

    expect(restaged.trace.map((entry) => entry.tool)).toEqual([
      "fetch_food_coupons",
      "update_food_cart",
      "apply_food_coupon",
      "get_food_cart",
    ]);
    expect(restaged.trace.map((entry) => entry.step)).toEqual([1, 2, 3, 4]);
    expect(restaged.trace.map((entry) => entry.mode)).toEqual([
      "simulated",
      "simulated",
      "simulated",
      "simulated",
    ]);
    expect(restaged.trace[0].args).toEqual({
      restaurantId: "r-ammas-tiffin",
      addressId: DEMO_ADDRESS_ID,
    });
    expect(restaged.trace[1].args).toEqual({
      restaurantId: "r-ammas-tiffin",
      addressId: DEMO_ADDRESS_ID,
      cartItems: [{ menuItemId: "ghee-masala-dosa", quantity: 1 }],
    });
    expect(restaged.trace[2].args).toEqual({ couponCode: "VEG25", addressId: DEMO_ADDRESS_ID });
    expect(restaged.trace[3].args).toEqual({ addressId: DEMO_ADDRESS_ID });
    expect(client.flushTrace()).toEqual([]);
  });

  it("prices a ₹69 cart without a coupon and supports FREEDEL and invalid-coupon responses", async () => {
    const client = createRescueClient();
    const result = await client.adapter.updateFoodCart({
      restaurantId: "r-rolls-co",
      addressId: DEMO_ADDRESS_ID,
      cartItems: [{ menuItemId: "aloo-pyaaz-roll", quantity: 1 }],
    });
    expect(result.cart.pricing.toPay).toBe(69 + 15 + 3);
    const coupons = await client.adapter.fetchFoodCoupons({
      restaurantId: "r-rolls-co",
      addressId: DEMO_ADDRESS_ID,
    });
    expect(coupons.coupons.map((coupon) => coupon.code)).toEqual(["MESS50", "VEG25", "FREEDEL"]);
    const applied = await client.adapter.applyFoodCoupon({
      couponCode: "FREEDEL",
      addressId: DEMO_ADDRESS_ID,
    });
    expect(applied).toMatchObject({ applied: true, couponCode: "FREEDEL", discount: 0, savings: 15 });
    const { cart } = await client.adapter.getFoodCart({ addressId: DEMO_ADDRESS_ID });
    expect(cart?.pricing.deliveryFee).toBe(0);
    expect(cart?.pricing.toPay).toBe(69 + 3);
    const invalid = await client.adapter.applyFoodCoupon({
      couponCode: "NOPE",
      addressId: DEMO_ADDRESS_ID,
    });
    expect(invalid.applied).toBe(false);
    expect(invalid.message).toContain("not valid");
    client.flushTrace();
  });
});

describe("no order placement or payment anywhere", () => {
  it("exposes only the 9 allowed Swiggy tools and none of the forbidden order/payment tools", () => {
    expect([...SWIGGY_ADAPTER_TOOLS]).toEqual([...EXPECTED_TOOLS]);
    expect(SWIGGY_ADAPTER_TOOLS).toHaveLength(9);
    for (const forbidden of FORBIDDEN_ORDER_TOOLS) {
      expect(SWIGGY_ADAPTER_TOOLS as readonly string[]).not.toContain(forbidden);
      expect(Object.values(ADAPTER_METHOD_TO_TOOL) as string[]).not.toContain(forbidden);
    }
    for (const tool of SWIGGY_ADAPTER_TOOLS) {
      expect(tool).not.toMatch(/pay|payment|checkout|place.*order|confirm.*order/i);
    }
  });

  it("does not put any order or payment method on the mock adapter, traced adapter, simulator or client", () => {
    const mock = createMockSwiggyAdapter();
    const client = createRescueClient();

    const mockMethods = Object.keys(mock)
      .filter((key) => key !== "simulator")
      .sort();
    expect(mockMethods).toEqual(Object.keys(ADAPTER_METHOD_TO_TOOL).sort());
    expect(Object.keys(client.adapter).sort()).toEqual(Object.keys(ADAPTER_METHOD_TO_TOOL).sort());
    expect(Object.keys(client.traced.adapter).sort()).toEqual(
      Object.keys(ADAPTER_METHOD_TO_TOOL).sort(),
    );

    for (const forbidden of FORBIDDEN_ADAPTER_METHODS) {
      expect(forbidden in mock).toBe(false);
      expect(forbidden in client.adapter).toBe(false);
      expect(forbidden in client.traced.adapter).toBe(false);
      expect(forbidden in client.simulator).toBe(false);
      expect(forbidden in client).toBe(false);
    }
    // Local simulation lives outside the SwiggyAdapter interface.
    expect("placeSimulatedOrder" in client.adapter).toBe(false);
    expect("placeSimulatedOrder" in client.traced.adapter).toBe(false);
    expect("simulator" in client.adapter).toBe(false);
    expect("placeSimulatedOrder" in client.simulator).toBe(true);
    expect("placeSimulatedOrder" in client).toBe(true);
  });

  it("records simulated order placement locally without tracing it as an MCP tool, then tracks via MCP-shaped tools", async () => {
    const client = createRescueClient();
    const { outcome } = await runSeed("aarav", {}, client);
    const cart = outcome.result?.cart;
    expect(cart).not.toBeNull();
    if (!cart) return;
    client.flushTrace();

    const order = await client.placeSimulatedOrder({
      cart,
      mealKey: "Tue:dinner",
      placedAtLabel: "Tue 7:30 PM",
    });
    expect(order.orderId).toMatch(/^SIM-\d+$/);
    expect(order.mealKey).toBe("Tue:dinner");
    expect(order.restaurantName).toBe("Rolls & Co.");
    expect(order.items).toEqual([{ name: "Butter Chicken Roll", quantity: 1 }]);
    expect(order.total).toBe(77);
    expect(order.placedAtLabel).toBe("Tue 7:30 PM");
    expect(order.etaMin).toBe(22);

    // Placing the simulated order is not an adapter call and writes nothing to the trace.
    expect(client.flushTrace()).toEqual([]);

    // Initial tracking call through the allowed tools.
    const firstTrack = await client.adapter.trackFoodOrder({ orderId: order.orderId });
    expect(firstTrack.orders).toHaveLength(1);
    expect(firstTrack.orders[0]).toMatchObject({
      orderId: order.orderId,
      title: "Rolls & Co.",
      stage: "Placed",
      progressPercentage: 8,
    });
    const firstStatus = await client.adapter.getFoodDeliveryStatus({ orderId: order.orderId });
    expect(firstStatus).toMatchObject({
      orderId: order.orderId,
      delivered: false,
      cancelled: false,
    });

    // Advance through Preparing -> Out for delivery -> Delivered.
    for (let step = 1; step < TRACKING_STAGES.length; step += 1) {
      client.simulator.setSimulatedStep(order.orderId, step);
      const tracked = await client.adapter.trackFoodOrder({ orderId: order.orderId });
      expect(tracked.orders[0].stage).toBe(TRACKING_STAGES[step]);
      expect(tracked.orders[0].progressPercentage).toBeGreaterThan(firstTrack.orders[0].progressPercentage);
      const status = await client.adapter.getFoodDeliveryStatus({ orderId: order.orderId });
      expect(status.delivered).toBe(step === TRACKING_STAGES.length - 1);
      expect(status.statusText.length).toBeGreaterThan(0);
    }

    const entries = client.flushTrace();
    expect(entries).toHaveLength(8);
    expect(entries.map((entry) => entry.tool)).toEqual([
      "track_food_order",
      "get_food_delivery_status",
      "track_food_order",
      "get_food_delivery_status",
      "track_food_order",
      "get_food_delivery_status",
      "track_food_order",
      "get_food_delivery_status",
    ]);
    expect(entries.map((entry) => entry.step)).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
    for (const entry of entries) {
      expect(entry.mode).toBe("simulated");
      expect(entry.source).toBe("rules");
      expect(entry.ok).toBe(true);
      expect(entry.args).toEqual({ orderId: order.orderId });
      expect(SWIGGY_ADAPTER_TOOLS as readonly string[]).toContain(entry.tool);
      expect(entry.tool).not.toMatch(/place.*order|confirm.*order|payment|checkout/i);
    }
    expect(entries[0].resultSummary).toContain("Placed");
    expect(entries[6].resultSummary).toContain("Delivered");
    expect(client.flushTrace()).toEqual([]);

    // Unknown orders fail soft: no throw, clearly not delivered.
    const missingStatus = await client.adapter.getFoodDeliveryStatus({ orderId: "SIM-unknown" });
    expect(missingStatus.delivered).toBe(false);
    expect(missingStatus.statusText).toBe("Order not found");
    const missingTrack = await client.adapter.trackFoodOrder({ orderId: "SIM-unknown" });
    expect(missingTrack.orders).toEqual([]);
    client.flushTrace();
  });

  it("clamps tracking steps into the valid range", async () => {
    const client = createRescueClient();
    const { cart } = await client.adapter.updateFoodCart({
      restaurantId: "r-ammas-tiffin",
      addressId: DEMO_ADDRESS_ID,
      cartItems: [{ menuItemId: "ghee-masala-dosa", quantity: 1 }],
    });
    client.flushTrace();
    const order = await client.placeSimulatedOrder({
      cart,
      mealKey: "Tue:dinner",
      placedAtLabel: "Tue 7:30 PM",
    });

    client.simulator.setSimulatedStep(order.orderId, 99);
    const high = await client.adapter.trackFoodOrder({ orderId: order.orderId });
    expect(high.orders[0].stage).toBe("Delivered");
    expect(high.orders[0].progressPercentage).toBe(100);

    client.simulator.setSimulatedStep(order.orderId, -5);
    const low = await client.adapter.trackFoodOrder({ orderId: order.orderId });
    expect(low.orders[0].stage).toBe("Placed");

    client.simulator.setSimulatedStep(order.orderId, 1.9);
    const truncated = await client.adapter.trackFoodOrder({ orderId: order.orderId });
    expect(truncated.orders[0].stage).toBe("Preparing");

    const entries = client.flushTrace();
    expect(entries.map((entry) => entry.tool)).toEqual([
      "track_food_order",
      "track_food_order",
      "track_food_order",
    ]);
  });
});
