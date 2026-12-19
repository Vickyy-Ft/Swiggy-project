import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { POST as postAgent } from "@/app/api/agent/route";
import { POST as postParseMenu } from "@/app/api/parse-menu/route";
import { runRescueAgent } from "@/lib/agent/rescue";
import { formatClock, slotForMinutes } from "@/lib/format";
import {
  sha256Hex,
  writeAgentCache,
  writeMenuCache,
  type AgentCacheFile,
  type MenuCacheFile,
} from "@/lib/llm/cache";
import { computeScenarioKey } from "@/lib/llm/scenario";
import { createSeedState } from "@/lib/state/seed";
import { createRescueClient } from "@/lib/swiggy/client";

const IMAGE_BYTES = Buffer.from("fake jpeg bytes for the menu photo");
const IMAGE_SHA = sha256Hex(IMAGE_BYTES);
const ENV_KEYS = ["DEMO_MODE", "GEMINI_API_KEY", "OPENAI_COMPAT_API_KEY", "MESS_RESCUE_CACHE_DIR"] as const;
const savedEnv: Partial<Record<(typeof ENV_KEYS)[number], string | undefined>> = {};

function setEnv(key: (typeof ENV_KEYS)[number], value: string | undefined) {
  if (value === undefined) delete process.env[key];
  else process.env[key] = value;
}

beforeEach(() => {
  for (const key of ENV_KEYS) savedEnv[key] = process.env[key];
  setEnv("DEMO_MODE", "1");
  setEnv("MESS_RESCUE_CACHE_DIR", fs.mkdtempSync(path.join(os.tmpdir(), "mess-rescue-api-")));
});

afterEach(() => {
  for (const key of ENV_KEYS) setEnv(key, savedEnv[key]);
});

async function cachedScenario() {
  const state = createSeedState("aarav");
  const slot = slotForMinutes(state.clock.minutes);
  const client = createRescueClient();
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
  if (!outcome.result) throw new Error("expected seeded rule result");
  const scenarioInput = {
    profile: state.profile,
    menu: state.menu,
    ratings: state.ratings,
    history: state.history,
    feedback: state.feedback,
    spentThisMonth: state.spentThisMonth,
    day: state.clock.day,
    slot,
    nudgesThisWeek: 0,
  };
  const scenarioKey = computeScenarioKey(scenarioInput);
  const menuCache: MenuCacheFile = {
    version: 1,
    capturedAt: "2026-12-19T10:00:00.000Z",
    provider: "gemini",
    model: "gemini-3.8-flash",
    menu: {
      imageSha256: IMAGE_SHA,
      imageFile: "data/mess-menu.jpg",
      imageBytes: IMAGE_BYTES.length,
      parsedAt: "2026-12-19T10:00:00.000Z",
      provider: "gemini",
      model: "gemini-3.8-flash",
      durationMs: 2100,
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
        durationMs: 1600,
        llmRounds: 4,
        completedByGuardrail: false,
        toolEvents: [{ name: "search_menu", ok: true }],
        result: outcome.result,
      },
    ],
  };
  writeMenuCache(menuCache);
  writeAgentCache(agentCache);
  const requestBody = {
    ...scenarioInput,
    clockLabel: "Tue 8:10 PM",
    nudgedMeals: [] as string[],
  };
  return { state, cache: { menu: menuCache, agent: agentCache }, scenarioKey, requestBody };
}

function jsonRequest(url: string, body: unknown): Request {
  return new Request(url, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
}

describe("POST /api/agent in DEMO_MODE", () => {
  it("replays the captured run for a matching scenario, tagged 'Cached from a real run'", async () => {
    const { requestBody, cache, scenarioKey } = await cachedScenario();
    const response = await postAgent(jsonRequest("http://localhost/api/agent", requestBody));
    expect(response.status).toBe(200);
    const payload = await response.json();
    expect(payload.source).toBe("cached");
    expect(payload.label).toBe("Cached from a real run");
    expect(payload.provider).toBe("gemini");
    expect(payload.model).toBe("gemini-3.8-flash");
    expect(payload.scenarioKey).toBe(scenarioKey);
    expect(payload.cachedAt).toBe(cache.agent.capturedAt);

    const result = payload.result;
    expect(result.copySource).toBe("cached");
    expect(result.aiLabel).toBe("Cached from a real run · Gemini · gemini-3.8-flash");
    expect(result.clockLabel).toBe("Tue 8:10 PM");
    expect(result.adapterMode).toBe("simulated");
    expect(result.picks[0].item.id).toBe("butter-chicken-roll");
    expect(result.picks[0].payable).toBe(77);
    expect(result.cart.pricing.toPay).toBe(77);
    expect(result.trace.length).toBeGreaterThan(0);
    for (const entry of result.trace) {
      expect(entry.mode).toBe("simulated");
      expect(entry.source).toBe("cache");
      expect(entry.sourceLabel).toBe("Cached from a real run · Gemini · gemini-3.8-flash");
      expect(entry.tool).not.toMatch(/order|pay|confirm|checkout/i);
    }
  });

  it("signals rule-based fallback (simulated) for a scenario that was not captured", async () => {
    const { requestBody } = await cachedScenario();
    const response = await postAgent(
      jsonRequest("http://localhost/api/agent", {
        ...requestBody,
        spentThisMonth: requestBody.spentThisMonth + 1,
      }),
    );
    expect(response.status).toBe(200);
    const payload = await response.json();
    expect(payload.source).toBe("fallback");
    expect(payload.reason).toContain("No cached real-AI run matches");
    expect(payload.result).toBeUndefined();
  });

  it("signals rule-based fallback when no capture file exists yet", async () => {
    const { requestBody } = await cachedScenario();
    // Point at a different empty directory than the one the cache was written to.
    const emptyDir = fs.mkdtempSync(path.join(os.tmpdir(), "mess-rescue-empty-"));
    setEnv("MESS_RESCUE_CACHE_DIR", emptyDir);
    const response = await postAgent(jsonRequest("http://localhost/api/agent", requestBody));
    expect(response.status).toBe(200);
    const payload = await response.json();
    expect(payload.source).toBe("fallback");
    expect(payload.reason).toContain("no captured run exists yet");
  });

  it("rejects malformed agent requests with a 400", async () => {
    const badSchema = await postAgent(jsonRequest("http://localhost/api/agent", { hello: "world" }));
    expect(badSchema.status).toBe(400);
    const badSchemaBody = await badSchema.json();
    expect(badSchemaBody.error).toBe("Invalid agent request");
    expect(badSchemaBody.source).toBe("fallback");

    const badJson = await postAgent(
      new Request("http://localhost/api/agent", { method: "POST", body: "not-json" }),
    );
    expect(badJson.status).toBe(400);
  });
});

describe("POST /api/parse-menu in DEMO_MODE", () => {
  function upload(bytes: Buffer, name = "mess-menu.jpg", type = "image/jpeg") {
    const form = new FormData();
    form.append("file", new File([new Uint8Array(bytes)], name, { type }));
    return new Request("http://localhost/api/parse-menu", { method: "POST", body: form });
  }

  it("replays the cached vision parse only for the captured photo", async () => {
    const { cache } = await cachedScenario();
    const response = await postParseMenu(upload(IMAGE_BYTES));
    expect(response.status).toBe(200);
    const payload = await response.json();
    expect(payload.source).toBe("cached");
    expect(payload.provider).toBe("gemini");
    expect(payload.model).toBe("gemini-3.8-flash");
    expect(payload.durationMs).toBe(cache.menu.menu.durationMs);
    expect(payload.cachedAt).toBe(cache.menu.capturedAt);
    expect(payload.menu).toEqual(cache.menu.menu.menu);
    expect(payload.menu.Tue.dinner.name).toBe(cache.menu.menu.menu.Tue.dinner.name);
    expect(payload.photoNote).toContain("Replayed from the captured real vision run");
  });

  it("returns a clear 404 for a different photo in DEMO_MODE=1", async () => {
    await cachedScenario();
    const response = await postParseMenu(upload(Buffer.from("some other photo")));
    expect(response.status).toBe(404);
    const payload = await response.json();
    expect(payload.error).toBe("Photo not in the cached run");
    expect(payload.detail).toContain("data/mess-menu.jpg");
    expect(payload.detail).toContain("npm run capture");
  });

  it("returns a clear 404 when no capture exists yet", async () => {
    setEnv("MESS_RESCUE_CACHE_DIR", fs.mkdtempSync(path.join(os.tmpdir(), "mess-rescue-empty-")));
    const response = await postParseMenu(upload(IMAGE_BYTES));
    expect(response.status).toBe(404);
    const payload = await response.json();
    expect(payload.error).toBe("No cached menu parse");
    expect(payload.detail).toContain("npm run capture");
  });

  it("validates the upload before touching the cache", async () => {
    const missing = await postParseMenu(
      new Request("http://localhost/api/parse-menu", { method: "POST", body: new FormData() }),
    );
    expect(missing.status).toBe(400);
    expect((await missing.json()).error).toBe("No photo received");

    const wrongType = await postParseMenu(upload(Buffer.from("hello"), "notes.txt", "text/plain"));
    expect(wrongType.status).toBe(415);
    expect((await wrongType.json()).error).toBe("Unsupported file");

    const empty = await postParseMenu(upload(Buffer.alloc(0), "empty.jpg", "image/jpeg"));
    expect(empty.status).toBe(400);
    expect((await empty.json()).error).toBe("Empty file");
  });
});
