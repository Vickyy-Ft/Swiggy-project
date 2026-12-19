import { z } from "zod";
import { DAYS } from "@/lib/types";
import { SLOT_ROWS } from "@/lib/dashboard/types";

const nonNegInt = z.number().int().nonnegative();
const daySchema = z.enum(DAYS);
const slotSchema = z.enum(SLOT_ROWS);

export const ratingCountsSchema = z.object({
  1: nonNegInt,
  2: nonNegInt,
  3: nonNegInt,
  4: nonNegInt,
  5: nonNegInt,
});

export const ratingSummarySchema = z.object({
  average: z.number().min(1).max(5).nullable(),
  n: nonNegInt,
  counts: ratingCountsSchema,
});

export const outsideCountsSchema = z.object({
  swiggy: nonNegInt,
  another_app: nonNegInt,
  local_shop: nonNegInt,
  didnt_order: nonNegInt,
});

export const outsideSummarySchema = z.object({
  n: nonNegInt,
  counts: outsideCountsSchema,
});

/**
 * One survey grid row: an individual meal like “Mon dinner: Aloo Gobhi + Roti”
 * (day + slot + optional dish), or a legacy slot-only row like “Dinner”
 * (day and dish null) where the comparison cannot be computed.
 */
export const surveyMealRowSchema = z.object({
  id: z.string().min(1),
  label: z.string().min(1),
  day: daySchema.nullable(),
  slot: slotSchema,
  dish: z.string().min(1).nullable(),
  ratings: ratingSummarySchema,
  orderedOutside: outsideSummarySchema,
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

export const surveyDataSchema = z
  .object({
    version: z.literal(2),
    /** "sample" renders as SAMPLE (fake fixture); "imported" is a real CSV import. */
    source: z.enum(["sample", "imported"]),
    sourceFile: z.string().min(1),
    importedAt: z.string().min(1),
    respondentCount: nonNegInt,
    rows: z
      .array(surveyMealRowSchema)
      .min(1)
      .refine((rows) => new Set(rows.map((row) => row.id)).size === rows.length, {
        message: "survey meal row ids must be unique",
      }),
    ratings: z.object({
      overall: z.object({
        average: z.number().min(1).max(5).nullable(),
        n: nonNegInt,
      }),
    }),
    orderedOutside: z.object({
      overall: outsideSummarySchema,
    }),
    skipAction: skipActionSummarySchema,
    quotes: z.array(z.string()),
  });

export type SurveyData = z.infer<typeof surveyDataSchema>;
export type SurveyMealRow = z.infer<typeof surveyMealRowSchema>;
export type RatingSummary = z.infer<typeof ratingSummarySchema>;
export type OutsideSummary = z.infer<typeof outsideSummarySchema>;
export type OutsideCounts = z.infer<typeof outsideCountsSchema>;
export type SkipActionCounts = z.infer<typeof skipActionCountsSchema>;
export type RatingCounts = z.infer<typeof ratingCountsSchema>;
