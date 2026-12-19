import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { formatClock, slotForMinutes } from "@/lib/format";
import { runRescueAgent } from "@/lib/agent/rescue";
import {
  AGENT_CACHE_FILE_NAME,
  CacheReadError,
  MENU_CACHE_FILE_NAME,
  agentCacheFilePath,
  findCachedMenu,
  findCachedScenario,
  menuCacheFilePath,
  readAgentCache,
  readMenuCache,
  replayCachedScenario,
  sha256Hex,
  writeAgentCache,
  writeMenuCache,
  type AgentCacheFile,
  type MenuCacheFile,
} from "@/lib/llm/cache";
import {
  CACHED_RUN_LABEL,
  DEFAULT_GEMINI_MODEL,
  DEFAULT_OPENAI_MODEL,
  llmSourceLabel,
  readLlmConfig,
} from "@/lib/llm/config";
import { loadEnvFiles } from "@/lib/llm/env";
import { flattenMenu, MenuParseError, parseMenuPhoto } from "@/lib/llm/menu-parse";
import { PHOTO_MENU_EXPECTATION, compareMenuToPhoto, formatMenuGrid } from "@/lib/llm/menu-photo";
import {
  createLlmProvider,
  extractJsonText,
  LlmHttpError,
} from "@/lib/llm/providers";
import { canonicalJson, computeScenarioKey } from "@/lib/llm/scenario";
import {
  AGENT_TOOL_DEFINITIONS,
  AGENT_TOOL_NAMES,
  applyCouponToolArgs,
  fetchCouponsToolArgs,
  getCartToolArgs,
  isAgentToolName,
  parseToolArgs,
  searchMenuToolArgs,
  updateCartToolArgs,
} from "@/lib/llm/tools";
import type {
  LlmGenerateRequest,
  LlmGenerateResult,
  LlmProvider,
  LlmToolCall,
} from "@/lib/llm/types";
import { createSeedState } from "@/lib/state/seed";
import { FORBIDDEN_ORDER_TOOLS, SWIGGY_ADAPTER_TOOLS } from "@/lib/swiggy/adapter";
import { createRescueClient } from "@/lib/swiggy/client";
import { DAYS, SLOTS, type Day, type Slot } from "@/lib/types";

afterEach(() => {
  delete process.env.MESS_RESCUE_CACHE_DIR;
});

function makeMenuPayload() {
  const days: Record<string, Record<string, { name: string; isVeg: boolean; originalName?: string }>> = {};
  for (const day of DAYS) {
    days[day] = {};
    for (const slot of SLOTS) {
      const expected = PHOTO_MENU_EXPECTATION[day][slot];
      days[day][slot] =
        day === "Mon" && slot === "breakfast"
          ? { name: "Idli + Chutney", originalName: "இட்லி + சட்னி", isVeg: true }
          : { name: expected, isVeg: !/chicken|fish|mutton|egg/i.test(expected) };
    }
  }
  return { days };
}

function scriptedProvider(
  handler: (request: LlmGenerateRequest, index: number) => {
    text?: string;
    toolCalls?: LlmToolCall[];
  },
  overrides: Partial<Pick<LlmProvider, "id" | "model">> = {},
) {
  const calls: LlmGenerateRequest[] = [];
  const provider: LlmProvider = {
    id: overrides.id ?? "gemini",
    model: overrides.model ?? "fake-model",
    apiKey: "test-key",
    async generate(request: LlmGenerateRequest): Promise<LlmGenerateResult> {
      const index = calls.length;
      calls.push(request);
      const out = handler(request, index);
      return {
        text: out.text ?? "",
        toolCalls: out.toolCalls ?? [],
        provider: provider.id,
        model: provider.model,
        durationMs: 3,
      };
    },
  };
  return { provider, calls };
}

function makeTempDir(): string {
  return fs.mkdtempSync(path.join(os.tmpdir(), "mess-rescue-cache-"));
}

async function makeRealResult() {
  const state = createSeedState("aarav");
  const client = createRescueClient();
  const slot = slotForMinutes(state.clock.minutes);
  const outcome = await runRescueAgent({
    profile: state.profile,
    menu: state.menu,
    ratings: state.ratings,
    history: state.history,
    feedback: state.feedback,
    spentThisMonth: state.spentThisMonth,
    day: state.clock.day,
    slot,
    clockLabel: formatClock(state.clock),
    nudgesThisWeek: 0,
    nudgedMeals: [],
    traced: client.traced,
  });
  if (!outcome.result) throw new Error("rule agent did not produce a result");
  return { state, slot, result: outcome.result };
}

/* -------------------------------------------------------------------------- */
/* Config                                                                      */
/* -------------------------------------------------------------------------- */

describe("LLM config", () => {
  it("defaults to Gemini with gemini-3.8-flash and is unconfigured without a key", () => {
    const config = readLlmConfig({});
    expect(config).toEqual({
      provider: "gemini",
      apiKey: "",
      model: DEFAULT_GEMINI_MODEL,
      demoMode: false,
      configured: false,
    });
    expect(DEFAULT_GEMINI_MODEL).toBe("gemini-3.8-flash");
    expect(llmSourceLabel(config)).toBe("Gemini · gemini-3.8-flash");
    expect(CACHED_RUN_LABEL).toBe("Cached from a real run");
  });

  it("treats DEMO_MODE=1 as replay mode even when a key exists, unless ignored", () => {
    const env = { DEMO_MODE: "1", GEMINI_API_KEY: "secret", LLM_MODEL: "gemini-3.8-flash" };
    const demo = readLlmConfig(env);
    expect(demo.demoMode).toBe(true);
    expect(demo.configured).toBe(false);

    const live = readLlmConfig(env, { ignoreDemoMode: true });
    expect(live.demoMode).toBe(false);
    expect(live.configured).toBe(true);

    const forcedOff = readLlmConfig({ GEMINI_API_KEY: "secret" }, { demoMode: false });
    expect(forcedOff.demoMode).toBe(false);
    expect(forcedOff.configured).toBe(true);
  });

  it("supports the OpenAI-compatible provider, custom base URL and legacy GEMINI_MODEL", () => {
    const openai = readLlmConfig({
      LLM_PROVIDER: "openai-compatible",
      OPENAI_COMPAT_API_KEY: "compat-key",
      OPENAI_COMPAT_BASE_URL: "https://example.test/v1///",
    });
    expect(openai.provider).toBe("openai-compatible");
    expect(openai.model).toBe(DEFAULT_OPENAI_MODEL);
    expect(openai.baseUrl).toBe("https://example.test/v1");
    expect(openai.configured).toBe(true);
    expect(llmSourceLabel(openai)).toBe(`OpenAI-compatible · ${DEFAULT_OPENAI_MODEL}`);

    expect(readLlmConfig({ LLM_PROVIDER: "openai" }).provider).toBe("openai-compatible");
    expect(readLlmConfig({ LLM_PROVIDER: "gemini", GEMINI_API_KEY: "k", GEMINI_MODEL: "legacy-model" }).model).toBe(
      "legacy-model",
    );
    expect(
      readLlmConfig({
        LLM_PROVIDER: "gemini",
        GEMINI_API_KEY: "k",
        GEMINI_MODEL: "legacy-model",
        LLM_MODEL: "new-model",
      }).model,
    ).toBe("new-model");
  });

  it("loads missing env files without throwing", () => {
    expect(() => loadEnvFiles(["does-not-exist.env"])).not.toThrow();
  });
});

/* -------------------------------------------------------------------------- */
/* Tools                                                                       */
/* -------------------------------------------------------------------------- */

describe("LLM agent tool allowlist", () => {
  it("only allows the 5 rescue tools — all real-aligned adapter names, no order or payment tools", () => {
    expect([...AGENT_TOOL_NAMES]).toEqual([
      "search_menu",
      "fetch_food_coupons",
      "update_food_cart",
      "apply_food_coupon",
      "get_food_cart",
    ]);
    for (const name of AGENT_TOOL_NAMES) {
      expect(SWIGGY_ADAPTER_TOOLS as readonly string[]).toContain(name);
      expect(name).not.toMatch(/order|pay|confirm|checkout/i);
    }
    expect(AGENT_TOOL_DEFINITIONS.map((tool) => tool.name)).toEqual([...AGENT_TOOL_NAMES]);
    for (const tool of AGENT_TOOL_DEFINITIONS) {
      expect(isAgentToolName(tool.name)).toBe(true);
      expect(tool.description.length).toBeGreaterThan(20);
      expect(tool.parameters.type).toBe("OBJECT");
    }
    for (const forbidden of FORBIDDEN_ORDER_TOOLS) {
      expect(isAgentToolName(forbidden)).toBe(false);
      expect(AGENT_TOOL_DEFINITIONS.map((tool) => tool.name)).not.toContain(forbidden);
    }
    expect(isAgentToolName("place_order")).toBe(false);
    expect(isAgentToolName("confirm_order")).toBe(false);
    expect(isAgentToolName("make_payment")).toBe(false);
    expect(isAgentToolName("track_food_order")).toBe(false);
    expect(isAgentToolName("search_restaurants")).toBe(false);
  });

  it("validates tool arguments with zod and returns readable errors", () => {
    expect(parseToolArgs(searchMenuToolArgs, { query: "dinner", maxPrice: 180 })).toEqual({
      ok: true,
      args: { query: "dinner", maxPrice: 180 },
    });
    expect(parseToolArgs(fetchCouponsToolArgs, { restaurantId: "r-rolls-co" })).toEqual({
      ok: true,
      args: { restaurantId: "r-rolls-co" },
    });
    expect(
      parseToolArgs(updateCartToolArgs, {
        restaurantId: "r-rolls-co",
        cartItems: [{ menuItemId: "butter-chicken-roll", quantity: 1 }],
      }).ok,
    ).toBe(true);
    expect(parseToolArgs(applyCouponToolArgs, { couponCode: "MESS50" }).ok).toBe(true);
    expect(parseToolArgs(getCartToolArgs, {}).ok).toBe(true);

    const noQuery = parseToolArgs(searchMenuToolArgs, {});
    expect(noQuery.ok).toBe(false);
    if (!noQuery.ok) expect(noQuery.error).toContain("query");

    const badQuantity = parseToolArgs(updateCartToolArgs, {
      restaurantId: "r-rolls-co",
      cartItems: [{ menuItemId: "butter-chicken-roll", quantity: 0 }],
    });
    expect(badQuantity.ok).toBe(false);
    if (!badQuantity.ok) expect(badQuantity.error).toContain("quantity");

    const emptyCart = parseToolArgs(updateCartToolArgs, { restaurantId: "r-rolls-co", cartItems: [] });
    expect(emptyCart.ok).toBe(false);
    expect(parseToolArgs(fetchCouponsToolArgs, { restaurantId: "" }).ok).toBe(false);
  });
});

/* -------------------------------------------------------------------------- */
/* Scenario fingerprint                                                        */
/* -------------------------------------------------------------------------- */

describe("scenario keys", () => {
  it("canonicalises key order and changes with every relevant input", () => {
    expect(canonicalJson({ b: 1, a: { d: 2, c: 3 } })).toBe('{"a":{"c":3,"d":2},"b":1}');

    const state = createSeedState("aarav");
    const base = {
      profile: state.profile,
      menu: state.menu,
      ratings: state.ratings,
      history: state.history,
      feedback: state.feedback,
      spentThisMonth: state.spentThisMonth,
      day: "Tue" as Day,
      slot: "dinner" as Slot,
      nudgesThisWeek: 0,
    };
    const key = computeScenarioKey(base);
    expect(key).toMatch(/^[a-f0-9]{64}$/);
    // Re-ordered keys hash identically.
    const reordered = {
      ...base,
      profile: {
        highProtein: base.profile.highProtein,
        diet: base.profile.diet,
        assumedFees: base.profile.assumedFees,
        monthlyBudget: base.profile.monthlyBudget,
        perMealCap: base.profile.perMealCap,
        hostelBlock: base.profile.hostelBlock,
        name: base.profile.name,
        id: base.profile.id,
      },
    };
    expect(computeScenarioKey(reordered)).toBe(key);
    expect(computeScenarioKey({ ...base, spentThisMonth: base.spentThisMonth + 1 })).not.toBe(key);
    expect(computeScenarioKey({ ...base, nudgesThisWeek: 1 })).not.toBe(key);
    expect(computeScenarioKey({ ...base, day: "Wed" })).not.toBe(key);
    expect(computeScenarioKey({ ...base, feedback: { "Tue:dinner": "ate" } })).not.toBe(key);
  });
});

/* -------------------------------------------------------------------------- */
/* Menu photo parsing                                                          */
/* -------------------------------------------------------------------------- */

describe("menu photo parsing (zod-validated)", () => {
  it("builds a full 7×4 WeekMenu, preserves originalName for non-English cells and omits it for English", async () => {
    const payload = makeMenuPayload();
    const { provider, calls } = scriptedProvider(() => ({
      text: `\`\`\`json\n${JSON.stringify(payload)}\n\`\`\``,
    }));
    const image = { mimeType: "image/jpeg", dataBase64: "aGVsbG8=" };
    const parsed = await parseMenuPhoto(provider, image);

    expect(calls).toHaveLength(1);
    expect(calls[0].json).toBe(true);
    expect(calls[0].messages[0].images).toEqual([image]);
    expect(parsed.provider).toBe("gemini");
    expect(parsed.model).toBe("fake-model");
    expect(parsed.menu.Mon.breakfast.name).toBe("Idli + Chutney");
    expect(parsed.menu.Mon.breakfast.originalName).toBe("இட்லி + சட்னி");
    expect(parsed.menu.Tue.dinner.name).toBe("Rice + Sambar");
    expect(parsed.menu.Tue.dinner.originalName).toBeUndefined();
    expect(flattenMenu(parsed.menu)).toHaveLength(28);
    expect(compareMenuToPhoto(parsed.menu).matches).toBe(true);
  });

  it("rejects non-JSON text and wrong shapes with a clear MenuParseError", async () => {
    const badJson = scriptedProvider(() => ({ text: "sorry, I can't read this" }));
    await expect(
      parseMenuPhoto(badJson.provider, { mimeType: "image/jpeg", dataBase64: "aGVsbG8=" }),
    ).rejects.toBeInstanceOf(MenuParseError);

    const missingSlot = makeMenuPayload();
    delete (missingSlot.days.Mon as Record<string, unknown>).dinner;
    const badShape = scriptedProvider(() => ({ text: JSON.stringify(missingSlot) }));
    await expect(
      parseMenuPhoto(badShape.provider, { mimeType: "image/jpeg", dataBase64: "aGVsbG8=" }),
    ).rejects.toThrow(/7-day × 4-slot menu shape/);
  });

  it("tolerates '&' vs '+' punctuation differences in the photo comparison", () => {
    const menu = JSON.parse(JSON.stringify(createSeedState("aarav").menu));
    for (const day of DAYS) {
      for (const slot of SLOTS) {
        menu[day][slot].name = PHOTO_MENU_EXPECTATION[day][slot].replace(/ \+ /g, " & ");
      }
    }
    const result = compareMenuToPhoto(menu);
    expect(result.matches).toBe(true);
    expect(result.matchedCells).toBe(28);
    expect(formatMenuGrid(menu).split("\n")).toHaveLength(8);
  });
});

/* -------------------------------------------------------------------------- */
/* Providers (network mocked)                                                  */
/* -------------------------------------------------------------------------- */

describe("LLM providers", () => {
  const originalFetch = globalThis.fetch;
  afterEach(() => {
    // restore fetch after each provider test
    globalThis.fetch = originalFetch;
  });

  it("calls Gemini generateContent, maps tools + thoughtSignature and parses usage", async () => {
    const body = {
      candidates: [
        {
          content: {
            parts: [
              { text: "hidden reasoning", thought: true },
              { text: "Checking menus." },
              {
                functionCall: { name: "search_menu", args: { query: "dinner" } },
                thoughtSignature: "sig-abc",
              },
            ],
          },
        },
      ],
      usageMetadata: { promptTokenCount: 12, candidatesTokenCount: 8, totalTokenCount: 20 },
    };
    const calls: { url: string; init: RequestInit }[] = [];
    globalThis.fetch = (async (input: string | URL | Request, init?: RequestInit) => {
      calls.push({ url: String(input), init: init ?? {} });
      return new Response(JSON.stringify(body), { status: 200 });
    }) as typeof fetch;

    const config = readLlmConfig(
      { LLM_PROVIDER: "gemini", GEMINI_API_KEY: "test-key", LLM_MODEL: "gemini-3.8-flash" },
      { ignoreDemoMode: true },
    );
    const provider = createLlmProvider(config);
    expect(provider).not.toBeNull();
    if (!provider) return;

    const result = await provider.generate({
      system: "Be brief.",
      messages: [
        { role: "user", content: "Find dinner." },
        {
          role: "assistant",
          toolCalls: [{ id: "c1", name: "search_menu", arguments: { query: "dinner" }, thoughtSignature: "sig" }],
        },
        { role: "tool", toolCallId: "c1", toolName: "search_menu", content: '{"ok":true}' },
      ],
      tools: AGENT_TOOL_DEFINITIONS,
      temperature: 0,
    });

    expect(calls).toHaveLength(1);
    expect(calls[0].url).toContain("/models/gemini-3.8-flash:generateContent");
    const headers = calls[0].init.headers as Record<string, string>;
    expect(headers["x-goog-api-key"]).toBe("test-key");
    const sent = JSON.parse(String(calls[0].init.body));
    expect(sent.systemInstruction.parts[0].text).toBe("Be brief.");
    expect(sent.tools[0].functionDeclarations).toHaveLength(AGENT_TOOL_NAMES.length);
    expect(sent.contents[0]).toEqual({ role: "user", parts: [{ text: "Find dinner." }] });
    expect(sent.contents[1].role).toBe("model");
    expect(sent.contents[1].parts[0].functionCall.name).toBe("search_menu");
    expect(sent.contents[1].parts[0].thoughtSignature).toBe("sig");
    expect(sent.contents[2].role).toBe("user");
    expect(sent.contents[2].parts[0].functionResponse.response).toEqual({ ok: true });

    expect(result.text).toBe("Checking menus.");
    expect(result.toolCalls).toEqual([
      expect.objectContaining({ name: "search_menu", arguments: { query: "dinner" }, thoughtSignature: "sig-abc" }),
    ]);
    expect(result.usage).toEqual({ inputTokens: 12, outputTokens: 8, totalTokens: 20 });
    expect(result.provider).toBe("gemini");
    expect(result.model).toBe("gemini-3.8-flash");
    expect(result.durationMs).toBeGreaterThanOrEqual(0);
  });

  it("calls an OpenAI-compatible chat completions endpoint and parses tool calls", async () => {
    const calls: { url: string; init: RequestInit }[] = [];
    globalThis.fetch = (async (input: string | URL | Request, init?: RequestInit) => {
      calls.push({ url: String(input), init: init ?? {} });
      return new Response(
        JSON.stringify({
          choices: [
            {
              message: {
                content: null,
                tool_calls: [
                  {
                    id: "call_1",
                    function: {
                      name: "fetch_food_coupons",
                      arguments: '{"restaurantId":"r-rolls-co"}',
                    },
                  },
                ],
              },
            },
          ],
          usage: { prompt_tokens: 9, completion_tokens: 4, total_tokens: 13 },
        }),
        { status: 200 },
      );
    }) as typeof fetch;

    const config = readLlmConfig(
      {
        LLM_PROVIDER: "openai-compatible",
        OPENAI_COMPAT_API_KEY: "compat-key",
        OPENAI_COMPAT_BASE_URL: "https://compat.test/v1",
        OPENAI_COMPAT_MODEL: "gpt-4.1-mini",
      },
      { ignoreDemoMode: true },
    );
    const provider = createLlmProvider(config);
    if (!provider) throw new Error("expected provider");
    const result = await provider.generate({
      system: "Sys",
      messages: [
        { role: "user", content: "Find coupons." },
        { role: "assistant", toolCalls: [{ id: "c0", name: "search_menu", arguments: { query: "dinner" } }] },
        { role: "tool", toolCallId: "c0", toolName: "search_menu", content: '{"ok":true}' },
      ],
      tools: AGENT_TOOL_DEFINITIONS,
    });

    expect(calls[0].url).toBe("https://compat.test/v1/chat/completions");
    const headers = calls[0].init.headers as Record<string, string>;
    expect(headers.authorization).toBe("Bearer compat-key");
    const sent = JSON.parse(String(calls[0].init.body));
    expect(sent.model).toBe("gpt-4.1-mini");
    expect(sent.messages[0]).toEqual({ role: "system", content: "Sys" });
    expect(sent.messages[2].role).toBe("assistant");
    expect(sent.messages[2].tool_calls[0].function.name).toBe("search_menu");
    expect(sent.messages[3]).toMatchObject({ role: "tool", tool_call_id: "c0", content: '{"ok":true}' });
    expect(sent.tools).toHaveLength(AGENT_TOOL_NAMES.length);
    expect(sent.tools.map((tool: { function: { name: string } }) => tool.function.name)).toEqual([
      ...AGENT_TOOL_NAMES,
    ]);
    expect(result.toolCalls).toEqual([
      { id: "call_1", name: "fetch_food_coupons", arguments: { restaurantId: "r-rolls-co" } },
    ]);
    expect(result.usage).toEqual({ inputTokens: 9, outputTokens: 4, totalTokens: 13 });
    expect(result.provider).toBe("openai-compatible");
  });

  it("throws LlmHttpError with status and detail on non-retryable failures", async () => {
    let hits = 0;
    globalThis.fetch = (async () => {
      hits += 1;
      return new Response(JSON.stringify({ error: { message: "model not found" } }), { status: 400 });
    }) as typeof fetch;

    const provider = createLlmProvider(
      {
        provider: "gemini",
        apiKey: "key",
        model: "missing-model",
        demoMode: false,
        configured: true,
      },
      { retries: 0 },
    );
    if (!provider) throw new Error("expected provider");
    await expect(
      provider.generate({ system: "s", messages: [{ role: "user", content: "hi" }] }),
    ).rejects.toMatchObject({ name: "LlmHttpError", status: 400, detail: "model not found" });
    expect(hits).toBe(1);

    const error = new LlmHttpError(503, "overloaded");
    expect(error.message).toBe("LLM request failed (503): overloaded");
  });

  it("extracts JSON from plain text and Markdown fences", () => {
    expect(extractJsonText('```json\n{"a":1}\n```')).toBe('{"a":1}');
    expect(extractJsonText('  {"a":1}  ')).toBe('{"a":1}');
    expect(extractJsonText('Here you go: {"a":1} thanks')).toBe('{"a":1}');
    expect(extractJsonText("[1,2]")).toBe("[1,2]");
  });
});

/* -------------------------------------------------------------------------- */
/* Cache: write / read / replay                                                */
/* -------------------------------------------------------------------------- */

describe("captured real-AI cache (menu.json + agent.json)", () => {
  async function makeSplitCache() {
    const { state, slot, result } = await makeRealResult();
    const scenarioKey = computeScenarioKey({
      profile: state.profile,
      menu: state.menu,
      ratings: state.ratings,
      history: state.history,
      feedback: state.feedback,
      spentThisMonth: state.spentThisMonth,
      day: state.clock.day,
      slot,
      nudgesThisWeek: 0,
    });
    const image = Buffer.from("fake menu image bytes");
    const menuCache: MenuCacheFile = {
      version: 1,
      capturedAt: "2026-12-19T10:00:00.000Z",
      provider: "gemini",
      model: "gemini-3.8-flash",
      menu: {
        imageSha256: sha256Hex(image),
        imageFile: "data/mess-menu.jpg",
        imageBytes: image.length,
        parsedAt: "2026-12-19T10:00:00.000Z",
        provider: "gemini",
        model: "gemini-3.8-flash",
        durationMs: 1200,
        menu: state.menu,
        matchesPhoto: true,
        matchedCells: 28,
        totalCells: 28,
        mismatches: [],
      },
    };
    const agentCache: AgentCacheFile = {
      version: 1,
      capturedAt: "2026-12-19T10:00:00.000Z",
      provider: "gemini",
      model: "gemini-3.8-flash",
      scenarios: [
        {
          scenarioKey,
          capturedAt: "2026-12-19T10:00:00.000Z",
          provider: "gemini",
          model: "gemini-3.8-flash",
          durationMs: 3400,
          llmRounds: 4,
          completedByGuardrail: false,
          toolEvents: [{ name: "search_menu", ok: true }],
          result,
        },
      ],
    };
    return { state, image, scenarioKey, result, menuCache, agentCache };
  }

  it("round-trips separate menu.json + agent.json files and replays tagged 'Cached from a real run'", async () => {
    const dir = makeTempDir();
    process.env.MESS_RESCUE_CACHE_DIR = dir;
    const { state, image, scenarioKey, result, menuCache, agentCache } =
      await makeSplitCache();

    expect(readMenuCache(dir)).toBeNull();
    expect(readAgentCache(dir)).toBeNull();

    const menuFile = writeMenuCache(menuCache, dir);
    expect(menuFile).toBe(menuCacheFilePath(dir));
    expect(path.basename(menuFile)).toBe(MENU_CACHE_FILE_NAME);
    expect(MENU_CACHE_FILE_NAME).toBe("menu.json");
    expect(fs.existsSync(menuFile)).toBe(true);

    const agentFile = writeAgentCache(agentCache, dir);
    expect(agentFile).toBe(agentCacheFilePath(dir));
    expect(path.basename(agentFile)).toBe(AGENT_CACHE_FILE_NAME);
    expect(AGENT_CACHE_FILE_NAME).toBe("agent.json");
    expect(fs.existsSync(agentFile)).toBe(true);

    const loadedMenu = readMenuCache(dir);
    expect(loadedMenu).not.toBeNull();
    if (!loadedMenu) return;
    expect(loadedMenu.model).toBe("gemini-3.8-flash");
    expect(findCachedMenu(loadedMenu, sha256Hex(image))?.menu.Tue.dinner.name).toBe(
      state.menu.Tue.dinner.name,
    );
    expect(findCachedMenu(loadedMenu, "other-hash")).toBeNull();

    const loadedAgent = readAgentCache(dir);
    expect(loadedAgent).not.toBeNull();
    if (!loadedAgent) return;
    const scenario = findCachedScenario(loadedAgent, scenarioKey);
    expect(scenario).not.toBeNull();
    expect(findCachedScenario(loadedAgent, "nope")).toBeNull();

    if (!scenario) return;
    const replayed = replayCachedScenario(scenario, { clockLabel: "Tue 8:05 PM" });
    const label = "Cached from a real run · Gemini · gemini-3.8-flash";
    expect(replayed.copySource).toBe("cached");
    expect(replayed.aiLabel).toBe(label);
    expect(replayed.clockLabel).toBe("Tue 8:05 PM");
    expect(replayed.adapterMode).toBe("simulated");
    expect(replayed.picks).toEqual(result.picks);
    expect(replayed.cart).toEqual(result.cart);
    expect(replayed.nudgeCopy).toBe(result.nudgeCopy);
    expect(replayed.trace.length).toBe(result.trace.length);
    for (const entry of replayed.trace) {
      expect(entry.source).toBe("cache");
      expect(entry.sourceLabel).toBe(label);
      expect(entry.mode).toBe("simulated");
    }
    // Original in-memory result was not mutated.
    expect(result.trace[0].source).toBe("rules");
    expect(result.copySource).toBe("rules");
    // Replayed reference isn't shared with the cached object.
    replayed.picks[0].reason = "changed";
    expect(scenario.result.picks[0].reason).not.toBe("changed");
  });

  it("committed capture: menu.json matches the photo and agent.json replays the seeded Aarav scenario offline", () => {
    const cacheDir = path.join(process.cwd(), "data", "cache");
    const menuCache = readMenuCache(cacheDir);
    expect(menuCache).not.toBeNull();
    if (!menuCache) return;
    expect(menuCache.provider).toBe("gemini");
    expect(menuCache.model).toBe("gemini-3.8-flash");
    expect(menuCache.menu.durationMs).toBeGreaterThan(0);
    expect(menuCache.menu.mismatches).toEqual([]);
    const comparison = compareMenuToPhoto(menuCache.menu.menu);
    expect(comparison.matches).toBe(true);
    expect(comparison.matchedCells).toBe(28);
    expect(menuCache.menu.matchesPhoto).toBe(true);

    const agentCache = readAgentCache(cacheDir);
    expect(agentCache).not.toBeNull();
    if (!agentCache) return;
    expect(agentCache.provider).toBe("gemini");
    expect(agentCache.model).toBe("gemini-3.8-flash");

    const state = createSeedState("aarav");
    const slot = slotForMinutes(state.clock.minutes);
    const scenarioKey = computeScenarioKey({
      profile: state.profile,
      menu: state.menu,
      ratings: state.ratings,
      history: state.history,
      feedback: state.feedback,
      spentThisMonth: state.spentThisMonth,
      day: state.clock.day,
      slot,
      nudgesThisWeek: state.nudgesThisWeek,
    });
    const scenario = findCachedScenario(agentCache, scenarioKey);
    expect(scenario).not.toBeNull();
    if (!scenario) return;
    const replayed = replayCachedScenario(scenario, { clockLabel: formatClock(state.clock) });
    expect(replayed.copySource).toBe("cached");
    expect(replayed.aiLabel).toMatch(/^Cached from a real run · Gemini · gemini-3.8-flash$/);
    expect(replayed.picks.length).toBeGreaterThan(0);
    for (const pick of replayed.picks) {
      expect(pick.payable).toBeLessThanOrEqual(state.profile.perMealCap);
      expect(pick.payable).toBe(pick.pricing.toPay);
    }
    expect(replayed.cart?.pricing.toPay).toBe(replayed.picks[0].payable);
    expect(replayed.trace.length).toBeGreaterThan(0);
    expect(replayed.trace.every((entry) => entry.source === "cache")).toBe(true);
  });

  it("throws CacheReadError for corrupt or invalid menu.json and agent.json", () => {
    const dir = makeTempDir();
    process.env.MESS_RESCUE_CACHE_DIR = dir;
    fs.writeFileSync(menuCacheFilePath(dir), "{ nope", "utf8");
    expect(() => readMenuCache(dir)).toThrow(CacheReadError);
    fs.writeFileSync(menuCacheFilePath(dir), JSON.stringify({ version: 2 }), "utf8");
    expect(() => readMenuCache(dir)).toThrow(/menu\.json failed validation/);

    fs.writeFileSync(agentCacheFilePath(dir), "{ nope", "utf8");
    expect(() => readAgentCache(dir)).toThrow(CacheReadError);
    fs.writeFileSync(agentCacheFilePath(dir), JSON.stringify({ version: 2 }), "utf8");
    expect(() => readAgentCache(dir)).toThrow(/agent\.json failed validation/);
  });
});
