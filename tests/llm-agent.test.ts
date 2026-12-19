import { describe, expect, it } from "vitest";
import { pricingForProfile } from "@/lib/budget/budget";
import { formatClock, slotForMinutes } from "@/lib/format";
import {
  DEMO_ADDRESS_ID,
  MAX_ETA_MIN,
} from "@/lib/agent/rescue";
import {
  AGENT_SYSTEM,
  runLlmRescueAgent,
} from "@/lib/llm/agent-loop";
import { COPY_SYSTEM, LlmCopyError } from "@/lib/llm/copy";
import { AGENT_TOOL_NAMES } from "@/lib/llm/tools";
import type {
  LlmGenerateRequest,
  LlmGenerateResult,
  LlmProvider,
  LlmToolCall,
} from "@/lib/llm/types";
import type { SeedPersonaId } from "@/lib/seed/personas";
import { createSeedState } from "@/lib/state/seed";
import { rescueResultSchema, traceEntrySchema } from "@/lib/schemas";
import { FORBIDDEN_ORDER_TOOLS } from "@/lib/swiggy/adapter";
import { createMockSwiggyAdapter } from "@/lib/swiggy/mock";
import { traceAdapter } from "@/lib/swiggy/traced";

const ADDRESS = DEMO_ADDRESS_ID;

const COPY = {
  nudgeCopy:
    "Tonight's mess is Lauki Kofta + Roti. Butter Chicken Roll comes to ₹77 to pay with MESS50, inside your ₹120 cap.",
  cardCopy:
    "Skip the Lauki Kofta + Roti queue - 3 picks under ₹120 to pay, with MESS50 already applied, including fees and tax.",
};

function scriptedProvider(
  handler: (request: LlmGenerateRequest, index: number) => {
    text?: string;
    toolCalls?: LlmToolCall[];
  },
  model = "fake-model",
): { provider: LlmProvider; calls: LlmGenerateRequest[] } {
  const calls: LlmGenerateRequest[] = [];
  const provider: LlmProvider = {
    id: "gemini",
    model,
    apiKey: "test-key",
    async generate(request: LlmGenerateRequest): Promise<LlmGenerateResult> {
      const index = calls.length;
      calls.push(request);
      const out = handler(request, index);
      return {
        text: out.text ?? "",
        toolCalls: out.toolCalls ?? [],
        provider: "gemini",
        model,
        durationMs: 2,
      };
    },
  };
  return { provider, calls };
}

async function runWith(
  provider: LlmProvider,
  options: {
    persona?: SeedPersonaId;
    overrides?: Partial<Parameters<typeof runLlmRescueAgent>[0]>;
  } = {},
) {
  const state = createSeedState(options.persona ?? "aarav");
  const slot = slotForMinutes(state.clock.minutes);
  const traced = traceAdapter(
    createMockSwiggyAdapter({ pricing: pricingForProfile(state.profile) }),
    { mode: "simulated", source: "llm", sourceLabel: "seed" },
  );
  const outcome = await runLlmRescueAgent({
    provider,
    traced,
    profile: state.profile,
    menu: state.menu,
    ratings: state.ratings,
    history: state.history,
    feedback: state.feedback,
    spentThisMonth: state.spentThisMonth,
    day: state.clock.day,
    slot,
    clockLabel: formatClock(state.clock),
    nudgesThisWeek: state.nudgesThisWeek,
    nudgedMeals: state.nudgedMeals,
    ...options.overrides,
  });
  return { state, slot, traced, outcome };
}

/** A model that follows the intended tool workflow and then writes copy. */
function happyScript() {
  return scriptedProvider((request) => {
    if (request.json) return { text: JSON.stringify(COPY) };
    const assistantTurns = request.messages.filter((message) => message.role === "assistant").length;
    switch (assistantTurns) {
      case 0:
        return {
          toolCalls: [
            {
              id: "c1",
              name: "search_menu",
              arguments: { query: "dinner", maxPrice: 180, maxEtaMin: MAX_ETA_MIN },
            },
          ],
        };
      case 1:
        return {
          toolCalls: [
            {
              id: "c2",
              name: "fetch_food_coupons",
              arguments: { restaurantId: "r-rolls-co", addressId: ADDRESS },
            },
            {
              id: "c3",
              name: "fetch_food_coupons",
              arguments: { restaurantId: "r-ammas-tiffin", addressId: ADDRESS },
            },
            {
              id: "c4",
              name: "fetch_food_coupons",
              arguments: { restaurantId: "r-bowl-theory", addressId: ADDRESS },
            },
          ],
        };
      case 2:
        return {
          toolCalls: [
            {
              id: "c5",
              name: "update_food_cart",
              arguments: {
                restaurantId: "r-rolls-co",
                addressId: ADDRESS,
                cartItems: [{ menuItemId: "butter-chicken-roll", quantity: 1 }],
              },
            },
          ],
        };
      case 3:
        return {
          toolCalls: [
            {
              id: "c6",
              name: "apply_food_coupon",
              arguments: { couponCode: "MESS50", addressId: ADDRESS },
            },
          ],
        };
      case 4:
        return {
          toolCalls: [{ id: "c7", name: "get_food_cart", arguments: { addressId: ADDRESS } }],
        };
      default:
        return { text: "Staged Butter Chicken Roll with MESS50 for ₹77 to pay. Review the cart." };
    }
  });
}

describe("LLM tool-calling rescue agent", () => {
  it("runs a real multi-round tool loop, generates copy and stages the payable-fit cart", async () => {
    const { provider, calls } = happyScript();
    const { state, traced, outcome } = await runWith(provider);

    expect(outcome.status).toBe("nudged");
    expect(outcome.prediction.probability).toBe(0.65);
    expect(outcome.llmRounds).toBe(6);
    expect(outcome.completedByGuardrail).toBe(false);
    expect(outcome.provider).toBe("gemini");
    expect(outcome.model).toBe("fake-model");
    expect(outcome.toolEvents).toEqual([
      { name: "search_menu", ok: true },
      { name: "fetch_food_coupons", ok: true },
      { name: "fetch_food_coupons", ok: true },
      { name: "fetch_food_coupons", ok: true },
      { name: "update_food_cart", ok: true },
      { name: "apply_food_coupon", ok: true },
      { name: "get_food_cart", ok: true },
    ]);

    const result = outcome.result;
    expect(result).not.toBeNull();
    if (!result) return;
    expect(rescueResultSchema.safeParse(result).success).toBe(true);
    expect(result.copySource).toBe("llm");
    expect(result.aiLabel).toBe("Gemini · fake-model · LLM agent");
    expect(result.adapterMode).toBe("simulated");
    expect(result.nudgeCopy).toBe(COPY.nudgeCopy);
    expect(result.cardCopy).toBe(COPY.cardCopy);
    expect(result.budgetLeftBefore).toBe(860);
    expect(result.budgetLeftAfter).toBe(783);

    // The model's chosen item comes first and its payable total fits the ₹120 cap.
    expect(result.picks).toHaveLength(3);
    expect(result.picks[0].item.id).toBe("butter-chicken-roll");
    expect(result.picks[0].payable).toBe(77);
    expect(result.picks[0].coupon?.code).toBe("MESS50");
    for (const pick of result.picks) {
      expect(pick.payable).toBeLessThanOrEqual(120);
      expect(pick.payable).toBe(pick.pricing.toPay);
      expect(pick.item.etaMin).toBeLessThanOrEqual(MAX_ETA_MIN);
      expect(pick.reason.length).toBeGreaterThan(0);
    }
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
    expect(result.mealKey).toBe("Tue:dinner");
    expect(result.dish.name).toBe(state.menu.Tue.dinner.name);

    // Every adapter call is traced as simulated + llm, in tool order, numbered sequentially.
    // After the model's loop, the guardrail fetches coupons for the remaining ranked kitchens
    // so every pick card shows a true payable total.
    const tools = outcome.trace.map((entry) => entry.tool);
    expect(tools).toEqual([
      "search_menu",
      ...Array.from({ length: 3 }, () => "fetch_food_coupons"),
      "update_food_cart",
      "apply_food_coupon",
      "get_food_cart",
      ...Array.from({ length: 5 }, () => "fetch_food_coupons"),
    ]);
    expect(tools).toHaveLength(12);
    expect(outcome.trace.map((entry) => entry.step)).toEqual(
      Array.from({ length: 12 }, (_, index) => index + 1),
    );
    for (const entry of outcome.trace) {
      expect(traceEntrySchema.safeParse(entry).success).toBe(true);
      expect(entry.mode).toBe("simulated");
      expect(entry.source).toBe("llm");
      expect(entry.sourceLabel).toBe("Gemini · fake-model · mock adapter");
      expect(entry.ok).toBe(true);
      expect(AGENT_TOOL_NAMES as readonly string[]).toContain(entry.tool);
    }
    expect(result.trace).toEqual(outcome.trace);
    expect(outcome.trace[0].args).toEqual({ query: "dinner", maxPrice: 180, maxEtaMin: 35 });
    expect(outcome.trace[4].args).toEqual({
      restaurantId: "r-rolls-co",
      addressId: ADDRESS,
      cartItems: [{ menuItemId: "butter-chicken-roll", quantity: 1 }],
    });
    expect(outcome.trace[6].resultSummary).toContain("₹77");
    expect(traced.flushTrace()).toEqual([]);

    // Provider calls: 6 agent turns + 1 JSON copy call. No forbidden tool is ever offered.
    expect(calls).toHaveLength(7);
    expect(calls[0].system).toBe(AGENT_SYSTEM);
    expect(calls[0].tools?.map((tool) => tool.name)).toEqual([...AGENT_TOOL_NAMES]);
    for (const forbidden of FORBIDDEN_ORDER_TOOLS) {
      expect(calls[0].tools?.map((tool) => tool.name)).not.toContain(forbidden);
    }
    // The prompt explicitly says no order/payment tool exists and must never imply an order was placed.
    expect(calls[0].system).toContain("There is no order-placement, confirmation or payment tool");
    expect(calls[0].system).toContain("must never imply an order was placed, confirmed or paid");
    const firstPrompt = calls[0].messages[0].content ?? "";
    expect(firstPrompt).toContain('"effectiveMealCapInRupees": 120');
    expect(firstPrompt).toContain(
      '"capAppliesTo": "final payable total after coupon, delivery/platform fee and tax"',
    );
    const copyCall = calls[6];
    expect(copyCall.system).toBe(COPY_SYSTEM);
    expect(copyCall.json).toBe(true);
    expect(copyCall.tools).toBeUndefined();
    const copyPrompt = copyCall.messages[0].content ?? "";
    expect(copyPrompt).toContain('"payableTotalInRupees": 77');
    expect(copyPrompt).toContain(
      '"capAppliesTo": "final payable total after coupon, delivery/platform fee and tax"',
    );
    expect(copyPrompt).toContain('"couponCode": "MESS50"');
  });

  it("rejects order/payment tool calls and completes the rescue via the budget guardrail", async () => {
    const { provider, calls } = scriptedProvider((request) => {
      if (request.json) return { text: JSON.stringify(COPY) };
      const assistantTurns = request.messages.filter((message) => message.role === "assistant").length;
      if (assistantTurns === 0) {
        return {
          toolCalls: [
            {
              id: "bad-1",
              name: "place_order",
              arguments: { restaurantId: "r-rolls-co", itemId: "butter-chicken-roll" },
            },
            { id: "bad-2", name: "confirm_order", arguments: { cartId: "mock-cart-1" } },
            {
              id: "ok-1",
              name: "search_menu",
              arguments: { query: "dinner" },
            },
          ],
        };
      }
      if (assistantTurns === 1) {
        return { text: "I could not place or confirm an order; the cart guardrail handles staging." };
      }
      return { text: "Guardrail fallback." };
    });

    const { traced, outcome } = await runWith(provider);

    expect(outcome.status).toBe("nudged");
    expect(outcome.completedByGuardrail).toBe(true);
    expect(outcome.llmRounds).toBe(2);
    expect(outcome.toolEvents).toEqual([
      {
        name: "place_order",
        ok: false,
        error: expect.stringContaining("not allowed"),
      },
      {
        name: "confirm_order",
        ok: false,
        error: expect.stringContaining("not allowed"),
      },
      { name: "search_menu", ok: true },
    ]);
    const result = outcome.result;
    expect(result).not.toBeNull();
    if (!result) return;
    expect(rescueResultSchema.safeParse(result).success).toBe(true);
    expect(result.copySource).toBe("llm");
    expect(result.nudgeCopy).toBe(COPY.nudgeCopy);
    expect(result.cart?.restaurantId).toBe("r-rolls-co");
    expect(result.cart?.pricing.toPay).toBe(77);
    expect(result.coupon?.code).toBe("MESS50");
    expect(result.picks[0].item.id).toBe("butter-chicken-roll");
    expect(result.picks[0].payable).toBe(77);

    // The rule guardrail fetched coupons, staged, applied and read back through the adapter.
    const tools = outcome.trace.map((entry) => entry.tool);
    expect(tools[0]).toBe("search_menu");
    expect(tools).toContain("update_food_cart");
    expect(tools).toContain("apply_food_coupon");
    expect(tools[tools.length - 1]).toBe("get_food_cart");
    for (const entry of outcome.trace) {
      expect(traceEntrySchema.safeParse(entry).success).toBe(true);
      expect(entry.ok).toBe(true);
      expect(entry.source).toBe("llm");
      expect(entry.tool).not.toMatch(/place.*order|confirm.*order|payment|checkout/i);
    }
    expect(traced.flushTrace()).toEqual([]);
    // 2 agent turns + 1 copy turn; the rejected calls never reach the provider's tool definitions.
    expect(calls).toHaveLength(3);
    expect(calls.every((call) => call.tools === undefined || call.tools.length === AGENT_TOOL_NAMES.length)).toBe(
      true,
    );
  });

  it("does not call the LLM when the nudge eligibility guard blocks the meal", async () => {
    let called = 0;
    const provider: LlmProvider = {
      id: "gemini",
      model: "fake-model",
      apiKey: "test-key",
      async generate() {
        called += 1;
        throw new Error("provider should not be called");
      },
    };
    const meera = await runWith(provider, {
      persona: "meera",
      overrides: { day: "Tue", slot: "dinner" },
    });
    expect(meera.outcome.status).toBe("below-threshold");
    expect(meera.outcome.result).toBeNull();
    expect(meera.outcome.trace).toEqual([]);
    expect(meera.outcome.llmRounds).toBe(0);
    expect(meera.outcome.completedByGuardrail).toBe(false);
    expect(called).toBe(0);

    const already = await runWith(provider, {
      overrides: { nudgedMeals: ["Tue:dinner"] },
    });
    expect(already.outcome.status).toBe("already-nudged");
    expect(already.outcome.result).toBeNull();
    expect(called).toBe(0);
  });

  it("fails with a clear LlmCopyError when generated copy is not the promised JSON", async () => {
    const { provider } = scriptedProvider((request) => {
      if (request.json) return { text: "Sure! Here is your copy without JSON." };
      const assistantTurns = request.messages.filter((message) => message.role === "assistant").length;
      if (assistantTurns === 0) {
        return {
          toolCalls: [{ id: "c1", name: "search_menu", arguments: { query: "dinner" } }],
        };
      }
      return { text: "Searched." };
    });
    await expect(runWith(provider)).rejects.toBeInstanceOf(LlmCopyError);
  });
});
