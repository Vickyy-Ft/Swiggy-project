import { NextResponse } from "next/server";
import { z } from "zod";
import { pricingForProfile } from "@/lib/budget/budget";
import { runLlmRescueAgent } from "@/lib/llm/agent-loop";
import {
  CacheReadError,
  findCachedScenario,
  readAgentCache,
  replayCachedScenario,
} from "@/lib/llm/cache";
import { llmSourceLabel, readLlmConfig } from "@/lib/llm/config";
import { createLlmProvider } from "@/lib/llm/providers";
import { computeScenarioKey } from "@/lib/llm/scenario";
import {
  daySchema,
  feedbackMapSchema,
  historyMapSchema,
  profileSchema,
  ratingsMapSchema,
  rescueResultSchema,
  slotSchema,
  weekMenuSchema,
} from "@/lib/schemas";
import { createMockSwiggyAdapter } from "@/lib/swiggy/mock";
import { traceAdapter } from "@/lib/swiggy/traced";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const agentRequestSchema = z.object({
  profile: profileSchema,
  menu: weekMenuSchema,
  ratings: ratingsMapSchema,
  history: historyMapSchema,
  feedback: feedbackMapSchema,
  spentThisMonth: z.number().min(0),
  day: daySchema,
  slot: slotSchema,
  clockLabel: z.string().trim().min(1).max(80),
  nudgesThisWeek: z.number().int().min(0),
  nudgedMeals: z.array(z.string()),
});

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

function fallback(reason: string, extra: Record<string, unknown> = {}) {
  return NextResponse.json({ source: "fallback", reason, ...extra });
}

/**
 * Server-side rescue agent endpoint. Keeps LLM keys off the client.
 * - DEMO_MODE=1: replays the captured real-AI run for matching inputs, else
 *   tells the client to fall back to the local rule-based agent.
 * - Live mode with keys: runs the real LLM tool loop against the mock adapter.
 * - No keys / errors: returns a fallback signal (or 502) so the client uses rules.
 */
export async function POST(request: Request) {
  let raw: unknown;
  try {
    raw = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }
  const parsed = agentRequestSchema.safeParse(raw);
  if (!parsed.success) {
    const issues = parsed.error.issues
      .slice(0, 4)
      .map((issue) => `${issue.path.join(".") || "root"}: ${issue.message}`)
      .join("; ");
    return NextResponse.json(
      { error: "Invalid agent request", detail: issues, source: "fallback" },
      { status: 400 },
    );
  }
  const input = parsed.data;
  const scenarioKey = computeScenarioKey({
    profile: input.profile,
    menu: input.menu,
    ratings: input.ratings,
    history: input.history,
    feedback: input.feedback,
    spentThisMonth: input.spentThisMonth,
    day: input.day,
    slot: input.slot,
    nudgesThisWeek: input.nudgesThisWeek,
  });
  const config = readLlmConfig();

  if (config.demoMode) {
    let cache;
    try {
      cache = readAgentCache();
    } catch (error) {
      const detail = error instanceof CacheReadError ? error.message : errorMessage(error);
      return fallback(`Captured real-AI run is unreadable: ${detail}`);
    }
    if (!cache) {
      return fallback(
        "DEMO_MODE=1 but no captured run exists yet (data/cache/agent.json). Run `npm run capture` online, or use the rule-based fallback.",
      );
    }
    const cached = findCachedScenario(cache, scenarioKey);
    if (!cached) {
      return fallback(
        "No cached real-AI run matches this student/meal. Rule-based fallback is simulated.",
      );
    }
    let result;
    try {
      result = rescueResultSchema.parse(
        replayCachedScenario(cached, { clockLabel: input.clockLabel }),
      );
    } catch (error) {
      return fallback(`Cached result could not be replayed: ${errorMessage(error)}`);
    }
    return NextResponse.json({
      source: "cached",
      result,
      provider: cached.provider,
      model: cached.model,
      cachedAt: cache.capturedAt,
      scenarioKey,
      label: "Cached from a real run",
    });
  }

  if (!config.configured) {
    return fallback(
      "No LLM API key is configured. Set GEMINI_API_KEY (or the OpenAI-compatible provider) in .env, or use DEMO_MODE=1 with a captured run.",
    );
  }

  const provider = createLlmProvider(config);
  if (!provider) {
    return fallback("LLM provider is not configured (missing key or model).");
  }
  const sourceLabel = `${llmSourceLabel({ provider: config.provider, model: config.model })} · mock adapter`;
  const mock = createMockSwiggyAdapter({
    pricing: pricingForProfile(input.profile),
  });
  const traced = traceAdapter(mock, {
    mode: "simulated",
    source: "llm",
    sourceLabel,
  });

  try {
    const outcome = await runLlmRescueAgent({
      provider,
      traced,
      profile: input.profile,
      menu: input.menu,
      ratings: input.ratings,
      history: input.history,
      feedback: input.feedback,
      spentThisMonth: input.spentThisMonth,
      day: input.day,
      slot: input.slot,
      clockLabel: input.clockLabel,
      nudgesThisWeek: input.nudgesThisWeek,
      nudgedMeals: input.nudgedMeals,
    });
    if (!outcome.result || (outcome.status !== "nudged" && outcome.status !== "no-picks")) {
      return fallback(`The agent did not stage a rescue (${outcome.status}).`, {
        status: outcome.status,
      });
    }
    return NextResponse.json({
      source: "live",
      result: rescueResultSchema.parse(outcome.result),
      provider: outcome.provider,
      model: outcome.model,
      durationMs: outcome.durationMs,
      llmRounds: outcome.llmRounds,
      scenarioKey,
    });
  } catch (error) {
    return NextResponse.json(
      {
        error: "LLM agent failed",
        detail: errorMessage(error),
      },
      { status: 502 },
    );
  }
}
