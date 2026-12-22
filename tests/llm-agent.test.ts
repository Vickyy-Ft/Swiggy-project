import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { test } from 'node:test';
import { strictEqual, match, ok } from 'node:assert';

interface ApiRequest {
  method: 'GET' | 'POST';
  body?: Record<string, unknown>;
  query?: Record<string, string>;
  headers?: Record<string, string>;
}

interface McpTraceStep {
  tool: string;
  server: string;
  status: string;
  durationMs: number;
  argsSummary: string;
  resultSummary: string;
}

interface StagedActionPreview {
  type: string;
  itemName?: string;
  restaurantName?: string;
  payable?: number;
  couponCode?: string;
  count?: number;
  perPersonShare?: number;
}

interface MockResponsePayload {
  ok?: boolean;
  reply?: string;
  provider?: string;
  fallback?: boolean;
  mcpTrace?: McpTraceStep[];
  stagedAction?: StagedActionPreview | null;
  protocol?: string;
  tools?: Array<{ name: string }>;
  jsonrpc?: string;
  result?: {
    protocolVersion?: string;
    tools?: Array<{ name: string }>;
    structuredContent?: {
      ok?: boolean;
      count?: number;
      picks?: Array<{ name: string; price: number }>;
      spots?: Array<{ id: string; perPersonShare: number }>;
      staged?: StagedActionPreview | null;
    };
  };
  summary?: string;
  commonComplaints?: string[];
  positiveFeedback?: string[];
  insight?: string;
  error?: string | { code?: number; message?: string };
  geminiConfigured?: boolean;
  groqConfigured?: boolean;
}

interface MockApiResponse {
  statusCode: number;
  payload: MockResponsePayload | null;
  status: (code: number) => MockApiResponse;
  json: (data: MockResponsePayload) => MockApiResponse;
}

type ApiHandler = (request: ApiRequest, response: MockApiResponse) => Promise<void>;

interface RecordedFetchCall {
  url: string;
  method: string;
  headers: Record<string, string>;
  body: string;
}

function createMockResponse(): MockApiResponse {
  const response: MockApiResponse = {
    statusCode: 200,
    payload: null,
    status(code: number): MockApiResponse {
      response.statusCode = code;
      return response;
    },
    json(data: MockResponsePayload): MockApiResponse {
      response.payload = data;
      return response;
    },
  };
  return response;
}

async function loadApiHandler(fileName: string): Promise<ApiHandler> {
  const fromRoot = resolve(process.cwd(), 'api', fileName);
  const fromTestsDir = resolve(process.cwd(), '..', 'api', fileName);
  const targetPath = existsSync(fromRoot) ? fromRoot : fromTestsDir;
  const loaded = (await import(pathToFileURL(targetPath).href)) as { default: ApiHandler };
  return loaded.default;
}

async function withMockedEnvAndFetch(
  envPatch: Record<string, string | undefined>,
  mockFetch: (url: string, init: RequestInit | undefined, calls: RecordedFetchCall[]) => Promise<Response>,
  fn: (calls: RecordedFetchCall[]) => Promise<void>,
): Promise<void> {
  const previousEnv = new Map<string, string | undefined>();
  for (const [key, value] of Object.entries(envPatch)) {
    previousEnv.set(key, process.env[key]);
    if (value === undefined) {
      delete process.env[key];
    } else {
      process.env[key] = value;
    }
  }

  const originalFetch = globalThis.fetch;
  const calls: RecordedFetchCall[] = [];

  globalThis.fetch = (async (input: string | URL | Request, init?: RequestInit): Promise<Response> => {
    const url = typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;
    const rawHeaders = init?.headers;
    const headers: Record<string, string> = {};
    if (rawHeaders && !Array.isArray(rawHeaders) && !(rawHeaders instanceof Headers)) {
      for (const [k, v] of Object.entries(rawHeaders)) {
        headers[k] = String(v);
      }
    }
    calls.push({
      url,
      method: init?.method ?? 'GET',
      headers,
      body: typeof init?.body === 'string' ? init.body : '',
    });
    return mockFetch(url, init, calls);
  }) as typeof fetch;

  try {
    await fn(calls);
  } finally {
    globalThis.fetch = originalFetch;
    previousEnv.forEach((value: string | undefined, key: string) => {
      if (value === undefined) {
        delete process.env[key];
      } else {
        process.env[key] = value;
      }
    });
  }
}

test('BudgetBuddy LLM sends grounded context to Gemini, filters thought parts, and merges adjacent turns', async () => {
  const budgetChatHandler = await loadApiHandler('budget-chat.js');
  const res = createMockResponse();

  await withMockedEnvAndFetch(
    { GEMINI_API_KEY: 'test-gemini-key', GEMINI_MODEL: 'gemini-flash-latest', GROQ_API_KEY: undefined },
    async (): Promise<Response> =>
      new Response(
        JSON.stringify({
          candidates: [
            {
              content: {
                parts: [
                  { thought: true, text: 'internal chain of thought should be ignored' },
                  { text: 'Masala Dosa costs ₹110, leaving ₹90 in your ₹200 daily limit.' },
                ],
              },
            },
          ],
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      ),
    async (calls: RecordedFetchCall[]): Promise<void> => {
      await budgetChatHandler(
        {
          method: 'POST',
          body: {
            messages: [
              { role: 'assistant', content: 'Leading model greeting should be stripped' },
              { role: 'user', content: 'What fits under ₹120?' },
              { role: 'user', content: 'Preferably South Indian' },
            ],
            context: {
              budget: { remaining: 950, safePerDay: 200 },
              menu: [{ name: 'Masala Dosa', price: 110, category: 'South Indian', veg: true }],
              messmate: {
                messName: 'Annapurna Mess',
                hostelName: 'Cauvery Hostel',
                currentMealLabel: 'Lunch',
                sufficient: true,
                avgRating: 2.6,
                reviewCount: 15,
              },
            },
          },
        },
        res,
      );

      strictEqual(calls.length, 1);
      match(calls[0].url, /generativelanguage\.googleapis\.com\/v1beta\/models\/gemini-flash-latest:generateContent/);
      const sentBody = JSON.parse(calls[0].body) as {
        systemInstruction: { parts: Array<{ text: string }> };
        contents: Array<{ role: string; parts: Array<{ text: string }> }>;
      };
      match(sentBody.systemInstruction.parts[0].text, /Masala Dosa/);
      strictEqual(sentBody.contents.length, 1);
      strictEqual(sentBody.contents[0].role, 'user');
      strictEqual(sentBody.contents[0].parts[0].text, 'What fits under ₹120?\nPreferably South Indian');
    },
  );

  strictEqual(res.statusCode, 200);
  strictEqual(res.payload?.provider, 'gemini');
  strictEqual(res.payload?.reply, 'Masala Dosa costs ₹110, leaving ₹90 in your ₹200 daily limit.');
});

test('BudgetBuddy seamlessly fails over to Groq when Gemini returns an HTTP error', async () => {
  const budgetChatHandler = await loadApiHandler('budget-chat.js');
  const res = createMockResponse();

  await withMockedEnvAndFetch(
    { GEMINI_API_KEY: 'bad-gemini', GROQ_API_KEY: 'valid-groq', GROQ_MODEL: 'openai/gpt-oss-120b' },
    async (url: string): Promise<Response> => {
      if (url.includes('generativelanguage.googleapis.com')) {
        return new Response(JSON.stringify({ error: { message: 'quota exhausted' } }), { status: 429 });
      }
      return new Response(
        JSON.stringify({
          choices: [{ message: { content: 'FREEDEL saves ₹49 on delivery; your ₹250 cart stays ₹250.' } }],
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      );
    },
    async (calls: RecordedFetchCall[]): Promise<void> => {
      await budgetChatHandler(
        {
          method: 'POST',
          body: {
            messages: [{ role: 'user', content: 'Which coupon should I apply?' }],
            context: {
              budget: { remaining: 1200, safePerDay: 120 },
              offers: [{ code: 'FREEDEL', title: 'Free delivery', minimum: 0 }],
            },
          },
        },
        res,
      );

      strictEqual(calls.length, 2);
      match(calls[1].url, /api\.groq\.com\/openai\/v1\/chat\/completions/);
    },
  );

  strictEqual(res.statusCode, 200);
  strictEqual(res.payload?.provider, 'groq');
  match(res.payload?.reply ?? '', /FREEDEL/);
});

test('BudgetBuddy local deterministic guard handles H2C, MessMate thresholds, and non-rupee counts', async () => {
  const budgetChatHandler = await loadApiHandler('budget-chat.js');

  const resFriends = createMockResponse();
  await withMockedEnvAndFetch(
    { GEMINI_API_KEY: undefined, GROQ_API_KEY: undefined },
    async (): Promise<Response> => new Response('{}', { status: 200 }),
    async (): Promise<void> => {
      await budgetChatHandler(
        {
          method: 'POST',
          body: {
            messages: [{ role: 'user', content: 'What can I order for 2 friends tonight?' }],
            context: {
              budget: { remaining: 600, safePerDay: 100 },
              offers: [{ code: 'FREEDEL', title: 'Free delivery', minimum: 0 }],
              menu: [{ name: 'Idli Sambar', price: 90, category: 'South Indian', veg: true }],
            },
          },
        },
        resFriends,
      );
    },
  );
  strictEqual(resFriends.statusCode, 200);
  strictEqual(resFriends.payload?.fallback, true);
  strictEqual(/With ₹2\b/.test(resFriends.payload?.reply ?? ''), false);

  const resInsufficientMess = createMockResponse();
  await withMockedEnvAndFetch(
    { GEMINI_API_KEY: undefined, GROQ_API_KEY: undefined },
    async (): Promise<Response> => new Response('{}', { status: 200 }),
    async (): Promise<void> => {
      await budgetChatHandler(
        {
          method: 'POST',
          body: {
            messages: [{ role: 'user', content: 'How is hostel dinner today?' }],
            context: {
              messmate: {
                messName: 'Annapurna Mess',
                hostelName: 'Cauvery',
                currentMealLabel: 'Dinner',
                sufficient: false,
                reviewCount: 4,
                dailyAvailable: 95,
              },
            },
          },
        },
        resInsufficientMess,
      );
    },
  );
  strictEqual(resInsufficientMess.statusCode, 200);
  match(resInsufficientMess.payload?.reply ?? '', /Not enough reviews yet \(4\/10/);
});

test('MessMate analyze-reviews strips PII before calling Gemini and falls back cleanly on bad JSON', async () => {
  const messmateHandler = await loadApiHandler('messmate.js');

  const resOk = createMockResponse();
  await withMockedEnvAndFetch(
    { GEMINI_API_KEY: 'test-gemini', GEMINI_MODEL: 'gemini-flash-latest', GROQ_API_KEY: undefined },
    async (): Promise<Response> =>
      new Response(
        JSON.stringify({
          candidates: [
            {
              content: {
                parts: [
                  {
                    text: JSON.stringify({
                      summary: 'Students noted watery sambar during rush hour.',
                      commonComplaints: ['Sambar watery'],
                      positiveFeedback: ['Hot idli'],
                    }),
                  },
                ],
              },
            },
          ],
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      ),
    async (calls: RecordedFetchCall[]): Promise<void> => {
      await messmateHandler(
        {
          method: 'POST',
          body: {
            action: 'analyze-reviews',
            mealLabel: 'Breakfast',
            reviews: [
              {
                overallRating: 2,
                quickTags: ['Watery gravy'],
                comment: 'Ping user@college.edu or +91 9876543210 about watery sambar',
              },
              {
                overallRating: 1,
                moderationStatus: 'hidden',
                comment: 'Hidden spam should never leave the server',
              },
            ],
          },
        },
        resOk,
      );

      strictEqual(calls.length, 1);
      strictEqual(calls[0].body.includes('user@college.edu'), false);
      strictEqual(calls[0].body.includes('9876543210'), false);
      strictEqual(calls[0].body.includes('Hidden spam'), false);
      match(calls[0].body, /\[email\]/);
      match(calls[0].body, /\[contact\]/);
    },
  );
  strictEqual(resOk.statusCode, 200);
  strictEqual(resOk.payload?.provider, 'gemini');
  strictEqual(resOk.payload?.fallback, false);
  strictEqual(resOk.payload?.summary, 'Students noted watery sambar during rush hour.');

  const resMalformed = createMockResponse();
  await withMockedEnvAndFetch(
    { GEMINI_API_KEY: 'test-gemini', GROQ_API_KEY: undefined },
    async (): Promise<Response> =>
      new Response(
        JSON.stringify({ candidates: [{ content: { parts: [{ text: 'Not valid JSON at all' }] } }] }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      ),
    async (): Promise<void> => {
      await messmateHandler(
        {
          method: 'POST',
          body: {
            action: 'analyze-reviews',
            mealLabel: 'Breakfast',
            reviews: [{ overallRating: 4, quickTags: ['Fresh'], comment: 'Good dosa' }],
          },
        },
        resMalformed,
      );
    },
  );
  strictEqual(resMalformed.statusCode, 200);
  strictEqual(resMalformed.payload?.provider, 'local');
  ok((resMalformed.payload?.summary ?? '').length > 0);
});

test('MessMate recommend-insight skips external LLM calls when verified reviews are below 10', async () => {
  const messmateHandler = await loadApiHandler('messmate.js');

  const resBlocked = createMockResponse();
  await withMockedEnvAndFetch(
    { GEMINI_API_KEY: 'test-gemini', GROQ_API_KEY: 'test-groq' },
    async (): Promise<Response> => {
      throw new Error('LLM should not be called when review threshold is unmet');
    },
    async (calls: RecordedFetchCall[]): Promise<void> => {
      await messmateHandler(
        {
          method: 'POST',
          body: {
            action: 'recommend-insight',
            mealLabel: 'Lunch',
            avgRating: 2.1,
            reviewCount: 6,
            sufficient: false,
            dailyAvailable: 110,
            remaining: 1500,
            emergencyReserve: 500,
            topPicks: [{ name: 'Idli Sambar', restaurantName: 'Dosa Adda', finalPayable: 97, veg: true }],
          },
        },
        resBlocked,
      );
      strictEqual(calls.length, 0);
    },
  );

  strictEqual(resBlocked.statusCode, 200);
  strictEqual(resBlocked.payload?.provider, 'local');
  strictEqual(resBlocked.payload?.fallback, true);
  match(resBlocked.payload?.insight ?? '', /6\/10 reviews/);
});

test('Swiggy MCP server exposes tools and executes grounded menu, coupon, cart stage, and Dineout split calls', async () => {
  const mcpHandler = await loadApiHandler('swiggy-mcp.js');
  const budgetChatHandler = await loadApiHandler('budget-chat.js');

  const resGet = createMockResponse();
  await mcpHandler({ method: 'GET' }, resGet);
  strictEqual(resGet.statusCode, 200);
  strictEqual(resGet.payload?.protocol, 'mcp-jsonrpc-2.0');
  ok((resGet.payload?.tools ?? []).length >= 5);

  const resList = createMockResponse();
  await mcpHandler({ method: 'POST', body: { jsonrpc: '2.0', id: 2, method: 'tools/list' } }, resList);
  strictEqual(resList.statusCode, 200);
  ok((resList.payload?.result?.tools ?? []).some((t: { name: string }) => t.name === 'swiggy_dineout_search'));

  const resCall = createMockResponse();
  await mcpHandler(
    {
      method: 'POST',
      body: {
        jsonrpc: '2.0',
        id: 3,
        method: 'tools/call',
        params: { name: 'swiggy_dineout_search', arguments: { partySize: 4, maxPerPerson: 180 } },
        context: { budget: { remaining: 800, safePerDay: 180 } },
      },
    },
    resCall,
  );
  strictEqual(resCall.statusCode, 200);
  ok((resCall.payload?.result?.structuredContent?.spots ?? []).length > 0);

  const resUnknown = createMockResponse();
  await mcpHandler(
    {
      method: 'POST',
      body: { jsonrpc: '2.0', id: 4, method: 'tools/call', params: { name: 'unknown_tool', arguments: {} } },
    },
    resUnknown,
  );
  strictEqual(resUnknown.statusCode, 404);

  // Verify BudgetBuddy returns mcpTrace + stagedAction for meal and dineout queries
  const resChatTrace = createMockResponse();
  await withMockedEnvAndFetch(
    { GEMINI_API_KEY: undefined, GROQ_API_KEY: undefined },
    async (): Promise<Response> => new Response('{}', { status: 200 }),
    async (): Promise<void> => {
      await budgetChatHandler(
        {
          method: 'POST',
          body: {
            messages: [{ role: 'user', content: 'Suggest an affordable veg meal under budget' }],
            context: {
              budget: { remaining: 1000, safePerDay: 150 },
              menu: [{ name: 'Masala Dosa', category: 'South Indian', price: 110, veg: true }],
              restaurants: [{ name: 'Dosa Adda', category: 'South Indian', offer: 'Free delivery' }],
            },
          },
        },
        resChatTrace,
      );
    },
  );
  strictEqual(resChatTrace.statusCode, 200);
  ok((resChatTrace.payload?.mcpTrace ?? []).length >= 2);
  strictEqual(resChatTrace.payload?.stagedAction?.type, 'add_to_cart');
  strictEqual(resChatTrace.payload?.stagedAction?.itemName, 'Masala Dosa');
});
