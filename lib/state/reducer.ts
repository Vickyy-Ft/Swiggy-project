import { dishIdFromHistoryKey, historyKey, mealKey as makeMealKey, slotForMinutes } from "@/lib/format";
import { applyFeedbackToHistory } from "@/lib/skip/model";
import { DEFAULT_CLOCK, createSeedState } from "@/lib/state/seed";
import type { Action, RescueState } from "@/lib/state/types";
import type { RescueResult, TraceEntry, WeekMenu } from "@/lib/types";
import { DAYS, SLOTS } from "@/lib/types";
import { renumberTrace } from "@/lib/swiggy/traced";

function appendTrace(existing: TraceEntry[], entries: TraceEntry[]): TraceEntry[] {
  if (entries.length === 0) return existing;
  return [...existing, ...renumberTrace(entries, existing.length)];
}

function dishIdsInMenu(menu: WeekMenu): Set<string> {
  const ids = new Set<string>();
  for (const day of DAYS) {
    for (const slot of SLOTS) ids.add(menu[day][slot].id);
  }
  return ids;
}

function filterMap<T>(input: Record<string, T>, keep: (key: string) => boolean): Record<string, T> {
  const output: Record<string, T> = {};
  for (const [key, value] of Object.entries(input)) {
    if (keep(key)) output[key] = value;
  }
  return output;
}

export function appReducer(state: RescueState, action: Action): RescueState {
  switch (action.type) {
    case "HYDRATE":
      return action.state;

    case "NAVIGATE":
      return state.screen === action.screen ? state : { ...state, screen: action.screen };

    case "START_ONBOARDING":
      return { ...state, screen: "onboarding", setupMode: action.mode };

    case "SAVE_SETUP": {
      const fresh = action.mode === "fresh";
      const validDishes = dishIdsInMenu(action.menu);
      return {
        ...state,
        personaId: "custom",
        profile: { ...action.profile, id: "custom" },
        menu: action.menu,
        menuSource: action.menuSource,
        ratings: fresh
          ? {}
          : filterMap(state.ratings, (dishId) => validDishes.has(dishId)),
        history: fresh
          ? {}
          : filterMap(state.history, (key) => validDishes.has(dishIdFromHistoryKey(key))),
        feedback: {},
        spentThisMonth: fresh ? 0 : state.spentThisMonth,
        clock: fresh ? { ...DEFAULT_CLOCK } : state.clock,
        nudgesThisWeek: 0,
        nudgedMeals: [],
        blockedMeals: [],
        rescue: null,
        chosenPickIndex: 0,
        cart: null,
        cartAdded: false,
        cartMealKey: null,
        order: null,
        trackingStep: 0,
        trace: [],
        screen: "week",
        nudgeOpened: false,
        agentError: null,
        setupMode: "edit",
      };
    }

    case "RATE_DISH":
      return { ...state, ratings: { ...state.ratings, [action.dishId]: action.rating } };

    case "CLEAR_RATING": {
      if (!(action.dishId in state.ratings)) return state;
      const ratings = { ...state.ratings };
      delete ratings[action.dishId];
      return { ...state, ratings };
    }

    case "FEEDBACK": {
      const previous = state.feedback[action.mealKey];
      if (previous === action.choice) return state;
      const hKey = historyKey(action.dishId, action.slot);
      const nextHistory = applyFeedbackToHistory(state.history[hKey], previous, action.choice);
      return {
        ...state,
        history: { ...state.history, [hKey]: nextHistory },
        feedback: { ...state.feedback, [action.mealKey]: action.choice },
      };
    }

    case "NUDGE_READY": {
      const currentKey = makeMealKey(state.clock.day, slotForMinutes(state.clock.minutes));
      if (action.mealKey !== currentKey) return state;
      if (state.nudgedMeals.includes(action.mealKey) || state.blockedMeals.includes(action.mealKey)) {
        return state;
      }
      const trace = appendTrace(state.trace, action.trace);
      if (action.status === "no-picks") {
        return {
          ...state,
          rescue: action.rescue,
          blockedMeals: [...state.blockedMeals, action.mealKey],
          chosenPickIndex: 0,
          cart: null,
          cartAdded: false,
          cartMealKey: null,
          nudgeOpened: false,
          trace,
          agentError: null,
        };
      }
      return {
        ...state,
        rescue: action.rescue,
        nudgedMeals: [...state.nudgedMeals, action.mealKey],
        nudgesThisWeek: state.nudgesThisWeek + 1,
        chosenPickIndex: 0,
        cart: action.rescue.cart,
        cartAdded: false,
        cartMealKey: action.rescue.cart ? action.mealKey : null,
        nudgeOpened: false,
        trace,
        agentError: null,
      };
    }

    case "NUDGE_FAILED": {
      const currentKey = makeMealKey(state.clock.day, slotForMinutes(state.clock.minutes));
      if (action.mealKey !== currentKey || state.blockedMeals.includes(action.mealKey)) return state;
      return {
        ...state,
        blockedMeals: [...state.blockedMeals, action.mealKey],
        agentError: action.message,
      };
    }

    case "OPEN_NUDGE":
      if (!state.rescue) return state;
      return { ...state, rescue: state.rescue, nudgeOpened: true, screen: "tonight" };

    case "SWAP_PICK": {
      if (!state.rescue || !action.cart || state.order) return state;
      const rescue: RescueResult = {
        ...state.rescue,
        cart: action.cart,
        coupon: action.coupon,
        savings: action.savings,
        budgetLeftAfter: Math.max(0, state.rescue.budgetLeftBefore - action.cart.pricing.toPay),
      };
      return {
        ...state,
        rescue,
        chosenPickIndex: action.pickIndex,
        cart: action.cart,
        cartMealKey: state.rescue.mealKey,
        trace: appendTrace(state.trace, action.trace),
      };
    }

    case "ADD_TO_CART":
      if (!state.cart) return state;
      return {
        ...state,
        cartAdded: true,
        cartMealKey: state.rescue?.mealKey ?? state.cartMealKey,
        screen: "cart",
      };

    case "PLACE_ORDER": {
      if (!state.cart) return state;
      return {
        ...state,
        order: action.order,
        trackingStep: 0,
        spentThisMonth: state.spentThisMonth + action.order.total,
        cartAdded: false,
        trace: appendTrace(state.trace, action.trace),
        screen: "cart",
      };
    }

    case "APPEND_TRACE":
      return { ...state, trace: appendTrace(state.trace, action.entries) };

    case "SET_TRACKING_STEP":
      return {
        ...state,
        trackingStep: Math.min(3, Math.max(0, Math.round(action.step))),
        trace: appendTrace(state.trace, action.trace ?? []),
      };

    case "RESET_PERSONA":
      return createSeedState(action.personaId, action.screen ?? "week");

    case "SET_CLOCK": {
      if (action.clock.day === state.clock.day && action.clock.minutes === state.clock.minutes) {
        return state;
      }
      return {
        ...state,
        clock: { ...action.clock },
        rescue: null,
        chosenPickIndex: 0,
        cart: null,
        cartAdded: false,
        cartMealKey: null,
        order: null,
        trackingStep: 0,
        nudgeOpened: false,
        agentError: null,
        screen: state.screen === "cart" ? "tonight" : state.screen,
      };
    }

    default:
      return state;
  }
}
