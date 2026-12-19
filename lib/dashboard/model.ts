import { DAYS, type Day } from "@/lib/types";
import type { SurveyData, SurveyMealRow } from "@/lib/dashboard/schema";
import {
  DIRECTIONAL_THRESHOLD,
  SLOT_ROWS,
  SLOT_ROW_LABELS,
  SKIP_ACTIONS,
  SKIP_ACTION_LABELS,
  isDirectional,
  percentOf,
  type SkipAction,
  type SlotRow,
} from "@/lib/dashboard/types";

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

/* ------------------------------------------------------------------ */
/* Demand heatmap                                                      */
/* ------------------------------------------------------------------ */

/** Relative demand by day of week. ASSUMPTION, normalised to mean 1.0. */
export const DAY_DEMAND_RAW: Record<Day, number> = {
  Mon: 0.86,
  Tue: 0.9,
  Wed: 0.92,
  Thu: 0.96,
  Fri: 1.14,
  Sat: 1.26,
  Sun: 1.16,
};

export const DAY_DEMAND_INDEX: Record<Day, number> = (() => {
  const mean = DAYS.reduce((total, day) => total + DAY_DEMAND_RAW[day], 0) / DAYS.length;
  const normalized = {} as Record<Day, number>;
  for (const day of DAYS) normalized[day] = Math.round((DAY_DEMAND_RAW[day] / mean) * 1000) / 1000;
  return normalized;
})();

/**
 * How a heatmap cell's number was produced:
 * - `measured`: used the survey's own per-day row value directly (no day index).
 * - `assumed-shape`: day-level data was missing, so a survey share (slot-only
 *   or pooled day average) was multiplied by the assumed day-of-week index.
 * - `no-data`: the survey has no row/answers for this cell — never a sample value.
 */
export type HeatmapProvenance = "measured" | "assumed-shape" | "no-data";

export interface HeatmapCell {
  day: Day;
  slot: SlotRow;
  provenance: HeatmapProvenance;
  /** Displayed Swiggy share (whole %), or null for no-data cells. */
  percent: number | null;
  /** Survey share before any day-index assumption (null for no-data). */
  surveyPercent: number | null;
  swiggyCount: number;
  /** Answers behind the survey share (0 for no-data). */
  n: number;
  directional: boolean;
  /** Survey meal row backing this cell, when one exists. */
  rowId: string | null;
  rowLabel: string | null;
  /** The day-index multiplier, applied only to assumed-shape cells. */
  dayIndexApplied: number | null;
}

export interface HeatmapModel {
  days: readonly Day[];
  slots: readonly SlotRow[];
  dayIndex: Record<Day, number>;
  /** cells[dayIndex][slotIndex] */
  cells: HeatmapCell[][];
  maxPercent: number;
  minPercent: number;
  /** True when at least one cell is measured or assumed-shape. */
  hasData: boolean;
  directionalThreshold: number;
  counts: { measured: number; assumedShape: number; noData: number };
}

/**
 * Heatmap of Swiggy demand by day × meal slot.
 * - Wherever the survey has a per-day meal row, its Swiggy share is used directly.
 * - The day-of-week index assumption is applied only to cells whose day-level
 *   data is missing (a slot-only row, or days absent from a slot's day rows),
 *   and those cells are marked `assumed-shape`.
 * - Cells with no survey answers stay `no-data`, never a sample value.
 */
export function buildHeatmap(survey: SurveyData): HeatmapModel {
  const rows = survey.rows;
  const counts = { measured: 0, assumedShape: 0, noData: 0 };
  let maxPercent = 0;
  let minPercent = 100;
  let hasData = false;

  const track = (percent: number) => {
    hasData = true;
    maxPercent = Math.max(maxPercent, percent);
    minPercent = Math.min(minPercent, percent);
  };

  const cells: HeatmapCell[][] = DAYS.map((day) =>
    SLOT_ROWS.map((slot) => {
      const dayRow = rows.find(
        (row): row is SurveyMealRow & { day: Day } =>
          row.day !== null && row.day === day && row.slot === slot,
      );
      const slotOnly = rows.find((row) => row.day === null && row.slot === slot);

      const noData = (row?: SurveyMealRow): HeatmapCell => {
        counts.noData += 1;
        return {
          day,
          slot,
          provenance: "no-data",
          percent: null,
          surveyPercent: null,
          swiggyCount: 0,
          n: 0,
          directional: false,
          rowId: row?.id ?? null,
          rowLabel: row?.label ?? null,
          dayIndexApplied: null,
        };
      };

      // 1. Per-day survey row with answers: use the measured value directly.
      if (dayRow && dayRow.orderedOutside.n > 0) {
        const n = dayRow.orderedOutside.n;
        const swiggyCount = dayRow.orderedOutside.counts.swiggy;
        const percent = percentOf(swiggyCount, n);
        if (percent !== null) {
          counts.measured += 1;
          track(percent);
          return {
            day,
            slot,
            provenance: "measured",
            percent,
            surveyPercent: percent,
            swiggyCount,
            n,
            directional: isDirectional(n),
            rowId: dayRow.id,
            rowLabel: dayRow.label,
            dayIndexApplied: null,
          };
        }
      }

      // An explicit per-day row with no answers stays no-data (do not assume).
      if (dayRow) return noData(dayRow);

      // 2. Missing day-level data: apply the day-index assumption and mark it.
      // Prefer a legacy slot-only row (e.g. "Dinner"); otherwise pool the
      // measured day rows for the same slot as the base shape.
      const slotOnlyBase =
        slotOnly && slotOnly.orderedOutside.n > 0
          ? {
              n: slotOnly.orderedOutside.n,
              swiggyCount: slotOnly.orderedOutside.counts.swiggy,
              rowId: slotOnly.id,
              rowLabel: slotOnly.label,
            }
          : null;
      const base = slotOnlyBase ?? (() => {
        const measuredRows = rows.filter(
          (row) =>
            row.day !== null &&
            row.slot === slot &&
            row.orderedOutside.n > 0,
        );
        if (measuredRows.length === 0) return null;
        const n = measuredRows.reduce((total, row) => total + row.orderedOutside.n, 0);
        const swiggyCount = measuredRows.reduce(
          (total, row) => total + row.orderedOutside.counts.swiggy,
          0,
        );
        return { n, swiggyCount, rowId: null, rowLabel: null };
      })();

      if (base && base.n > 0) {
        const surveyPercent = percentOf(base.swiggyCount, base.n);
        const dayIndex = DAY_DEMAND_INDEX[day];
        const percent = clamp(
          Math.round(((base.swiggyCount / base.n) * 100) * dayIndex),
          0,
          100,
        );
        counts.assumedShape += 1;
        track(percent);
        return {
          day,
          slot,
          provenance: "assumed-shape",
          percent,
          surveyPercent,
          swiggyCount: base.swiggyCount,
          n: base.n,
          directional: isDirectional(base.n),
          rowId: base.rowId,
          rowLabel: base.rowLabel,
          dayIndexApplied: dayIndex,
        };
      }

      // 3. No survey data for this cell at all.
      return noData(slotOnly);
    }),
  );

  if (!hasData) {
    maxPercent = 0;
    minPercent = 0;
  }
  return {
    days: DAYS,
    slots: SLOT_ROWS,
    dayIndex: DAY_DEMAND_INDEX,
    cells,
    maxPercent,
    minPercent,
    hasData,
    directionalThreshold: DIRECTIONAL_THRESHOLD,
    counts,
  };
}

/* ------------------------------------------------------------------ */
/* Nudge funnel + impact calculator                                    */
/* ------------------------------------------------------------------ */

export interface ImpactInputs {
  /** Hostel students in scope (assumption). */
  students: number;
  /** Mess meals per student per week (7 days × 4 meals). */
  mealsPerStudentPerWeek: number;
  /** Share of mess meals predicted high-risk, 0–100 (assumption). */
  highRiskShare: number;
  /** Share of high-risk meals that receive a nudge, 0–100 (nudge coverage). */
  nudgeCoverage: number;
  /** Share of nudges opened, 0–100. */
  openRate: number;
  /** Share of opened nudges that reach cart review, 0–100. */
  stageRate: number;
  /** Share of staged carts converted to an order, 0–100. */
  convertRate: number;
  /** Share of nudge conversions assumed incremental (wouldn't have ordered anyway), 0–100. */
  incrementality: number;
  /** Average order value in whole rupees (assumption). */
  aov: number;
}

export const DEFAULT_IMPACT_INPUTS: ImpactInputs = {
  students: 2000,
  mealsPerStudentPerWeek: 28,
  highRiskShare: 30,
  nudgeCoverage: 60,
  openRate: 55,
  stageRate: 40,
  convertRate: 35,
  incrementality: 70,
  aov: 160,
};

export interface FunnelStage {
  id: "high-risk" | "nudged" | "opened" | "staged" | "ordered";
  label: string;
  /** Modelled count per week (not rounded). */
  count: number;
  /** Share of the previous stage, 0–100. */
  stepPercent: number;
  /** Share of the top stage (high-risk meals), 0–100. */
  overallPercent: number;
}

export interface BaselineView {
  /** Survey: share of skipped-night answers that chose "Ordered on Swiggy" (%). */
  sharePercent: number | null;
  swiggyCount: number;
  n: number;
  directional: boolean;
  /** Modelled baseline Swiggy orders per week without Mess Rescue. */
  ordersPerWeek: number | null;
}

export interface ImpactModel {
  inputs: ImpactInputs;
  messMealsPerWeek: number;
  highRiskMealsPerWeek: number;
  stages: FunnelStage[];
  /** Orders per week driven by the nudge funnel before the incrementality assumption. */
  drivenOrdersPerWeek: number;
  /** Current share of nudge conversions assumed to have ordered on Swiggy anyway (100 − incrementality). */
  anywayRatePercent: number;
  /** drivenOrdersPerWeek × incrementality. */
  incrementalOrdersPerWeek: number;
  /**
   * “Would have ordered on Swiggy anyway” rate (%) among nudge conversions at
   * which incremental orders hit zero:
   *   incremental = driven × (1 − anyway / 100)
   * so the linear readout is 100% whenever the funnel drives any orders
   * (every conversion would have to be an order the student would have placed
   * anyway). Null when driven = 0.
   */
  breakEvenAnywayPercent: number | null;
  /** Percentage points between the assumed anyway rate and break-even (null when driven = 0). */
  anywayHeadroomPts: number | null;
  /** Incremental orders removed by +1 percentage point of “would have ordered anyway” (driven / 100). */
  ordersLostPerAnywayPoint: number;
  baseline: BaselineView;
  /** baseline orders + incremental orders; null when the survey baseline is unavailable. */
  totalOrdersPerWeek: number | null;
  /** incrementalOrdersPerWeek ÷ baseline orders × 100 (null when baseline is 0 or unavailable). */
  liftPercent: number | null;
  incrementalGmvWeekly: number;
  /** 4-week month assumption. */
  incrementalGmvMonthly: number;
}

export function computeImpact(survey: SurveyData, inputs: ImpactInputs): ImpactModel {
  const students = Math.max(0, inputs.students);
  const mealsPerStudent = Math.max(0, inputs.mealsPerStudentPerWeek);
  const messMealsPerWeek = students * mealsPerStudent;
  const highRiskMealsPerWeek = messMealsPerWeek * clamp(inputs.highRiskShare, 0, 100) / 100;

  const nudged = highRiskMealsPerWeek * clamp(inputs.nudgeCoverage, 0, 100) / 100;
  const opened = nudged * clamp(inputs.openRate, 0, 100) / 100;
  const staged = opened * clamp(inputs.stageRate, 0, 100) / 100;
  const ordered = staged * clamp(inputs.convertRate, 0, 100) / 100;
  const incrementality = clamp(inputs.incrementality, 0, 100);
  const anywayRatePercent = 100 - incrementality;
  const incrementalOrdersPerWeek = ordered * incrementality / 100;

  const stage = (
    id: FunnelStage["id"],
    label: string,
    count: number,
    stepPercent: number,
  ): FunnelStage => ({
    id,
    label,
    count,
    stepPercent,
    overallPercent: highRiskMealsPerWeek > 0 ? (count / highRiskMealsPerWeek) * 100 : 0,
  });

  const stages: FunnelStage[] = [
    stage("high-risk", "High-risk mess meals", highRiskMealsPerWeek, highRiskMealsPerWeek > 0 ? 100 : 0),
    stage("nudged", "Nudged", nudged, clamp(inputs.nudgeCoverage, 0, 100)),
    stage("opened", "Nudge opened", opened, clamp(inputs.openRate, 0, 100)),
    stage("staged", "Cart staged", staged, clamp(inputs.stageRate, 0, 100)),
    stage("ordered", "Orders converted", ordered, clamp(inputs.convertRate, 0, 100)),
  ];

  const skip = survey.skipAction;
  const baselineShare = percentOf(skip.counts.ordered_swiggy, skip.n);
  const baselineOrders =
    baselineShare !== null ? highRiskMealsPerWeek * clamp(baselineShare, 0, 100) / 100 : null;
  const directional = isDirectional(skip.n);

  const aov = Math.max(0, inputs.aov);
  const incrementalGmvWeekly = incrementalOrdersPerWeek * aov;

  return {
    inputs,
    messMealsPerWeek,
    highRiskMealsPerWeek,
    stages,
    drivenOrdersPerWeek: ordered,
    anywayRatePercent,
    incrementalOrdersPerWeek,
    breakEvenAnywayPercent: ordered > 0 ? 100 : null,
    anywayHeadroomPts: ordered > 0 ? incrementality : null,
    ordersLostPerAnywayPoint: ordered > 0 ? ordered / 100 : 0,
    baseline: {
      sharePercent: baselineShare,
      swiggyCount: skip.counts.ordered_swiggy,
      n: skip.n,
      directional,
      ordersPerWeek: baselineOrders,
    },
    totalOrdersPerWeek:
      baselineOrders !== null ? baselineOrders + incrementalOrdersPerWeek : null,
    liftPercent:
      baselineOrders !== null && baselineOrders > 0
        ? (incrementalOrdersPerWeek / baselineOrders) * 100
        : null,
    incrementalGmvWeekly,
    incrementalGmvMonthly: incrementalGmvWeekly * 4,
  };
}

/* ------------------------------------------------------------------ */
/* Batching lever (cost-to-serve what-if)                              */
/* ------------------------------------------------------------------ */

export interface BatchingInputs {
  /** Share of nudge-driven orders batched together, 0–100 (assumption). */
  batchingShare: number;
  /** Orders per batched trip, 2–4 (assumption). */
  ordersPerBatch: number;
  /** Delivery cost for a solo trip in rupees (assumption). */
  tripCost: number;
  /** Extra cost per extra stop in a batched trip, in rupees (assumption). */
  extraStopCost: number;
}

export const DEFAULT_BATCHING_INPUTS: BatchingInputs = {
  batchingShare: 45,
  ordersPerBatch: 3,
  tripCost: 35,
  extraStopCost: 6,
};

export interface BatchingModel {
  inputs: BatchingInputs;
  /** Base volume: nudge-driven orders per week from the funnel. */
  ordersPerWeek: number;
  soloOrders: number;
  batchedOrders: number;
  batches: number;
  tripsWithoutBatching: number;
  tripsWithBatching: number;
  tripsSaved: number;
  costWithoutBatching: number;
  costWithBatching: number;
  weeklySavings: number;
  costPerOrderWithout: number | null;
  costPerOrderWith: number | null;
  savingsPercent: number | null;
}

/** Modelled cost-to-serve what-if: batching nearby orders into one delivery trip. */
export function computeBatching(ordersPerWeek: number, inputs: BatchingInputs): BatchingModel {
  const orders = Math.max(0, ordersPerWeek);
  const share = clamp(inputs.batchingShare, 0, 100) / 100;
  const perBatch = clamp(Math.round(inputs.ordersPerBatch), 2, 4);
  const tripCost = Math.max(0, inputs.tripCost);
  const extraStopCost = Math.max(0, inputs.extraStopCost);

  const batchedOrders = orders * share;
  const soloOrders = orders - batchedOrders;
  const batches = batchedOrders / perBatch;
  const tripsWithoutBatching = orders;
  const tripsWithBatching = soloOrders + batches;
  const costWithoutBatching = orders * tripCost;
  const costWithBatching =
    soloOrders * tripCost + batches * (tripCost + (perBatch - 1) * extraStopCost);
  const tripsSaved = tripsWithoutBatching - tripsWithBatching;
  const savings = costWithoutBatching - costWithBatching;

  return {
    inputs: { ...inputs, ordersPerBatch: perBatch, batchingShare: share * 100 },
    ordersPerWeek: orders,
    soloOrders,
    batchedOrders,
    batches,
    tripsWithoutBatching,
    tripsWithBatching,
    tripsSaved,
    costWithoutBatching,
    costWithBatching,
    weeklySavings: savings,
    costPerOrderWithout: orders > 0 ? costWithoutBatching / orders : null,
    costPerOrderWith: orders > 0 ? costWithBatching / orders : null,
    savingsPercent: costWithoutBatching > 0 ? (savings / costWithoutBatching) * 100 : null,
  };
}

/* ------------------------------------------------------------------ */
/* Campus evidence                                                     */
/* ------------------------------------------------------------------ */

export interface SurveyShare {
  label: string;
  count: number;
  sharePercent: number | null;
  n: number;
  directional: boolean;
}

/** One individual meal row from a survey grid (or a slot-only legacy row). */
export interface MealSurveyView {
  id: string;
  label: string;
  /** Compact title like “Tue dinner · Lauki Kofta + Roti” or “Dinner”. */
  shortLabel: string;
  day: Day | null;
  slot: SlotRow;
  dish: string | null;
  rating: number | null;
  ratingN: number;
  ratingDirectional: boolean;
  /** Swiggy share among ordered-outside answers for this meal. */
  swiggyShare: number | null;
  swiggyCount: number;
  /** Swiggy + another app + local shop (ordered outside, not “didn't order”). */
  outsideCount: number;
  outsideShare: number | null;
  outsideN: number;
  outsideDirectional: boolean;
}

export interface RatedGroupView {
  role: "lowest" | "highest";
  label: string;
  meals: MealSurveyView[];
  /** Simple mean of the selected meals' average ratings. */
  averageRating: number | null;
  /** Pooled outside-order answers across the selected meals. */
  outsideCount: number;
  n: number;
  outsideShare: number | null;
  swiggyShare: number | null;
  directional: boolean;
}

export interface EvidenceComparison {
  /** False for slot-only surveys or fewer than 6 rated individual meals. */
  available: boolean;
  /** Plain-language reason when the comparison cannot be computed. */
  reason: string | null;
  lowest: RatedGroupView | null;
  highest: RatedGroupView | null;
  dayLevelMealCount: number;
  slotOnlyRowCount: number;
}

export interface EvidenceModel {
  respondentCount: number;
  /** Overall survey n (respondents), directional when n < 30. */
  directional: boolean;
  directionalThreshold: number;
  baseline: SurveyShare;
  skipActionDistribution: SurveyShare[];
  topSkipAction: SurveyShare | null;
  /** Individual meal rows in survey order. */
  meals: MealSurveyView[];
  lowestRatedMeal: MealSurveyView | null;
  highestRatedMeal: MealSurveyView | null;
  topSwiggyMeal: MealSurveyView | null;
  /** Headline: outside-order % on the 3 lowest-rated vs 3 best-rated individual meals. */
  comparison: EvidenceComparison;
  overallRating: { average: number | null; n: number };
  quotes: string[];
}

function topByShare<T extends { sharePercent: number | null; count?: number }>(items: T[]): T | null {
  let best: T | null = null;
  for (const item of items) {
    if (item.sharePercent === null) continue;
    if (best === null) {
      best = item;
      continue;
    }
    const bestShare = best.sharePercent ?? -1;
    if (item.sharePercent > bestShare) best = item;
    else if (item.sharePercent === bestShare && (item.count ?? 0) > (best.count ?? 0)) best = item;
  }
  return best;
}

function mealShortLabel(row: Pick<SurveyMealRow, "day" | "slot" | "dish">): string {
  if (row.day === null) return SLOT_ROW_LABELS[row.slot];
  const base = `${row.day} ${SLOT_ROW_LABELS[row.slot].toLowerCase()}`;
  return row.dish ? `${base} · ${row.dish}` : base;
}

function buildRatedGroup(
  role: RatedGroupView["role"],
  label: string,
  meals: MealSurveyView[],
): RatedGroupView {
  const outsideCount = meals.reduce((total, meal) => total + meal.outsideCount, 0);
  const n = meals.reduce((total, meal) => total + meal.outsideN, 0);
  const swiggyCount = meals.reduce((total, meal) => total + meal.swiggyCount, 0);
  const rated = meals.filter((meal): meal is MealSurveyView & { rating: number } => meal.rating !== null);
  const averageRating =
    rated.length > 0
      ? Math.round(
          (rated.reduce((total, meal) => total + meal.rating, 0) / rated.length) * 100,
        ) / 100
      : null;
  return {
    role,
    label,
    meals,
    averageRating,
    outsideCount,
    n,
    outsideShare: percentOf(outsideCount, n),
    swiggyShare: percentOf(swiggyCount, n),
    directional: isDirectional(n),
  };
}

function buildComparison(meals: MealSurveyView[]): EvidenceComparison {
  const dayLevel = meals.filter((meal) => meal.day !== null);
  const slotOnlyRowCount = meals.filter((meal) => meal.day === null).length;
  const base = {
    dayLevelMealCount: dayLevel.length,
    slotOnlyRowCount,
  };

  if (dayLevel.length === 0) {
    return {
      ...base,
      available: false,
      reason:
        'This survey\'s rows are slot-only (for example "Dinner"), not individual meals, so the 3 lowest-rated vs 3 best-rated outside-order comparison can\'t be computed. Import a form whose rows are individual meals like "Mon dinner: <dish>".',
      lowest: null,
      highest: null,
    };
  }

  const rated = dayLevel
    .map((meal, index) => ({ meal, index }))
    .filter(({ meal }) => meal.rating !== null);
  if (rated.length < 6) {
    return {
      ...base,
      available: false,
      reason: `Need at least 6 rated individual meals to compare the 3 lowest-rated with the 3 best-rated (found ${rated.length}).`,
      lowest: null,
      highest: null,
    };
  }

  const sorted = [...rated]
    .sort((a, b) => (a.meal.rating ?? 0) - (b.meal.rating ?? 0) || a.index - b.index)
    .map(({ meal }) => meal);
  const lowMeals = sorted.slice(0, 3);
  const highMeals = sorted.slice(-3).reverse();

  return {
    ...base,
    available: true,
    reason: null,
    lowest: buildRatedGroup("lowest", "3 lowest-rated meals", lowMeals),
    highest: buildRatedGroup("highest", "3 best-rated meals", highMeals),
  };
}

export function buildEvidence(survey: SurveyData): EvidenceModel {
  const skip = survey.skipAction;
  const skipDirectional = isDirectional(skip.n);
  const skipActionDistribution: SurveyShare[] = SKIP_ACTIONS.map((action) => ({
    label: SKIP_ACTION_LABELS[action],
    count: skip.counts[action],
    sharePercent: percentOf(skip.counts[action], skip.n),
    n: skip.n,
    directional: skipDirectional,
  }));
  const baselineRow = skipActionDistribution[SKIP_ACTIONS.indexOf("ordered_swiggy" as SkipAction)];

  const meals: MealSurveyView[] = survey.rows.map((row) => {
    const outsideCounts = row.orderedOutside.counts;
    const outsideN = row.orderedOutside.n;
    const outsideCount = outsideCounts.swiggy + outsideCounts.another_app + outsideCounts.local_shop;
    return {
      id: row.id,
      label: row.label,
      shortLabel: mealShortLabel(row),
      day: row.day,
      slot: row.slot,
      dish: row.dish,
      rating: row.ratings.average,
      ratingN: row.ratings.n,
      ratingDirectional: isDirectional(row.ratings.n),
      swiggyShare: percentOf(outsideCounts.swiggy, outsideN),
      swiggyCount: outsideCounts.swiggy,
      outsideCount,
      outsideShare: percentOf(outsideCount, outsideN),
      outsideN,
      outsideDirectional: isDirectional(outsideN),
    };
  });

  let lowest: MealSurveyView | null = null;
  let highest: MealSurveyView | null = null;
  for (const meal of meals) {
    if (meal.rating === null) continue;
    if (lowest === null || meal.rating < (lowest.rating ?? Infinity)) lowest = meal;
    if (highest === null || meal.rating > (highest.rating ?? -Infinity)) highest = meal;
  }

  const topSwiggyMeal =
    topByShare(
      meals.map((meal) => ({
        ...meal,
        sharePercent: meal.swiggyShare,
        count: meal.swiggyCount,
      })),
    ) ?? null;

  return {
    respondentCount: survey.respondentCount,
    directional: isDirectional(survey.respondentCount),
    directionalThreshold: DIRECTIONAL_THRESHOLD,
    baseline: baselineRow,
    skipActionDistribution,
    topSkipAction: topByShare(skipActionDistribution),
    meals,
    lowestRatedMeal: lowest,
    highestRatedMeal: highest,
    topSwiggyMeal,
    comparison: buildComparison(meals),
    overallRating: {
      average: survey.ratings.overall.average,
      n: survey.ratings.overall.n,
    },
    quotes: survey.quotes,
  };
}
