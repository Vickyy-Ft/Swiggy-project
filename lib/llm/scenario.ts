import { createHash } from "node:crypto";
import type {
  Day,
  Profile,
  Rating,
  SkipFeedback,
  SkipHistory,
  Slot,
  WeekMenu,
} from "@/lib/types";

/** Inputs that determine what the rescue agent will do for a meal. */
export interface AgentScenarioInput {
  profile: Profile;
  menu: WeekMenu;
  ratings: Record<string, Rating>;
  history: Record<string, SkipHistory>;
  feedback: Record<string, SkipFeedback>;
  spentThisMonth: number;
  day: Day;
  slot: Slot;
  nudgesThisWeek: number;
}

function canonicalize(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(canonicalize);
  if (value && typeof value === "object") {
    const entries = Object.entries(value as Record<string, unknown>)
      .filter(([, entry]) => entry !== undefined)
      .sort(([a], [b]) => a.localeCompare(b));
    const output: Record<string, unknown> = {};
    for (const [key, entry] of entries) output[key] = canonicalize(entry);
    return output;
  }
  return value;
}

/** Stable JSON string for hashing (object keys sorted recursively). */
export function canonicalJson(value: unknown): string {
  return JSON.stringify(canonicalize(value));
}

/**
 * Fingerprint of an agent scenario. Used to match a live request against the
 * captured real-AI run so DEMO_MODE only replays when the inputs are identical.
 */
export function computeScenarioKey(input: AgentScenarioInput): string {
  const relevant: AgentScenarioInput = {
    profile: input.profile,
    menu: input.menu,
    ratings: input.ratings,
    history: input.history,
    feedback: input.feedback,
    spentThisMonth: input.spentThisMonth,
    day: input.day,
    slot: input.slot,
    nudgesThisWeek: input.nudgesThisWeek,
  };
  return createHash("sha256").update(canonicalJson(relevant)).digest("hex");
}
