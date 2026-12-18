import { clamp, formatMealLabel, historyKey, mealKey } from "@/lib/format";
import type {
  Day,
  MenuDish,
  Profile,
  Rating,
  RiskLevel,
  SkipFeedback,
  SkipHistory,
  SkipPrediction,
  Slot,
  WeekMenu,
} from "@/lib/types";
import { DAY_LABELS, SLOT_LABELS } from "@/lib/types";

export const NUDGE_THRESHOLD = 0.6;
export const MEDIUM_THRESHOLD = 0.4;

export const MODEL_WEIGHTS = {
  rating: 0.45,
  history: 0.3,
  prior: 0.1,
  feedback: 0.15,
} as const;

/** How likely a student is to want to skip a dish they rated 1–5. */
export const RATING_PRIOR: Record<Rating, number> = {
  1: 0.92,
  2: 0.64,
  3: 0.45,
  4: 0.2,
  5: 0.06,
};

const SLOT_BASE: Record<Slot, number> = {
  breakfast: 0.3,
  lunch: 0.26,
  snacks: 0.34,
  dinner: 0.36,
};

const DAY_OFFSET: Record<Day, number> = {
  Mon: 0.06,
  Tue: 0.0,
  Wed: 0.04,
  Thu: 0.03,
  Fri: 0.1,
  Sat: 0.16,
  Sun: 0.12,
};

export function daySlotPrior(day: Day, slot: Slot): number {
  return clamp(SLOT_BASE[slot] + DAY_OFFSET[day], 0.05, 0.9);
}

export function riskOf(probability: number): RiskLevel {
  if (probability >= NUDGE_THRESHOLD) return "high";
  if (probability >= MEDIUM_THRESHOLD) return "medium";
  return "low";
}

export interface SkipInput {
  day: Day;
  slot: Slot;
  rating?: Rating | null;
  history?: SkipHistory | null;
  recentFeedback?: SkipFeedback | null;
  /** True when a veg-only student is looking at a non-veg mess dish. */
  dietMismatch?: boolean;
}

function priorReason(day: Day, slot: Slot, prior: number): string {
  const band = prior >= 0.45 ? "higher" : prior >= 0.33 ? "moderate" : "lower";
  return `${DAY_LABELS[day]} ${SLOT_LABELS[slot].toLowerCase()} runs ${band} skip risk`;
}

function finalize(raw: number, reasons: string[]): SkipPrediction {
  const probability = Math.round(clamp(raw, 0.02, 0.98) * 100) / 100;
  return { probability, risk: riskOf(probability), reasons };
}

/**
 * Explainable, deterministic skip-risk estimate. Weights renormalise when a
 * signal is absent, so an unrated meal falls back to the day/slot prior alone.
 */
export function predictSkip(input: SkipInput): SkipPrediction {
  const prior = daySlotPrior(input.day, input.slot);
  const reasons: string[] = [];

  if (input.rating != null) reasons.push(`You rated it ${input.rating}/5`);

  if (input.dietMismatch) {
    reasons.push("Non-veg dish — outside your veg preference");
    return finalize(Math.max(0.9, input.rating != null ? RATING_PRIOR[input.rating] : 0), reasons);
  }

  let weighted = prior * MODEL_WEIGHTS.prior;
  let weights = MODEL_WEIGHTS.prior;

  if (input.rating != null) {
    weighted += RATING_PRIOR[input.rating] * MODEL_WEIGHTS.rating;
    weights += MODEL_WEIGHTS.rating;
  }

  const history = input.history;
  if (history && history.total > 0) {
    const rate = clamp(history.skipped / history.total, 0, 1);
    weighted += rate * MODEL_WEIGHTS.history;
    weights += MODEL_WEIGHTS.history;
    reasons.push(
      history.skipped > 0
        ? `Skipped this ${history.skipped} of ${history.total} times`
        : `Finished it all ${history.total} times`,
    );
  }

  if (input.recentFeedback === "ate") {
    weighted += 0.05 * MODEL_WEIGHTS.feedback;
    weights += MODEL_WEIGHTS.feedback;
    reasons.push("You said: mess was fine");
  } else if (input.recentFeedback === "skip") {
    weighted += 0.95 * MODEL_WEIGHTS.feedback;
    weights += MODEL_WEIGHTS.feedback;
    reasons.push("You said: not tonight");
  }

  if (reasons.length === 0) {
    reasons.push(priorReason(input.day, input.slot, prior), "Not rated yet — rate it in This week");
  } else if (reasons.length === 1 && input.recentFeedback == null && !(history && history.total > 0)) {
    reasons.push(priorReason(input.day, input.slot, prior));
  }

  return finalize(weighted / weights, reasons);
}

/**
 * Update skip history for a dish+slot with tonight's feedback. Switching
 * between "ate" and "skip" reverses the previous event first; re-selecting
 * the same choice is a no-op.
 */
export function applyFeedbackToHistory(
  current: SkipHistory | undefined,
  previous: SkipFeedback | null | undefined,
  next: SkipFeedback,
): SkipHistory {
  if (previous === next) return current ? { ...current } : { skipped: 0, total: 0 };
  let skipped = current?.skipped ?? 0;
  let total = current?.total ?? 0;

  if (previous === "ate") {
    total = Math.max(0, total - 1);
  } else if (previous === "skip") {
    skipped = Math.max(0, skipped - 1);
    total = Math.max(0, total - 1);
  }

  if (next === "ate") {
    total += 1;
  } else {
    skipped += 1;
    total += 1;
  }

  return { skipped, total };
}

export interface PredictMealArgs {
  profile: Pick<Profile, "diet">;
  menu: WeekMenu;
  ratings: Record<string, Rating>;
  history: Record<string, SkipHistory>;
  feedback: Record<string, SkipFeedback>;
  day: Day;
  slot: Slot;
}

/** Convenience wrapper used by the student app (and dashboard code). */
export function predictMealSkip(args: PredictMealArgs): SkipPrediction {
  const dish: MenuDish = args.menu[args.day][args.slot];
  const key = historyKey(dish.id, args.slot);
  return predictSkip({
    day: args.day,
    slot: args.slot,
    rating: args.ratings[dish.id] ?? null,
    history: args.history[key] ?? null,
    recentFeedback: args.feedback[mealKey(args.day, args.slot)] ?? null,
    dietMismatch: args.profile.diet === "veg" && !dish.isVeg,
  });
}

export function describeMeal(day: Day, slot: Slot): string {
  return formatMealLabel(day, slot);
}
