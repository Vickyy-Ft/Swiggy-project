import type {
  Cart,
  Coupon,
  DemoClock,
  MenuSource,
  PersonaId,
  Profile,
  Rating,
  RescueResult,
  SimulatedOrder,
  SkipFeedback,
  SkipHistory,
  Slot,
  TraceEntry,
  WeekMenu,
} from "@/lib/types";
import type { SeedPersonaId } from "@/lib/seed/personas";

export type Screen = "onboarding" | "week" | "tonight" | "cart";

export interface RescueState {
  version: 1;
  personaId: PersonaId;
  profile: Profile;
  menu: WeekMenu;
  menuSource: MenuSource;
  /** dishId -> 1..5 */
  ratings: Record<string, Rating>;
  /** `${dishId}:${slot}` -> skip counts */
  history: Record<string, SkipHistory>;
  /** mealKey -> tonight's feedback */
  feedback: Record<string, SkipFeedback>;
  spentThisMonth: number;
  clock: DemoClock;
  nudgesThisWeek: number;
  nudgedMeals: string[];
  /** Meals already checked where nothing fit the budget (prevents effect loops). */
  blockedMeals: string[];
  rescue: RescueResult | null;
  chosenPickIndex: number;
  cart: Cart | null;
  cartAdded: boolean;
  cartMealKey: string | null;
  order: SimulatedOrder | null;
  trackingStep: number;
  trace: TraceEntry[];
  screen: Screen;
  nudgeOpened: boolean;
  agentError: string | null;
  setupMode: "fresh" | "edit";
}

export type Action =
  | { type: "HYDRATE"; state: RescueState }
  | { type: "NAVIGATE"; screen: Screen }
  | { type: "START_ONBOARDING"; mode: "fresh" | "edit" }
  | {
      type: "SAVE_SETUP";
      profile: Profile;
      menu: WeekMenu;
      menuSource: MenuSource;
      mode: "fresh" | "edit";
    }
  | { type: "RATE_DISH"; dishId: string; rating: Rating }
  | { type: "CLEAR_RATING"; dishId: string }
  | { type: "FEEDBACK"; mealKey: string; dishId: string; slot: Slot; choice: SkipFeedback }
  | {
      type: "NUDGE_READY";
      mealKey: string;
      status: "nudged" | "no-picks";
      rescue: RescueResult;
      trace: TraceEntry[];
    }
  | { type: "NUDGE_FAILED"; mealKey: string; message: string }
  | { type: "OPEN_NUDGE" }
  | {
      type: "SWAP_PICK";
      pickIndex: number;
      cart: Cart;
      coupon: Coupon | null;
      savings: number;
      trace: TraceEntry[];
    }
  | { type: "ADD_TO_CART" }
  | { type: "PLACE_ORDER"; order: SimulatedOrder; trace: TraceEntry[] }
  | { type: "APPEND_TRACE"; entries: TraceEntry[] }
  | { type: "SET_TRACKING_STEP"; step: number; trace?: TraceEntry[] }
  | { type: "RESET_PERSONA"; personaId: SeedPersonaId; screen?: Screen }
  | { type: "SET_CLOCK"; clock: DemoClock };
