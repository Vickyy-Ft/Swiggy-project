import { DAYS, type Day } from "@/lib/types";
import type { SurveyData } from "@/lib/dashboard/schema";
import {
  DIRECTIONAL_THRESHOLD,
  MEAL_ROWS,
  MEAL_ROW_LABELS,
  SKIP_ACTIONS,
  SKIP_ACTION_LABELS,
  isDirectional,
  percentOf,
  type MealRow,
  type SkipAction,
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

export interface HeatmapCell {
  day: Day;
  meal: MealRow;
  /** Estimated Swiggy share of all students for this day + meal (survey meal share × day index). */
  percent: number | null;
  /** Survey share for the meal row before the day-index assumption. */
  surveyPercent: number | null;
  swiggyCount: number;
  /** Respondents who answered the ordered-outside row for this meal. */
  n: number;
  directional: boolean;
}

export interface HeatmapModel {
  days: readonly Day[];
  meals: readonly MealRow[];
  dayIndex: Record<Day, number>;
  /** cells[dayIndex][mealIndex] */
  cells: HeatmapCell[][];
  maxPercent: number;
  minPercent: number;
  /** True when at least one survey row has answers. */
  hasData: boolean;
  directionalThreshold: number;
}

/**
 * Heatmap of estimated Swiggy demand by day × meal. Meal-level shares come
 * straight from the survey's ordered-outside grid (each with its n); the
 * day-of-week spread is an explicit assumption (DAY_DEMAND_INDEX, mean 1.0).
 */
export function buildHeatmap(survey: SurveyData): HeatmapModel {
  const mealShares = MEAL_ROWS.map((meal) => {
    const summary = survey.orderedOutside.byMeal[meal];
    return {
      meal,
      n: summary.n,
      swiggyCount: summary.counts.swiggy,
      surveyPercent: percentOf(summary.counts.swiggy, summary.n),
      rawFraction: summary.n > 0 ? summary.counts.swiggy / summary.n : null,
    };
  });

  let maxPercent = 0;
  let minPercent = 100;
  let hasData = false;
  const cells: HeatmapCell[][] = DAYS.map((day) =>
    mealShares.map(({ meal, n, swiggyCount, surveyPercent, rawFraction }) => {
      let percent: number | null = null;
      if (rawFraction !== null) {
        hasData = true;
        percent = clamp(Math.round(rawFraction * 100 * DAY_DEMAND_INDEX[day]), 0, 100);
        maxPercent = Math.max(maxPercent, percent);
        minPercent = Math.min(minPercent, percent);
      }
      return {
        day,
        meal,
        percent,
        surveyPercent,
        swiggyCount,
        n,
        directional: isDirectional(n),
      };
    }),
  );

  if (!hasData) {
    maxPercent = 0;
    minPercent = 0;
  }
  return {
    days: DAYS,
    meals: MEAL_ROWS,
    dayIndex: DAY_DEMAND_INDEX,
    cells,
    maxPercent,
    minPercent,
    hasData,
    directionalThreshold: DIRECTIONAL_THRESHOLD,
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
  /** drivenOrdersPerWeek × incrementality. */
  incrementalOrdersPerWeek: number;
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
  const incrementalOrdersPerWeek = ordered * clamp(inputs.incrementality, 0, 100) / 100;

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
    incrementalOrdersPerWeek,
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

export interface MealSwiggyShare {
  meal: MealRow;
  label: string;
  swiggyShare: number | null;
  swiggyCount: number;
  n: number;
  directional: boolean;
}

export interface MealRatingView {
  meal: MealRow;
  label: string;
  average: number | null;
  n: number;
  directional: boolean;
}

export interface EvidenceModel {
  respondentCount: number;
  /** Overall survey n (respondents), directional when n < 30. */
  directional: boolean;
  directionalThreshold: number;
  baseline: SurveyShare;
  skipActionDistribution: SurveyShare[];
  topSkipAction: SurveyShare | null;
  outsideByMeal: MealSwiggyShare[];
  topSwiggyMeal: MealSwiggyShare | null;
  ratingsByMeal: MealRatingView[];
  lowestRatedMeal: MealRatingView | null;
  highestRatedMeal: MealRatingView | null;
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

  const outsideByMeal: MealSwiggyShare[] = MEAL_ROWS.map((meal) => {
    const summary = survey.orderedOutside.byMeal[meal];
    return {
      meal,
      label: MEAL_ROW_LABELS[meal],
      swiggyShare: percentOf(summary.counts.swiggy, summary.n),
      swiggyCount: summary.counts.swiggy,
      n: summary.n,
      directional: isDirectional(summary.n),
    };
  });

  const ratingsByMeal: MealRatingView[] = MEAL_ROWS.map((meal) => {
    const summary = survey.ratings.byMeal[meal];
    return {
      meal,
      label: MEAL_ROW_LABELS[meal],
      average: summary.average,
      n: summary.n,
      directional: isDirectional(summary.n),
    };
  });

  let lowest: MealRatingView | null = null;
  let highest: MealRatingView | null = null;
  for (const row of ratingsByMeal) {
    if (row.average === null) continue;
    if (lowest === null || row.average < (lowest.average ?? Infinity)) lowest = row;
    if (highest === null || row.average > (highest.average ?? -Infinity)) highest = row;
  }

  return {
    respondentCount: survey.respondentCount,
    directional: isDirectional(survey.respondentCount),
    directionalThreshold: DIRECTIONAL_THRESHOLD,
    baseline: baselineRow,
    skipActionDistribution,
    topSkipAction: topByShare(skipActionDistribution),
    outsideByMeal,
    topSwiggyMeal: topByShare(
      outsideByMeal.map((row) => ({
        ...row,
        sharePercent: row.swiggyShare,
        count: row.swiggyCount,
      })),
    ),
    ratingsByMeal,
    lowestRatedMeal: lowest,
    highestRatedMeal: highest,
    overallRating: {
      average: survey.ratings.overall.average,
      n: survey.ratings.overall.n,
    },
    quotes: survey.quotes,
  };
}
