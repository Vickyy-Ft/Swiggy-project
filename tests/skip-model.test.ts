import { describe, expect, it } from "vitest";
import { historyKey } from "@/lib/format";
import type { Day, SkipFeedback, Slot } from "@/lib/types";
import { createSeedState } from "@/lib/state/seed";
import type { SeedPersonaId } from "@/lib/seed/personas";
import {
  MEDIUM_THRESHOLD,
  MODEL_WEIGHTS,
  NUDGE_THRESHOLD,
  RATING_PRIOR,
  applyFeedbackToHistory,
  daySlotPrior,
  predictMealSkip,
  predictSkip,
  riskOf,
} from "@/lib/skip/model";

function personaPrediction(
  personaId: SeedPersonaId,
  day: Day,
  slot: Slot,
  feedback: Record<string, SkipFeedback> = {},
) {
  const state = createSeedState(personaId);
  return predictMealSkip({
    profile: state.profile,
    menu: state.menu,
    ratings: state.ratings,
    history: state.history,
    feedback,
    day,
    slot,
  });
}

describe("skip model weights and risk bands", () => {
  it("weights sum to 1 and rating priors fall as ratings rise", () => {
    const total =
      MODEL_WEIGHTS.rating + MODEL_WEIGHTS.history + MODEL_WEIGHTS.prior + MODEL_WEIGHTS.feedback;
    expect(total).toBeCloseTo(1, 10);
    expect(RATING_PRIOR[1]).toBeGreaterThan(RATING_PRIOR[2]);
    expect(RATING_PRIOR[2]).toBeGreaterThan(RATING_PRIOR[3]);
    expect(RATING_PRIOR[3]).toBeGreaterThan(RATING_PRIOR[4]);
    expect(RATING_PRIOR[4]).toBeGreaterThan(RATING_PRIOR[5]);
  });

  it("maps probability bands to risk levels at the exact thresholds", () => {
    expect(NUDGE_THRESHOLD).toBe(0.6);
    expect(MEDIUM_THRESHOLD).toBe(0.4);
    expect(riskOf(0)).toBe("low");
    expect(riskOf(0.39)).toBe("low");
    expect(riskOf(0.4)).toBe("medium");
    expect(riskOf(0.59)).toBe("medium");
    expect(riskOf(0.6)).toBe("high");
    expect(riskOf(1)).toBe("high");
  });

  it("keeps every day/slot prior inside the documented clamp", () => {
    for (const day of ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"] as const) {
      for (const slot of ["breakfast", "lunch", "snacks", "dinner"] as const) {
        const prior = daySlotPrior(day, slot);
        expect(prior).toBeGreaterThanOrEqual(0.05);
        expect(prior).toBeLessThanOrEqual(0.9);
      }
    }
    // Saturday dinner is a later, riskier slot than Tuesday dinner.
    expect(daySlotPrior("Sat", "dinner")).toBeGreaterThan(daySlotPrior("Tue", "dinner"));
  });
});

describe("rating monotonicity and fallbacks", () => {
  it("predicts a strictly lower skip probability as the rating goes from 1 to 5", () => {
    const probabilities: number[] = [];
    for (const rating of [1, 2, 3, 4, 5] as const) {
      probabilities.push(predictSkip({ day: "Tue", slot: "dinner", rating }).probability);
    }
    for (let index = 1; index < probabilities.length; index += 1) {
      expect(probabilities[index]).toBeLessThan(probabilities[index - 1]);
    }
    expect(probabilities).toEqual([0.82, 0.59, 0.43, 0.23, 0.11]);
    expect(predictSkip({ day: "Tue", slot: "dinner", rating: 1 }).risk).toBe("high");
    expect(predictSkip({ day: "Tue", slot: "dinner", rating: 2 }).risk).toBe("medium");
    expect(predictSkip({ day: "Tue", slot: "dinner", rating: 5 }).risk).toBe("low");
  });

  it("falls back to the day/slot prior alone for an unrated, unknown dish", () => {
    const prediction = predictSkip({ day: "Tue", slot: "dinner" });
    expect(prediction.probability).toBe(0.36);
    expect(prediction.risk).toBe("low");
    expect(prediction.reasons).toContain("Tuesday dinner runs moderate skip risk");
    expect(prediction.reasons).toContain("Not rated yet — rate it in This week");

    const saturday = predictSkip({ day: "Sat", slot: "dinner" });
    expect(saturday.probability).toBe(0.52);
    expect(saturday.risk).toBe("medium");
    expect(saturday.reasons[0]).toBe("Saturday dinner runs higher skip risk");
  });

  it("explains a rating and a clean history on a low-risk dish", () => {
    const prediction = personaPrediction("meera", "Tue", "dinner");
    expect(prediction.probability).toBe(0.15);
    expect(prediction.risk).toBe("low");
    expect(prediction.reasons).toEqual(["You rated it 4/5", "Finished it all 3 times"]);
  });
});

describe("feedback on the current meal", () => {
  it("shows why Aarav's Tuesday dinner is high risk and how feedback moves it", () => {
    const meal = "Tue:dinner";
    const base = personaPrediction("aarav", "Tue", "dinner");
    expect(base.probability).toBe(0.65);
    expect(base.risk).toBe("high");
    expect(base.reasons).toEqual(["You rated it 2/5", "Skipped this 3 of 4 times"]);

    const ate = personaPrediction("aarav", "Tue", "dinner", { [meal]: "ate" });
    expect(ate.probability).toBe(0.56);
    expect(ate.risk).toBe("medium");
    expect(ate.probability).toBeLessThan(NUDGE_THRESHOLD);
    expect(ate.reasons).toContain("You said: mess was fine");

    const skip = personaPrediction("aarav", "Tue", "dinner", { [meal]: "skip" });
    expect(skip.probability).toBe(0.69);
    expect(skip.risk).toBe("high");
    expect(skip.reasons).toContain("You said: not tonight");
  });

  it("adds, reverses and is idempotent on skip history", () => {
    const first = applyFeedbackToHistory(undefined, null, "ate");
    expect(first).toEqual({ skipped: 0, total: 1 });

    // Switching from "ate" to "skip" reverses the ate event before adding a skip.
    const switchedToSkip = applyFeedbackToHistory(first, "ate", "skip");
    expect(switchedToSkip).toEqual({ skipped: 1, total: 1 });

    // Tapping the same feedback again does not double-count.
    const repeatedSkip = applyFeedbackToHistory(switchedToSkip, "skip", "skip");
    expect(repeatedSkip).toEqual({ skipped: 1, total: 1 });
    expect(repeatedSkip).not.toBe(switchedToSkip);

    // Switching back to "ate" removes the skip event and records an ate event.
    const switchedBack = applyFeedbackToHistory(switchedToSkip, "skip", "ate");
    expect(switchedBack).toEqual({ skipped: 0, total: 1 });

    // Partial reversal on a longer history: the previous event is already included.
    // {3 skipped of 4} with an "ate" on record: undo it (3/3), add a skip -> {4, 4}.
    expect(applyFeedbackToHistory({ skipped: 3, total: 4 }, "ate", "skip")).toEqual({
      skipped: 4,
      total: 4,
    });
    // {3 skipped of 4} with a "skip" on record: undo it (2/3), add an ate -> {2, 4}.
    expect(applyFeedbackToHistory({ skipped: 3, total: 4 }, "skip", "ate")).toEqual({
      skipped: 2,
      total: 4,
    });
  });

  it("changes the prediction when tonight's feedback reverses the recorded event", () => {
    const state = createSeedState("aarav");
    const key = "Tue:dinner";
    const dishId = state.menu.Tue.dinner.id;
    expect(key).toBe("Tue:dinner");
    expect(historyKey(dishId, "dinner")).toBe(`${dishId}:dinner`);

    const before = predictMealSkip({
      profile: state.profile,
      menu: state.menu,
      ratings: state.ratings,
      history: state.history,
      feedback: {},
      day: "Tue",
      slot: "dinner",
    });
    expect(before.probability).toBe(0.65);

    // 1. "Not tonight" adds a skip: 3/4 becomes 4/5.
    const skipHistory = {
      ...state.history,
      [historyKey(dishId, "dinner")]: applyFeedbackToHistory(
        state.history[historyKey(dishId, "dinner")],
        null,
        "skip",
      ),
    };
    expect(skipHistory[historyKey(dishId, "dinner")]).toEqual({ skipped: 4, total: 5 });
    const skipped = predictMealSkip({
      profile: state.profile,
      menu: state.menu,
      ratings: state.ratings,
      history: skipHistory,
      feedback: { [key]: "skip" },
      day: "Tue",
      slot: "dinner",
    });
    expect(skipped.probability).toBeGreaterThan(before.probability);

    // 2. Switching to "Mess was fine" reverses that skip (3/4), then records an ate: 3/5.
    const reversed = applyFeedbackToHistory(
      skipHistory[historyKey(dishId, "dinner")],
      "skip",
      "ate",
    );
    expect(reversed).toEqual({ skipped: 3, total: 5 });
    const ateHistory = { ...state.history, [historyKey(dishId, "dinner")]: reversed };
    const ate = predictMealSkip({
      profile: state.profile,
      menu: state.menu,
      ratings: state.ratings,
      history: ateHistory,
      feedback: { [key]: "ate" },
      day: "Tue",
      slot: "dinner",
    });
    expect(ate.probability).toBeLessThan(before.probability);
  });
});

describe("diet mismatch floor", () => {
  it("floors a non-veg dish at 0.90 for a veg student even with a 5-star rating", () => {
    const mismatch = predictSkip({ day: "Tue", slot: "dinner", rating: 5, dietMismatch: true });
    expect(mismatch.probability).toBe(0.9);
    expect(mismatch.risk).toBe("high");
    expect(mismatch.reasons).toContain("Non-veg dish — outside your veg preference");

    const mismatchLowRating = predictSkip({
      day: "Tue",
      slot: "dinner",
      rating: 5,
      history: { skipped: 0, total: 10 },
      recentFeedback: "ate",
      dietMismatch: true,
    });
    expect(mismatchLowRating.probability).toBeGreaterThanOrEqual(0.9);
  });

  it("flags non-veg mess dinners on the veg persona's week", () => {
    const thu = personaPrediction("meera", "Thu", "dinner");
    expect(thu.probability).toBe(0.9);
    expect(thu.risk).toBe("high");
    expect(thu.reasons).toContain("Non-veg dish — outside your veg preference");
  });
});

describe("seeded persona triggers", () => {
  it("Aarav triggers at Tue dinner", () => {
    const prediction = personaPrediction("aarav", "Tue", "dinner");
    expect(prediction.probability).toBe(0.65);
    expect(prediction.risk).toBe("high");
    expect(prediction.probability).toBeGreaterThanOrEqual(NUDGE_THRESHOLD);
  });

  it("Meera is low risk at Tue dinner but triggers at Wed lunch", () => {
    expect(personaPrediction("meera", "Tue", "dinner").probability).toBe(0.15);
    const lunch = personaPrediction("meera", "Wed", "lunch");
    expect(lunch.probability).toBe(0.8);
    expect(lunch.risk).toBe("high");
    expect(lunch.reasons).toEqual(["You rated it 1/5", "Skipped this 4 of 5 times"]);
  });

  it("Rohan stays below the threshold on Tue dinner but triggers at Fri dinner", () => {
    const tuesday = personaPrediction("rohan", "Tue", "dinner");
    expect(tuesday.probability).toBe(0.4);
    expect(tuesday.risk).toBe("medium");
    expect(tuesday.probability).toBeLessThan(NUDGE_THRESHOLD);

    const friday = personaPrediction("rohan", "Fri", "dinner");
    expect(friday.probability).toBe(0.68);
    expect(friday.risk).toBe("high");
  });
});
