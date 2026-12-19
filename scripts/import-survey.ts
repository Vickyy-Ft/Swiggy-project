import fs from "node:fs";
import path from "node:path";
import { surveyDataSchema, type SurveyData } from "../lib/dashboard/schema";
import { importSurveyCsv, SurveyImportError } from "../lib/dashboard/survey";
import { buildEvidence } from "../lib/dashboard/model";
import {
  OUTSIDE_LABELS,
  OUTSIDE_OPTIONS,
  SKIP_ACTION_LABELS,
  SKIP_ACTIONS,
  DIRECTIONAL_THRESHOLD,
  isDirectional,
  percentOf,
} from "../lib/dashboard/types";

const USAGE = `Usage: npm run import-survey -- <google-forms.csv> [--out <survey.json>]

Reads a wide-format Google Forms CSV (survey schema v2):
  - one row per respondent, one column per question
  - rating grid: columns like "Rate each dinner 1-5 [Mon dinner: <dish>]" with cells 1-5
    (7 weekly dinners, or any individual day meals; legacy slot-only rows like [Dinner]
    also import, but cannot power the lowest-vs-best comparison)
  - ordered-outside grid: the same meal rows, columns like
    "On nights you ordered outside the mess, where did you order from? [Mon dinner: <dish>]"
    with cells Swiggy / Another app / Local shop / Didn't order
  - multiple choice: "On nights you skipped the mess, what did you do?"
  - optional free-text quote column
Writes the aggregated data to data/survey.json (or --out / MESS_RESCUE_SURVEY_FILE).`;

function displayPath(file: string): string {
  const relative = path.relative(process.cwd(), file);
  if (relative && !relative.startsWith("..") && !path.isAbsolute(relative)) {
    return relative.replace(/\\/g, "/");
  }
  return file.replace(/\\/g, "/");
}

function parseArgs(argv: string[]): { input?: string; out?: string; help: boolean } {
  let input: string | undefined;
  let out: string | undefined;
  let help = false;
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === "--help" || arg === "-h") {
      help = true;
    } else if (arg === "--out" || arg === "-o") {
      out = argv[i + 1];
      i += 1;
    } else if (arg.startsWith("--out=")) {
      out = arg.slice("--out=".length);
    } else if (!input) {
      input = arg;
    }
  }
  return { input, out, help };
}

function printSummary(survey: SurveyData, outFile: string) {
  const lines: string[] = [];
  lines.push(
    `Imported ${survey.respondentCount} respondents from ${survey.sourceFile} -> ${displayPath(outFile)}`,
  );
  lines.push("");
  lines.push("Meal rows (rating 1-5 · ordered-outside answers):");
  for (const row of survey.rows) {
    const rating = row.ratings;
    const outside = row.orderedOutside;
    const swiggyShare = percentOf(outside.counts.swiggy, outside.n);
    const outsideCount =
      outside.counts.swiggy + outside.counts.another_app + outside.counts.local_shop;
    const outsideShare = percentOf(outsideCount, outside.n);
    const parts = OUTSIDE_OPTIONS.map(
      (option) => `${OUTSIDE_LABELS[option]} ${outside.counts[option]}`,
    ).join(", ");
    const anyDirectional = isDirectional(rating.n) || isDirectional(outside.n);
    lines.push(`  ${row.label}`);
    lines.push(
      `    rating ${rating.average !== null ? `${rating.average.toFixed(2)} (n=${rating.n})` : "no answers (n=0)"} · Swiggy ${swiggyShare !== null ? `${swiggyShare}% (${outside.counts.swiggy}/${outside.n})` : "no answers"} · outside ${outsideShare !== null ? `${outsideShare}% (${outsideCount}/${outside.n})` : "no answers"}${anyDirectional ? "  [Directional]" : ""}`,
    );
    lines.push(`    ${parts}`);
  }
  lines.push("");
  lines.push("On nights you skipped the mess, what did you do?");
  for (const action of SKIP_ACTIONS) {
    const count = survey.skipAction.counts[action];
    const pct = percentOf(count, survey.skipAction.n);
    lines.push(
      `  ${SKIP_ACTION_LABELS[action].padEnd(24)} ${pct ?? 0}% (${count}) n=${survey.skipAction.n}${isDirectional(survey.skipAction.n) ? "  [Directional]" : ""}`,
    );
  }
  lines.push("");
  const evidence = buildEvidence(survey);
  lines.push("Lowest-rated vs best-rated individual meals (outside-order %):");
  const comparison = evidence.comparison;
  if (comparison.available && comparison.lowest && comparison.highest) {
    for (const group of [comparison.lowest, comparison.highest]) {
      const meals = group.meals
        .map((meal) => `${meal.shortLabel} (${meal.rating !== null ? meal.rating.toFixed(2) : "—"})`)
        .join(", ");
      lines.push(
        `  ${group.label.padEnd(23)} ${group.outsideShare ?? 0}% outside (${group.outsideCount}/${group.n}, n=${group.n}${group.directional ? ", Directional" : ""}) — ${meals}`,
      );
    }
  } else {
    lines.push(`  Not available: ${comparison.reason ?? "survey rows are not individual meals"}`);
  }
  lines.push("");
  lines.push(`Quotes captured: ${survey.quotes.length}`);
  if (isDirectional(survey.respondentCount) || isDirectional(survey.skipAction.n)) {
    lines.push(
      `Note: n < ${DIRECTIONAL_THRESHOLD} — the dashboard labels these results Directional, not significant.`,
    );
  }
  if (survey.source === "sample") {
    lines.push("This file is the sample fixture, so the dashboard will keep labelling it SAMPLE.");
  }
  console.log(lines.join("\n"));
}

function main() {
  const { input, out, help } = parseArgs(process.argv.slice(2));
  if (help) {
    console.log(USAGE);
    return;
  }
  if (!input) {
    console.error("Missing CSV path.\n");
    console.error(USAGE);
    process.exitCode = 1;
    return;
  }

  const inputFile = path.resolve(process.cwd(), input);
  const outFile = path.resolve(
    process.cwd(),
    out || process.env.MESS_RESCUE_SURVEY_FILE || path.join("data", "survey.json"),
  );
  const exampleFile = path.resolve(
    process.cwd(),
    process.env.MESS_RESCUE_SURVEY_EXAMPLE || path.join("data", "survey.example.csv"),
  );

  let csvText: string;
  try {
    csvText = fs.readFileSync(inputFile, "utf8");
  } catch (error) {
    console.error(
      `Could not read "${input}": ${error instanceof Error ? error.message : String(error)}`,
    );
    process.exitCode = 1;
    return;
  }

  try {
    const survey = importSurveyCsv(csvText, {
      source: inputFile === exampleFile ? "sample" : "imported",
      sourceFile: displayPath(inputFile),
      importedAt: new Date().toISOString(),
    });
    // Re-validate the final shape before touching the existing data/survey.json.
    surveyDataSchema.parse(survey);
    fs.mkdirSync(path.dirname(outFile), { recursive: true });
    fs.writeFileSync(outFile, `${JSON.stringify(survey, null, 2)}\n`, "utf8");
    printSummary(survey, outFile);
  } catch (error) {
    if (error instanceof SurveyImportError) {
      console.error(`Could not import ${displayPath(inputFile)} — nothing was written.`);
      console.error("");
      for (const issue of error.issues) console.error(`  • ${issue}`);
      console.error("");
      console.error(
        "Fix the CSV headers/cells above and re-run `npm run import-survey -- <file.csv>`.",
      );
    } else {
      console.error(
        `Import failed: ${error instanceof Error ? error.message : String(error)}`,
      );
    }
    process.exitCode = 1;
  }
}

main();
