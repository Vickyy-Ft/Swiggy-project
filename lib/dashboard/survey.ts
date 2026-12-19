import { parseCsv, CsvParseError, type ParsedCsv } from "@/lib/dashboard/csv";
import {
  surveyDataSchema,
  type OutsideCounts,
  type SkipActionCounts,
  type SurveyData,
} from "@/lib/dashboard/schema";
import { MEAL_ROWS, type MealRow } from "@/lib/dashboard/types";

/** Raised when a wide-format survey CSV cannot be mapped or parsed. Lists every problem found. */
export class SurveyImportError extends Error {
  readonly issues: string[];
  readonly unmappedColumns: { index: number; header: string; reason: string }[];

  constructor(
    issues: string[],
    unmappedColumns: { index: number; header: string; reason: string }[] = [],
  ) {
    super(issues.join("\n"));
    this.name = "SurveyImportError";
    this.issues = issues;
    this.unmappedColumns = unmappedColumns;
  }
}

export interface SurveyHeaderMapping {
  ratingColumns: Record<MealRow, number>;
  outsideColumns: Record<MealRow, number>;
  skipActionColumn: number;
  quoteColumn: number | null;
  ignoredColumns: { index: number; header: string }[];
}

/* ---------- Header matching (patterns, not exact text) ---------- */

const GRID_HEADER_RE = /^(.*?)\s*\[([^\]]+)\]\s*$/;

const RATING_STEM_RE =
  /\b(rate|rating|ratings|like|liked|likes|taste|tasty|stars?|favourite|favorite|enjoy|how good|how was)\b/i;
const OUTSIDE_STEM_RE =
  /\b(outside|ordered\s+(?:food|in|from|on)|ordering\s+(?:food|in|from|on)|order\s+(?:food\s+)?(?:in|from|on)|order(?:ed|ing)?\b.*\b(?:from|on|via|through|platform|app)\b|(?:where|what|which)\b.*\border(?:ed|ing)?\b)/i;

const SKIP_ACTION_RE =
  /\b(?:what\s+did\s+you\s+do|what\s+do\s+you\s+do|what\s+else\s+did\s+you\s+do|instead\s+of\s+(?:the\s+)?(?:mess|meal)|do\s+instead)\b|\b(?:skipped|skip|skipping)\b.*\b(?:mess|meal)\b/i;
const QUOTE_RE =
  /\b(quote|quotes|in your own words|anything else|anything to add|tell us more|comments?|feedback|additional|share (?:your|a) (?:experience|thoughts|story)|experience|suggestions?)\b/i;
const METADATA_RE =
  /^(timestamp|submitted at|date|email|email address|name|full name|your name|roll (?:number|no|num)|student id|respondent(?: id)?|entry id|phone(?: number)?|mobile(?: number)?|score)$/i;

/** Labels a Google Forms grid can use for its rows. */
const MEAL_LABEL_ALIASES: { label: string; meal: MealRow }[] = [
  { label: "breakfast", meal: "breakfast" },
  { label: "morning meal", meal: "breakfast" },
  { label: "lunch", meal: "lunch" },
  { label: "afternoon meal", meal: "lunch" },
  { label: "snacks", meal: "snacks" },
  { label: "snack", meal: "snacks" },
  { label: "evening snacks", meal: "snacks" },
  { label: "evening snack", meal: "snacks" },
  { label: "dinner", meal: "dinner" },
  { label: "supper", meal: "dinner" },
  { label: "night meal", meal: "dinner" },
];

export function mealRowFromLabel(label: string): MealRow | null {
  const clean = label
    .toLowerCase()
    .replace(/[^a-z]+/g, " ")
    .trim();
  if (!clean) return null;
  for (const alias of MEAL_LABEL_ALIASES) {
    if (clean === alias.label) return alias.meal;
  }
  for (const alias of MEAL_LABEL_ALIASES) {
    if (new RegExp(`\\b${alias.label}\\b`).test(clean)) return alias.meal;
  }
  return null;
}

function stripPunctuation(header: string): string {
  return header
    .replace(/\([^)]*\)/g, " ")
    .replace(/[?.!:;,\s]+/g, " ")
    .trim();
}

export function classifyGridStem(stem: string): "rating" | "outside" | "ambiguous" | null {
  const rating = RATING_STEM_RE.test(stem);
  const outside = OUTSIDE_STEM_RE.test(stem);
  if (rating && outside) return "ambiguous";
  if (outside) return "outside";
  if (rating) return "rating";
  return null;
}

export interface MappedSurveyHeaders {
  mapping: SurveyHeaderMapping;
  unmappedColumns: { index: number; header: string; reason: string }[];
}

/**
 * Inspect a wide-format header row. Returns the mapping and every column it
 * could not map (plus problems such as missing meals or duplicate columns).
 */
export function inspectSurveyHeaders(headers: string[]): {
  mapping: SurveyHeaderMapping | null;
  unmappedColumns: { index: number; header: string; reason: string }[];
  issues: string[];
} {
  const unmappedColumns: { index: number; header: string; reason: string }[] = [];
  const issues: string[] = [];
  const ratingColumns: Partial<Record<MealRow, number>> = {};
  const outsideColumns: Partial<Record<MealRow, number>> = {};
  const ignoredColumns: { index: number; header: string }[] = [];
  let skipActionColumn: number | null = null;
  let quoteColumn: number | null = null;

  headers.forEach((rawHeader, index) => {
    const header = rawHeader.trim();
    const columnLabel = `column ${index + 1}${header ? ` ("${header}")` : " (blank header)"}`;

    if (!header) {
      unmappedColumns.push({ index, header, reason: "empty header" });
      return;
    }

    const grid = GRID_HEADER_RE.exec(header);
    if (grid) {
      const [, stem, rowLabel] = grid;
      const meal = mealRowFromLabel(rowLabel);
      if (!meal) {
        unmappedColumns.push({
          index,
          header,
          reason: `row label "[${rowLabel.trim()}]" is not Breakfast, Lunch, Snacks or Dinner`,
        });
        return;
      }
      const kind = classifyGridStem(stem);
      if (!kind) {
        unmappedColumns.push({
          index,
          header,
          reason: `question "${stem.trim()}" is neither a meal-rating grid nor an ordered-outside grid`,
        });
        return;
      }
      if (kind === "ambiguous") {
        unmappedColumns.push({
          index,
          header,
          reason: `question "${stem.trim()}" matches both a rating grid and an ordered-outside grid`,
        });
        return;
      }
      const target = kind === "rating" ? ratingColumns : outsideColumns;
      const existing = target[meal];
      if (existing !== undefined) {
        issues.push(
          `${columnLabel} duplicates the ${kind === "rating" ? "rating" : "ordered-outside"} grid row [${meal}] already mapped from column ${existing + 1}.`,
        );
        return;
      }
      target[meal] = index;
      return;
    }

    const plain = stripPunctuation(header);
    if (METADATA_RE.test(plain)) {
      ignoredColumns.push({ index, header });
      return;
    }

    const isQuote = QUOTE_RE.test(header);
    const isSkipAction = SKIP_ACTION_RE.test(header);
    if (isQuote && isSkipAction) {
      unmappedColumns.push({
        index,
        header,
        reason: "matches both the skip-action question and a free-text quote column",
      });
      return;
    }
    if (isQuote) {
      if (quoteColumn !== null) {
        issues.push(
          `${columnLabel} looks like a second free-text quote column (first was column ${quoteColumn + 1}). Keep at most one optional quote column.`,
        );
        return;
      }
      quoteColumn = index;
      return;
    }
    if (isSkipAction) {
      if (skipActionColumn !== null) {
        issues.push(
          `${columnLabel} looks like a second "what did you do on nights you skipped the mess" column (first was column ${skipActionColumn + 1}).`,
        );
        return;
      }
      skipActionColumn = index;
      return;
    }

    unmappedColumns.push({
      index,
      header,
      reason: "doesn't match any expected pattern (rating grid, ordered-outside grid, skip-action question, optional quote, or known metadata like Timestamp)",
    });
  });

  for (const meal of MEAL_ROWS) {
    const title = meal[0].toUpperCase() + meal.slice(1);
    if (ratingColumns[meal] === undefined) {
      issues.push(
        `Rating grid is missing a row for ${meal} (expected a header like "Rate each meal [${title}]").`,
      );
    }
    if (outsideColumns[meal] === undefined) {
      issues.push(
        `Ordered-outside grid is missing a row for ${meal} (expected a header like "On nights you ordered outside the mess, where did you order from? [${title}]").`,
      );
    }
  }
  if (skipActionColumn === null) {
    issues.push(
      `Missing the multiple-choice question for skipped nights (expected a header like "On nights you skipped the mess, what did you do?").`,
    );
  }

  const unmappedIssues = unmappedColumns.map(
    (column) =>
      `Could not map column ${column.index + 1}${column.header ? ` "${column.header}"` : " (blank header)"}: ${column.reason}.`,
  );
  const allIssues = [...unmappedIssues, ...issues];

  if (allIssues.length > 0 || skipActionColumn === null) {
    return { mapping: null, unmappedColumns, issues: allIssues };
  }

  return {
    mapping: {
      ratingColumns: ratingColumns as Record<MealRow, number>,
      outsideColumns: outsideColumns as Record<MealRow, number>,
      skipActionColumn,
      quoteColumn,
      ignoredColumns,
    },
    unmappedColumns,
    issues,
  };
}

export function mapSurveyHeaders(headers: string[]): SurveyHeaderMapping {
  const result = inspectSurveyHeaders(headers);
  if (!result.mapping) {
    throw new SurveyImportError(result.issues, result.unmappedColumns);
  }
  return result.mapping;
}

/* ---------- Cell values ---------- */

type CellParse<T> = { ok: true; value: T | null } | { ok: false; message: string };

function parseRatingCell(raw: string): CellParse<1 | 2 | 3 | 4 | 5> {
  const value = raw.trim();
  if (!value) return { ok: true, value: null };
  const match = /^([1-5])(?=$|[\s\-–—:.)/])/.exec(value);
  if (!match) {
    return { ok: false, message: `expected a whole rating from 1 to 5, got "${value}"` };
  }
  return { ok: true, value: Number(match[1]) as 1 | 2 | 3 | 4 | 5 };
}

function parseOutsideCell(raw: string): CellParse<keyof OutsideCounts> {
  const value = raw.trim();
  if (!value) return { ok: true, value: null };
  const lower = value.toLowerCase().replace(/[’‘]/g, "'").replace(/\s+/g, " ");
  if (/\b(didn'?t|did not|do not|don'?t|not order(?:ed)?|no order|never|none|nope)\b/.test(lower) || /^no\b/.test(lower)) {
    return { ok: true, value: "didnt_order" };
  }
  if (/\bswiggy\b/.test(lower)) return { ok: true, value: "swiggy" };
  if (/\b(another|other)\s+(app|platform)\b|\b(zomato|uber\s*eats|uber|eats|blinkit|zepto|instamart)\b/.test(lower)) {
    return { ok: true, value: "another_app" };
  }
  if (/\b(local|shop|street|vendor|hawker|hotel|dhaba|canteen|outside)\b/.test(lower)) {
    return { ok: true, value: "local_shop" };
  }
  return {
    ok: false,
    message: `expected Swiggy, Another app, Local shop or Didn't order, got "${value}"`,
  };
}

function parseSkipActionCell(raw: string): CellParse<keyof SkipActionCounts> {
  const value = raw.trim();
  if (!value) return { ok: true, value: null };
  const lower = value.toLowerCase().replace(/[’‘]/g, "'").replace(/\s+/g, " ");
  if (/\b(another|other)\s+(app|platform)\b|\b(zomato|uber\s*eats|uber|other app|another app)\b/.test(lower)) {
    return { ok: true, value: "ordered_another_app" };
  }
  if (/\bswiggy\b/.test(lower)) return { ok: true, value: "ordered_swiggy" };
  if (
    /\b(skip(?:ped|ping)?\s+(?:the\s+)?(?:meal|dinner|lunch|breakfast|food)|didn'?t\s+eat|did not eat|no meal|slept|stayed hungry|skipped eating)\b/.test(
      lower,
    ) ||
    /^(skipped|skip|nothing)$/.test(lower)
  ) {
    return { ok: true, value: "skipped_meal" };
  }
  if (/\b(local|shop|street|vendor|hawker|hotel|dhaba|canteen|outside)\b/.test(lower)) {
    return { ok: true, value: "ate_local" };
  }
  if (/\b(maggi|snacks?|room|noodles|cook(?:ed|ing)?|instant|bread|biscuits?|chips|tea|coffee)\b/.test(lower)) {
    return { ok: true, value: "room_or_snacks" };
  }
  return {
    ok: false,
    message: `expected one of "Ordered on Swiggy", "Ordered on another app", "Ate at a local shop", "Maggi / snacks in room" or "Skipped the meal", got "${value}"`,
  };
}

function cleanQuote(raw: string): string | null {
  const text = raw.replace(/\s+/g, " ").trim();
  if (!text) return null;
  return text.length > 400 ? `${text.slice(0, 397).trimEnd()}…` : text;
}

/* ---------- Parsing + aggregation ---------- */

export interface SurveyImportOptions {
  source: "sample" | "imported";
  sourceFile: string;
  importedAt?: string;
}

const MAX_REPORTED_CELL_ISSUES = 25;

/**
 * Parse a wide-format Google Forms CSV (one row per respondent, one column
 * per question; grids as `Question [Row]` columns) into the aggregated
 * `SurveyData` consumed by `/swiggy`. Throws `SurveyImportError` listing every
 * unmapped column and cell problem; never partially imports.
 */
export function importSurveyCsv(csvText: string, options: SurveyImportOptions): SurveyData {
  let parsed: ParsedCsv;
  try {
    parsed = parseCsv(csvText);
  } catch (error) {
    if (error instanceof CsvParseError) throw new SurveyImportError([error.message]);
    throw error;
  }

  const inspected = inspectSurveyHeaders(parsed.headers);
  if (!inspected.mapping) {
    throw new SurveyImportError(inspected.issues, inspected.unmappedColumns);
  }
  const mapping = inspected.mapping;
  const issues: string[] = [];
  const respondents = parsed.rows.filter((row) =>
    row.cells.some((cell) => cell.trim() !== ""),
  );
  if (respondents.length === 0) {
    throw new SurveyImportError(["The CSV has a header row but no respondent rows."]);
  }

  const ratings: Record<MealRow, Record<1 | 2 | 3 | 4 | 5, number>> = {
    breakfast: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 },
    lunch: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 },
    snacks: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 },
    dinner: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 },
  };
  const outside: Record<MealRow, OutsideCounts> = {
    breakfast: { swiggy: 0, another_app: 0, local_shop: 0, didnt_order: 0 },
    lunch: { swiggy: 0, another_app: 0, local_shop: 0, didnt_order: 0 },
    snacks: { swiggy: 0, another_app: 0, local_shop: 0, didnt_order: 0 },
    dinner: { swiggy: 0, another_app: 0, local_shop: 0, didnt_order: 0 },
  };
  const skipAction: SkipActionCounts = {
    ordered_swiggy: 0,
    ordered_another_app: 0,
    ate_local: 0,
    room_or_snacks: 0,
    skipped_meal: 0,
  };
  const quotes: string[] = [];
  let respondentsWithAnyRating = 0;
  let ratingCells = 0;

  const cellIssue = (line: number, index: number, message: string) => {
    issues.push(
      `Row ${line}, column ${index + 1} "${parsed.headers[index]}": ${message}.`,
    );
  };

  for (const row of respondents) {
    let ratedAny = false;
    for (const meal of MEAL_ROWS) {
      const ratingIndex = mapping.ratingColumns[meal];
      const outcome = parseRatingCell(row.cells[ratingIndex] ?? "");
      if (!outcome.ok) {
        cellIssue(row.line, ratingIndex, outcome.message);
      } else if (outcome.value !== null) {
        ratings[meal][outcome.value] += 1;
        ratedAny = true;
        ratingCells += 1;
      }

      const outsideIndex = mapping.outsideColumns[meal];
      const outsideOutcome = parseOutsideCell(row.cells[outsideIndex] ?? "");
      if (!outsideOutcome.ok) {
        cellIssue(row.line, outsideIndex, outsideOutcome.message);
      } else if (outsideOutcome.value !== null) {
        outside[meal][outsideOutcome.value] += 1;
      }
    }
    if (ratedAny) respondentsWithAnyRating += 1;

    const skipOutcome = parseSkipActionCell(row.cells[mapping.skipActionColumn] ?? "");
    if (!skipOutcome.ok) {
      cellIssue(row.line, mapping.skipActionColumn, skipOutcome.message);
    } else if (skipOutcome.value !== null) {
      skipAction[skipOutcome.value] += 1;
    }

    if (mapping.quoteColumn !== null) {
      const quote = cleanQuote(row.cells[mapping.quoteColumn] ?? "");
      if (quote) quotes.push(quote);
    }
  }

  if (issues.length > 0) {
    const shown = issues.slice(0, MAX_REPORTED_CELL_ISSUES);
    if (issues.length > MAX_REPORTED_CELL_ISSUES) {
      shown.push(`… and ${issues.length - MAX_REPORTED_CELL_ISSUES} more cell problems.`);
    }
    throw new SurveyImportError(shown);
  }
  if (respondentsWithAnyRating === 0) {
    throw new SurveyImportError(["No rating answers were found in the CSV."]);
  }

  const mealRatings = {} as SurveyData["ratings"]["byMeal"];
  let ratingSum = 0;
  for (const meal of MEAL_ROWS) {
    const counts = ratings[meal];
    const n = counts[1] + counts[2] + counts[3] + counts[4] + counts[5];
    const sum = counts[1] + counts[2] * 2 + counts[3] * 3 + counts[4] * 4 + counts[5] * 5;
    ratingSum += sum;
    mealRatings[meal] = {
      average: n > 0 ? Math.round((sum / n) * 100) / 100 : null,
      n,
      counts,
    };
  }

  const outsideByMeal = {} as SurveyData["orderedOutside"]["byMeal"];
  const outsideOverall: OutsideCounts = { swiggy: 0, another_app: 0, local_shop: 0, didnt_order: 0 };
  let outsideN = 0;
  for (const meal of MEAL_ROWS) {
    const counts = outside[meal];
    const n = counts.swiggy + counts.another_app + counts.local_shop + counts.didnt_order;
    outsideByMeal[meal] = { n, counts };
    outsideOverall.swiggy += counts.swiggy;
    outsideOverall.another_app += counts.another_app;
    outsideOverall.local_shop += counts.local_shop;
    outsideOverall.didnt_order += counts.didnt_order;
    outsideN += n;
  }
  const skipActionN = Object.values(skipAction).reduce((total, count) => total + count, 0);

  const data: SurveyData = {
    version: 1,
    source: options.source,
    sourceFile: options.sourceFile,
    importedAt: options.importedAt ?? new Date().toISOString(),
    respondentCount: respondents.length,
    ratings: {
      byMeal: mealRatings,
      overall: {
        average: ratingCells > 0 ? Math.round((ratingSum / ratingCells) * 100) / 100 : null,
        n: ratingCells,
      },
    },
    orderedOutside: {
      byMeal: outsideByMeal,
      overall: { n: outsideN, counts: outsideOverall },
    },
    skipAction: { n: skipActionN, counts: skipAction },
    quotes,
  };

  const validated = surveyDataSchema.safeParse(data);
  if (!validated.success) {
    throw new SurveyImportError(
      validated.error.issues.map((issue) => `${issue.path.join(".") || "survey"}: ${issue.message}`),
    );
  }
  return validated.data;
}
