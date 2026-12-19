import type { LlmConfig } from "@/lib/llm/config";
import type {
  LlmGenerateRequest,
  LlmGenerateResult,
  LlmMessage,
  LlmProvider,
  LlmToolCall,
  LlmToolDefinition,
  LlmUsage,
} from "@/lib/llm/types";

export class LlmHttpError extends Error {
  readonly status: number;
  readonly detail: string;

  constructor(status: number, detail: string) {
    super(`LLM request failed (${status}): ${detail}`);
    this.name = "LlmHttpError";
    this.status = status;
    this.detail = detail;
  }
}

export interface ProviderOptions {
  timeoutMs?: number;
  retries?: number;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function summarizeErrorBody(text: string): string {
  if (!text) return "empty error response";
  try {
    const parsed = JSON.parse(text) as {
      error?: { message?: string; status?: string; code?: number };
      message?: string;
    };
    return parsed.error?.message || parsed.message || text.slice(0, 500);
  } catch {
    return text.slice(0, 500);
  }
}

async function postJson(
  url: string,
  headers: Record<string, string>,
  body: unknown,
  options: ProviderOptions,
): Promise<unknown> {
  const timeoutMs =
    options.timeoutMs ?? (Number(process.env.LLM_TIMEOUT_MS) || 120_000);
  const retries = options.retries ?? 2;
  let attempt = 0;
  for (;;) {
    attempt += 1;
    try {
      const response = await fetch(url, {
        method: "POST",
        headers: { "content-type": "application/json", ...headers },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(timeoutMs),
      });
      const text = await response.text();
      if (!response.ok) {
        const detail = summarizeErrorBody(text);
        const retryable = response.status === 429 || response.status === 500 || response.status === 502 || response.status === 503 || response.status === 504;
        if (retryable && attempt <= retries) {
          await sleep(1500 * attempt);
          continue;
        }
        throw new LlmHttpError(response.status, detail);
      }
      return text ? (JSON.parse(text) as unknown) : {};
    } catch (error) {
      if (error instanceof LlmHttpError) throw error;
      const message = error instanceof Error ? error.message : String(error);
      if (attempt <= retries) {
        await sleep(1000 * attempt);
        continue;
      }
      throw new Error(`LLM request failed: ${message}`);
    }
  }
}

/* -------------------------------------------------------------------------- */
/* Gemini (generateContent REST)                                              */
/* -------------------------------------------------------------------------- */

function geminiType(type: unknown): unknown {
  if (typeof type !== "string") return type;
  const upper = type.toUpperCase();
  return upper === "OBJECT" || upper === "STRING" || upper === "NUMBER" || upper === "INTEGER" || upper === "BOOLEAN" || upper === "ARRAY"
    ? upper
    : type;
}

function toGeminiSchema(schema: unknown): unknown {
  if (Array.isArray(schema)) return schema.map(toGeminiSchema);
  if (!schema || typeof schema !== "object") return schema;
  const input = schema as Record<string, unknown>;
  const output: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(input)) {
    if (key === "additionalProperties" || key === "$schema" || key === "default") continue;
    if (key === "type") {
      output.type = geminiType(value);
    } else if (key === "properties" && value && typeof value === "object") {
      const properties: Record<string, unknown> = {};
      for (const [prop, propSchema] of Object.entries(value as Record<string, unknown>)) {
        properties[prop] = toGeminiSchema(propSchema);
      }
      output.properties = properties;
    } else if (key === "items") {
      output.items = toGeminiSchema(value);
    } else {
      output[key] = value;
    }
  }
  return output;
}

function toGeminiTools(tools: LlmToolDefinition[] | undefined): unknown[] | undefined {
  if (!tools || tools.length === 0) return undefined;
  return [
    {
      functionDeclarations: tools.map((tool) => ({
        name: tool.name,
        description: tool.description,
        parameters: toGeminiSchema(tool.parameters),
      })),
    },
  ];
}

function parseToolResponse(content: string): Record<string, unknown> {
  try {
    const parsed: unknown = JSON.parse(content);
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
      return parsed as Record<string, unknown>;
    }
    return { result: parsed };
  } catch {
    return { result: content };
  }
}

interface GeminiContent {
  role: "user" | "model";
  parts: Record<string, unknown>[];
}

function toGeminiContents(messages: LlmMessage[]): GeminiContent[] {
  const contents: GeminiContent[] = [];
  for (const message of messages) {
    if (message.role === "tool") {
      const part = {
        functionResponse: {
          name: message.toolName ?? "tool",
          response: parseToolResponse(message.content ?? ""),
        },
      };
      const last = contents[contents.length - 1];
      if (last && last.role === "user" && last.parts.every((entry) => "functionResponse" in entry)) {
        last.parts.push(part);
      } else {
        contents.push({ role: "user", parts: [part] });
      }
      continue;
    }

    if (message.role === "assistant") {
      const parts: Record<string, unknown>[] = [];
      if (message.content) parts.push({ text: message.content });
      for (const call of message.toolCalls ?? []) {
        parts.push({
          functionCall: { name: call.name, args: call.arguments },
          ...(call.thoughtSignature ? { thoughtSignature: call.thoughtSignature } : {}),
        });
      }
      if (parts.length === 0) continue;
      const last = contents[contents.length - 1];
      if (last && last.role === "model") last.parts.push(...parts);
      else contents.push({ role: "model", parts });
      continue;
    }

    const parts: Record<string, unknown>[] = [];
    if (message.content) parts.push({ text: message.content });
    for (const image of message.images ?? []) {
      parts.push({ inlineData: { mimeType: image.mimeType, data: image.dataBase64 } });
    }
    if (parts.length === 0) continue;
    contents.push({ role: "user", parts });
  }
  return contents;
}

class GeminiProvider implements LlmProvider {
  readonly id = "gemini" as const;
  readonly apiKey: string;
  readonly model: string;
  private readonly options: ProviderOptions;

  constructor(config: LlmConfig, options: ProviderOptions) {
    this.apiKey = config.apiKey;
    this.model = config.model.replace(/^models\//, "");
    this.options = options;
  }

  async generate(request: LlmGenerateRequest): Promise<LlmGenerateResult> {
    const startedAt = performance.now();
    const body: Record<string, unknown> = {
      systemInstruction: { parts: [{ text: request.system }] },
      contents: toGeminiContents(request.messages),
      generationConfig: {
        temperature: request.temperature ?? 0.2,
        maxOutputTokens: request.maxOutputTokens ?? 2048,
        ...(request.json && !request.tools?.length ? { responseMimeType: "application/json" } : {}),
      },
    };
    const tools = toGeminiTools(request.tools);
    if (tools) body.tools = tools;
    const thinkingBudget = process.env.GEMINI_THINKING_BUDGET;
    if (thinkingBudget != null && thinkingBudget !== "" && Number.isFinite(Number(thinkingBudget))) {
      (body.generationConfig as Record<string, unknown>).thinkingConfig = {
        thinkingBudget: Number(thinkingBudget),
      };
    }

    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(this.model)}:generateContent`;
    const payload = (await postJson(url, { "x-goog-api-key": this.apiKey }, body, this.options)) as {
      candidates?: {
        content?: {
          parts?: {
            text?: string;
            thought?: boolean;
            thoughtSignature?: string;
            functionCall?: {
              name?: string;
              args?: Record<string, unknown>;
              thoughtSignature?: string;
            };
          }[];
        };
        finishReason?: string;
      }[];
      promptFeedback?: { blockReason?: string };
      usageMetadata?: {
        promptTokenCount?: number;
        candidatesTokenCount?: number;
        totalTokenCount?: number;
      };
      error?: { message?: string };
    };

    if (payload.error?.message) throw new LlmHttpError(500, payload.error.message);
    if (payload.promptFeedback?.blockReason) {
      throw new Error(`Gemini blocked the prompt: ${payload.promptFeedback.blockReason}`);
    }
    const candidate = payload.candidates?.[0];
    const parts = candidate?.content?.parts ?? [];
    const text = parts
      .filter((part) => !part.thought && typeof part.text === "string")
      .map((part) => part.text)
      .join("")
      .trim();
    const toolCalls: LlmToolCall[] = [];
    parts.forEach((part, index) => {
      if (part.functionCall?.name) {
        const signature = part.thoughtSignature ?? part.functionCall.thoughtSignature;
        toolCalls.push({
          id: `gemini-call-${Date.now()}-${index}`,
          name: part.functionCall.name,
          arguments: part.functionCall.args ?? {},
          ...(signature ? { thoughtSignature: signature } : {}),
        });
      }
    });
    if (!text && toolCalls.length === 0) {
      throw new Error(
        candidate?.finishReason
          ? `Gemini returned no answer (finishReason: ${candidate.finishReason}).`
          : "Gemini returned an empty response.",
      );
    }

    const usage: LlmUsage | undefined = payload.usageMetadata
      ? {
          inputTokens: payload.usageMetadata.promptTokenCount,
          outputTokens: payload.usageMetadata.candidatesTokenCount,
          totalTokens: payload.usageMetadata.totalTokenCount,
        }
      : undefined;

    return {
      text,
      toolCalls,
      provider: this.id,
      model: this.model,
      durationMs: Math.max(0, Math.round(performance.now() - startedAt)),
      usage,
    };
  }
}

/* -------------------------------------------------------------------------- */
/* OpenAI-compatible chat completions                                         */
/* -------------------------------------------------------------------------- */

function toOpenAiMessages(system: string, messages: LlmMessage[]): Record<string, unknown>[] {
  const output: Record<string, unknown>[] = [{ role: "system", content: system }];
  for (const message of messages) {
    if (message.role === "tool") {
      output.push({
        role: "tool",
        tool_call_id: message.toolCallId ?? "call",
        content: message.content ?? "",
      });
      continue;
    }
    if (message.role === "assistant") {
      const entry: Record<string, unknown> = { role: "assistant", content: message.content ?? null };
      if (message.toolCalls?.length) {
        entry.tool_calls = message.toolCalls.map((call) => ({
          id: call.id,
          type: "function",
          function: { name: call.name, arguments: JSON.stringify(call.arguments) },
        }));
      }
      output.push(entry);
      continue;
    }
    if (message.images?.length) {
      const content: Record<string, unknown>[] = [];
      if (message.content) content.push({ type: "text", text: message.content });
      for (const image of message.images) {
        content.push({
          type: "image_url",
          image_url: { url: `data:${image.mimeType};base64,${image.dataBase64}` },
        });
      }
      output.push({ role: "user", content });
    } else {
      output.push({ role: "user", content: message.content ?? "" });
    }
  }
  return output;
}

class OpenAICompatibleProvider implements LlmProvider {
  readonly id = "openai-compatible" as const;
  readonly apiKey: string;
  readonly model: string;
  readonly baseUrl: string;
  private readonly options: ProviderOptions;

  constructor(config: LlmConfig, options: ProviderOptions) {
    this.apiKey = config.apiKey;
    this.model = config.model;
    this.baseUrl = (config.baseUrl ?? "https://api.openai.com/v1").replace(/\/+$/, "");
    this.options = options;
  }

  async generate(request: LlmGenerateRequest): Promise<LlmGenerateResult> {
    const startedAt = performance.now();
    const body: Record<string, unknown> = {
      model: this.model,
      messages: toOpenAiMessages(request.system, request.messages),
      temperature: request.temperature ?? 0.2,
      max_tokens: request.maxOutputTokens ?? 2048,
    };
    if (request.tools?.length) {
      body.tools = request.tools.map((tool) => ({
        type: "function",
        function: { name: tool.name, description: tool.description, parameters: tool.parameters },
      }));
      body.tool_choice = "auto";
    } else if (request.json) {
      body.response_format = { type: "json_object" };
    }

    const payload = (await postJson(
      `${this.baseUrl}/chat/completions`,
      { authorization: `Bearer ${this.apiKey}` },
      body,
      this.options,
    )) as {
      choices?: {
        message?: {
          content?: string | { type?: string; text?: string }[] | null;
          tool_calls?: { id?: string; function?: { name?: string; arguments?: string } }[];
        };
        finish_reason?: string;
      }[];
      usage?: { prompt_tokens?: number; completion_tokens?: number; total_tokens?: number };
      error?: { message?: string };
    };

    if (payload.error?.message) throw new LlmHttpError(500, payload.error.message);
    const message = payload.choices?.[0]?.message;
    let text = "";
    if (typeof message?.content === "string") text = message.content.trim();
    else if (Array.isArray(message?.content)) {
      text = message.content
        .map((part) => (typeof part === "string" ? part : part.text ?? ""))
        .join("")
        .trim();
    }
    const toolCalls: LlmToolCall[] = (message?.tool_calls ?? [])
      .filter((call) => call.function?.name)
      .map((call, index) => {
        let args: Record<string, unknown> = {};
        try {
          const parsed: unknown = JSON.parse(call.function?.arguments || "{}");
          if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
            args = parsed as Record<string, unknown>;
          }
        } catch {
          args = {};
        }
        return {
          id: call.id ?? `compat-call-${Date.now()}-${index}`,
          name: call.function?.name ?? "tool",
          arguments: args,
        };
      });
    if (!text && toolCalls.length === 0) {
      throw new Error(
        payload.choices?.[0]?.finish_reason
          ? `Provider returned no answer (finish_reason: ${payload.choices?.[0]?.finish_reason}).`
          : "Provider returned an empty response.",
      );
    }

    return {
      text,
      toolCalls,
      provider: this.id,
      model: this.model,
      durationMs: Math.max(0, Math.round(performance.now() - startedAt)),
      usage: payload.usage
        ? {
            inputTokens: payload.usage.prompt_tokens,
            outputTokens: payload.usage.completion_tokens,
            totalTokens: payload.usage.total_tokens,
          }
        : undefined,
    };
  }
}

export function createLlmProvider(
  config: LlmConfig,
  options: ProviderOptions = {},
): LlmProvider | null {
  if (!config.apiKey || !config.model) return null;
  if (config.provider === "openai-compatible") {
    return new OpenAICompatibleProvider(config, options);
  }
  return new GeminiProvider(config, options);
}

/** Strip a Markdown code fence if a model wrapped JSON in one. */
export function extractJsonText(text: string): string {
  const trimmed = text.trim();
  const fenced = /^```(?:json)?\s*([\s\S]*?)\s*```$/i.exec(trimmed);
  if (fenced) return fenced[1].trim();
  if (trimmed.startsWith("{") || trimmed.startsWith("[")) return trimmed;
  const start = trimmed.indexOf("{");
  const end = trimmed.lastIndexOf("}");
  if (start >= 0 && end > start) return trimmed.slice(start, end + 1);
  const arrStart = trimmed.indexOf("[");
  const arrEnd = trimmed.lastIndexOf("]");
  if (arrStart >= 0 && arrEnd > arrStart) return trimmed.slice(arrStart, arrEnd + 1);
  return trimmed;
}
