import { NextResponse } from "next/server";
import {
  CacheReadError,
  findCachedMenu,
  readCaptureCache,
  sha256Hex,
} from "@/lib/llm/cache";
import { readLlmConfig } from "@/lib/llm/config";
import { parseMenuPhoto } from "@/lib/llm/menu-parse";
import { createLlmProvider } from "@/lib/llm/providers";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_UPLOAD_BYTES = 12 * 1024 * 1024;

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

function jsonError(error: string, detail: string, status: number) {
  return NextResponse.json({ error, detail }, { status });
}

function looksLikeImage(file: File): boolean {
  if (file.type.startsWith("image/")) return true;
  return /\.(jpe?g|png|webp|gif|heic|heif|avif)$/i.test(file.name);
}

function mimeTypeFor(file: File): string {
  if (file.type.startsWith("image/")) return file.type;
  const name = file.name.toLowerCase();
  if (name.endsWith(".png")) return "image/png";
  if (name.endsWith(".webp")) return "image/webp";
  if (name.endsWith(".gif")) return "image/gif";
  return "image/jpeg";
}

/**
 * Mess-menu photo -> validated WeekMenu. Keys stay server-side.
 * DEMO_MODE=1 replays the captured real vision run ("Cached from a real run").
 */
export async function POST(request: Request) {
  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return jsonError(
      "Invalid upload",
      "Send the menu photo as multipart/form-data under the field 'file'.",
      400,
    );
  }

  const file = form.get("file");
  if (!(file instanceof File)) {
    return jsonError("No photo received", "Attach an image under the field 'file'.", 400);
  }
  if (!looksLikeImage(file)) {
    return jsonError(
      "Unsupported file",
      "Upload a JPEG, PNG or WebP photo of the mess menu.",
      415,
    );
  }
  if (file.size === 0) {
    return jsonError("Empty file", "The uploaded photo is 0 bytes.", 400);
  }
  if (file.size > MAX_UPLOAD_BYTES) {
    return jsonError(
      "Photo too large",
      `Photos must be ${Math.round(MAX_UPLOAD_BYTES / (1024 * 1024))} MB or smaller.`,
      413,
    );
  }

  const bytes = Buffer.from(await file.arrayBuffer());
  const imageSha256 = sha256Hex(bytes);
  const config = readLlmConfig();

  if (config.demoMode) {
    let cache;
    try {
      cache = readCaptureCache();
    } catch (error) {
      const detail =
        error instanceof CacheReadError ? error.message : errorMessage(error);
      return jsonError("Captured cache unreadable", detail, 500);
    }
    if (!cache) {
      return jsonError(
        "No cached menu parse",
        "DEMO_MODE=1 replays the captured real-AI run in data/cache/real-ai-run.json. Run `npm run capture` while online once, or set DEMO_MODE=0 with an API key in .env.",
        404,
      );
    }
    const cached = findCachedMenu(cache, imageSha256);
    if (!cached) {
      return jsonError(
        "Photo not in the cached run",
        `DEMO_MODE=1 only replays the photo captured from ${cachedMenuFile(cache)}. Upload that photo, run \`npm run capture\` with this photo, or set DEMO_MODE=0 to parse a new photo live.`,
        404,
      );
    }
    return NextResponse.json({
      menu: cached.menu,
      source: "cached",
      provider: cached.provider,
      model: cached.model,
      durationMs: cached.durationMs,
      cachedAt: cache.capturedAt,
      photoNote:
        "Replayed from the captured real vision run. Menu cells are cached output, not a fresh call.",
    });
  }

  if (!config.configured) {
    return jsonError(
      "LLM not configured",
      "No API key is available for the menu parser. Add GEMINI_API_KEY (or OPENAI_COMPAT_API_KEY with LLM_PROVIDER=openai-compatible) to .env, or set DEMO_MODE=1 to replay a captured run.",
      503,
    );
  }

  const provider = createLlmProvider(config);
  if (!provider) {
    return jsonError("LLM not configured", "Missing provider key or model name.", 503);
  }

  try {
    const parsed = await parseMenuPhoto(provider, {
      mimeType: mimeTypeFor(file),
      dataBase64: bytes.toString("base64"),
    });
    return NextResponse.json({
      menu: parsed.menu,
      source: "parsed",
      provider: parsed.provider,
      model: parsed.model,
      durationMs: parsed.durationMs,
      usage: parsed.usage,
    });
  } catch (error) {
    return jsonError(
      "Menu parse failed",
      errorMessage(error),
      502,
    );
  }
}

function cachedMenuFile(cache: { menu: { imageFile: string } }): string {
  return cache.menu.imageFile || "data/mess-menu.jpg";
}
