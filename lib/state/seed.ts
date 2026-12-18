import {
  buildPersonaHistory,
  buildPersonaRatings,
  getPersonaSeed,
  type SeedPersonaId,
} from "@/lib/seed/personas";
import { buildSampleWeekMenu } from "@/lib/seed/menu";
import type { DemoClock } from "@/lib/types";
import type { RescueState, Screen } from "@/lib/state/types";

/** Default demo clock: Tuesday 7:30 PM. */
export const DEFAULT_CLOCK: DemoClock = { day: "Tue", minutes: 19 * 60 + 30 };

export function createSeedState(personaId: SeedPersonaId, screen: Screen = "tonight"): RescueState {
  const seed = getPersonaSeed(personaId);
  return {
    version: 1,
    personaId,
    profile: { ...seed.profile },
    menu: buildSampleWeekMenu(),
    menuSource: "sample",
    ratings: buildPersonaRatings(seed),
    history: buildPersonaHistory(seed),
    feedback: {},
    spentThisMonth: seed.spentThisMonth,
    clock: { ...seed.triggerClock },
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
    screen,
    nudgeOpened: false,
    agentError: null,
    setupMode: "edit",
  };
}
