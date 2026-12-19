import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { z } from "zod";
import { llmSourceLabel } from "@/lib/llm/config";
import { rescueResultSchema, weekMenuSchema } from "@/lib/schemas";
import type { RescueResult, WeekMenu } from "@/lib/types";

/** Split cache files written by `npm run capture` and replayed in DEMO_MODE=1. */
export const MENU_CACHE_FILE_NAME = "menu.json";
export const AGENT_CACHE_FILE_NAME = "agent.json";

const providerIdSchema = z.enum(["gemini", "openai-compatible"]);

export const cachedMenuRunSchema = z.object({
  imageSha256: z.string().min(1),
  imageFile: z.string().min(1),
  imageBytes: z.number().int().nonnegative(),
  parsedAt: z.string().min(1),
  provider: providerIdSchema,
  model: z.string().min(1),
  durationMs: z.number().nonnegative(),
  menu: weekMenuSchema,
  matchesPhoto: z.boolean(),
  matchedCells: z.number().int().nonnegative(),
  totalCells: z.number().int().nonnegative(),
  mismatches: z.array(
    z.object({
      day: z.string(),
      slot: z.string(),
      expected: z.string(),
      actual: z.string(),
    }),
  ),
  usage: z
    .object({
      inputTokens: z.number().optional(),
      outputTokens: z.number().optional(),
      totalTokens: z.number().optional(),
    })
    .optional(),
});

export const cachedToolEventSchema = z.object({
  name: z.string(),
  ok: z.boolean(),
  error: z.string().optional(),
});

export const cachedScenarioRunSchema = z.object({
  scenarioKey: z.string().min(1),
  capturedAt: z.string().min(1),
  provider: providerIdSchema,
  model: z.string().min(1),
  durationMs: z.number().nonnegative(),
  llmRounds: z.number().int().nonnegative(),
  completedByGuardrail: z.boolean(),
  toolEvents: z.array(cachedToolEventSchema),
  result: rescueResultSchema,
});

/** `data/cache/menu.json`: the captured real vision parse of the mess-menu photo. */
export const menuCacheSchema = z.object({
  version: z.literal(1),
  capturedAt: z.string().min(1),
  provider: providerIdSchema,
  model: z.string().min(1),
  menu: cachedMenuRunSchema,
});

/** `data/cache/agent.json`: captured real LLM agent runs keyed by scenario fingerprint. */
export const agentCacheSchema = z.object({
  version: z.literal(1),
  capturedAt: z.string().min(1),
  provider: providerIdSchema,
  model: z.string().min(1),
  scenarios: z.array(cachedScenarioRunSchema).min(1),
});

export type CachedMenuRun = z.infer<typeof cachedMenuRunSchema>;
export type CachedScenarioRun = z.infer<typeof cachedScenarioRunSchema>;
export type MenuCacheFile = z.infer<typeof menuCacheSchema>;
export type AgentCacheFile = z.infer<typeof agentCacheSchema>;

export function cacheDir(override?: string): string {
  return override ?? process.env.MESS_RESCUE_CACHE_DIR ?? path.join(process.cwd(), "data", "cache");
}

export function menuCacheFilePath(override?: string): string {
  return path.join(cacheDir(override), MENU_CACHE_FILE_NAME);
}

export function agentCacheFilePath(override?: string): string {
  return path.join(cacheDir(override), AGENT_CACHE_FILE_NAME);
}

export class CacheReadError extends Error {
  constructor(detail: string) {
    super(`Could not read captured AI cache: ${detail}`);
    this.name = "CacheReadError";
  }
}

function readCacheFile<T>(
  file: string,
  schema: z.ZodType<T>,
  displayPath: string,
): T | null {
  let text: string;
  try {
    text = fs.readFileSync(file, "utf8");
  } catch (error) {
    const code = (error as NodeJS.ErrnoException).code;
    if (code === "ENOENT") return null;
    throw new CacheReadError(error instanceof Error ? error.message : String(error));
  }
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    throw new CacheReadError(`${displayPath} is not valid JSON.`);
  }
  const parsed = schema.safeParse(raw);
  if (!parsed.success) {
    const issues = parsed.error.issues
      .slice(0, 3)
      .map((issue) => `${issue.path.join(".") || "root"}: ${issue.message}`)
      .join("; ");
    throw new CacheReadError(
      `${displayPath} failed validation (${issues}). Re-run npm run capture.`,
    );
  }
  return parsed.data;
}

function writeCacheFile<T>(file: string, schema: z.ZodType<T>, cache: T): string {
  const validated = schema.parse(cache);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, `${JSON.stringify(validated, null, 2)}\n`, "utf8");
  return file;
}

/** Returns null when no menu capture exists; throws CacheReadError when it is corrupt. */
export function readMenuCache(override?: string): MenuCacheFile | null {
  return readCacheFile(
    menuCacheFilePath(override),
    menuCacheSchema,
    `data/cache/${MENU_CACHE_FILE_NAME}`,
  );
}

/** Returns null when no agent capture exists; throws CacheReadError when it is corrupt. */
export function readAgentCache(override?: string): AgentCacheFile | null {
  return readCacheFile(
    agentCacheFilePath(override),
    agentCacheSchema,
    `data/cache/${AGENT_CACHE_FILE_NAME}`,
  );
}

export function writeMenuCache(cache: MenuCacheFile, override?: string): string {
  return writeCacheFile(menuCacheFilePath(override), menuCacheSchema, cache);
}

export function writeAgentCache(cache: AgentCacheFile, override?: string): string {
  return writeCacheFile(agentCacheFilePath(override), agentCacheSchema, cache);
}

export function sha256Hex(bytes: Uint8Array | Buffer): string {
  return createHash("sha256").update(bytes).digest("hex");
}

export function findCachedScenario(
  cache: AgentCacheFile,
  scenarioKey: string,
): CachedScenarioRun | null {
  return cache.scenarios.find((scenario) => scenario.scenarioKey === scenarioKey) ?? null;
}

export function findCachedMenu(cache: MenuCacheFile, imageSha256: string): CachedMenuRun | null {
  return cache.menu.imageSha256 === imageSha256 ? cache.menu : null;
}

export function cachedRunLabel(run: { provider: string; model: string }): string {
  const provider = run.provider === "openai-compatible" ? "openai-compatible" : "gemini";
  return `Cached from a real run · ${llmSourceLabel({ provider, model: run.model })}`;
}

/**
 * Turn a captured live result into an offline replay: same picks, cart, copy
 * and trace, relabelled "Cached from a real run" with trace source "cache".
 */
export function replayCachedScenario(
  cached: CachedScenarioRun,
  options: { clockLabel?: string } = {},
): RescueResult {
  const label = cachedRunLabel(cached);
  const result = structuredClone(cached.result);
  const trace = result.trace.map((entry, index) => ({
    ...entry,
    id: `trace-${index + 1}`,
    step: index + 1,
    source: "cache" as const,
    sourceLabel: label,
  }));
  return {
    ...result,
    ...(options.clockLabel ? { clockLabel: options.clockLabel } : {}),
    trace,
    copySource: "cached",
    aiLabel: label,
  };
}

export type { WeekMenu };
