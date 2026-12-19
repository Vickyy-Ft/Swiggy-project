import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { parseCsv } from "@/lib/dashboard/csv";
import { surveyDataSchema, type SurveyData } from "@/lib/dashboard/schema";
import {
  inspectSurveyHeaders,
  importSurveyCsv,
  mapSurveyHeaders,
  mealRowFromLabel,
  SurveyImportError,
} from "@/lib/dashboard/survey";
import {
  DAY_DEMAND_INDEX,
  buildEvidence,
  buildHeatmap,
  computeBatching,
  computeImpact,
  DEFAULT_BATCHING_INPUTS,
  DEFAULT_IMPACT_INPUTS,
} from "@/lib/dashboard/model";
import { loadDashboardSurvey } from "@/lib/dashboard/load";
import {
  DIRECTIONAL_THRESHOLD,
  isDirectional,
  percentOf,
  type MealRow,
} from "@/lib/dashboard/types";

const ROOT = process.cwd();
const EXAMPLE_CSV = path.join(ROOT, "data", "survey.example.csv");
const MEALS: MealRow[] = ["breakfast", "lunch", "snacks", "dinner"];

const VALID_HEADERS = [
  "Timestamp",
  "Rate each meal [Breakfast]",
  "Rate each meal [Lunch]",
  "Rate each meal [Snacks]",
  "Rate each meal [Dinner]",
  "Where did you order from on nights you skipped the mess? [Breakfast]",
  "Where did you order from on nights you skipped the mess? [Lunch]",
  "Where did you order from on nights you skipped the mess? [Snacks]",
  "Where did you order from on nights you skipped the mess? [Dinner]",
  "On nights you skipped the mess, what did you do?",
  "Anything else you want to tell us? (optional quote)",
];

function csvEscape(value: string): string {
  return /[",\r\n]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value;
}

function csvLine(cells: string[]): string {
  return cells.map(csvEscape).join(",");
}

function buildCsv(rowCount: number, header: string[] = VALID_HEADERS): string {
  const outside = ["Swiggy", "Another app", "Local shop", "Didn't order"];
  const actions = [
    "Ordered on Swiggy",
    "Ordered on another app",
    "Ate at a local shop",
    "Maggi / snacks in room",
    "Skipped the meal",
  ];
  const lines = [csvLine(header)];
  for (let i = 0; i < rowCount; i += 1) {
    const ratings = [1 + (i % 5), 1 + ((i + 1) % 5), 1 + ((i + 2) % 5), 1 + ((i + 3) % 5)];
    const outs = MEALS.map((_, mealIndex) => outside[(i + mealIndex) % outside.length]);
    const cells = [
      `2026-12-16 20:${String(i % 60).padStart(2, "0")}:00`,
      ...ratings.map(String),
      ...outs,
      actions[i % actions.length],
      i === 0 ? "A quote with a comma, kept intact" : "",
    ];
    lines.push(csvLine(cells));
  }
  return `${lines.join("\r\n")}\r\n`;
}

function loadFixture(): SurveyData {
  const csv = fs.readFileSync(EXAMPLE_CSV, "utf8");
  return importSurveyCsv(csv, {
    source: "sample",
    sourceFile: "data/survey.example.csv",
    importedAt: "2026-12-16T21:00:00.000Z",
  });
}

describe("survey header mapping", () => {
  it("maps rows inside square brackets by meal label aliases", () => {
    expect(mealRowFromLabel("Breakfast")).toBe("breakfast");
    expect(mealRowFromLabel("Evening Snacks")).toBe("snacks");
    expect(mealRowFromLabel("DINNER (8 pm)")).toBe("dinner");
    expect(mealRowFromLabel("Supper")).toBe("dinner");
    expect(mealRowFromLabel("Lunch break")).toBe("lunch");
    expect(mealRowFromLabel("Hostel block")).toBeNull();
  });

  it("maps the example fixture's wide-format headers", () => {
    const csv = fs.readFileSync(EXAMPLE_CSV, "utf8");
    const { headers } = parseCsv(csv);
    expect(headers).toHaveLength(12);
    const mapping = mapSurveyHeaders(headers);
    expect(mapping.ratingColumns).toEqual({ breakfast: 2, lunch: 3, snacks: 4, dinner: 5 });
    expect(mapping.outsideColumns).toEqual({ breakfast: 6, lunch: 7, snacks: 8, dinner: 9 });
    expect(mapping.skipActionColumn).toBe(10);
    expect(mapping.quoteColumn).toBe(11);
    expect(mapping.ignoredColumns.map((column) => column.header)).toEqual([
      "Timestamp",
      "Roll number",
    ]);
  });

  it("matches reordered, reworded and lower-case headers by pattern, not exact text", () => {
    const headers = [
      "email address",
      "what do you do on nights you skip the mess?",
      "where do you order from on skipped nights? [Dinner]",
      "rate each meal [breakfast]",
      "where do you order from on skipped nights? [Lunch]",
      "rate each meal [Snacks]",
      "where do you order from on skipped nights? [Snacks]",
      "rate each meal [dinner]",
      "rate each meal [Lunch]",
      "where do you order from on skipped nights? [Breakfast]",
      "any comments?",
    ];
    const mapping = mapSurveyHeaders(headers);
    expect(mapping.ratingColumns).toEqual({ breakfast: 3, lunch: 8, snacks: 5, dinner: 7 });
    expect(mapping.outsideColumns).toEqual({ breakfast: 9, lunch: 4, snacks: 6, dinner: 2 });
    expect(mapping.skipActionColumn).toBe(1);
    expect(mapping.quoteColumn).toBe(10);
    expect(mapping.ignoredColumns).toEqual([{ index: 0, header: "email address" }]);
  });

  it("lists every column it cannot map and reports missing grid rows", () => {
    const headers = [
      "Timestamp",
      "Favourite colour",
      "Rate each meal [Breakfast]",
      "Rate each meal [Lunch]",
      // Snacks rating row missing on purpose.
      "Rate each meal [Dinner]",
      "Where did you order outside? [Breakfast]",
      "Where did you order outside? [Lunch]",
      "Where did you order outside? [Snacks]",
      "Where did you order outside? [Dinner]",
      "On nights you skipped the mess, what did you do?",
      "What is your favourite mess dish?",
    ];
    const inspection = inspectSurveyHeaders(headers);
    expect(inspection.mapping).toBeNull();
    expect(inspection.unmappedColumns.map((column) => column.header)).toEqual([
      "Favourite colour",
      "What is your favourite mess dish?",
    ]);
    expect(inspection.unmappedColumns.map((column) => column.index)).toEqual([1, 10]);
    const message = inspection.issues.join("\n");
    expect(message).toContain('Could not map column 2 "Favourite colour"');
    expect(message).toContain('Could not map column 11 "What is your favourite mess dish?"');
    expect(message).toContain("missing a row for snacks");
  });

  it("rejects duplicate grid rows, a second skip-action column and an unknown row label", () => {
    const duplicateHeaders = [
      ...VALID_HEADERS,
      "Rate each meal [Dinner]",
    ];
    const dup = inspectSurveyHeaders(duplicateHeaders);
    expect(dup.mapping).toBeNull();
    expect(dup.issues.join("\n")).toMatch(/column 12 .* duplicates the rating grid row \[dinner\]/i);

    const secondSkip = [...VALID_HEADERS, "On nights you skipped the mess, what did you do instead?"];
    const skip = inspectSurveyHeaders(secondSkip);
    expect(skip.mapping).toBeNull();
    expect(skip.issues.join("\n")).toMatch(/second "what did you do/i);

    const unknownRow = [
      ...VALID_HEADERS.slice(0, 5),
      "Rate each meal [Midnight]",
      ...VALID_HEADERS.slice(5),
    ];
    const rowInspection = inspectSurveyHeaders(unknownRow);
    expect(rowInspection.mapping).toBeNull();
    expect(rowInspection.issues.join("\n")).toContain('row label "[Midnight]"');
    expect(rowInspection.issues.join("\n")).toContain("is not Breakfast, Lunch, Snacks or Dinner");
  });

  it("throws SurveyImportError from mapSurveyHeaders when required questions are missing", () => {
    expect(() =>
      mapSurveyHeaders(["Timestamp", "Rate each meal [Breakfast]", "Random question"]),
    ).toThrowError(SurveyImportError);
  });
});

describe("survey CSV import (data/survey.example.csv fixture)", () => {
  it("aggregates the 10-respondent sample fixture with correct n and counts", () => {
    const survey = loadFixture();
    expect(surveyDataSchema.safeParse(survey).success).toBe(true);
    expect(survey.source).toBe("sample");
    expect(survey.sourceFile).toBe("data/survey.example.csv");
    expect(survey.respondentCount).toBe(10);

    expect(survey.ratings.byMeal.breakfast).toMatchObject({ average: 3.9, n: 10 });
    expect(survey.ratings.byMeal.lunch).toMatchObject({ average: 3.1, n: 10 });
    expect(survey.ratings.byMeal.snacks).toMatchObject({ average: 2.67, n: 9 });
    expect(survey.ratings.byMeal.dinner).toMatchObject({ average: 1.9, n: 10 });
    expect(survey.ratings.byMeal.snacks.counts).toEqual({ 1: 0, 2: 4, 3: 4, 4: 1, 5: 0 });
    expect(survey.ratings.overall).toEqual({ average: 2.9, n: 39 });

    expect(survey.orderedOutside.byMeal.breakfast).toEqual({
      n: 9,
      counts: { swiggy: 2, another_app: 0, local_shop: 4, didnt_order: 3 },
    });
    expect(survey.orderedOutside.byMeal.lunch).toEqual({
      n: 10,
      counts: { swiggy: 3, another_app: 1, local_shop: 3, didnt_order: 3 },
    });
    expect(survey.orderedOutside.byMeal.snacks).toEqual({
      n: 10,
      counts: { swiggy: 2, another_app: 3, local_shop: 2, didnt_order: 3 },
    });
    expect(survey.orderedOutside.byMeal.dinner).toEqual({
      n: 10,
      counts: { swiggy: 5, another_app: 1, local_shop: 2, didnt_order: 2 },
    });
    expect(survey.orderedOutside.overall.n).toBe(39);

    expect(survey.skipAction).toEqual({
      n: 10,
      counts: {
        ordered_swiggy: 4,
        ordered_another_app: 2,
        ate_local: 2,
        room_or_snacks: 1,
        skipped_meal: 1,
      },
    });
    expect(survey.quotes).toHaveLength(8);
    expect(survey.quotes.some((quote) => quote.includes("₹100"))).toBe(true);
  });

  it("normalises answer wording variants and ignores blank optional cells", () => {
    const headers = [
      "Timestamp",
      "Rate each meal [Breakfast]",
      "Rate each meal [Lunch]",
      "Rate each meal [Snacks]",
      "Rate each meal [Dinner]",
      "Where do you order from? [Breakfast]",
      "Where do you order from? [Lunch]",
      "Where do you order from? [Snacks]",
      "Where do you order from? [Dinner]",
      "On nights you skipped the mess, what did you do?",
      "Optional quote",
    ];
    const csv = [
      csvLine(headers),
      '2026-12-16,4 - liked it,3/5,5 stars,,Zomato,Local shop,Didn’t order,Swiggy,"Ordered on another app",',
      "2026-12-16,2,2,2,1,,No,Vendor,Uber Eats,Ordered on Swiggy,  ",
    ].join("\n");
    const survey = importSurveyCsv(csv, {
      source: "imported",
      sourceFile: "inline.csv",
      importedAt: "2026-12-17T00:00:00.000Z",
    });
    expect(survey.source).toBe("imported");
    expect(survey.respondentCount).toBe(2);
    expect(survey.ratings.byMeal.breakfast).toMatchObject({ average: 3, n: 2 });
    expect(survey.ratings.byMeal.dinner).toMatchObject({ average: 1, n: 1 });
    expect(survey.orderedOutside.byMeal.breakfast).toEqual({
      n: 1,
      counts: { swiggy: 0, another_app: 1, local_shop: 0, didnt_order: 0 },
    });
    expect(survey.orderedOutside.byMeal.lunch).toEqual({
      n: 2,
      counts: { swiggy: 0, another_app: 0, local_shop: 1, didnt_order: 1 },
    });
    expect(survey.orderedOutside.byMeal.dinner).toEqual({
      n: 2,
      counts: { swiggy: 1, another_app: 1, local_shop: 0, didnt_order: 0 },
    });
    expect(survey.skipAction.counts).toMatchObject({
      ordered_swiggy: 1,
      ordered_another_app: 1,
    });
    expect(survey.quotes).toEqual([]);
  });

  it("rejects bad cells with row, column and value details (no partial import)", () => {
    const csv = [
      csvLine(VALID_HEADERS),
      '2026-12-16,6,3,3,3,Swiggy,Swiggy,Swiggy,Swiggy,Ordered on Swiggy,"ok"',
      "2026-12-16,3,3,3,3,Random place,Dominos website,Local shop,Didn't order,Went home,",
    ].join("\n");
    let caught: SurveyImportError | null = null;
    try {
      importSurveyCsv(csv, { source: "imported", sourceFile: "bad.csv" });
    } catch (error) {
      if (error instanceof SurveyImportError) caught = error;
      else throw error;
    }
    expect(caught).not.toBeNull();
    const message = caught!.issues.join("\n");
    expect(message).toContain('Row 2, column 2 "Rate each meal [Breakfast]"');
    expect(message).toContain('expected a whole rating from 1 to 5, got "6"');
    expect(message).toContain('Row 3, column 6 "Where did you order from on nights you skipped the mess? [Breakfast]"');
    expect(message).toContain('got "Random place"');
    expect(message).toContain('Row 3, column 10 "On nights you skipped the mess, what did you do?"');
    expect(message).toContain('got "Went home"');
  });

  it("rejects an empty CSV, a header-only CSV and malformed quotes", () => {
    expect(() =>
      importSurveyCsv("", { source: "imported", sourceFile: "empty.csv" }),
    ).toThrowError(/empty/i);
    expect(() =>
      importSurveyCsv(`${csvLine(VALID_HEADERS)}\n`, {
        source: "imported",
        sourceFile: "header-only.csv",
      }),
    ).toThrowError(/no respondent rows/i);
    expect(() =>
      importSurveyCsv(`${csvLine(VALID_HEADERS)}\n"unterminated,1,2`, {
        source: "imported",
        sourceFile: "broken.csv",
      }),
    ).toThrowError(/Unterminated quoted field/i);
  });

  it("accepts real-sized imports (n >= 30) and marks them imported", () => {
    const survey = importSurveyCsv(buildCsv(32), {
      source: "imported",
      sourceFile: "google-forms-export.csv",
      importedAt: "2026-12-20T12:00:00.000Z",
    });
    expect(survey.source).toBe("imported");
    expect(survey.respondentCount).toBe(32);
    expect(survey.skipAction.n).toBe(32);
    expect(survey.orderedOutside.byMeal.dinner.n).toBe(32);
    expect(survey.ratings.overall.n).toBe(128);
    expect(survey.quotes).toEqual(["A quote with a comma, kept intact"]);
    expect(isDirectional(32)).toBe(false);
    expect(survey.skipAction.counts.ordered_swiggy).toBe(7);
    // 7 of 32 answered "Ordered on Swiggy".
    expect(percentOf(7, 32)).toBe(22);
  });
});

describe("dashboard model", () => {
  const survey = loadFixture();

  it("heatmap: 7 days × 4 meals, survey n and Directional, day index normalised to mean 1", () => {
    const heatmap = buildHeatmap(survey);
    expect(heatmap.days).toHaveLength(7);
    expect(heatmap.meals).toEqual(MEALS);
    expect(heatmap.cells).toHaveLength(7);
    expect(heatmap.cells.every((row) => row.length === 4)).toBe(true);

    const meanIndex = heatmap.days.reduce((total, day) => total + DAY_DEMAND_INDEX[day], 0) / 7;
    expect(meanIndex).toBeCloseTo(1, 2);

    for (const row of heatmap.cells) {
      for (const cell of row) {
        const mealRow = survey.orderedOutside.byMeal[cell.meal];
        expect(cell.n).toBe(mealRow.n);
        expect(cell.swiggyCount).toBe(mealRow.counts.swiggy);
        expect(cell.directional).toBe(mealRow.n < DIRECTIONAL_THRESHOLD);
        expect(cell.surveyPercent).toBe(percentOf(mealRow.counts.swiggy, mealRow.n));
        const expected = Math.round((mealRow.counts.swiggy / mealRow.n) * 100 * DAY_DEMAND_INDEX[cell.day]);
        expect(cell.percent).toBe(expected);
      }
    }
    // Fixture: Saturday dinner is the modelled peak; breakfast has n = 9.
    const satDinner = heatmap.cells[5][3];
    expect(satDinner.day).toBe("Sat");
    expect(satDinner.meal).toBe("dinner");
    expect(satDinner.percent).toBe(61);
    expect(heatmap.maxPercent).toBe(61);
    const monBreakfast = heatmap.cells[0][0];
    expect(monBreakfast).toMatchObject({ n: 9, percent: 19, directional: true });
    expect(heatmap.cells.flat().every((cell) => cell.directional)).toBe(true);
  });

  it("heatmap: a meal row with no answers becomes null cells, never 0%", () => {
    const empty = structuredClone(survey);
    empty.orderedOutside.byMeal.snacks = {
      n: 0,
      counts: { swiggy: 0, another_app: 0, local_shop: 0, didnt_order: 0 },
    };
    const heatmap = buildHeatmap(empty);
    const snackCells = heatmap.cells.map((row) => row[2]);
    expect(snackCells.every((cell) => cell.percent === null && cell.n === 0)).toBe(true);
    expect(heatmap.cells[0][3].percent).not.toBeNull();
  });

  it("impact: default assumptions produce baseline 6,720 and incremental 543 orders/week", () => {
    const model = computeImpact(survey, DEFAULT_IMPACT_INPUTS);
    expect(model.messMealsPerWeek).toBe(56_000);
    expect(model.highRiskMealsPerWeek).toBe(16_800);
    expect(model.stages.map((stage) => stage.id)).toEqual([
      "high-risk",
      "nudged",
      "opened",
      "staged",
      "ordered",
    ]);
    expect(model.stages[0].count).toBeCloseTo(16_800, 6);
    expect(model.stages[1].count).toBeCloseTo(10_080, 6);
    expect(model.stages[2].count).toBeCloseTo(5_544, 6);
    expect(model.stages[3].count).toBeCloseTo(2_217.6, 6);
    expect(model.stages[4].count).toBeCloseTo(776.16, 6);
    expect(model.stages.map((stage) => stage.stepPercent)).toEqual([100, 60, 55, 40, 35]);
    expect(model.stages[4].overallPercent).toBeCloseTo((776.16 / 16_800) * 100, 3);

    expect(model.drivenOrdersPerWeek).toBeCloseTo(776.16, 6);
    expect(model.incrementalOrdersPerWeek).toBeCloseTo(543.312, 6);
    expect(model.baseline).toMatchObject({
      sharePercent: 40,
      swiggyCount: 4,
      n: 10,
      directional: true,
    });
    expect(model.baseline.ordersPerWeek).toBeCloseTo(6_720, 6);
    expect(model.totalOrdersPerWeek).toBeCloseTo(7_263.312, 6);
    expect(model.liftPercent).toBeCloseTo((543.312 / 6_720) * 100, 6);
    expect(model.incrementalGmvWeekly).toBeCloseTo(543.312 * 160, 6);
    expect(model.incrementalGmvMonthly).toBeCloseTo(543.312 * 160 * 4, 6);
  });

  it("impact: sliders change the model monotonically and zero scope is handled", () => {
    const base = computeImpact(survey, DEFAULT_IMPACT_INPUTS);
    const moreStaging = computeImpact(survey, { ...DEFAULT_IMPACT_INPUTS, stageRate: 80 });
    expect(moreStaging.incrementalOrdersPerWeek).toBeGreaterThan(base.incrementalOrdersPerWeek);
    expect(moreStaging.baseline.ordersPerWeek).toBe(base.baseline.ordersPerWeek);

    const zero = computeImpact(survey, { ...DEFAULT_IMPACT_INPUTS, students: 0 });
    expect(zero.highRiskMealsPerWeek).toBe(0);
    expect(zero.incrementalOrdersPerWeek).toBe(0);
    expect(zero.baseline.ordersPerWeek).toBe(0);
    expect(zero.liftPercent).toBeNull();

    const fullBatching = computeImpact(survey, { ...DEFAULT_IMPACT_INPUTS, incrementality: 100 });
    expect(fullBatching.incrementalOrdersPerWeek).toBeCloseTo(fullBatching.drivenOrdersPerWeek, 6);

    // A survey baseline with n >= 30 drops the Directional flag.
    const big = importSurveyCsv(buildCsv(32), { source: "imported", sourceFile: "big.csv" });
    const bigImpact = computeImpact(big, DEFAULT_IMPACT_INPUTS);
    expect(bigImpact.baseline.n).toBe(32);
    expect(bigImpact.baseline.sharePercent).toBe(22);
    expect(bigImpact.baseline.directional).toBe(false);
  });

  it("batching: default what-if lowers trips and cost; zero volume is safe", () => {
    const impact = computeImpact(survey, DEFAULT_IMPACT_INPUTS);
    const batching = computeBatching(impact.drivenOrdersPerWeek, DEFAULT_BATCHING_INPUTS);
    expect(batching.ordersPerWeek).toBeCloseTo(776.16, 6);
    expect(batching.batchedOrders).toBeCloseTo(349.272, 6);
    expect(batching.soloOrders).toBeCloseTo(426.888, 6);
    expect(batching.batches).toBeCloseTo(116.424, 6);
    expect(batching.tripsWithoutBatching).toBeCloseTo(776.16, 6);
    expect(batching.tripsWithBatching).toBeCloseTo(543.312, 6);
    expect(batching.tripsSaved).toBeCloseTo(232.848, 6);
    expect(batching.costWithoutBatching).toBeCloseTo(27_165.6, 6);
    expect(batching.costWithBatching).toBeCloseTo(20_413.008, 6);
    expect(batching.weeklySavings).toBeCloseTo(6_752.592, 6);
    expect(batching.costPerOrderWithout).toBeCloseTo(35, 6);
    expect(batching.costPerOrderWith).toBeCloseTo(20_413.008 / 776.16, 6);
    expect(batching.savingsPercent).toBeCloseTo((6_752.592 / 27_165.6) * 100, 6);

    const noBatching = computeBatching(100, { ...DEFAULT_BATCHING_INPUTS, batchingShare: 0 });
    expect(noBatching.batchedOrders).toBe(0);
    expect(noBatching.weeklySavings).toBeCloseTo(0, 8);
    expect(noBatching.tripsWithBatching).toBeCloseTo(100, 8);

    const allBatched = computeBatching(100, {
      ...DEFAULT_BATCHING_INPUTS,
      batchingShare: 100,
      ordersPerBatch: 2,
    });
    expect(allBatched.batches).toBeCloseTo(50, 8);
    expect(allBatched.tripsWithBatching).toBeCloseTo(50, 8);
    expect(allBatched.costWithBatching).toBeCloseTo(50 * (35 + 6), 8);

    const empty = computeBatching(0, DEFAULT_BATCHING_INPUTS);
    expect(empty.costPerOrderWith).toBeNull();
    expect(empty.costPerOrderWithout).toBeNull();
    expect(empty.savingsPercent).toBeNull();
    expect(empty.tripsWithBatching).toBe(0);
  });

  it("evidence: ranks meals and actions, keeps n/Directional and quotes", () => {
    const evidence = buildEvidence(survey);
    expect(evidence.respondentCount).toBe(10);
    expect(evidence.directional).toBe(true);
    expect(evidence.directionalThreshold).toBe(30);
    expect(evidence.baseline).toMatchObject({
      label: "Ordered on Swiggy",
      sharePercent: 40,
      count: 4,
      n: 10,
      directional: true,
    });
    expect(evidence.topSkipAction?.label).toBe("Ordered on Swiggy");
    expect(evidence.skipActionDistribution).toHaveLength(5);
    expect(evidence.skipActionDistribution.map((row) => row.sharePercent)).toEqual([40, 20, 20, 10, 10]);
    expect(evidence.skipActionDistribution.every((row) => row.n === 10 && row.directional)).toBe(true);

    expect(evidence.lowestRatedMeal).toMatchObject({ meal: "dinner", average: 1.9, n: 10 });
    expect(evidence.highestRatedMeal).toMatchObject({ meal: "breakfast", average: 3.9, n: 10 });
    expect(evidence.ratingsByMeal.every((row) => row.directional)).toBe(true);
    expect(evidence.ratingsByMeal.find((row) => row.meal === "snacks")).toMatchObject({ n: 9 });

    expect(evidence.topSwiggyMeal).toMatchObject({
      meal: "dinner",
      swiggyShare: 50,
      swiggyCount: 5,
      n: 10,
      directional: true,
    });
    expect(evidence.outsideByMeal.find((row) => row.meal === "breakfast")).toMatchObject({
      swiggyShare: 22,
      n: 9,
      directional: true,
    });
    expect(evidence.quotes).toHaveLength(8);
    expect(evidence.overallRating).toEqual({ average: 2.9, n: 39 });
  });

  it("evidence: n >= 30 sample clears Directional on every survey row", () => {
    const big = importSurveyCsv(buildCsv(32), { source: "imported", sourceFile: "big.csv" });
    const evidence = buildEvidence(big);
    expect(evidence.directional).toBe(false);
    expect(evidence.baseline.directional).toBe(false);
    expect(evidence.skipActionDistribution.every((row) => !row.directional && row.n === 32)).toBe(true);
    expect(evidence.ratingsByMeal.every((row) => !row.directional && row.n === 32)).toBe(true);
    expect(evidence.outsideByMeal.every((row) => !row.directional && row.n === 32)).toBe(true);
  });
});

describe("dashboard survey loader", () => {
  const ENV_KEYS = ["MESS_RESCUE_SURVEY_FILE", "MESS_RESCUE_SURVEY_EXAMPLE"] as const;
  const saved: Partial<Record<(typeof ENV_KEYS)[number], string | undefined>> = {};
  let tempDir: string;

  beforeEach(() => {
    for (const key of ENV_KEYS) saved[key] = process.env[key];
    tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "mess-rescue-survey-"));
    process.env.MESS_RESCUE_SURVEY_FILE = path.join(tempDir, "survey.json");
    process.env.MESS_RESCUE_SURVEY_EXAMPLE = EXAMPLE_CSV;
  });

  afterEach(() => {
    for (const key of ENV_KEYS) {
      if (saved[key] === undefined) delete process.env[key];
      else process.env[key] = saved[key];
    }
  });

  it("falls back to data/survey.example.csv labelled SAMPLE when no import exists", () => {
    const result = loadDashboardSurvey();
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.origin).toBe("sample");
    expect(result.survey.source).toBe("sample");
    expect(result.survey.respondentCount).toBe(10);
    expect(result.sourceFile).toBe("data/survey.example.csv");
    expect(result.note).toContain("Fake fixture export");
  });

  it("loads data/survey.json as imported when the importer wrote a real survey", () => {
    const imported = importSurveyCsv(buildCsv(34), {
      source: "imported",
      sourceFile: "data/real-export.csv",
      importedAt: "2026-12-20T18:30:00.000Z",
    });
    fs.writeFileSync(process.env.MESS_RESCUE_SURVEY_FILE!, JSON.stringify(imported), "utf8");
    const result = loadDashboardSurvey();
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.origin).toBe("imported");
    expect(result.survey.respondentCount).toBe(34);
    expect(result.survey.sourceFile).toBe("data/real-export.csv");
    expect(result.note).toContain("Imported from data/real-export.csv on 2026-12-20");
    expect(buildEvidence(result.survey).directional).toBe(false);
  });

  it("keeps SAMPLE labelling when survey.json itself is marked as a sample", () => {
    const sample = { ...loadFixture(), source: "sample" as const };
    fs.writeFileSync(process.env.MESS_RESCUE_SURVEY_FILE!, JSON.stringify(sample), "utf8");
    const result = loadDashboardSurvey();
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.origin).toBe("sample");
    expect(result.note).toContain("marked as the sample fixture");
  });

  it("returns a clear error state for corrupt or invalid survey.json", () => {
    fs.writeFileSync(process.env.MESS_RESCUE_SURVEY_FILE!, "{ not json", "utf8");
    const corrupt = loadDashboardSurvey();
    expect(corrupt.ok).toBe(false);
    if (corrupt.ok) return;
    expect(corrupt.error).toContain("could not be read as JSON");
    expect(corrupt.detail).toContain("Re-run npm run import-survey");

    fs.writeFileSync(process.env.MESS_RESCUE_SURVEY_FILE!, JSON.stringify({ version: 99 }), "utf8");
    const invalid = loadDashboardSurvey();
    expect(invalid.ok).toBe(false);
    if (invalid.ok) return;
    expect(invalid.error).toContain("is not a valid imported survey");
    expect(invalid.detail).toContain("version");
  });

  it("returns an error state when both survey.json and the example fixture are missing", () => {
    process.env.MESS_RESCUE_SURVEY_EXAMPLE = path.join(tempDir, "missing.csv");
    const result = loadDashboardSurvey();
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.error).toContain("Could not read a survey");
    expect(result.detail.length).toBeGreaterThan(0);
  });
});

describe("import-survey CLI", () => {
  it("exits non-zero and lists unmapped columns without writing output", () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "mess-rescue-cli-"));
    const input = path.join(dir, "bad-headers.csv");
    const out = path.join(dir, "survey.json");
    const headers = [
      ...VALID_HEADERS.slice(0, 10),
      "Favourite mess dish?",
      "Hostel block",
    ];
    fs.writeFileSync(
      input,
      `${csvLine(headers)}\n2026-12-16,3,3,3,3,Swiggy,Swiggy,Swiggy,Swiggy,Ordered on Swiggy,Lauki,Block A\n`,
      "utf8",
    );
    const result = spawnSync(
      `npx tsx scripts/import-survey.ts "${input}" --out "${out}"`,
      { cwd: ROOT, encoding: "utf8", shell: true, timeout: 60_000 },
    );
    expect(result.status).not.toBe(0);
    const output = `${result.stdout}\n${result.stderr}`;
    expect(output).toContain("Could not import");
    expect(output).toContain('Could not map column 11 "Favourite mess dish?"');
    expect(output).toContain('Could not map column 12 "Hostel block"');
    expect(fs.existsSync(out)).toBe(false);
  }, 60_000);

  it("writes data for a valid CSV, prints the summary with n, and exits 0", () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "mess-rescue-cli-"));
    const input = path.join(dir, "real-export.csv");
    const out = path.join(dir, "survey.json");
    fs.writeFileSync(input, buildCsv(31), "utf8");
    const result = spawnSync(
      `npx tsx scripts/import-survey.ts "${input}" --out "${out}"`,
      { cwd: ROOT, encoding: "utf8", shell: true, timeout: 60_000 },
    );
    expect(result.status).toBe(0);
    expect(result.stdout).toContain("Imported 31 respondents");
    expect(result.stdout).toContain("n=31");
    expect(fs.existsSync(out)).toBe(true);
    const written = surveyDataSchema.parse(JSON.parse(fs.readFileSync(out, "utf8")));
    expect(written.source).toBe("imported");
    expect(written.respondentCount).toBe(31);
    expect(written.skipAction.n).toBe(31);
  }, 60_000);
});
