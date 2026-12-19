/**
 * Capture one real AI run for offline demo replay.
 *
 *   npm run capture
 *
 * Needs a real key in .env (or the environment). Calls the configured provider
 * (Gemini by default, or the OpenAI-compatible provider) to:
 *   1. parse data/mess-menu.jpg into a validated WeekMenu,
 *   2. run the LLM tool-calling rescue agent for seeded Aarav at Tue dinner
 *      against the mock Swiggy adapter,
 *   3. generate the nudge/card copy.
 *
 * Saves the results to data/cache/menu.json (vision parse) and
 * data/cache/agent.json (agent scenario). `DEMO_MODE=1` replays these files
 * tagged "Cached from a real run"; rule-based fallbacks keep working even if
 * this script fails. Never places an order or calls a real Swiggy API.
 */
import fs from "node:fs";
import path from "node:path";
import { pricingForProfile } from "../lib/budget/budget";
import { formatClock, slotForMinutes } from "../lib/format";
import { runLlmRescueAgent } from "../lib/llm/agent-loop";
import {
  sha256Hex,
  writeAgentCache,
  writeMenuCache,
  type AgentCacheFile,
  type MenuCacheFile,
} from "../lib/llm/cache";
import { llmSourceLabel, readLlmConfig } from "../lib/llm/config";
import { loadEnvFiles } from "../lib/llm/env";
import { parseMenuPhoto } from "../lib/llm/menu-parse";
import { compareMenuToPhoto, formatMenuGrid } from "../lib/llm/menu-photo";
import { createLlmProvider } from "../lib/llm/providers";
import { computeScenarioKey } from "../lib/llm/scenario";
import { createSeedState } from "../lib/state/seed";
import { createMockSwiggyAdapter } from "../lib/swiggy/mock";
import { traceAdapter } from "../lib/swiggy/traced";

const IMAGE_FILE = "data/mess-menu.jpg";

function fail(message: string): never {
  throw new Error(message);
}

async function main(): Promise<void> {
  loadEnvFiles([".env.local", ".env"]);
  const config = readLlmConfig(process.env, { ignoreDemoMode: true });
  if (!config.apiKey) {
    fail(
      config.provider === "gemini"
        ? "GEMINI_API_KEY is missing. Add it to .env (or set LLM_PROVIDER=openai-compatible with OPENAI_COMPAT_API_KEY) and re-run `npm run capture`."
        : "OPENAI_COMPAT_API_KEY is missing. Add it to .env and re-run `npm run capture`.",
    );
  }
  const provider = createLlmProvider(config, {
    timeoutMs: Number(process.env.LLM_TIMEOUT_MS) || 180_000,
    retries: 2,
  });
  if (!provider) fail("Could not create an LLM provider (missing key or model).");

  const label = llmSourceLabel({ provider: provider.id, model: provider.model });
  console.log(`Mess Rescue capture — live LLM: ${label} (keys stay server-side; mock Swiggy adapter)`);
  console.log("");

  /* ---------- 1. Vision parse of the mess menu photo ---------- */

  const imagePath = path.resolve(process.cwd(), IMAGE_FILE);
  if (!fs.existsSync(imagePath)) fail(`Menu photo not found at ${IMAGE_FILE}.`);
  const imageBytes = fs.readFileSync(imagePath);
  const imageSha256 = sha256Hex(imageBytes);
  const mimeType = IMAGE_FILE.toLowerCase().endsWith(".png") ? "image/png" : "image/jpeg";

  console.log(`→ [1/3] Vision parse ${IMAGE_FILE} (${imageBytes.length.toLocaleString("en-IN")} bytes)…`);
  const parsedAt = new Date().toISOString();
  const parsed = await parseMenuPhoto(provider, {
    mimeType,
    dataBase64: imageBytes.toString("base64"),
  });
  const comparison = compareMenuToPhoto(parsed.menu);

  console.log(`  Parsed in ${(parsed.durationMs / 1000).toFixed(1)} s using ${llmSourceLabel({ provider: parsed.provider === "openai-compatible" ? "openai-compatible" : "gemini", model: parsed.model })}`);
  if (parsed.usage) {
    console.log(
      `  Tokens: input ${parsed.usage.inputTokens ?? "?"}, output ${parsed.usage.outputTokens ?? "?"}, total ${parsed.usage.totalTokens ?? "?"}`,
    );
  }
  console.log("  Parsed menu:");
  for (const line of formatMenuGrid(parsed.menu).split("\n")) console.log(`    ${line}`);
  console.log(
    `  Photo match: ${comparison.matches ? "MATCH" : "MISMATCH"} (${comparison.matchedCells}/${comparison.totalCells} cells) against data/mess-menu.jpg transcription`,
  );
  if (comparison.mismatches.length > 0) {
    for (const mismatch of comparison.mismatches) {
      console.log(
        `    - ${mismatch.day} ${mismatch.slot}: expected "${mismatch.expected}", parsed "${mismatch.actual}"`,
      );
    }
  }
  console.log("");

  /* ---------- 2 + 3. Live agent tool loop + copy for the seeded scenario ---------- */

  const state = createSeedState("aarav");
  const slot = slotForMinutes(state.clock.minutes);
  const clockLabel = formatClock(state.clock);
  const scenarioInput = {
    profile: state.profile,
    menu: state.menu,
    ratings: state.ratings,
    history: state.history,
    feedback: state.feedback,
    spentThisMonth: state.spentThisMonth,
    day: state.clock.day,
    slot,
    nudgesThisWeek: state.nudgesThisWeek,
  };
  const scenarioKey = computeScenarioKey(scenarioInput);

  console.log(
    `→ [2/3] Agent tool loop for ${state.profile.name} · ${state.clock.day} ${slot} (${clockLabel}) against the mock Swiggy adapter…`,
  );
  const mock = createMockSwiggyAdapter({ pricing: pricingForProfile(state.profile) });
  const traced = traceAdapter(mock, {
    mode: "simulated",
    source: "llm",
    sourceLabel: `${label} · mock adapter`,
  });
  const agentStartedAt = performance.now();
  const outcome = await runLlmRescueAgent({
    provider,
    traced,
    profile: state.profile,
    menu: state.menu,
    ratings: state.ratings,
    history: state.history,
    feedback: state.feedback,
    spentThisMonth: state.spentThisMonth,
    day: state.clock.day,
    slot,
    clockLabel,
    nudgesThisWeek: state.nudgesThisWeek,
    nudgedMeals: state.nudgedMeals,
  });
  const agentWallMs = Math.max(0, Math.round(performance.now() - agentStartedAt));

  if (outcome.status !== "nudged" && outcome.status !== "no-picks") {
    fail(`The live agent returned status "${outcome.status}" instead of nudging or returning no picks.`);
  }
  if (!outcome.result) fail("The live agent returned no rescue result.");

  console.log(
    `  Finished in ${(agentWallMs / 1000).toFixed(1)} s · ${outcome.llmRounds} LLM round${outcome.llmRounds === 1 ? "" : "s"}${outcome.completedByGuardrail ? " · cart completed by guardrail" : ""}`,
  );
  console.log(
    `  Tool calls (${outcome.toolEvents.length}): ${outcome.toolEvents.map((event) => `${event.name}${event.ok ? "" : " (rejected)"}`).join(" → ") || "none"}`,
  );
  if (outcome.toolEvents.some((event) => !event.ok)) {
    for (const event of outcome.toolEvents.filter((entry) => !entry.ok)) {
      console.log(`    · ${event.name} rejected: ${event.error ?? "unknown error"}`);
    }
  }
  console.log(`  Picks (cap ₹${state.profile.perMealCap} payable, after coupon, fee & tax):`);
  for (const [index, pick] of outcome.result.picks.entries()) {
    console.log(
      `    ${index + 1}. ${pick.item.name} · ${pick.item.restaurantName} · item ₹${pick.item.price} → pay ₹${pick.payable}${pick.coupon ? ` with ${pick.coupon.code}` : " (no coupon)"}`,
    );
  }
  console.log(`  Staged cart: ${outcome.result.cart ? `${outcome.result.cart.restaurantName} · to pay ₹${outcome.result.cart.pricing.toPay} · coupon ${outcome.result.cart.coupon?.code ?? "none"} · savings ₹${outcome.result.savings}` : "none"}`);
  console.log(`  Nudge copy: "${outcome.result.nudgeCopy}"`);
  console.log(`  Card copy: "${outcome.result.cardCopy}"`);
  console.log("");

  /* ---------- Save the captured run ---------- */

  const capturedAt = new Date().toISOString();
  const menuCache: MenuCacheFile = {
    version: 1,
    capturedAt,
    provider: config.provider,
    model: provider.model,
    menu: {
      imageSha256,
      imageFile: IMAGE_FILE,
      imageBytes: imageBytes.length,
      parsedAt,
      provider: parsed.provider === "openai-compatible" ? "openai-compatible" : "gemini",
      model: parsed.model,
      durationMs: parsed.durationMs,
      menu: parsed.menu,
      matchesPhoto: comparison.matches,
      matchedCells: comparison.matchedCells,
      totalCells: comparison.totalCells,
      mismatches: comparison.mismatches,
      ...(parsed.usage ? { usage: parsed.usage } : {}),
    },
  };
  const agentCache: AgentCacheFile = {
    version: 1,
    capturedAt,
    provider: config.provider,
    model: provider.model,
    scenarios: [
      {
        scenarioKey,
        capturedAt,
        provider: config.provider,
        model: provider.model,
        durationMs: outcome.durationMs,
        llmRounds: outcome.llmRounds,
        completedByGuardrail: outcome.completedByGuardrail,
        toolEvents: outcome.toolEvents,
        result: outcome.result,
      },
    ],
  };
  const savedMenuPath = writeMenuCache(menuCache);
  const savedAgentPath = writeAgentCache(agentCache);
  const totalSeconds = ((parsed.durationMs + agentWallMs) / 1000).toFixed(1);

  console.log(`→ [3/3] Saved captured menu parse to ${path.relative(process.cwd(), savedMenuPath)}`);
  console.log(`        Saved captured agent run to ${path.relative(process.cwd(), savedAgentPath)}`);
  console.log("");
  console.log("Capture report");
  console.log(`  Provider + model: ${label}`);
  console.log(`  Elapsed: ${totalSeconds} s total (vision ${(parsed.durationMs / 1000).toFixed(1)} s, agent+copy ${(agentWallMs / 1000).toFixed(1)} s)`);
  console.log(`  Parsed menu: ${formatMenuGrid(parsed.menu).split("\n").length - 1} rows read`);
  console.log(
    `  Matches the photo: ${comparison.matches ? `yes (${comparison.matchedCells}/${comparison.totalCells} cells)` : `no (${comparison.matchedCells}/${comparison.totalCells} cells; see mismatches above)`}`,
  );
  console.log(`  Scenario key: ${scenarioKey.slice(0, 16)}… (seeded Aarav, Tue dinner, sample week menu)`);
  console.log(
    `  Replay: DEMO_MODE=1 tags the menu "Cached from a real run" and replays the nudge/cart; any other scenario falls back to the rule-based agent (simulated).`,
  );
}

main().catch((error: unknown) => {
  const detail = error instanceof Error ? error.message : String(error);
  console.error("");
  console.error(`Capture failed: ${detail}`);
  console.error(
    "No cache file was written. The fixture / rule-based fallback still works offline; fix the reason above and re-run `npm run capture`.",
  );
  process.exitCode = 1;
});
