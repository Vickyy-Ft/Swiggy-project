import { parseCsv, CsvParseError, type ParsedCsv } from "@/lib/dashboard/csv";
import {
  surveyDataSchema,
  type OutsideCounts,
  type RatingCounts,
  type SkipActionCounts,
  type SurveyData,
  type SurveyMealRow,
} from "@/lib/dashboard/schema";
import type { Day } from "@/lib/types";
import type { SlotRow } from "@/lib/dashboard/types";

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

export interface SurveyRowMapping {
  row: SurveyRowLabel;
  ratingColumn: number;
  outsideColumn: number;
}

export interface SurveyHeaderMapping {
  /** Individual meal rows (or legacy slot-only rows), in first-appearance order. */
  rows: SurveyRowMapping[];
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

/* ---------- Row labels: “Mon dinner: <dish>” or slot-only “Dinner” ---------- */

const DAY_TOKEN_RE =
  /^(mon(?:day)?|tue(?:sday|s)?|wed(?:nesday)?|thu(?:rsday|rs|r)?|fri(?:day)?|sat(?:urday)?|sun(?:day)?)(?=$|[\s,.:;|\-–—/])/i;

const SLOT_ALIASES: { label: string; slot: SlotRow }[] = [
  { label: "evening snacks", slot: "snacks" },
  { label: "evening snack", slot: "snacks" },
  { label: "afternoon meal", slot: "lunch" },
  { label: "morning meal", slot: "breakfast" },
  { label: "night meal", slot: "dinner" },
  { label: "breakfast", slot: "breakfast" },
  { label: "snacks", slot: "snacks" },
  { label: "snack", slot: "snacks" },
  { label: "dinner", slot: "dinner" },
  { label: "supper", slot: "dinner" },
  { label: "lunch", slot: "lunch" },
];

const SLOT_PREFIX_RE = new RegExp(
  `^(${SLOT_ALIASES.map((alias) => alias.label.replace(/ /g, "\\s+")).join("|")})(?=$|[\\s:;,.|\\-–—/()])`,
  "i",
);

function dayFromToken(token: string): Day {
  const value = token.toLowerCase();
  if (value.startsWith("mon")) return "Mon";
  if (value.startsWith("tue")) return "Tue";
  if (value.startsWith("wed")) return "Wed";
  if (value.startsWith("thu")) return "Thu";
  if (value.startsWith("fri")) return "Fri";
  if (value.startsWith("sat")) return "Sat";
  return "Sun";
}

function slotFromToken(token: string): SlotRow | null {
  const normalized = token.toLowerCase().replace(/\s+/g, " ").trim();
  return SLOT_ALIASES.find((alias) => alias.label === normalized)?.slot ?? null;
}

function slotOnlyFromLabel(label: string): SlotRow | null {
  const stripped = label
    .replace(/\([^)]*\)/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/^[\s,;.:|\-–—/]+|[\s,;.:|\-–—/]+$/g, "")
    .toLowerCase();
  const exact = slotFromToken(stripped);
  if (exact) return exact;
  const prefixed = SLOT_PREFIX_RE.exec(stripped);
  return prefixed ? slotFromToken(prefixed[1]) : null;
}

export interface SurveyRowLabel {
  /** Canonical identity: `mon-dinner` for day rows, `slot-dinner` for slot-only rows. */
  id: string;
  /** Display label: “Mon dinner: Aloo Gobhi + Roti” or “Dinner”. */
  label: string;
  /** Day of the week, or null for a slot-only row (no individual meal identity). */
  day: Day | null;
  slot: SlotRow;
  /** Dish named after the colon, or null when absent/slot-only. */
  dish: string | null;
}

/**
 * Parse a survey grid row label. Accepts an individual meal
 * (“Mon dinner: Aloo Gobhi + Roti”, “Tuesday Dinner - Lauki Kofta + Roti”,
 * “Mon dinner”) or a legacy slot-only row (“Dinner”, “Evening Snacks”).
 */
export function parseSurveyRowLabel(rawLabel: string): SurveyRowLabel | null {
  const label = rawLabel.replace(/\s+/g, " ").trim();
  if (!label) return null;

  const dayMatch = DAY_TOKEN_RE.exec(label);
  if (dayMatch) {
    const day = dayFromToken(dayMatch[1]);
    const rest = label.slice(dayMatch[0].length).replace(/^[\s,.:;|\-–—/]+/, "");
    const slotMatch = SLOT_PREFIX_RE.exec(rest);
    if (!slotMatch) return null;
    const slot = slotFromToken(slotMatch[1]);
    if (!slot) return null;
    let dishRaw = rest.slice(slotMatch[0].length).replace(/^[\s:;,.|\-–—/]+/, "").trim();
    if (dishRaw.startsWith("(") && dishRaw.endsWith(")")) {
      dishRaw = dishRaw.slice(1, -1).trim();
    }
    const dish = dishRaw.length > 0 ? dishRaw : null;
    return { id: `${day.toLowerCase()}-${slot}`, label, day, slot, dish };
  }

  const slot = slotOnlyFromLabel(label);
  if (!slot) return null;
  return { id: `slot-${slot}`, label, day: null, slot, dish: null };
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
 * could not map (plus problems such as missing grid rows or duplicate columns).
 */
export function inspectSurveyHeaders(headers: string[]): {
  mapping: SurveyHeaderMapping | null;
  unmappedColumns: { index: number; header: string; reason: string }[];
  issues: string[];
} {
  const unmappedColumns: { index: number; header: string; reason: string }[] = [];
  const issues: string[] = [];
  const ignoredColumns: { index: number; header: string }[] = [];
  let skipActionColumn: number | null = null;
  let quoteColumn: number | null = null;

  interface RowEntry {
    row: SurveyRowLabel;
    ratingColumn?: number;
    outsideColumn?: number;
  }
  const rowOrder: string[] = [];
  const rowsById = new Map<string, RowEntry>();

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
      const row = parseSurveyRowLabel(rowLabel);
      if (!row) {
        unmappedColumns.push({
          index,
          header,
          reason: `row label "[${rowLabel.trim()}]" is not an individual meal (like "Mon dinner: <dish>") or a slot-only row (like "Dinner")`,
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
      let entry = rowsById.get(row.id);
      if (!entry) {
        entry = { row };
        rowsById.set(row.id, entry);
        rowOrder.push(row.id);
      }
      if (kind === "rating") {
        if (entry.ratingColumn !== undefined) {
          issues.push(
            `${columnLabel} duplicates the rating grid row "${entry.row.label}" already mapped from column ${entry.ratingColumn + 1}.`,
          );
          return;
        }
        entry.ratingColumn = index;
      } else {
        if (entry.outsideColumn !== undefined) {
          issues.push(
            `${columnLabel} duplicates the ordered-outside grid row "${entry.row.label}" already mapped from column ${entry.outsideColumn + 1}.`,
          );
          return;
        }
        entry.outsideColumn = index;
      }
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
      reason:
        "doesn't match any expected pattern (rating grid, ordered-outside grid, skip-action question, optional quote, or known metadata like Timestamp)",
    });
  });

  if (rowOrder.length === 0) {
    issues.push(
      'No meal rows found. Grid columns need row labels like "Mon dinner: <dish>" (7 weekly dinners) or slot-only labels like "Dinner".',
    );
  }
  for (const id of rowOrder) {
    const entry = rowsById.get(id)!;
    if (entry.ratingColumn === undefined) {
      issues.push(
        `Rating grid is missing a row for "${entry.row.label}" (expected a header like "Rate each dinner [${entry.row.label}]").`,
      );
    }
    if (entry.outsideColumn === undefined) {
      issues.push(
        `Ordered-outside grid is missing a row for "${entry.row.label}" (expected a header like "Where did you order from? [${entry.row.label}]").`,
      );
    }
  }
  if (skipActionColumn === null) {
    issues.push(
      'Missing the multiple-choice question for skipped nights (expected a header like "On nights you skipped the mess, what did you do?").',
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

  const rows: SurveyRowMapping[] = rowOrder.map((id) => {
    const entry = rowsById.get(id)!;
    return {
      row: entry.row,
      ratingColumn: entry.ratingColumn!,
      outsideColumn: entry.outsideColumn!,
    };
  });

  return {
    mapping: {
      rows,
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

function emptyRatingCounts(): RatingCounts {
  return { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
}

function emptyOutsideCounts(): OutsideCounts {
  return { swiggy: 0, another_app: 0, local_shop: 0, didnt_order: 0 };
}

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

  const accumulators = mapping.rows.map((mapped) => ({
    mapping: mapped,
    ratings: emptyRatingCounts(),
    outside: emptyOutsideCounts(),
  }));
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
    for (const accumulator of accumulators) {
      const { ratingColumn, outsideColumn } = accumulator.mapping;
      const ratingOutcome = parseRatingCell(row.cells[ratingColumn] ?? "");
      if (!ratingOutcome.ok) {
        cellIssue(row.line, ratingColumn, ratingOutcome.message);
      } else if (ratingOutcome.value !== null) {
        accumulator.ratings[ratingOutcome.value] += 1;
        ratedAny = true;
        ratingCells += 1;
      }

      const outsideOutcome = parseOutsideCell(row.cells[outsideColumn] ?? "");
      if (!outsideOutcome.ok) {
        cellIssue(row.line, outsideColumn, outsideOutcome.message);
      } else if (outsideOutcome.value !== null) {
        accumulator.outside[outsideOutcome.value] += 1;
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

  let ratingSum = 0;
  const outsideOverall = emptyOutsideCounts();
  let outsideN = 0;
  const rows: SurveyMealRow[] = accumulators.map(({ mapping: mapped, ratings, outside }) => {
    const counts = ratings;
    const n = counts[1] + counts[2] + counts[3] + counts[4] + counts[5];
    const sum = counts[1] + counts[2] * 2 + counts[3] * 3 + counts[4] * 4 + counts[5] * 5;
    ratingSum += sum;
    const outsideCount =
      outside.swiggy + outside.another_app + outside.local_shop + outside.didnt_order;
    outsideOverall.swiggy += outside.swiggy;
    outsideOverall.another_app += outside.another_app;
    outsideOverall.local_shop += outside.local_shop;
    outsideOverall.didnt_order += outside.didnt_order;
    outsideN += outsideCount;
    return {
      id: mapped.row.id,
      label: mapped.row.label,
      day: mapped.row.day,
      slot: mapped.row.slot,
      dish: mapped.row.dish,
      ratings: {
        average: n > 0 ? Math.round((sum / n) * 100) / 100 : null,
        n,
        counts,
      },
      orderedOutside: { n: outsideCount, counts: outside },
    };
  });

  const skipActionN = Object.values(skipAction).reduce((total, count) => total + count, 0);

  const data: SurveyData = {
    version: 2,
    source: options.source,
    sourceFile: options.sourceFile,
    importedAt: options.importedAt ?? new Date().toISOString(),
    respondentCount: respondents.length,
    rows,
    ratings: {
      overall: {
        average: ratingCells > 0 ? Math.round((ratingSum / ratingCells) * 100) / 100 : null,
        n: ratingCells,
      },
    },
    orderedOutside: {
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
