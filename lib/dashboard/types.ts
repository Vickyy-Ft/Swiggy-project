/** Shared vocabulary for the Swiggy-side survey evidence. */

/** Meal slots a survey grid row can describe. */
export const SLOT_ROWS = ["breakfast", "lunch", "snacks", "dinner"] as const;
export type SlotRow = (typeof SLOT_ROWS)[number];

export const SLOT_ROW_LABELS: Record<SlotRow, string> = {
  breakfast: "Breakfast",
  lunch: "Lunch",
  snacks: "Snacks",
  dinner: "Dinner",
};

/** Answers to the “ordered outside?” grid per meal row. */
export const OUTSIDE_OPTIONS = ["swiggy", "another_app", "local_shop", "didnt_order"] as const;
export type OutsideOption = (typeof OUTSIDE_OPTIONS)[number];

export const OUTSIDE_LABELS: Record<OutsideOption, string> = {
  swiggy: "Swiggy",
  another_app: "Another app",
  local_shop: "Local shop",
  didnt_order: "Didn't order",
};

/** Answers to “On nights you skipped the mess, what did you do?”. */
export const SKIP_ACTIONS = [
  "ordered_swiggy",
  "ordered_another_app",
  "ate_local",
  "room_or_snacks",
  "skipped_meal",
] as const;
export type SkipAction = (typeof SKIP_ACTIONS)[number];

export const SKIP_ACTION_LABELS: Record<SkipAction, string> = {
  ordered_swiggy: "Ordered on Swiggy",
  ordered_another_app: "Ordered on another app",
  ate_local: "Ate at a local shop",
  room_or_snacks: "Maggi / snacks in room",
  skipped_meal: "Skipped the meal",
};

/** Below this n, survey results are labelled Directional, never significant. */
export const DIRECTIONAL_THRESHOLD = 30;

export function isDirectional(n: number): boolean {
  return n < DIRECTIONAL_THRESHOLD;
}

/** Whole-percent share, or null when there were no answers. */
export function percentOf(count: number, n: number): number | null {
  if (n <= 0) return null;
  return Math.round((count / n) * 100);
}

/** Whole-percent share from a ratio that is already 0–100, or null when n is zero. */
export function sharePercent(fraction: number, n: number): number | null {
  if (n <= 0) return null;
  return Math.round(fraction * 100);
}
