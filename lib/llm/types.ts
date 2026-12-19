export type LlmProviderId = "gemini" | "openai-compatible";

export interface LlmImage {
  mimeType: string;
  /** Base64 without the data: prefix. */
  dataBase64: string;
}

export interface LlmToolCall {
  id: string;
  name: string;
  arguments: Record<string, unknown>;
  /** Gemini 3 thinking models attach a signature that must be echoed back. */
  thoughtSignature?: string;
}

export interface LlmMessage {
  role: "user" | "assistant" | "tool";
  content?: string;
  images?: LlmImage[];
  toolCalls?: LlmToolCall[];
  /** For role: "tool" */
  toolCallId?: string;
  toolName?: string;
}

export interface LlmToolDefinition {
  name: string;
  description: string;
  /** JSON Schema object for the tool arguments. */
  parameters: Record<string, unknown>;
}

export interface LlmGenerateRequest {
  system: string;
  messages: LlmMessage[];
  tools?: LlmToolDefinition[];
  /** Ask the provider for JSON-only output (no tools allowed). */
  json?: boolean;
  temperature?: number;
  maxOutputTokens?: number;
}

export interface LlmUsage {
  inputTokens?: number;
  outputTokens?: number;
  totalTokens?: number;
}

export interface LlmGenerateResult {
  text: string;
  toolCalls: LlmToolCall[];
  provider: LlmProviderId;
  model: string;
  durationMs: number;
  usage?: LlmUsage;
}

export interface LlmProvider {
  readonly id: LlmProviderId;
  readonly model: string;
  readonly apiKey: string;
  readonly baseUrl?: string;
  generate(request: LlmGenerateRequest): Promise<LlmGenerateResult>;
}
