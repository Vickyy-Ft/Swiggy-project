import fs from "node:fs";
import path from "node:path";
import { surveyDataSchema, type SurveyData } from "@/lib/dashboard/schema";
import { importSurveyCsv, SurveyImportError } from "@/lib/dashboard/survey";

export interface DashboardSurveyLoaded {
  ok: true;
  survey: SurveyData;
  /** "sample" renders SAMPLE badges everywhere; "imported" is a real survey import. */
  origin: "sample" | "imported";
  /** File the data came from, relative to the project root when possible. */
  sourceFile: string;
  /** Human explanation shown in the dashboard banner. */
  note: string;
}

export interface DashboardSurveyError {
  ok: false;
  error: string;
  detail: string;
  sourceFile: string;
}

export type DashboardSurveyResult = DashboardSurveyLoaded | DashboardSurveyError;

export function surveyDataPath(): string {
  return process.env.MESS_RESCUE_SURVEY_FILE || path.join(process.cwd(), "data", "survey.json");
}

export function surveyExamplePath(): string {
  return (
    process.env.MESS_RESCUE_SURVEY_EXAMPLE ||
    path.join(process.cwd(), "data", "survey.example.csv")
  );
}

function displayPath(file: string): string {
  const relative = path.relative(process.cwd(), file);
  if (relative && !relative.startsWith("..") && !path.isAbsolute(relative)) {
    return relative.replace(/\\/g, "/");
  }
  return file.replace(/\\/g, "/");
}

/**
 * Load the survey evidence for `/swiggy`:
 * 1. `data/survey.json` when an import has been run (its `source` decides SAMPLE vs imported),
 * 2. otherwise the fake wide-format fixture `data/survey.example.csv`, always labelled SAMPLE.
 * Never throws; failures return a clear error for the page's error state.
 */
export function loadDashboardSurvey(): DashboardSurveyResult {
  const dataFile = surveyDataPath();
  if (fs.existsSync(/* turbopackIgnore: true */ dataFile)) {
    let raw: unknown;
    try {
      raw = JSON.parse(fs.readFileSync(/* turbopackIgnore: true */ dataFile, "utf8"));
    } catch (error) {
      return {
        ok: false,
        error: `${displayPath(dataFile)} could not be read as JSON.`,
        detail: `${error instanceof Error ? error.message : String(error)} Re-run npm run import-survey with the Google Forms CSV.`,
        sourceFile: displayPath(dataFile),
      };
    }
    const parsed = surveyDataSchema.safeParse(raw);
    if (!parsed.success) {
      const rawVersion =
        typeof raw === "object" && raw !== null && "version" in raw
          ? (raw as { version?: unknown }).version
          : undefined;
      if (rawVersion === 1) {
        return {
          ok: false,
          error: `${displayPath(dataFile)} uses the old slot-only survey format (version 1).`,
          detail:
            'The dashboard now needs individual meal rows like "Mon dinner: <dish>" (schema version 2). Re-run npm run import-survey -- <google-forms.csv> to rewrite data/survey.json.',
          sourceFile: displayPath(dataFile),
        };
      }
      return {
        ok: false,
        error: `${displayPath(dataFile)} is not a valid imported survey.`,
        detail: `${parsed.error.issues
          .slice(0, 4)
          .map((issue) => `${issue.path.join(".") || "root"}: ${issue.message}`)
          .join("; ")}. Re-run npm run import-survey with the Google Forms CSV.`,
        sourceFile: displayPath(dataFile),
      };
    }
    const survey = parsed.data;
    return {
      ok: true,
      survey,
      origin: survey.source,
      sourceFile: displayPath(dataFile),
      note:
        survey.source === "sample"
          ? "This survey.json is marked as the sample fixture, so every figure stays labelled SAMPLE."
          : `Imported from ${survey.sourceFile} on ${survey.importedAt.slice(0, 10)}.`,
    };
  }

  const exampleFile = surveyExamplePath();
  try {
    const csv = fs.readFileSync(/* turbopackIgnore: true */ exampleFile, "utf8");
    const survey = importSurveyCsv(csv, {
      source: "sample",
      sourceFile: displayPath(exampleFile),
      importedAt: new Date().toISOString(),
    });
    return {
      ok: true,
      survey,
      origin: "sample",
      sourceFile: displayPath(exampleFile),
      note: "Fake fixture export — replace it with real responses via npm run import-survey.",
    };
  } catch (error) {
    if (error instanceof SurveyImportError) {
      return {
        ok: false,
        error: `Could not read the sample survey fixture (${displayPath(exampleFile)}).`,
        detail: error.issues.join(" "),
        sourceFile: displayPath(exampleFile),
      };
    }
    return {
      ok: false,
      error: `Could not read a survey from ${displayPath(exampleFile)}.`,
      detail: error instanceof Error ? error.message : String(error),
      sourceFile: displayPath(exampleFile),
    };
  }
}
