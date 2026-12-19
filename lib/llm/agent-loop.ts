import {
  canSendNudge,
  effectiveMealCap,
  fitsBudget,
  pricingForProfile,
  remainingBudget,
} from "@/lib/budget/budget";
import {
  chooseBestCoupon,
  type PricingAssumptions,
} from "@/lib/budget/coupons";
import {
  COUPON_FETCH_LIMIT,
  DEMO_ADDRESS_ID,
  HIGH_PROTEIN_MIN_G,
  MAX_ETA_MIN,
  SEARCH_PRICE_HEADROOM,
  cardCopyFor,
  isCandidateForProfile,
  nudgeCopyFor,
  quotePick,
  reasonForPick,
  scoreItem,
  selectPicks,
  type CouponsByRestaurant,
  type RescueStatus,
} from "@/lib/agent/rescue";
import { formatRupees, mealKey } from "@/lib/format";
import { llmSourceLabel } from "@/lib/llm/config";
import { generateRescueCopy } from "@/lib/llm/copy";
import { rescueResultSchema } from "@/lib/schemas";
import { predictMealSkip } from "@/lib/skip/model";
import {
  AGENT_TOOL_DEFINITIONS,
  AGENT_TOOL_NAMES,
  applyCouponToolArgs,
  fetchCouponsToolArgs,
  getCartToolArgs,
  isAgentToolName,
  parseToolArgs,
  searchMenuToolArgs,
  updateCartToolArgs,
} from "@/lib/llm/tools";
import type {
  LlmMessage,
  LlmProvider,
  LlmToolCall,
} from "@/lib/llm/types";
import type {
  Cart,
  Coupon,
  Day,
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
import type { SearchMenuArgs } from "@/lib/swiggy/adapter";
import type { TracedAdapter } from "@/lib/swiggy/traced";

/** Max LLM turns in one rescue run; the model normally finishes in 2-4. */
export const MAX_LLM_ROUNDS = 8;

export interface LlmAgentToolEvent {
  name: string;
  ok: boolean;
  error?: string;
}

export interface RunLlmAgentArgs {
  provider: LlmProvider;
  traced: TracedAdapter;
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
}

export interface LlmAgentOutcome {
  status: RescueStatus;
  prediction: SkipPrediction;
  result: RescueResult | null;
  trace: TraceEntry[];
  llmRounds: number;
  toolEvents: LlmAgentToolEvent[];
  /** Wall time for the LLM loop + copy generation (not eligibility checks). */
  durationMs: number;
  /** True when the model never staged a valid cart and the guardrail finished it. */
  completedByGuardrail: boolean;
  provider: string;
  model: string;
  finalText: string;
}

export const AGENT_SYSTEM = `You are Mess Rescue's student agent. A hostel student is likely to skip tonight's mess dinner and you stage a budget-fit rescue order from simulated Swiggy menus.

HARD RULES
- You may ONLY call these tools: ${AGENT_TOOL_NAMES.join(", ")}. Never claim to call any other tool. There is no order-placement, confirmation or payment tool, and you must never imply an order was placed, confirmed or paid.
- The per-meal cap applies to the final payable total (item price after the best coupon, PLUS delivery/platform fee and 5% tax). It never applies to the item price alone.
- Prices, coupons, restaurants, menus and protein grams are SIMULATED mock data. proteinG, maxPrice, minProteinG and maxEtaMin are mock-only filters, not real Swiggy API fields.

WORKFLOW
1. Call search_menu with the meal's query (the slot name). Use only items returned by search_menu.
2. Choose up to 3 strong candidates from different restaurants. Call fetch_food_coupons for the restaurant(s) you are considering; you may call it for several restaurants in the same turn.
3. Call update_food_cart with exactly one item, quantity 1, at that item's restaurantId from search_menu. The guardrail rejects items that do not fit diet/protein/ETA or whose payable total with the best fetched coupon exceeds the cap or remaining monthly budget.
4. Call apply_food_coupon with the best coupon code returned by fetch_food_coupons for that restaurant (offer the highest rupee savings; a coupon that is not applicable will be rejected/ignored).
5. Call get_food_cart and check toPay.
6. When the cart is staged, reply with one short sentence and NO further tool calls.

If a tool returns an error, read it and fix the call. Do not repeat the same failing call.`;

function buildUserContext(args: RunLlmAgentArgs, prediction: SkipPrediction): string {
  const { profile, menu, day, slot, spentThisMonth } = args;
  const dish = menu[day][slot];
  const pricing = pricingForProfile(profile);
  const cap = effectiveMealCap(profile, spentThisMonth);
  const remaining = remainingBudget(profile.monthlyBudget, spentThisMonth);
  const context = {
    student: {
      name: profile.name,
      hostelBlock: profile.hostelBlock,
      diet: profile.diet,
      highProtein: profile.highProtein,
      perMealCapInRupees: profile.perMealCap,
      monthlyBudgetInRupees: profile.monthlyBudget,
      spentThisMonthInRupees: spentThisMonth,
      remainingMonthlyBudgetInRupees: remaining,
      effectiveMealCapInRupees: cap,
      capAppliesTo: "final payable total after coupon, delivery/platform fee and tax",
      pricingAssumptions: {
        deliveryAndPlatformFeeInRupees: pricing.deliveryFee,
        taxRatePercent: Math.round(pricing.taxRate * 100),
      },
    },
    meal: {
      day,
      slot,
      mealKey: mealKey(day, slot),
      messDish: dish.name,
      messDishIsVeg: dish.isVeg,
      predictedSkipProbability: prediction.probability,
      skipRisk: prediction.risk,
      reasons: prediction.reasons,
    },
    searchConstraints: {
      query: slot,
      addressId: DEMO_ADDRESS_ID,
      searchPriceCeilingInRupees: cap + SEARCH_PRICE_HEADROOM,
      maxEtaMin: MAX_ETA_MIN,
      vegFilter: profile.diet === "veg" ? true : null,
      minProteinGRequired: profile.highProtein ? HIGH_PROTEIN_MIN_G : null,
      mockOnlyFields: ["proteinG", "maxPrice", "minProteinG", "maxEtaMin"],
    },
  };
  return `STUDENT + MEAL CONTEXT
${JSON.stringify(context, null, 2)}

Stage the best rescue cart for this student now. Use addressId "${DEMO_ADDRESS_ID}".`;
}

interface LoopState {
  searched: Map<string, MenuItem>;
  couponsByRestaurant: CouponsByRestaurant;
  chosenItemId: string | null;
  cart: Cart | null;
  cartRefreshedAfterCoupon: boolean;
}

function priceRank(
  a: MenuItem,
  b: MenuItem,
  profile: Profile,
): number {
  return (
    scoreItem(b, profile) - scoreItem(a, profile) ||
    b.rating - a.rating ||
    a.price - b.price ||
    a.id.localeCompare(b.id)
  );
}

/**
 * LLM tool-calling rescue agent. Uses the same mock adapter surface and
 * guardrails as the rule-based agent: every adapter call is traced, every
 * candidate must pass the payable-total budget guard, and no order, payment
 * or confirmation tool exists anywhere.
 */
export async function runLlmRescueAgent(args: RunLlmAgentArgs): Promise<LlmAgentOutcome> {
  const {
    provider,
    traced,
    profile,
    menu,
    ratings,
    history,
    feedback,
    spentThisMonth,
    day,
    slot,
  } = args;

  const startedAt = performance.now();
  const dish = menu[day][slot];
  const prediction = predictMealSkip({
    profile,
    menu,
    ratings,
    history,
    feedback,
    day,
    slot,
  });
  const key = mealKey(day, slot);
  const sourceLabel = `${llmSourceLabel({ provider: provider.id, model: provider.model })} · mock adapter`;
  const base = {
    prediction,
    trace: [] as TraceEntry[],
    llmRounds: 0,
    toolEvents: [] as LlmAgentToolEvent[],
    durationMs: 0,
    completedByGuardrail: false,
    provider: provider.id,
    model: provider.model,
    finalText: "",
  };

  const eligibility = canSendNudge({
    probability: prediction.probability,
    nudgesThisWeek: args.nudgesThisWeek,
    nudgeLimit: args.nudgeLimit,
    alreadyNudgedMeal: args.nudgedMeals.includes(key),
  });
  if (!eligibility.allowed) {
    return { ...base, status: eligibility.reason, result: null };
  }

  const pricing = pricingForProfile(profile);
  const cap = effectiveMealCap(profile, spentThisMonth);
  const remaining = remainingBudget(profile.monthlyBudget, spentThisMonth);
  const agentLabel = `${llmSourceLabel({ provider: provider.id, model: provider.model })} · LLM agent`;

  traced.flushTrace();
  traced.setSource("llm", sourceLabel);

  const state: LoopState = {
    searched: new Map(),
    couponsByRestaurant: new Map(),
    chosenItemId: null,
    cart: null,
    cartRefreshedAfterCoupon: false,
  };
  const toolEvents: LlmAgentToolEvent[] = [];
  let llmRounds = 0;

  const fetchCoupons = async (restaurantId: string): Promise<Coupon[]> => {
    const existing = state.couponsByRestaurant.get(restaurantId);
    if (existing) return existing;
    const { coupons } = await traced.adapter.fetchFoodCoupons({
      restaurantId,
      addressId: DEMO_ADDRESS_ID,
    });
    state.couponsByRestaurant.set(restaurantId, coupons);
    return coupons;
  };

  const executeTool = async (
    call: LlmToolCall,
  ): Promise<{ ok: boolean; payload: Record<string, unknown> }> => {
    if (!isAgentToolName(call.name)) {
      return {
        ok: false,
        payload: {
          ok: false,
          error: `Tool "${call.name}" is not allowed. Only ${AGENT_TOOL_NAMES.join(", ")} may be called. There is no order or payment tool.`,
        },
      };
    }

    try {
      switch (call.name) {
        case "search_menu": {
          const parsed = parseToolArgs(searchMenuToolArgs, call.arguments);
          if (!parsed.ok) return { ok: false, payload: { ok: false, error: parsed.error } };
          const requested = parsed.args;
          const maxPriceCeiling = cap + SEARCH_PRICE_HEADROOM;
          const effective: SearchMenuArgs = {
            query: requested.query,
            maxPrice: Math.min(requested.maxPrice ?? maxPriceCeiling, maxPriceCeiling),
            maxEtaMin: Math.min(requested.maxEtaMin ?? MAX_ETA_MIN, MAX_ETA_MIN),
            ...(profile.diet === "veg" || requested.vegFilter ? { vegFilter: true } : {}),
            ...(profile.highProtein
              ? { minProteinG: Math.max(requested.minProteinG ?? HIGH_PROTEIN_MIN_G, HIGH_PROTEIN_MIN_G) }
              : requested.minProteinG != null
                ? { minProteinG: requested.minProteinG }
                : {}),
            ...(requested.limit != null
              ? { limit: Math.min(40, Math.max(10, requested.limit)) }
              : {}),
          };
          const result = await traced.adapter.searchMenu(effective);
          for (const item of result.items) state.searched.set(item.id, item);
          return {
            ok: true,
            payload: {
              ok: true,
              total: result.total,
              returned: result.items.length,
              items: result.items.map((item) => ({
                id: item.id,
                name: item.name,
                restaurantId: item.restaurantId,
                restaurantName: item.restaurantName,
                category: item.category,
                price: item.price,
                isVeg: item.isVeg,
                proteinG: item.proteinG,
                etaMin: item.etaMin,
                rating: item.rating,
              })),
            },
          };
        }

        case "fetch_food_coupons": {
          const parsed = parseToolArgs(fetchCouponsToolArgs, call.arguments);
          if (!parsed.ok) return { ok: false, payload: { ok: false, error: parsed.error } };
          const knownRestaurant = [...state.searched.values()].some(
            (item) => item.restaurantId === parsed.args.restaurantId,
          );
          if (!knownRestaurant) {
            return {
              ok: false,
              payload: {
                ok: false,
                error: `Restaurant "${parsed.args.restaurantId}" is not in the search_menu results. Call search_menu and use a restaurantId from its items.`,
              },
            };
          }
          const coupons = await fetchCoupons(parsed.args.restaurantId);
          return {
            ok: true,
            payload: {
              ok: true,
              restaurantId: parsed.args.restaurantId,
              coupons: coupons.map((coupon) => ({
                code: coupon.code,
                title: coupon.title,
                description: coupon.description,
                minSubtotal: coupon.minSubtotal,
                discountType: coupon.discountType,
                value: coupon.value,
                maxDiscount: coupon.maxDiscount,
                requiresVeg: coupon.requiresVeg ?? false,
                waivesDeliveryFee: coupon.waivesDeliveryFee ?? false,
              })),
            },
          };
        }

        case "update_food_cart": {
          const parsed = parseToolArgs(updateCartToolArgs, call.arguments);
          if (!parsed.ok) return { ok: false, payload: { ok: false, error: parsed.error } };
          const requested = parsed.args;
          if (requested.cartItems.length !== 1) {
            return {
              ok: false,
              payload: { ok: false, error: "Stage exactly one rescue item with quantity 1." },
            };
          }
          const line = requested.cartItems[0];
          if (line.quantity !== 1) {
            return {
              ok: false,
              payload: { ok: false, error: "Rescue carts hold exactly one item with quantity 1." },
            };
          }
          const item = state.searched.get(line.menuItemId);
          if (!item) {
            return {
              ok: false,
              payload: {
                ok: false,
                error: `menuItemId "${line.menuItemId}" was not returned by search_menu. Search first and use an id from the results.`,
              },
            };
          }
          if (requested.restaurantId !== item.restaurantId) {
            return {
              ok: false,
              payload: {
                ok: false,
                error: `"${item.name}" belongs to restaurant "${item.restaurantId}", not "${requested.restaurantId}".`,
              },
            };
          }
          if (!state.couponsByRestaurant.has(item.restaurantId)) {
            return {
              ok: false,
              payload: {
                ok: false,
                error: `Call fetch_food_coupons for "${item.restaurantId}" before staging so the payable total after coupon and fees can be checked.`,
              },
            };
          }
          const coupons = state.couponsByRestaurant.get(item.restaurantId) ?? [];
          const quote = quotePick(item, coupons, pricing);
          if (profile.diet === "veg" && !item.isVeg) {
            return {
              ok: false,
              payload: { ok: false, error: `"${item.name}" is not vegetarian, which does not fit this student's veg preference.` },
            };
          }
          if (profile.highProtein && (item.proteinG == null || item.proteinG < HIGH_PROTEIN_MIN_G)) {
            return {
              ok: false,
              payload: {
                ok: false,
                error: `"${item.name}" does not meet the ${HIGH_PROTEIN_MIN_G} g mock protein minimum for this student.`,
              },
            };
          }
          if (item.etaMin > MAX_ETA_MIN) {
            return {
              ok: false,
              payload: { ok: false, error: `"${item.name}" has a ${item.etaMin} min ETA, above the ${MAX_ETA_MIN} min mock ETA limit.` },
            };
          }
          if (
            !isCandidateForProfile(item, profile, spentThisMonth, quote.payable, pricing) ||
            !fitsBudget({ payable: quote.payable, profile, spentThisMonth })
          ) {
            return {
              ok: false,
              payload: {
                ok: false,
                error: `"${item.name}" costs ${formatRupees(quote.payable)} to pay after the best fetched coupon, fees and tax, which exceeds the effective ${formatRupees(cap)} cap or the ${formatRupees(remaining)} left this month.`,
              },
            };
          }
          const result = await traced.adapter.updateFoodCart({
            restaurantId: item.restaurantId,
            addressId: DEMO_ADDRESS_ID,
            cartItems: [{ menuItemId: item.id, quantity: 1 }],
          });
          state.chosenItemId = item.id;
          state.cart = result.cart;
          state.cartRefreshedAfterCoupon = false;
          return {
            ok: true,
            payload: {
              ok: true,
              cart: {
                restaurantId: result.cart.restaurantId,
                restaurantName: result.cart.restaurantName,
                items: result.cart.items.map((entry) => ({
                  menuItemId: entry.menuItemId,
                  name: entry.name,
                  quantity: entry.quantity,
                  price: entry.price,
                })),
                pricing: result.cart.pricing,
                note: `Best eligible coupon for this item: ${quote.coupon?.code ?? "none"} — expected to pay ${formatRupees(quote.payable)}. Apply it with apply_food_coupon, then read get_food_cart.`,
              },
            },
          };
        }

        case "apply_food_coupon": {
          const parsed = parseToolArgs(applyCouponToolArgs, call.arguments);
          if (!parsed.ok) return { ok: false, payload: { ok: false, error: parsed.error } };
          if (!state.cart) {
            return {
              ok: false,
              payload: { ok: false, error: "No cart is staged. Call update_food_cart before applying a coupon." },
            };
          }
          const coupons = state.couponsByRestaurant.get(state.cart.restaurantId) ?? [];
          const offered = coupons.find((coupon) => coupon.code === parsed.args.couponCode);
          if (!offered) {
            return {
              ok: false,
              payload: {
                ok: false,
                error: `Coupon "${parsed.args.couponCode}" was not returned by fetch_food_coupons for "${state.cart.restaurantId}". Use only offered codes: ${coupons.map((coupon) => coupon.code).join(", ") || "none"}.`,
              },
            };
          }
          const result = await traced.adapter.applyFoodCoupon({
            couponCode: offered.code,
            addressId: DEMO_ADDRESS_ID,
          });
          state.cartRefreshedAfterCoupon = false;
          return {
            ok: result.applied,
            payload: { ok: result.applied, ...result },
          };
        }

        case "get_food_cart": {
          const parsed = parseToolArgs(getCartToolArgs, call.arguments);
          if (!parsed.ok) return { ok: false, payload: { ok: false, error: parsed.error } };
          const result = await traced.adapter.getFoodCart({ addressId: DEMO_ADDRESS_ID });
          if (result.cart) {
            state.cart = result.cart;
            state.cartRefreshedAfterCoupon = true;
          }
          return {
            ok: true,
            payload: result.cart
              ? {
                  ok: true,
                  cart: {
                    restaurantId: result.cart.restaurantId,
                    restaurantName: result.cart.restaurantName,
                    items: result.cart.items.map((entry) => ({
                      menuItemId: entry.menuItemId,
                      name: entry.name,
                      quantity: entry.quantity,
                    })),
                    coupon: result.cart.coupon?.code ?? null,
                    pricing: result.cart.pricing,
                  },
                }
              : { ok: true, cart: null, message: "Cart is empty." },
          };
        }
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      return { ok: false, payload: { ok: false, error: `Tool failed: ${message}` } };
    }
  };

  const messages: LlmMessage[] = [
    { role: "user", content: buildUserContext(args, prediction) },
  ];
  let finalText = "";

  for (let round = 0; round < MAX_LLM_ROUNDS; round += 1) {
    llmRounds += 1;
    const response = await provider.generate({
      system: AGENT_SYSTEM,
      messages,
      tools: AGENT_TOOL_DEFINITIONS,
      temperature: 0,
      maxOutputTokens: 4096,
    });
    if (response.text) finalText = response.text;
    if (response.toolCalls.length === 0) break;

    messages.push({
      role: "assistant",
      content: response.text || undefined,
      toolCalls: response.toolCalls,
    });

    for (const call of response.toolCalls) {
      const outcome = await executeTool(call);
      const errorText =
        outcome.ok ? undefined : String(outcome.payload.error ?? "Tool rejected the call.");
      toolEvents.push({
        name: call.name,
        ok: outcome.ok,
        ...(errorText ? { error: errorText } : {}),
      });
      messages.push({
        role: "tool",
        toolCallId: call.id,
        toolName: call.name,
        content: JSON.stringify(outcome.payload),
      });
    }
  }

  /* ---------- rank picks from everything the model searched ---------- */

  const searchedItems = [...state.searched.values()];
  const rankedRestaurants: string[] = [];
  for (const item of [...searchedItems].sort((a, b) => priceRank(a, b, profile))) {
    if (!rankedRestaurants.includes(item.restaurantId)) rankedRestaurants.push(item.restaurantId);
    if (rankedRestaurants.length >= COUPON_FETCH_LIMIT) break;
  }
  for (const restaurantId of rankedRestaurants) {
    if (state.couponsByRestaurant.has(restaurantId)) continue;
    try {
      await fetchCoupons(restaurantId);
    } catch {
      /* a single missing coupon list should not sink an otherwise valid rescue */
    }
  }

  let picks: RescuePick[] = selectPicks(
    searchedItems,
    profile,
    spentThisMonth,
    3,
    slot,
    state.couponsByRestaurant,
    pricing,
  );

  const chosenItem = state.chosenItemId ? state.searched.get(state.chosenItemId) ?? null : null;
  if (chosenItem) {
    const existingIndex = picks.findIndex((pick) => pick.item.id === chosenItem.id);
    if (existingIndex > 0) {
      picks = [picks[existingIndex], ...picks.slice(0, existingIndex), ...picks.slice(existingIndex + 1)];
    } else if (existingIndex === -1) {
      const coupons = state.couponsByRestaurant.get(chosenItem.restaurantId) ?? [];
      const quote = quotePick(chosenItem, coupons, pricing);
      if (isCandidateForProfile(chosenItem, profile, spentThisMonth, quote.payable, pricing)) {
        const chosenPick: RescuePick = {
          item: chosenItem,
          reason: "",
          payable: quote.payable,
          coupon: quote.coupon,
          savings: quote.savings,
          pricing: quote.pricing,
        };
        picks = [chosenPick, ...picks.filter((pick) => pick.item.id !== chosenItem.id)].slice(0, 3);
      }
    }
  }

  picks = picks.map((pick, index) => ({
    ...pick,
    reason: reasonForPick(
      pick.item,
      profile,
      cap,
      index,
      slot,
      pick.payable,
      pick.coupon ? { coupon: pick.coupon } : undefined,
    ),
  }));

  /* ---------- make sure the staged cart is valid and fresh ---------- */

  const stageCart = async (
    item: MenuItem,
    coupons: Coupon[],
    pricingAssumptions: PricingAssumptions,
  ): Promise<Cart | null> => {
    await traced.adapter.updateFoodCart({
      restaurantId: item.restaurantId,
      addressId: DEMO_ADDRESS_ID,
      cartItems: [{ menuItemId: item.id, quantity: 1 }],
    });
    const best = chooseBestCoupon(coupons, item.price, item.isVeg, pricingAssumptions);
    if (best) {
      await traced.adapter.applyFoodCoupon({
        couponCode: best.coupon.code,
        addressId: DEMO_ADDRESS_ID,
      });
    }
    const { cart } = await traced.adapter.getFoodCart({ addressId: DEMO_ADDRESS_ID });
    state.chosenItemId = item.id;
    state.cart = cart && cart.restaurantId === item.restaurantId ? cart : null;
    state.cartRefreshedAfterCoupon = true;
    return state.cart;
  };

  let completedByGuardrail = false;
  let cart: Cart | null =
    state.cart && state.chosenItemId && state.cart.items[0]?.menuItemId === state.chosenItemId
      ? state.cart
      : null;

  if (picks.length === 0) {
    cart = null;
  } else {
    const top = picks[0];
    if (!cart || state.chosenItemId !== top.item.id) {
      let coupons = state.couponsByRestaurant.get(top.item.restaurantId);
      if (!coupons) {
        try {
          coupons = await fetchCoupons(top.item.restaurantId);
        } catch {
          coupons = [];
        }
      }
      cart = await stageCart(top.item, coupons, pricing);
      completedByGuardrail = true;
    } else if (!state.cartRefreshedAfterCoupon) {
      const refreshed = await traced.adapter.getFoodCart({ addressId: DEMO_ADDRESS_ID });
      if (refreshed.cart && refreshed.cart.restaurantId === top.item.restaurantId) {
        cart = refreshed.cart;
        state.cart = refreshed.cart;
        state.cartRefreshedAfterCoupon = true;
      }
    }
    if (!cart) throw new Error("The mock adapter did not return the staged cart.");
  }

  /* ---------- copy + result ---------- */

  if (picks.length === 0 || !cart) {
    const trace = traced.flushTrace();
    const result = rescueResultSchema.parse({
      mealKey: key,
      day,
      slot,
      dish,
      prediction,
      nudgeCopy: nudgeCopyFor(dish, undefined, cap, slot),
      cardCopy: cardCopyFor(dish, [], cap),
      picks: [],
      coupon: null,
      cart: null,
      savings: 0,
      budgetLeftBefore: remaining,
      budgetLeftAfter: remaining,
      trace,
      adapterMode: "simulated",
      copySource: "rules",
      aiLabel: `${sourceLabel} · rule copy`,
      clockLabel: args.clockLabel,
    } satisfies RescueResult);
    return {
      status: "no-picks",
      prediction,
      result,
      trace,
      llmRounds,
      toolEvents,
      durationMs: Math.max(0, Math.round(performance.now() - startedAt)),
      completedByGuardrail,
      provider: provider.id,
      model: provider.model,
      finalText,
    };
  }

  const budgetLeftAfter = Math.max(0, remaining - cart.pricing.toPay);
  const copy = await generateRescueCopy(provider, {
    studentName: profile.name || "Student",
    day,
    slot,
    dish,
    prediction,
    cap,
    remainingBefore: remaining,
    remainingAfter: budgetLeftAfter,
    picks,
    cart,
    assumedFees: pricing.deliveryFee,
    taxRatePercent: Math.round(pricing.taxRate * 100),
  });
  const trace = traced.flushTrace();

  const result = rescueResultSchema.parse({
    mealKey: key,
    day,
    slot,
    dish,
    prediction,
    nudgeCopy: copy.nudgeCopy,
    cardCopy: copy.cardCopy,
    picks,
    coupon: cart.coupon,
    cart,
    savings: cart.pricing.savings,
    budgetLeftBefore: remaining,
    budgetLeftAfter,
    trace,
    adapterMode: "simulated",
    copySource: "llm",
    aiLabel: agentLabel,
    clockLabel: args.clockLabel,
  } satisfies RescueResult);

  return {
    status: "nudged",
    prediction,
    result,
    trace,
    llmRounds,
    toolEvents,
    durationMs: Math.max(0, Math.round(performance.now() - startedAt)),
    completedByGuardrail,
    provider: provider.id,
    model: provider.model,
    finalText,
  };
}
