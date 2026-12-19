import { z } from "zod";
import {
  MEAL_ROWS,
  OUTSIDE_OPTIONS,
  SKIP_ACTIONS,
  type MealRow,
} from "@/lib/dashboard/types";

const nonNegInt = z.number().int().nonnegative();

export const ratingCountsSchema = z.object({
  1: nonNegInt,
  2: nonNegInt,
  3: nonNegInt,
  4: nonNegInt,
  5: nonNegInt,
});

const ratingSummarySchema = z.object({
  average: z.number().min(1).max(5).nullable(),
  n: nonNegInt,
  counts: ratingCountsSchema,
});

const ratingByMealSchema = z.object({
  breakfast: ratingSummarySchema,
  lunch: ratingSummarySchema,
  snacks: ratingSummarySchema,
  dinner: ratingSummarySchema,
});

export const outsideCountsSchema = z.object({
  swiggy: nonNegInt,
  another_app: nonNegInt,
  local_shop: nonNegInt,
  didnt_order: nonNegInt,
});

const outsideSummarySchema = z.object({
  n: nonNegInt,
  counts: outsideCountsSchema,
});

const outsideByMealSchema = z.object({
  breakfast: outsideSummarySchema,
  lunch: outsideSummarySchema,
  snacks: outsideSummarySchema,
  dinner: outsideSummarySchema,
});

export const skipActionCountsSchema = z.object({
  ordered_swiggy: nonNegInt,
  ordered_another_app: nonNegInt,
  ate_local: nonNegInt,
  room_or_snacks: nonNegInt,
  skipped_meal: nonNegInt,
});

export const skipActionSummarySchema = z.object({
  n: nonNegInt,
  counts: skipActionCountsSchema,
});

export const surveyDataSchema = z.object({
  version: z.literal(1),
  /** "sample" renders as SAMPLE (fake fixture); "imported" is a real CSV import. */
  source: z.enum(["sample", "imported"]),
  sourceFile: z.string().min(1),
  importedAt: z.string().min(1),
  respondentCount: nonNegInt,
  ratings: z.object({
    byMeal: ratingByMealSchema,
    overall: z.object({
      average: z.number().min(1).max(5).nullable(),
      n: nonNegInt,
    }),
  }),
  orderedOutside: z.object({
    byMeal: outsideByMealSchema,
    overall: outsideSummarySchema,
  }),
  skipAction: skipActionSummarySchema,
  quotes: z.array(z.string()),
});

export type SurveyData = z.infer<typeof surveyDataSchema>;
export type RatingSummary = z.infer<typeof ratingSummarySchema>;
export type OutsideSummary = z.infer<typeof outsideSummarySchema>;
export type OutsideCounts = z.infer<typeof outsideCountsSchema>;
export type SkipActionCounts = z.infer<typeof skipActionCountsSchema>;
export type RatingCounts = z.infer<typeof ratingCountsSchema>;

export const MEAL_ROWS_FOR_SCHEMA = MEAL_ROWS;
export const OUTSIDE_OPTIONS_FOR_SCHEMA = OUTSIDE_OPTIONS;
export const SKIP_ACTIONS_FOR_SCHEMA = SKIP_ACTIONS;
export type { MealRow };
