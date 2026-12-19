import type { LlmProviderId } from "@/lib/llm/types";

export interface LlmConfig {
  provider: LlmProviderId;
  apiKey: string;
  model: string;
  baseUrl?: string;
  demoMode: boolean;
  /** True only when a real call can be made right now. */
  configured: boolean;
}

export const DEFAULT_GEMINI_MODEL = "gemini-3.8-flash";
export const DEFAULT_OPENAI_MODEL = "gpt-4.1-mini";

function envValue(env: Record<string, string | undefined>, key: string): string {
  return (env[key] ?? "").trim();
}

function normalizeProvider(raw: string): LlmProviderId {
  const value = raw.toLowerCase().replace(/[^a-z]/g, "");
  if (
    value === "openai" ||
    value === "openaicompatible" ||
    value === "compatible" ||
    value === "compat"
  ) {
    return "openai-compatible";
  }
  return "gemini";
}

export interface ReadLlmConfigOptions {
  /** Capture/test helper: ignore DEMO_MODE and read the live provider config. */
  ignoreDemoMode?: boolean;
  /** Test helper: override DEMO_MODE. */
  demoMode?: boolean;
}

/**
 * Server-only LLM configuration. Provider-agnostic: Gemini is the default,
 * with one OpenAI-compatible chat-completions provider available.
 */
export function readLlmConfig(
  env: Record<string, string | undefined> = process.env,
  options: ReadLlmConfigOptions = {},
): LlmConfig {
  const provider = normalizeProvider(envValue(env, "LLM_PROVIDER") || "gemini");
  const demoMode = options.ignoreDemoMode
    ? false
    : options.demoMode ?? envValue(env, "DEMO_MODE") === "1";

  if (provider === "openai-compatible") {
    const apiKey = envValue(env, "OPENAI_COMPAT_API_KEY");
    const model =
      envValue(env, "OPENAI_COMPAT_MODEL") ||
      envValue(env, "LLM_MODEL") ||
      DEFAULT_OPENAI_MODEL;
    const baseUrl = (
      envValue(env, "OPENAI_COMPAT_BASE_URL") || "https://api.openai.com/v1"
    ).replace(/\/+$/, "");
    return {
      provider,
      apiKey,
      model,
      baseUrl,
      demoMode,
      configured: !demoMode && Boolean(apiKey && model),
    };
  }

  const apiKey = envValue(env, "GEMINI_API_KEY");
  const model =
    envValue(env, "LLM_MODEL") || envValue(env, "GEMINI_MODEL") || DEFAULT_GEMINI_MODEL;
  return { provider, apiKey, model, demoMode, configured: !demoMode && Boolean(apiKey && model) };
}

/** "Gemini · gemini-3.8-flash" or "OpenAI-compatible · gpt-4.1-mini" */
export function llmSourceLabel(config: Pick<LlmConfig, "provider" | "model">): string {
  if (config.provider === "gemini") {
    return `Gemini · ${config.model.replace(/^models\//, "")}`;
  }
  return `OpenAI-compatible · ${config.model}`;
}

export const CACHED_RUN_LABEL = "Cached from a real run";
