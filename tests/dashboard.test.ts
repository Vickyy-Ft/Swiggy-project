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
  parseSurveyRowLabel,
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
  SLOT_ROWS,
  isDirectional,
  percentOf,
} from "@/lib/dashboard/types";

const ROOT = process.cwd();
const EXAMPLE_CSV = path.join(ROOT, "data", "survey.example.csv");

const DAY_ROWS = [
  "Mon dinner: Aloo Gobhi + Roti",
  "Tue dinner: Lauki Kofta + Roti",
  "Wed dinner: Egg Curry + Rice",
  "Thu dinner: Chicken Curry + Rice",
  "Fri dinner: Fish Curry + Rice",
  "Sat dinner: Veg Hakka Noodles",
  "Sun dinner: Paneer Tikka + Roti",
];

function csvEscape(value: string): string {
  return /[",\r\n]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value;
}

function csvLine(cells: string[]): string {
  return cells.map(csvEscape).join(",");
}

function makeHeaders(rowLabels: string[]): string[] {
  return [
    "Timestamp",
    "Roll number",
    ...rowLabels.map((label) => `Rate each meal 1-5 [${label}]`),
    ...rowLabels.map((label) => `Where did you order from on skipped nights? [${label}]`),
    "On nights you skipped the mess, what did you do?",
    "Anything else you want to tell us? (optional)",
  ];
}

const VALID_HEADERS = makeHeaders(DAY_ROWS);

function buildGridCsv(rowLabels: string[], rowCount: number): string {
  const headers = makeHeaders(rowLabels);
  const outside = ["Swiggy", "Another app", "Local shop", "Didn't order"];
  const actions = [
    "Ordered on Swiggy",
    "Ordered on another app",
    "Ate at a local shop",
    "Maggi / snacks in room",
    "Skipped the meal",
  ];
  const lines = [csvLine(headers)];
  for (let i = 0; i < rowCount; i += 1) {
    const ratings = rowLabels.map((_, j) => String(1 + ((i + j) % 5)));
    const outs = rowLabels.map((_, j) => outside[(i + j) % outside.length]);
    const cells = [
      `2026-12-16 20:${String(i % 60).padStart(2, "0")}:00`,
      `R-${String(i + 1).padStart(3, "0")}`,
      ...ratings,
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

/** Deep-clones the fixture and blanks one row's outside answers (to test no-data cells). */
function blankOutside(survey: SurveyData, id: string): SurveyData {
  const clone = structuredClone(survey);
  const row = clone.rows.find((entry) => entry.id === id);
  if (!row) throw new Error(`missing fixture row ${id}`);
  row.orderedOutside = {
    n: 0,
    counts: { swiggy: 0, another_app: 0, local_shop: 0, didnt_order: 0 },
  };
  return clone;
}

describe("survey row labels", () => {
  it("parses individual meal rows like 'Mon dinner: <dish>'", () => {
    expect(parseSurveyRowLabel("Mon dinner: Aloo Gobhi + Roti")).toEqual({
      id: "mon-dinner",
      label: "Mon dinner: Aloo Gobhi + Roti",
      day: "Mon",
      slot: "dinner",
      dish: "Aloo Gobhi + Roti",
    });
    expect(parseSurveyRowLabel("Tuesday Dinner - Lauki Kofta + Roti")).toMatchObject({
      id: "tue-dinner",
      day: "Tue",
      slot: "dinner",
      dish: "Lauki Kofta + Roti",
    });
    expect(parseSurveyRowLabel("Wed lunch: Rajma Chawal")).toMatchObject({
      id: "wed-lunch",
      day: "Wed",
      slot: "lunch",
      dish: "Rajma Chawal",
    });
    expect(parseSurveyRowLabel("Thu evening snacks: Samosa")).toMatchObject({
      id: "thu-snacks",
      day: "Thu",
      slot: "snacks",
      dish: "Samosa",
    });
    expect(parseSurveyRowLabel("Sunday night meal: Paneer Tikka")).toMatchObject({
      id: "sun-dinner",
      day: "Sun",
      slot: "dinner",
      dish: "Paneer Tikka",
    });
    expect(parseSurveyRowLabel("Fri dinner")).toEqual({
      id: "fri-dinner",
      label: "Fri dinner",
      day: "Fri",
      slot: "dinner",
      dish: null,
    });
    expect(parseSurveyRowLabel("mon DINNER: X")?.id).toBe("mon-dinner");
  });

  it("parses legacy slot-only rows (day and dish are null) and rejects unknown labels", () => {
    expect(parseSurveyRowLabel("Dinner")).toEqual({
      id: "slot-dinner",
      label: "Dinner",
      day: null,
      slot: "dinner",
      dish: null,
    });
    expect(parseSurveyRowLabel("DINNER (8 pm)")).toMatchObject({ id: "slot-dinner", day: null });
    expect(parseSurveyRowLabel("Evening Snacks")).toMatchObject({ id: "slot-snacks", slot: "snacks" });
    expect(parseSurveyRowLabel("Supper")).toMatchObject({ id: "slot-dinner", slot: "dinner" });
    expect(parseSurveyRowLabel("Lunch break")).toMatchObject({ id: "slot-lunch", slot: "lunch" });
    expect(parseSurveyRowLabel("Hostel block")).toBeNull();
    expect(parseSurveyRowLabel("Midnight")).toBeNull();
    expect(parseSurveyRowLabel("Mon midnight: Maggi")).toBeNull();
    expect(parseSurveyRowLabel("Mon: Paneer")).toBeNull();
    expect(parseSurveyRowLabel("   ")).toBeNull();
  });
});

describe("survey header mapping", () => {
  it("maps the reshaped fixture: 7 paired dinner rows, skip action, optional quote", () => {
    const csv = fs.readFileSync(EXAMPLE_CSV, "utf8");
    const { headers } = parseCsv(csv);
    expect(headers).toHaveLength(18);
    const mapping = mapSurveyHeaders(headers);
    expect(mapping.rows).toHaveLength(7);
    expect(mapping.rows.map((entry) => entry.row.id)).toEqual([
      "mon-dinner",
      "tue-dinner",
      "wed-dinner",
      "thu-dinner",
      "fri-dinner",
      "sat-dinner",
      "sun-dinner",
    ]);
    expect(mapping.rows.map((entry) => entry.row.label)).toEqual(DAY_ROWS);
    expect(mapping.rows.map((entry) => entry.row.day)).toEqual([
      "Mon",
      "Tue",
      "Wed",
      "Thu",
      "Fri",
      "Sat",
      "Sun",
    ]);
    expect(mapping.rows.map((entry) => entry.row.dish)).toEqual([
      "Aloo Gobhi + Roti",
      "Lauki Kofta + Roti",
      "Egg Curry + Rice",
      "Chicken Curry + Rice",
      "Fish Curry + Rice",
      "Veg Hakka Noodles",
      "Paneer Tikka + Roti",
    ]);
    expect(mapping.rows.map((entry) => entry.ratingColumn)).toEqual([2, 3, 4, 5, 6, 7, 8]);
    expect(mapping.rows.map((entry) => entry.outsideColumn)).toEqual([9, 10, 11, 12, 13, 14, 15]);
    expect(mapping.skipActionColumn).toBe(16);
    expect(mapping.quoteColumn).toBe(17);
    expect(mapping.ignoredColumns.map((column) => column.header)).toEqual([
      "Timestamp",
      "Roll number",
    ]);
  });

  it("matches reordered, reworded and lower-case headers by pattern, pairing each row across grids", () => {
    const headers = [
      "email address",
      "what do you do on nights you skip the mess?",
      "where do you order from on skipped nights? [Tue dinner: Lauki Kofta + Roti]",
      "rate each meal [Mon dinner: Aloo Gobhi + Roti]",
      "where do you order from on skipped nights? [Mon dinner: Aloo Gobhi + Roti]",
      "rate each meal [Tue dinner: Lauki Kofta + Roti]",
      "rate each meal [Wed dinner: Egg Curry + Rice]",
      "where do you order from on skipped nights? [Wed dinner: Egg Curry + Rice]",
      "rate each meal [Thu dinner: Chicken Curry + Rice]",
      "where do you order from on skipped nights? [Thu dinner: Chicken Curry + Rice]",
      "rate each meal [Fri dinner: Fish Curry + Rice]",
      "where do you order from on skipped nights? [Fri dinner: Fish Curry + Rice]",
      "rate each meal [Sat dinner: Veg Hakka Noodles]",
      "where do you order from on skipped nights? [Sat dinner: Veg Hakka Noodles]",
      "rate each meal [Sun dinner: Paneer Tikka + Roti]",
      "where do you order from on skipped nights? [Sun dinner: Paneer Tikka + Roti]",
      "any comments?",
    ];
    const mapping = mapSurveyHeaders(headers);
    expect(mapping.rows.map((entry) => entry.row.id)).toEqual([
      "tue-dinner",
      "mon-dinner",
      "wed-dinner",
      "thu-dinner",
      "fri-dinner",
      "sat-dinner",
      "sun-dinner",
    ]);
    const byId = Object.fromEntries(mapping.rows.map((entry) => [entry.row.id, entry]));
    expect(byId["mon-dinner"].ratingColumn).toBe(3);
    expect(byId["mon-dinner"].outsideColumn).toBe(4);
    expect(byId["tue-dinner"].ratingColumn).toBe(5);
    expect(byId["tue-dinner"].outsideColumn).toBe(2);
    expect(byId["sun-dinner"].ratingColumn).toBe(14);
    expect(byId["sun-dinner"].outsideColumn).toBe(15);
    expect(mapping.skipActionColumn).toBe(1);
    expect(mapping.quoteColumn).toBe(16);
    expect(mapping.ignoredColumns).toEqual([{ index: 0, header: "email address" }]);
  });

  it("maps legacy slot-only headers (Breakfast..Dinner) as day: null rows", () => {
    const headers = makeHeaders(["Breakfast", "Lunch", "Snacks", "Dinner"]);
    const mapping = mapSurveyHeaders(headers);
    expect(mapping.rows).toHaveLength(4);
    expect(mapping.rows.every((entry) => entry.row.day === null && entry.row.dish === null)).toBe(
      true,
    );
    expect(mapping.rows.map((entry) => entry.row.id)).toEqual([
      "slot-breakfast",
      "slot-lunch",
      "slot-snacks",
      "slot-dinner",
    ]);
  });

  it("lists every unmapped column and reports a missing paired grid row", () => {
    const headers = [
      "Timestamp",
      "Favourite colour",
      ...DAY_ROWS.filter((label) => !label.startsWith("Wed ")).map(
        (label) => `Rate each meal 1-5 [${label}]`,
      ),
      ...DAY_ROWS.map((label) => `Where did you order from on skipped nights? [${label}]`),
      "On nights you skipped the mess, what did you do?",
      "What is your favourite mess dish?",
    ];
    const inspection = inspectSurveyHeaders(headers);
    expect(inspection.mapping).toBeNull();
    expect(inspection.unmappedColumns.map((column) => column.header)).toEqual([
      "Favourite colour",
      "What is your favourite mess dish?",
    ]);
    const message = inspection.issues.join("\n");
    expect(message).toContain('Could not map column 2 "Favourite colour"');
    expect(message).toContain('Could not map column 17 "What is your favourite mess dish?"');
    expect(message).toContain('Rating grid is missing a row for "Wed dinner: Egg Curry + Rice"');
  });

  it("rejects duplicate grid rows, a second skip-action column and unknown row labels", () => {
    const dup = inspectSurveyHeaders([
      ...VALID_HEADERS,
      "Rate each meal 1-5 [Mon dinner: Aloo Gobhi + Roti]",
    ]);
    expect(dup.mapping).toBeNull();
    expect(dup.issues.join("\n")).toMatch(
      /column 19 .* duplicates the rating grid row "Mon dinner: Aloo Gobhi \+ Roti"/,
    );

    const dupOutside = inspectSurveyHeaders([
      ...VALID_HEADERS,
      "Where did you order from on skipped nights? [Tue dinner: Lauki Kofta + Roti]",
    ]);
    expect(dupOutside.mapping).toBeNull();
    expect(dupOutside.issues.join("\n")).toMatch(
      /column 19 .* duplicates the ordered-outside grid row "Tue dinner: Lauki Kofta \+ Roti"/,
    );

    const secondSkip = inspectSurveyHeaders([
      ...VALID_HEADERS,
      "On nights you skipped the mess, what did you do instead?",
    ]);
    expect(secondSkip.mapping).toBeNull();
    expect(secondSkip.issues.join("\n")).toMatch(/second "what did you do/i);

    const unknownRow = [
      ...VALID_HEADERS.slice(0, 2),
      "Rate each meal 1-5 [Midnight]",
      ...VALID_HEADERS.slice(2),
    ];
    const rowInspection = inspectSurveyHeaders(unknownRow);
    expect(rowInspection.mapping).toBeNull();
    expect(rowInspection.unmappedColumns[0].reason).toContain('row label "[Midnight]"');
    expect(rowInspection.unmappedColumns[0].reason).toContain("is not an individual meal");
  });

  it("rejects ambiguous stems and grid-shaped headers whose question matches neither grid", () => {
    const ambiguous = inspectSurveyHeaders([
      ...VALID_HEADERS.slice(0, 2),
      "Rate what you ordered outside [Mon dinner: Aloo Gobhi + Roti]",
      ...VALID_HEADERS.slice(2),
    ]);
    expect(ambiguous.mapping).toBeNull();
    expect(ambiguous.unmappedColumns[0].reason).toContain(
      "matches both a rating grid and an ordered-outside grid",
    );

    const neither = inspectSurveyHeaders([
      ...VALID_HEADERS.slice(0, 2),
      "How often do you visit the gym? [Mon dinner: Aloo Gobhi + Roti]",
      ...VALID_HEADERS.slice(2),
    ]);
    expect(neither.mapping).toBeNull();
    expect(neither.unmappedColumns[0].reason).toContain(
      "is neither a meal-rating grid nor an ordered-outside grid",
    );
  });

  it("throws SurveyImportError from mapSurveyHeaders when required questions are missing", () => {
    expect(() =>
      mapSurveyHeaders(["Timestamp", "Rate each meal 1-5 [Mon dinner: X]", "Random question"]),
    ).toThrowError(SurveyImportError);
  });
});

describe("survey CSV import (data/survey.example.csv fixture)", () => {
  it("aggregates the reshaped 10-respondent, 7-dinner fixture with correct n and counts", () => {
    const survey = loadFixture();
    expect(surveyDataSchema.safeParse(survey).success).toBe(true);
    expect(survey.version).toBe(2);
    expect(survey.source).toBe("sample");
    expect(survey.sourceFile).toBe("data/survey.example.csv");
    expect(survey.respondentCount).toBe(10);
    expect(survey.rows).toHaveLength(7);

    const expectedRows = [
      ["mon-dinner", "Mon", "Mon dinner: Aloo Gobhi + Roti", 2.1, { 1: 1, 2: 7, 3: 2, 4: 0, 5: 0 }],
      ["tue-dinner", "Tue", "Tue dinner: Lauki Kofta + Roti", 1.6, null],
      ["wed-dinner", "Wed", "Wed dinner: Egg Curry + Rice", 2.4, null],
      ["thu-dinner", "Thu", "Thu dinner: Chicken Curry + Rice", 4.2, null],
      ["fri-dinner", "Fri", "Fri dinner: Fish Curry + Rice", 3.3, null],
      ["sat-dinner", "Sat", "Sat dinner: Veg Hakka Noodles", 4.5, null],
      ["sun-dinner", "Sun", "Sun dinner: Paneer Tikka + Roti", 3.8, null],
    ] as const;
    expectedRows.forEach(([id, day, label, average, counts], index) => {
      const row = survey.rows[index];
      expect(row).toMatchObject({ id, day, slot: "dinner", label, dish: label.split(": ")[1] });
      expect(row.ratings.average).toBe(average);
      expect(row.ratings.n).toBe(10);
      if (counts) expect(row.ratings.counts).toEqual(counts);
    });

    const expectedOutside = [
      { swiggy: 5, another_app: 1, local_shop: 1, didnt_order: 2 },
      { swiggy: 4, another_app: 2, local_shop: 1, didnt_order: 2 },
      { swiggy: 3, another_app: 1, local_shop: 2, didnt_order: 3 },
      { swiggy: 2, another_app: 1, local_shop: 1, didnt_order: 5 },
      { swiggy: 2, another_app: 1, local_shop: 2, didnt_order: 4 },
      { swiggy: 1, another_app: 0, local_shop: 2, didnt_order: 6 },
      { swiggy: 1, another_app: 1, local_shop: 1, didnt_order: 6 },
    ];
    expectedOutside.forEach((counts, index) => {
      expect(survey.rows[index].orderedOutside).toEqual({ n: 9, counts });
    });

    expect(survey.ratings.overall).toEqual({ average: 3.13, n: 70 });
    expect(survey.orderedOutside.overall).toEqual({
      n: 63,
      counts: { swiggy: 18, another_app: 7, local_shop: 10, didnt_order: 28 },
    });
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
    expect(survey.quotes[1]).toContain("Lauki or aloo gobhi");
  });

  it("normalises answer wording variants and ignores blank optional cells", () => {
    const headers = [
      "Timestamp",
      "Rate each meal [Mon dinner: Aloo Gobhi + Roti]",
      "Rate each meal [Tue dinner: Lauki Kofta + Roti]",
      "Where did you order from? [Mon dinner: Aloo Gobhi + Roti]",
      "Where did you order from? [Tue dinner: Lauki Kofta + Roti]",
      "On nights you skipped the mess, what did you do?",
      "Optional quote",
    ];
    const csv = [
      csvLine(headers),
      '2026-12-16,4 - liked it,3/5,Zomato,Local shop,Ordered on another app,',
      "2026-12-16,5 stars,,Swiggy,Didn’t order,Ordered on Swiggy,  ",
      '2026-12-16,2,2,No,Vendor,,"  A real quote  "',
    ].join("\n");
    const survey = importSurveyCsv(csv, {
      source: "imported",
      sourceFile: "inline.csv",
      importedAt: "2026-12-17T00:00:00.000Z",
    });
    expect(survey.source).toBe("imported");
    expect(survey.respondentCount).toBe(3);
    expect(survey.rows).toHaveLength(2);
    expect(survey.rows[0].ratings).toMatchObject({
      average: 3.67,
      n: 3,
      counts: { 1: 0, 2: 1, 3: 0, 4: 1, 5: 1 },
    });
    expect(survey.rows[1].ratings).toMatchObject({
      average: 2.5,
      n: 2,
      counts: { 1: 0, 2: 1, 3: 1, 4: 0, 5: 0 },
    });
    expect(survey.rows[0].orderedOutside).toEqual({
      n: 3,
      counts: { swiggy: 1, another_app: 1, local_shop: 0, didnt_order: 1 },
    });
    expect(survey.rows[1].orderedOutside).toEqual({
      n: 3,
      counts: { swiggy: 0, another_app: 0, local_shop: 2, didnt_order: 1 },
    });
    expect(survey.skipAction).toEqual({
      n: 2,
      counts: {
        ordered_swiggy: 1,
        ordered_another_app: 1,
        ate_local: 0,
        room_or_snacks: 0,
        skipped_meal: 0,
      },
    });
    expect(survey.quotes).toEqual(["A real quote"]);
    expect(survey.ratings.overall).toEqual({ average: 3.2, n: 5 });
  });

  it("imports slot-only legacy rows with day: null and dish: null", () => {
    const survey = importSurveyCsv(buildGridCsv(["Breakfast", "Lunch", "Snacks", "Dinner"], 10), {
      source: "imported",
      sourceFile: "slot-only.csv",
      importedAt: "2026-12-18T00:00:00.000Z",
    });
    expect(survey.rows.map((row) => row.id)).toEqual([
      "slot-breakfast",
      "slot-lunch",
      "slot-snacks",
      "slot-dinner",
    ]);
    expect(survey.rows.every((row) => row.day === null && row.dish === null)).toBe(true);
    expect(survey.rows[3].label).toBe("Dinner");
  });

  it("rejects bad cells with row, column and value details (no partial import)", () => {
    const row = [
      "2026-12-16 20:00:00",
      "S-001",
      "6", // invalid rating in column 3
      "3",
      "3",
      "3",
      "3",
      "3",
      "3",
      "Random place", // invalid outside answer in column 10
      "Dominos website", // invalid outside answer in column 11
      "Swiggy",
      "Swiggy",
      "Swiggy",
      "Swiggy",
      "Swiggy",
      "Went home", // invalid skip action in column 17
      "",
    ];
    const csv = [
      csvLine(VALID_HEADERS),
      csvLine([
        "2026-12-16 20:00:00",
        "S-000",
        "3",
        "3",
        "3",
        "3",
        "3",
        "3",
        "3",
        "Swiggy",
        "Swiggy",
        "Swiggy",
        "Swiggy",
        "Swiggy",
        "Swiggy",
        "Swiggy",
        "Ordered on Swiggy",
        "ok",
      ]),
      csvLine(row),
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
    expect(message).toContain(
      'Row 3, column 3 "Rate each meal 1-5 [Mon dinner: Aloo Gobhi + Roti]": expected a whole rating from 1 to 5, got "6".',
    );
    expect(message).toContain(
      'Row 3, column 10 "Where did you order from on skipped nights? [Mon dinner: Aloo Gobhi + Roti]": expected Swiggy, Another app, Local shop or Didn\'t order, got "Random place".',
    );
    expect(message).toContain(
      'Row 3, column 11 "Where did you order from on skipped nights? [Tue dinner: Lauki Kofta + Roti]": expected Swiggy, Another app, Local shop or Didn\'t order, got "Dominos website".',
    );
    expect(message).toContain(
      'Row 3, column 17 "On nights you skipped the mess, what did you do?": expected one of',
    );
    expect(message).toContain('got "Went home".');
  });

  it("rejects an empty CSV, a header-only CSV, malformed quotes and rows with no ratings", () => {
    expect(() => importSurveyCsv("", { source: "imported", sourceFile: "empty.csv" })).toThrowError(
      /empty/i,
    );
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

    const blankRatings = [
      csvLine(VALID_HEADERS),
      csvLine([
        "2026-12-16",
        "S-001",
        "",
        "",
        "",
        "",
        "",
        "",
        "",
        "Swiggy",
        "Swiggy",
        "Swiggy",
        "Swiggy",
        "Swiggy",
        "Swiggy",
        "Swiggy",
        "Ordered on Swiggy",
        "no ratings here",
      ]),
    ].join("\n");
    expect(() =>
      importSurveyCsv(blankRatings, { source: "imported", sourceFile: "blank-ratings.csv" }),
    ).toThrowError(/No rating answers were found/i);
  });

  it("accepts real-sized imports (n >= 30) and marks them imported", () => {
    const survey = importSurveyCsv(buildGridCsv(DAY_ROWS, 32), {
      source: "imported",
      sourceFile: "google-forms-export.csv",
      importedAt: "2026-12-20T12:00:00.000Z",
    });
    expect(survey.source).toBe("imported");
    expect(survey.respondentCount).toBe(32);
    expect(survey.skipAction.n).toBe(32);
    expect(survey.rows.every((row) => row.ratings.n === 32 && row.orderedOutside.n === 32)).toBe(
      true,
    );
    expect(survey.ratings.overall.n).toBe(224);
    expect(survey.quotes).toEqual(["A quote with a comma, kept intact"]);
    expect(isDirectional(32)).toBe(false);
    expect(survey.skipAction.counts.ordered_swiggy).toBe(7);
    // 7 of 32 answered "Ordered on Swiggy".
    expect(percentOf(7, 32)).toBe(22);
  });
});

describe("dashboard model", () => {
  const survey = loadFixture();

  /* ---------- Heatmap provenance ---------- */

  it("heatmap: fixture uses measured per-day dinner rows directly (no day index) and marks other cells no-data", () => {
    const heatmap = buildHeatmap(survey);
    expect(heatmap.days).toHaveLength(7);
    expect(heatmap.slots).toEqual(SLOT_ROWS);
    expect(heatmap.cells).toHaveLength(7);
    expect(heatmap.cells.every((row) => row.length === 4)).toBe(true);

    const meanIndex = heatmap.days.reduce((total, day) => total + DAY_DEMAND_INDEX[day], 0) / 7;
    expect(meanIndex).toBeCloseTo(1, 2);
    expect(heatmap.counts).toEqual({ measured: 7, assumedShape: 0, noData: 21 });
    expect(heatmap.maxPercent).toBe(56);
    expect(heatmap.minPercent).toBe(11);
    expect(heatmap.hasData).toBe(true);

    const expectedDinner = [56, 44, 33, 22, 22, 11, 11];
    heatmap.cells.forEach((row, dayIndex) => {
      const day = heatmap.days[dayIndex];
      row.forEach((cell, slotIndex) => {
        const slot = SLOT_ROWS[slotIndex];
        if (slot === "dinner") {
          const sourceRow = survey.rows[dayIndex];
          expect(cell).toMatchObject({
            day,
            slot,
            provenance: "measured",
            percent: expectedDinner[dayIndex],
            surveyPercent: expectedDinner[dayIndex],
            n: 9,
            swiggyCount: sourceRow.orderedOutside.counts.swiggy,
            directional: true,
            rowId: sourceRow.id,
            rowLabel: sourceRow.label,
            dayIndexApplied: null,
          });
          // Measured values are never multiplied by the day index.
          expect(cell.percent).toBe(percentOf(cell.swiggyCount, cell.n));
          expect(cell.percent).not.toBe(
            Math.round((cell.swiggyCount / cell.n) * 100 * DAY_DEMAND_INDEX[day]),
          );
        } else {
          expect(cell).toMatchObject({
            day,
            slot,
            provenance: "no-data",
            percent: null,
            surveyPercent: null,
            n: 0,
            swiggyCount: 0,
            directional: false,
            rowId: null,
            rowLabel: null,
            dayIndexApplied: null,
          });
        }
      });
    });
    // Mon dinner: 5/9 = 55.6% → 56, NOT 56% × the Mon day index.
    expect(heatmap.cells[0][3].percent).toBe(56);
    expect(Math.round((5 / 9) * 100 * DAY_DEMAND_INDEX.Mon)).toBe(46);
    expect(heatmap.cells[0][3].percent).not.toBe(
      Math.round((5 / 9) * 100 * DAY_DEMAND_INDEX.Mon),
    );
  });

  it("heatmap: a per-day row with zero answers is no-data (never assumed, never 0%)", () => {
    const empty = blankOutside(survey, "fri-dinner");
    const heatmap = buildHeatmap(empty);
    expect(heatmap.counts).toEqual({ measured: 6, assumedShape: 0, noData: 22 });
    const friday = heatmap.cells[4];
    expect(
      friday.every(
        (cell) =>
          cell.provenance === "no-data" && cell.percent === null && cell.n === 0,
      ),
    ).toBe(true);
    expect(heatmap.cells[0][3].percent).toBe(56);
    expect(heatmap.maxPercent).toBe(56);
  });

  it("heatmap: legacy slot-only rows fill every cell as assumed shape using survey share × day index", () => {
    const legacy = importSurveyCsv(buildGridCsv(["Breakfast", "Lunch", "Snacks", "Dinner"], 10), {
      source: "imported",
      sourceFile: "slot-only.csv",
      importedAt: "2026-12-18T00:00:00.000Z",
    });
    const heatmap = buildHeatmap(legacy);
    expect(heatmap.counts).toEqual({ measured: 0, assumedShape: 28, noData: 0 });
    for (const row of heatmap.cells) {
      for (const cell of row) {
        const dayIndex = DAY_DEMAND_INDEX[cell.day];
        expect(cell.provenance).toBe("assumed-shape");
        expect(cell.dayIndexApplied).toBeCloseTo(dayIndex, 6);
        expect(cell.rowId).toBe(`slot-${cell.slot}`);
        expect(cell.directional).toBe(true);
        const sourceRow = legacy.rows.find((entry) => entry.id === `slot-${cell.slot}`)!;
        const share = (sourceRow.orderedOutside.counts.swiggy / sourceRow.orderedOutside.n) * 100;
        expect(cell.surveyPercent).toBe(percentOf(sourceRow.orderedOutside.counts.swiggy, sourceRow.orderedOutside.n));
        expect(cell.percent).toBe(Math.round(share * dayIndex));
        expect(cell.n).toBe(sourceRow.orderedOutside.n);
      }
    }
    // Dinner row: 3 of 10 chose Swiggy (30%); Saturday = 30 × 1.225 (mean 1.0) = 37.
    expect(heatmap.cells[5][3]).toMatchObject({
      day: "Sat",
      slot: "dinner",
      provenance: "assumed-shape",
      surveyPercent: 30,
      percent: 37,
      n: 10,
      rowId: "slot-dinner",
      rowLabel: "Dinner",
      directional: true,
    });
    expect(heatmap.cells[0][3].percent).toBe(Math.round(30 * DAY_DEMAND_INDEX.Mon));
    expect(heatmap.maxPercent).toBe(Math.round(30 * DAY_DEMAND_INDEX.Sat));
  });

  it("heatmap: applies the day index only to days whose day-level row is missing", () => {
    // Only Mon–Wed dinner rows exist; Thu–Sun dinner fall back to the pooled Mon–Wed share.
    const partial = importSurveyCsv(
      buildGridCsv(
        [
          "Mon dinner: Aloo Gobhi + Roti",
          "Tue dinner: Lauki Kofta + Roti",
          "Wed dinner: Egg Curry + Rice",
        ],
        10,
      ),
      { source: "imported", sourceFile: "partial.csv", importedAt: "2026-12-18T00:00:00.000Z" },
    );
    const heatmap = buildHeatmap(partial);
    expect(heatmap.counts).toEqual({ measured: 3, assumedShape: 4, noData: 21 });

    // Mon–Wed dinner: measured directly (3/10 = 30%, 2/10 = 20%, 2/10 = 20%).
    expect(heatmap.cells[0][3]).toMatchObject({
      provenance: "measured",
      percent: 30,
      surveyPercent: 30,
      n: 10,
      rowId: "mon-dinner",
      dayIndexApplied: null,
      directional: true,
    });
    expect(heatmap.cells[1][3]).toMatchObject({ provenance: "measured", percent: 20, rowId: "tue-dinner" });
    expect(heatmap.cells[2][3]).toMatchObject({ provenance: "measured", percent: 20, rowId: "wed-dinner" });

    // Pooled Mon–Wed outside answers: swiggy 3 + 2 + 2 = 7 of 30 → 23% (n = 30 → not Directional).
    const pooledShare = (7 / 30) * 100;
    const missingDays = [
      ["Thu", 3, DAY_DEMAND_INDEX.Thu],
      ["Fri", 4, DAY_DEMAND_INDEX.Fri],
      ["Sat", 5, DAY_DEMAND_INDEX.Sat],
      ["Sun", 6, DAY_DEMAND_INDEX.Sun],
    ] as const;
    for (const [day, dayIndex, rawIndex] of missingDays) {
      const cell = heatmap.cells[dayIndex][3];
      expect(cell).toMatchObject({
        day,
        slot: "dinner",
        provenance: "assumed-shape",
        percent: Math.round(pooledShare * rawIndex),
        surveyPercent: 23,
        n: 30,
        swiggyCount: 7,
        directional: false,
        rowId: null,
        rowLabel: null,
      });
      expect(cell.dayIndexApplied).toBe(rawIndex);
    }
    // Other slots have no rows at all: No data.
    expect(heatmap.cells[0][0]).toMatchObject({ provenance: "no-data", percent: null, n: 0 });
  });

  it("heatmap: a survey with no answers anywhere hasData=false and all cells no-data", () => {
    const empty = structuredClone(survey);
    for (const row of empty.rows) {
      row.orderedOutside = {
        n: 0,
        counts: { swiggy: 0, another_app: 0, local_shop: 0, didnt_order: 0 },
      };
    }
    const heatmap = buildHeatmap(empty);
    expect(heatmap.hasData).toBe(false);
    expect(heatmap.maxPercent).toBe(0);
    expect(heatmap.minPercent).toBe(0);
    expect(heatmap.counts).toEqual({ measured: 0, assumedShape: 0, noData: 28 });
    expect(heatmap.cells.flat().every((cell) => cell.provenance === "no-data")).toBe(true);
  });

  /* ---------- Impact calculator + break-even ---------- */

  it("impact: default assumptions produce baseline 6,720, incremental 543 and a labelled break-even readout", () => {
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
    expect(model.anywayRatePercent).toBe(30);
    expect(model.incrementalOrdersPerWeek).toBeCloseTo(543.312, 6);
    expect(model.breakEvenAnywayPercent).toBe(100);
    expect(model.anywayHeadroomPts).toBe(70);
    expect(model.ordersLostPerAnywayPoint).toBeCloseTo(7.7616, 6);
    // Break-even is consistent with the linear model: at the break-even rate incremental = 0.
    expect(model.drivenOrdersPerWeek * (1 - model.breakEvenAnywayPercent! / 100)).toBeCloseTo(0, 9);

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

  it("impact: break-even follows the incrementality assumption and sensitivity scales with the funnel", () => {
    const base = computeImpact(survey, DEFAULT_IMPACT_INPUTS);

    const allIncremental = computeImpact(survey, { ...DEFAULT_IMPACT_INPUTS, incrementality: 100 });
    expect(allIncremental.anywayRatePercent).toBe(0);
    expect(allIncremental.breakEvenAnywayPercent).toBe(100);
    expect(allIncremental.anywayHeadroomPts).toBe(100);
    expect(allIncremental.incrementalOrdersPerWeek).toBeCloseTo(
      allIncremental.drivenOrdersPerWeek,
      6,
    );

    const mostlyAnyway = computeImpact(survey, { ...DEFAULT_IMPACT_INPUTS, incrementality: 10 });
    expect(mostlyAnyway.anywayRatePercent).toBe(90);
    expect(mostlyAnyway.breakEvenAnywayPercent).toBe(100);
    expect(mostlyAnyway.anywayHeadroomPts).toBe(10);
    expect(mostlyAnyway.incrementalOrdersPerWeek).toBeCloseTo(
      mostlyAnyway.drivenOrdersPerWeek * 0.1,
      6,
    );

    // Moving an upstream slider raises the per-point sensitivity but not the linear break-even.
    const moreOpened = computeImpact(survey, { ...DEFAULT_IMPACT_INPUTS, openRate: 80 });
    expect(moreOpened.drivenOrdersPerWeek).toBeGreaterThan(base.drivenOrdersPerWeek);
    expect(moreOpened.breakEvenAnywayPercent).toBe(100);
    expect(moreOpened.ordersLostPerAnywayPoint).toBeCloseTo(moreOpened.drivenOrdersPerWeek / 100, 8);
    expect(base.incrementalOrdersPerWeek).toBeCloseTo(
      base.drivenOrdersPerWeek * (1 - base.anywayRatePercent / 100),
      8,
    );

    const moreStaging = computeImpact(survey, { ...DEFAULT_IMPACT_INPUTS, stageRate: 80 });
    expect(moreStaging.incrementalOrdersPerWeek).toBeGreaterThan(base.incrementalOrdersPerWeek);
    expect(moreStaging.baseline.ordersPerWeek).toBe(base.baseline.ordersPerWeek);
  });

  it("impact: zero funnel has no break-even rate; zero or missing survey baseline is handled", () => {
    const zero = computeImpact(survey, { ...DEFAULT_IMPACT_INPUTS, students: 0 });
    expect(zero.messMealsPerWeek).toBe(0);
    expect(zero.highRiskMealsPerWeek).toBe(0);
    expect(zero.drivenOrdersPerWeek).toBe(0);
    expect(zero.incrementalOrdersPerWeek).toBe(0);
    expect(zero.breakEvenAnywayPercent).toBeNull();
    expect(zero.anywayHeadroomPts).toBeNull();
    expect(zero.ordersLostPerAnywayPoint).toBe(0);
    expect(zero.baseline.ordersPerWeek).toBe(0);
    expect(zero.totalOrdersPerWeek).toBe(0);
    expect(zero.liftPercent).toBeNull();

    const noAnswers = structuredClone(survey);
    noAnswers.skipAction = {
      n: 0,
      counts: {
        ordered_swiggy: 0,
        ordered_another_app: 0,
        ate_local: 0,
        room_or_snacks: 0,
        skipped_meal: 0,
      },
    };
    const missingBaseline = computeImpact(noAnswers, DEFAULT_IMPACT_INPUTS);
    expect(missingBaseline.baseline).toMatchObject({
      sharePercent: null,
      ordersPerWeek: null,
      n: 0,
      directional: true,
    });
    expect(missingBaseline.totalOrdersPerWeek).toBeNull();
    expect(missingBaseline.liftPercent).toBeNull();
    // The break-even readout depends on the funnel, not on the survey baseline.
    expect(missingBaseline.breakEvenAnywayPercent).toBe(100);
    expect(missingBaseline.incrementalOrdersPerWeek).toBeCloseTo(543.312, 6);

    const zeroBaselineSurvey = structuredClone(survey);
    zeroBaselineSurvey.skipAction = {
      n: 10,
      counts: {
        ordered_swiggy: 0,
        ordered_another_app: 4,
        ate_local: 3,
        room_or_snacks: 2,
        skipped_meal: 1,
      },
    };
    const zeroBaseline = computeImpact(zeroBaselineSurvey, DEFAULT_IMPACT_INPUTS);
    expect(zeroBaseline.baseline.sharePercent).toBe(0);
    expect(zeroBaseline.baseline.ordersPerWeek).toBe(0);
    expect(zeroBaseline.totalOrdersPerWeek).toBeCloseTo(543.312, 6);
    expect(zeroBaseline.liftPercent).toBeNull();

    // A survey baseline with n >= 30 drops the Directional flag.
    const big = importSurveyCsv(buildGridCsv(DAY_ROWS, 32), {
      source: "imported",
      sourceFile: "big.csv",
    });
    const bigImpact = computeImpact(big, DEFAULT_IMPACT_INPUTS);
    expect(bigImpact.baseline.n).toBe(32);
    expect(bigImpact.baseline.sharePercent).toBe(22);
    expect(bigImpact.baseline.directional).toBe(false);
    expect(bigImpact.breakEvenAnywayPercent).toBe(100);
  });

  /* ---------- Batching ---------- */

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

  /* ---------- Campus evidence + headline comparison ---------- */

  it("evidence: fixture baseline, actions, meal ranking and comparison headline", () => {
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
    expect(evidence.skipActionDistribution.map((row) => row.sharePercent)).toEqual([
      40, 20, 20, 10, 10,
    ]);
    expect(evidence.skipActionDistribution.every((row) => row.n === 10 && row.directional)).toBe(
      true,
    );

    expect(evidence.meals).toHaveLength(7);
    expect(evidence.meals.every((meal) => meal.day !== null && meal.slot === "dinner")).toBe(true);
    expect(evidence.meals[0]).toMatchObject({
      id: "mon-dinner",
      label: "Mon dinner: Aloo Gobhi + Roti",
      shortLabel: "Mon dinner · Aloo Gobhi + Roti",
      day: "Mon",
      slot: "dinner",
      dish: "Aloo Gobhi + Roti",
      rating: 2.1,
      ratingN: 10,
      ratingDirectional: true,
      swiggyShare: 56,
      swiggyCount: 5,
      outsideCount: 7,
      outsideShare: 78,
      outsideN: 9,
      outsideDirectional: true,
    });

    expect(evidence.lowestRatedMeal).toMatchObject({
      id: "tue-dinner",
      day: "Tue",
      rating: 1.6,
      ratingN: 10,
    });
    expect(evidence.highestRatedMeal).toMatchObject({
      id: "sat-dinner",
      day: "Sat",
      rating: 4.5,
    });
    expect(evidence.topSwiggyMeal).toMatchObject({
      id: "mon-dinner",
      swiggyShare: 56,
      swiggyCount: 5,
      outsideN: 9,
      outsideDirectional: true,
    });
    expect(evidence.overallRating).toEqual({ average: 3.13, n: 70 });
    expect(evidence.quotes).toHaveLength(8);

    const comparison = evidence.comparison;
    expect(comparison.available).toBe(true);
    expect(comparison.reason).toBeNull();
    expect(comparison.dayLevelMealCount).toBe(7);
    expect(comparison.slotOnlyRowCount).toBe(0);

    // 3 lowest-rated: Tue 1.60, Mon 2.10, Wed 2.40 — 20 of 27 pooled answers ordered outside (74%).
    expect(comparison.lowest).toMatchObject({
      role: "lowest",
      label: "3 lowest-rated meals",
      averageRating: 2.03,
      outsideCount: 20,
      n: 27,
      outsideShare: 74,
      swiggyShare: 44,
      directional: true,
    });
    expect(comparison.lowest!.meals.map((meal) => meal.id)).toEqual([
      "tue-dinner",
      "mon-dinner",
      "wed-dinner",
    ]);
    expect(comparison.lowest!.meals.map((meal) => meal.rating)).toEqual([1.6, 2.1, 2.4]);

    // 3 best-rated: Sat 4.50, Thu 4.20, Sun 3.80 — 10 of 27 pooled answers ordered outside (37%).
    expect(comparison.highest).toMatchObject({
      role: "highest",
      label: "3 best-rated meals",
      averageRating: 4.17,
      outsideCount: 10,
      n: 27,
      outsideShare: 37,
      swiggyShare: 15,
      directional: true,
    });
    expect(comparison.highest!.meals.map((meal) => meal.id)).toEqual([
      "sat-dinner",
      "thu-dinner",
      "sun-dinner",
    ]);
    expect(comparison.highest!.meals.map((meal) => meal.rating)).toEqual([4.5, 4.2, 3.8]);
  });

  it("evidence: n >= 30 clears Directional on rows and on both comparison groups", () => {
    const big = importSurveyCsv(buildGridCsv(DAY_ROWS, 32), {
      source: "imported",
      sourceFile: "big.csv",
    });
    const evidence = buildEvidence(big);
    expect(evidence.directional).toBe(false);
    expect(evidence.baseline.directional).toBe(false);
    expect(
      evidence.skipActionDistribution.every((row) => !row.directional && row.n === 32),
    ).toBe(true);
    expect(
      evidence.meals.every(
        (meal) =>
          !meal.ratingDirectional &&
          !meal.outsideDirectional &&
          meal.ratingN === 32 &&
          meal.outsideN === 32,
      ),
    ).toBe(true);
    expect(evidence.comparison.available).toBe(true);
    expect(evidence.comparison.lowest).toMatchObject({ n: 96, directional: false });
    expect(evidence.comparison.highest).toMatchObject({ n: 96, directional: false });
    expect(evidence.comparison.lowest!.meals).toHaveLength(3);
    expect(evidence.comparison.highest!.meals).toHaveLength(3);
  });

  it("evidence: slot-only surveys import but explicitly cannot compute the comparison", () => {
    const legacy = importSurveyCsv(buildGridCsv(["Breakfast", "Lunch", "Snacks", "Dinner"], 10), {
      source: "imported",
      sourceFile: "slot-only.csv",
    });
    const evidence = buildEvidence(legacy);
    expect(evidence.meals).toHaveLength(4);
    expect(evidence.meals.every((meal) => meal.day === null && meal.dish === null)).toBe(true);
    expect(evidence.meals.find((meal) => meal.slot === "dinner")?.shortLabel).toBe("Dinner");
    expect(evidence.comparison.available).toBe(false);
    expect(evidence.comparison.lowest).toBeNull();
    expect(evidence.comparison.highest).toBeNull();
    expect(evidence.comparison.dayLevelMealCount).toBe(0);
    expect(evidence.comparison.slotOnlyRowCount).toBe(4);
    expect(evidence.comparison.reason).toContain("slot-only");
    expect(evidence.comparison.reason).toContain("individual meals");
    expect(evidence.comparison.reason).toContain('"Mon dinner: <dish>"');
  });

  it("evidence: fewer than 6 rated individual meals also reports the comparison as unavailable", () => {
    const fiveRows = structuredClone(survey);
    fiveRows.rows = fiveRows.rows.slice(0, 5);
    const fiveEvidence = buildEvidence(fiveRows);
    expect(fiveEvidence.comparison.available).toBe(false);
    expect(fiveEvidence.comparison.dayLevelMealCount).toBe(5);
    expect(fiveEvidence.comparison.reason).toContain("at least 6 rated individual meals");
    expect(fiveEvidence.comparison.reason).toContain("found 5");

    // A day-level row with no ratings is not rankable.
    const unrated = structuredClone(survey);
    const target = unrated.rows.find((row) => row.id === "sun-dinner")!;
    target.ratings = {
      average: null,
      n: 0,
      counts: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 },
    };
    const sixRated = buildEvidence(unrated);
    expect(sixRated.comparison.available).toBe(true);
    expect(sixRated.lowestRatedMeal?.id).toBe("tue-dinner");
    expect(sixRated.highestRatedMeal?.id).toBe("sat-dinner");

    const twoUnrated = structuredClone(unrated);
    const wed = twoUnrated.rows.find((row) => row.id === "wed-dinner")!;
    wed.ratings = {
      average: null,
      n: 0,
      counts: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 },
    };
    const fiveRated = buildEvidence(twoUnrated);
    expect(fiveRated.comparison.available).toBe(false);
    expect(fiveRated.comparison.reason).toContain("found 5");
  });

  it("evidence: mixed slot-only and day rows still compare the individual meals", () => {
    const mixed = structuredClone(survey);
    mixed.rows = [
      ...mixed.rows,
      {
        id: "slot-dinner",
        label: "Dinner",
        day: null,
        slot: "dinner",
        dish: null,
        ratings: { average: 3, n: 4, counts: { 1: 0, 2: 1, 3: 2, 4: 1, 5: 0 } },
        orderedOutside: {
          n: 4,
          counts: { swiggy: 2, another_app: 1, local_shop: 0, didnt_order: 1 },
        },
      },
    ];
    const evidence = buildEvidence(mixed);
    expect(evidence.comparison.available).toBe(true);
    expect(evidence.comparison.dayLevelMealCount).toBe(7);
    expect(evidence.comparison.slotOnlyRowCount).toBe(1);
    expect(evidence.comparison.lowest?.meals.map((meal) => meal.id)).not.toContain("slot-dinner");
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
    const imported = importSurveyCsv(buildGridCsv(DAY_ROWS, 34), {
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

  it("rejects the old slot-only survey format (version 1) with a clear re-import message", () => {
    fs.writeFileSync(
      process.env.MESS_RESCUE_SURVEY_FILE!,
      JSON.stringify({
        version: 1,
        source: "imported",
        ratings: { byMeal: {} },
        orderedOutside: { byMeal: {} },
      }),
      "utf8",
    );
    const result = loadDashboardSurvey();
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.error).toContain("old slot-only survey format (version 1)");
    expect(result.detail).toContain("version 2");
    expect(result.detail).toContain("import-survey");
    expect(result.detail).toContain("Mon dinner: <dish>");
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
    const headers = [...VALID_HEADERS, "Favourite mess dish?", "Hostel block"];
    fs.writeFileSync(
      input,
      `${csvLine(headers)}\n${csvLine([
        "2026-12-16",
        "S-001",
        "3",
        "3",
        "3",
        "3",
        "3",
        "3",
        "3",
        "Swiggy",
        "Swiggy",
        "Swiggy",
        "Swiggy",
        "Swiggy",
        "Swiggy",
        "Swiggy",
        "Ordered on Swiggy",
        "Lauki",
        "Block A",
      ])}\n`,
      "utf8",
    );
    const result = spawnSync(
      `npx tsx scripts/import-survey.ts "${input}" --out "${out}"`,
      { cwd: ROOT, encoding: "utf8", shell: true, timeout: 60_000 },
    );
    expect(result.status).not.toBe(0);
    const output = `${result.stdout}\n${result.stderr}`;
    expect(output).toContain("Could not import");
    expect(output).toContain('Could not map column 19 "Favourite mess dish?"');
    expect(output).toContain('Could not map column 20 "Hostel block"');
    expect(fs.existsSync(out)).toBe(false);
  }, 60_000);

  it("writes v2 data for a valid CSV, prints the summary with n and comparison, and exits 0", () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "mess-rescue-cli-"));
    const input = path.join(dir, "real-export.csv");
    const out = path.join(dir, "survey.json");
    fs.writeFileSync(input, buildGridCsv(DAY_ROWS, 31), "utf8");
    const result = spawnSync(
      `npx tsx scripts/import-survey.ts "${input}" --out "${out}"`,
      { cwd: ROOT, encoding: "utf8", shell: true, timeout: 60_000 },
    );
    expect(result.status).toBe(0);
    expect(result.stdout).toContain("Imported 31 respondents");
    expect(result.stdout).toContain("(n=31)");
    expect(result.stdout).toContain("Mon dinner: Aloo Gobhi + Roti");
    expect(result.stdout).toContain("Lowest-rated vs best-rated individual meals");
    expect(result.stdout).toContain("3 lowest-rated meals");
    expect(fs.existsSync(out)).toBe(true);
    const written = surveyDataSchema.parse(JSON.parse(fs.readFileSync(out, "utf8")));
    expect(written.version).toBe(2);
    expect(written.source).toBe("imported");
    expect(written.respondentCount).toBe(31);
    expect(written.skipAction.n).toBe(31);
    expect(written.rows).toHaveLength(7);
  }, 60_000);

  it("exit code is non-zero for a slot-only CSV? No — it imports, and summary says comparison is unavailable", () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "mess-rescue-cli-"));
    const input = path.join(dir, "slot-only.csv");
    const out = path.join(dir, "survey.json");
    fs.writeFileSync(input, buildGridCsv(["Breakfast", "Lunch", "Snacks", "Dinner"], 12), "utf8");
    const result = spawnSync(
      `npx tsx scripts/import-survey.ts "${input}" --out "${out}"`,
      { cwd: ROOT, encoding: "utf8", shell: true, timeout: 60_000 },
    );
    expect(result.status).toBe(0);
    expect(result.stdout).toContain("Imported 12 respondents");
    expect(result.stdout).toContain("Not available:");
    const written = surveyDataSchema.parse(JSON.parse(fs.readFileSync(out, "utf8")));
    expect(written.rows.every((row) => row.day === null)).toBe(true);
  }, 60_000);
});

// Keep the threshold constant referenced so a change to it is caught by tests.
expect(DIRECTIONAL_THRESHOLD).toBe(30);
