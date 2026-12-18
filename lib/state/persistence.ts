import { z } from "zod";
import {
  cartSchema,
  clockSchema,
  feedbackMapSchema,
  historyMapSchema,
  profileSchema,
  ratingsMapSchema,
  rescueResultSchema,
  simulatedOrderSchema,
  traceEntrySchema,
  weekMenuSchema,
} from "@/lib/schemas";
import type { RescueState } from "@/lib/state/types";

export const STATE_STORAGE_KEY = "mess-rescue:state:v1";

export const rescueStateSchema: z.ZodType<RescueState> = z.object({
  version: z.literal(1),
  personaId: z.enum(["aarav", "meera", "rohan", "custom"]),
  profile: profileSchema,
  menu: weekMenuSchema,
  menuSource: z.enum(["sample", "upload-fallback", "parsed", "cached", "llm"]),
  ratings: ratingsMapSchema,
  history: historyMapSchema,
  feedback: feedbackMapSchema,
  spentThisMonth: z.number().min(0),
  clock: clockSchema,
  nudgesThisWeek: z.number().int().min(0),
  nudgedMeals: z.array(z.string()),
  blockedMeals: z.array(z.string()),
  rescue: rescueResultSchema.nullable(),
  chosenPickIndex: z.number().int().min(0),
  cart: cartSchema.nullable(),
  cartAdded: z.boolean(),
  cartMealKey: z.string().nullable(),
  order: simulatedOrderSchema.nullable(),
  trackingStep: z.number().int().min(0).max(3),
  trace: z.array(traceEntrySchema),
  screen: z.enum(["onboarding", "week", "tonight", "cart"]),
  nudgeOpened: z.boolean(),
  agentError: z.string().nullable(),
  setupMode: z.enum(["fresh", "edit"]),
});

export function loadState(): RescueState | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(STATE_STORAGE_KEY);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    const result = rescueStateSchema.safeParse(parsed);
    return result.success ? result.data : null;
  } catch {
    return null;
  }
}

export function saveState(state: RescueState): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STATE_STORAGE_KEY, JSON.stringify(state));
  } catch {
    /* storage full or blocked: demo still works in memory */
  }
}

export function clearSavedState(): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(STATE_STORAGE_KEY);
  } catch {
    /* ignore */
  }
}
