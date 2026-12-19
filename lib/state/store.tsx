"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useReducer,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { restagePick, runRescueAgent } from "@/lib/agent/rescue";
import { canSendNudge, pricingForProfile } from "@/lib/budget/budget";
import { formatClock, mealKey, slotForMinutes } from "@/lib/format";
import { getPersonaSeed, type SeedPersonaId } from "@/lib/seed/personas";
import { predictMealSkip } from "@/lib/skip/model";
import { loadState, saveState } from "@/lib/state/persistence";
import { appReducer } from "@/lib/state/reducer";
import { createSeedState } from "@/lib/state/seed";
import type { Action, RescueState, Screen } from "@/lib/state/types";
import { rescueResultSchema } from "@/lib/schemas";
import type {
  DemoClock,
  MenuSource,
  Profile,
  Rating,
  RescueResult,
  SkipFeedback,
  SkipPrediction,
  Slot,
  TraceEntry,
  WeekMenu,
} from "@/lib/types";
import { createRescueClient } from "@/lib/swiggy/client";
import type { RescueClient } from "@/lib/swiggy/client-types";

function rootReducer(state: RescueState | null, action: Action): RescueState | null {
  if (action.type === "HYDRATE") return action.state;
  if (!state) return state;
  return appReducer(state, action);
}

export interface SaveSetupInput {
  profile: Profile;
  menu: WeekMenu;
  menuSource: MenuSource;
  mode: "fresh" | "edit";
}

export interface RescueContextValue {
  /** Null until localStorage hydration completes on the client. */
  state: RescueState | null;
  agentRunning: boolean;
  swapBusyIndex: number | null;
  livePrediction: SkipPrediction | null;
  currentSlot: Slot;
  currentMealKey: string;
  navigate(screen: Screen): void;
  startOnboarding(mode: "fresh" | "edit"): void;
  saveSetup(input: SaveSetupInput): void;
  rateDish(dishId: string, rating: Rating): void;
  clearRating(dishId: string): void;
  submitFeedback(mealKey: string, dishId: string, slot: Slot, choice: SkipFeedback): void;
  openNudge(): void;
  choosePick(index: number): Promise<void>;
  addToCart(): void;
  placeOrder(): Promise<void>;
  advanceTracking(): Promise<void>;
  resetPersona(personaId: SeedPersonaId): void;
  setClock(clock: DemoClock): void;
}

const RescueContext = createContext<RescueContextValue | null>(null);

export function RescueProvider({ children }: { children: ReactNode }) {
  const [state, dispatch] = useReducer(rootReducer, null);
  const [agentRunningMeal, setAgentRunningMeal] = useState<string | null>(null);
  const [swapBusyIndex, setSwapBusyIndex] = useState<number | null>(null);

  const clientRef = useRef<RescueClient | null>(null);
  const generationRef = useRef(0);
  const runningRef = useRef<Set<string>>(new Set());
  const advancingRef = useRef(false);

  const getClient = useCallback((): RescueClient => {
    if (!clientRef.current) clientRef.current = createRescueClient();
    return clientRef.current;
  }, []);

  /* Hydrate once from localStorage (zod-validated) or seed persona 1. */
  useEffect(() => {
    const saved = loadState();
    if (saved) {
      clientRef.current = createRescueClient({
        cart: saved.cart,
        order: saved.order,
        trackingStep: saved.trackingStep,
        pricing: pricingForProfile(saved.profile),
      });
      dispatch({ type: "HYDRATE", state: saved });
    } else {
      const seeded = createSeedState("aarav", "tonight");
      clientRef.current = createRescueClient({ pricing: pricingForProfile(seeded.profile) });
      dispatch({ type: "HYDRATE", state: seeded });
    }
  }, []);

  useEffect(() => {
    if (state) saveState(state);
  }, [state]);

  const currentSlot: Slot = state ? slotForMinutes(state.clock.minutes) : "dinner";
  const currentMealKey = state ? mealKey(state.clock.day, currentSlot) : "";

  const livePrediction = useMemo<SkipPrediction | null>(() => {
    if (!state) return null;
    const slot = slotForMinutes(state.clock.minutes);
    return predictMealSkip({
      profile: state.profile,
      menu: state.menu,
      ratings: state.ratings,
      history: state.history,
      feedback: state.feedback,
      day: state.clock.day,
      slot,
    });
  }, [state]);

  /*
   * The agent nudges only when P(skip) >= 0.60, the student has nudges left
   * this week, and this meal hasn't been handled yet. Runs while the student
   * is on Tonight or This week; feedback changes can re-cross the threshold.
   */
  useEffect(() => {
    if (!state || !livePrediction) return;
    if (state.screen === "onboarding" || state.screen === "cart") return;

    const slot = slotForMinutes(state.clock.minutes);
    const key = mealKey(state.clock.day, slot);
    const handled = state.nudgedMeals.includes(key) || state.blockedMeals.includes(key);
    const eligibility = canSendNudge({
      probability: livePrediction.probability,
      nudgesThisWeek: state.nudgesThisWeek,
      alreadyNudgedMeal: handled,
    });
    if (!eligibility.allowed) return;
    if (runningRef.current.has(key)) return;

    const generation = generationRef.current;
    const client = clientRef.current;
    if (!client) return;

    runningRef.current.add(key);
    setAgentRunningMeal(key);

    void (async () => {
      try {
        const requestBody = {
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
        };
        let rescue: RescueResult | null = null;
        let trace: TraceEntry[] = [];

        // Prefer the server agent: cached real-AI replay in DEMO_MODE, or the
        // live LLM tool loop when configured. Any failure falls through to the
        // local rule-based agent (labelled simulated).
        try {
          const response = await fetch("/api/agent", {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify(requestBody),
          });
          const payload = (await response.json().catch(() => null)) as {
            source?: string;
            result?: unknown;
          } | null;
          if (
            response.ok &&
            payload &&
            (payload.source === "cached" || payload.source === "live") &&
            payload.result
          ) {
            const validated = rescueResultSchema.safeParse(payload.result);
            if (validated.success) {
              rescue = validated.data;
              trace = validated.data.trace;
            }
          }
        } catch {
          /* server unreachable/offline: the local rule-based agent handles it */
        }

        if (!rescue) {
          const outcome = await runRescueAgent({ ...requestBody, traced: client.traced });
          if (outcome.status === "nudged" || outcome.status === "no-picks") {
            rescue = outcome.result;
            trace = outcome.trace;
          }
        }

        if (generation !== generationRef.current) return;
        if (rescue) {
          dispatch({
            type: "NUDGE_READY",
            mealKey: key,
            status: rescue.picks.length === 0 ? "no-picks" : "nudged",
            rescue,
            trace,
          });
        }
      } catch (error) {
        if (generation !== generationRef.current) return;
        dispatch({
          type: "NUDGE_FAILED",
          mealKey: key,
          message: error instanceof Error ? error.message : "The rescue agent could not finish.",
        });
      } finally {
        runningRef.current.delete(key);
        setAgentRunningMeal((running) => (running === key ? null : running));
      }
    })();
  }, [state, livePrediction]);

  const resetClient = useCallback((pricing?: ReturnType<typeof pricingForProfile>) => {
    generationRef.current += 1;
    runningRef.current.clear();
    advancingRef.current = false;
    clientRef.current = createRescueClient(pricing ? { pricing } : {});
    setAgentRunningMeal(null);
    setSwapBusyIndex(null);
  }, []);

  const navigate = useCallback((screen: Screen) => {
    dispatch({ type: "NAVIGATE", screen });
  }, []);

  const startOnboarding = useCallback((mode: "fresh" | "edit") => {
    dispatch({ type: "START_ONBOARDING", mode });
  }, []);

  const saveSetup = useCallback(
    (input: SaveSetupInput) => {
      resetClient(pricingForProfile(input.profile));
      dispatch({
        type: "SAVE_SETUP",
        profile: input.profile,
        menu: input.menu,
        menuSource: input.menuSource,
        mode: input.mode,
      });
    },
    [resetClient],
  );

  const rateDish = useCallback((dishId: string, rating: Rating) => {
    dispatch({ type: "RATE_DISH", dishId, rating });
  }, []);

  const clearRating = useCallback((dishId: string) => {
    dispatch({ type: "CLEAR_RATING", dishId });
  }, []);

  const submitFeedback = useCallback(
    (key: string, dishId: string, slot: Slot, choice: SkipFeedback) => {
      dispatch({ type: "FEEDBACK", mealKey: key, dishId, slot, choice });
    },
    [],
  );

  const openNudge = useCallback(() => {
    dispatch({ type: "OPEN_NUDGE" });
  }, []);

  const choosePick = useCallback(
    async (index: number) => {
      const rescue = state?.rescue;
      if (!state || !rescue || state.order) return;
      const pick = rescue.picks[index];
      if (!pick || index === state.chosenPickIndex) return;
      const client = getClient();
      const generation = generationRef.current;

      setSwapBusyIndex(index);
      try {
        const outcome = await restagePick(client.traced, pick, pricingForProfile(state.profile));
        if (generation !== generationRef.current) return;
        if (outcome.cart) {
          dispatch({
            type: "SWAP_PICK",
            pickIndex: index,
            cart: outcome.cart,
            coupon: outcome.coupon,
            savings: outcome.savings,
            trace: outcome.trace,
          });
        }
      } finally {
        if (generation === generationRef.current) setSwapBusyIndex(null);
      }
    },
    [state, getClient],
  );

  const addToCart = useCallback(() => {
    dispatch({ type: "ADD_TO_CART" });
  }, []);

  const placeOrder = useCallback(async () => {
    if (!state || !state.cart || !state.cartAdded || state.order) return;
    const client = getClient();
    const cart = state.cart;
    const key =
      state.cartMealKey ?? mealKey(state.clock.day, slotForMinutes(state.clock.minutes));
    const startedAt = performance.now();
    const order = await client.placeSimulatedOrder({
      cart,
      mealKey: key,
      placedAtLabel: formatClock(state.clock),
    });
    const durationMs = Math.max(0, Math.round(performance.now() - startedAt));

    const simulationEntry: TraceEntry = {
      id: "local-order",
      step: 0,
      tool: "local:placeSimulatedOrder",
      args: { mealKey: key, items: order.items.length, total: order.total },
      resultSummary: `Simulated order ${order.orderId} saved locally. No MCP tool exists for placing orders.`,
      durationMs,
      mode: "simulated",
      ok: true,
      source: "simulation",
      sourceLabel: "Local simulator, not an MCP tool",
    };

    try {
      client.traced.flushTrace();
      await client.adapter.trackFoodOrder({ orderId: order.orderId });
      await client.adapter.getFoodDeliveryStatus({ orderId: order.orderId });
      const trace = [simulationEntry, ...client.traced.flushTrace()];
      dispatch({ type: "PLACE_ORDER", order, trace });
    } catch (error) {
      dispatch({
        type: "APPEND_TRACE",
        entries: [
          {
            ...simulationEntry,
            ok: false,
            resultSummary:
              error instanceof Error ? `Error: ${error.message}` : "Simulated order failed.",
          },
        ],
      });
    }
  }, [state, getClient]);

  const advanceTracking = useCallback(async () => {
    if (!state || !state.order || state.trackingStep >= 3) return;
    if (advancingRef.current) return;
    const client = getClient();
    const orderId = state.order.orderId;
    const nextStep = state.trackingStep + 1;
    const generation = generationRef.current;

    advancingRef.current = true;
    try {
      client.simulator.setSimulatedStep(orderId, nextStep);
      await client.adapter.trackFoodOrder({ orderId });
      await client.adapter.getFoodDeliveryStatus({ orderId });
      const entries = client.traced.flushTrace();
      if (generation !== generationRef.current) return;
      dispatch({ type: "SET_TRACKING_STEP", step: nextStep, trace: entries });
    } finally {
      advancingRef.current = false;
    }
  }, [state, getClient]);

  const resetPersona = useCallback(
    (personaId: SeedPersonaId) => {
      resetClient(pricingForProfile(getPersonaSeed(personaId).profile));
      dispatch({ type: "RESET_PERSONA", personaId, screen: "tonight" });
    },
    [resetClient],
  );

  const setClock = useCallback((clock: DemoClock) => {
    dispatch({ type: "SET_CLOCK", clock });
  }, []);

  const value = useMemo<RescueContextValue>(
    () => ({
      state,
      agentRunning: agentRunningMeal !== null && agentRunningMeal === currentMealKey,
      swapBusyIndex,
      livePrediction,
      currentSlot,
      currentMealKey,
      navigate,
      startOnboarding,
      saveSetup,
      rateDish,
      clearRating,
      submitFeedback,
      openNudge,
      choosePick,
      addToCart,
      placeOrder,
      advanceTracking,
      resetPersona,
      setClock,
    }),
    [
      state,
      agentRunningMeal,
      currentMealKey,
      swapBusyIndex,
      livePrediction,
      currentSlot,
      navigate,
      startOnboarding,
      saveSetup,
      rateDish,
      clearRating,
      submitFeedback,
      openNudge,
      choosePick,
      addToCart,
      placeOrder,
      advanceTracking,
      resetPersona,
      setClock,
    ],
  );

  return <RescueContext.Provider value={value}>{children}</RescueContext.Provider>;
}

export function useRescue(): RescueContextValue {
  const context = useContext(RescueContext);
  if (!context) throw new Error("useRescue must be used inside RescueProvider");
  return context;
}
