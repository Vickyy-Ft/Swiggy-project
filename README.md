# Mess Rescue

> A student case-study prototype. Simulated data, simulated orders, no real Swiggy orders or payments.
> Prototype, not affiliated with Swiggy.

An AI agent reads a hostel mess menu, predicts which meals a student is likely to skip, and nudges a budget-fit rescue order from Swiggy — then stops at cart review (or a clearly labelled local simulation).

**Status:** Milestone 2 of 5 — the student loop runs end to end with a real LLM layer (Gemini default + one OpenAI-compatible provider): vision menu parsing, a guarded tool-calling agent and generated nudge copy. `npm run capture` recorded a real run into `data/cache/real-ai-run.json`; `DEMO_MODE=1` replays it tagged **Cached from a real run** with rule-based fallback everywhere else. The Swiggy-side dashboard + survey importer (M3) and final polish (M4) are next. Live MCP (M5) stays out of scope unless access is confirmed. See [PLAN.md](./PLAN.md).

## Run it

Requires Node.js 20+ and npm.

```bash
npm install
cp .env.example .env   # optional: DEMO_MODE=1 replays the committed captured run offline
npm run dev
# open http://localhost:3000
```

| Command | What it does |
| --- | --- |
| `npm run dev` | Next.js dev server at http://localhost:3000 |
| `npm run test` | Vitest unit tests (7 files, 90 tests) |
| `npm run test:watch` | Vitest in watch mode |
| `npm run typecheck` | `tsc --noEmit` |
| `npm run lint` | ESLint |
| `npm run build` | Production build |
| `npm run demo` | Builds and starts production with `DEMO_MODE=1` (offline replay, no keys) |
| `npm run capture` | Runs the real LLM once (needs a key in `.env`): vision-parses `data/mess-menu.jpg`, runs the LLM tool loop for the seeded Aarav Tuesday-dinner scenario against the mock adapter, writes `data/cache/real-ai-run.json`, and prints the parsed menu, photo match, provider/model and elapsed time |

**Environment:** copy `.env.example` to `.env` (gitignored; never commit real keys). `DEMO_MODE=1` needs no keys and makes no network calls. For live LLM calls set `DEMO_MODE=0` with `GEMINI_API_KEY` (default provider `gemini`, model `gemini-3.8-flash`) or `LLM_PROVIDER=openai-compatible` with `OPENAI_COMPAT_API_KEY` / `OPENAI_COMPAT_BASE_URL` / `OPENAI_COMPAT_MODEL`. Optional: `LLM_TIMEOUT_MS` (default 120000) and `GEMINI_THINKING_BUDGET` (`0` keeps Gemini Flash fast; the capture uses a 180 s timeout and 2 retries). Keys are read only in server route handlers and scripts — never sent to the browser.

Open `http://localhost:3000/?presenter=0` to hide the floating **Demo** pill for a clean presentation.

### What runs where

| Mode | Menu photo (`POST /api/parse-menu`) | Nudge agent (`POST /api/agent`) |
| --- | --- | --- |
| `DEMO_MODE=1` (demo, offline) | Replays the captured vision parse only when the uploaded file's SHA-256 matches `data/mess-menu.jpg`; any other photo gets a clear 404 reason and onboarding falls back to the sample week. Tagged **Cached from a real run**. | Replays the captured run only when the scenario fingerprint matches the seeded Aarav / Tue dinner / sample menu / fresh state; any other student, meal or edit gets a `fallback` signal and the client runs the local rule-based agent (tagged simulated). |
| `DEMO_MODE=0` + key | Real vision call to the configured provider; zod-validated `WeekMenu`; failures return the exact provider detail as a 502 and onboarding falls back with the visible reason. | Real LLM tool loop against the mock Swiggy adapter (still `mode: "simulated"` — no live MCP). On any failure the client falls back to the local rule-based agent. |
| No key, `DEMO_MODE=0` | Clear 503 explaining what to set. | Clear `fallback` reason; client uses the local rule-based agent. |

## Quick demo (about 2 minutes)

1. **Load the app.** It opens as Aarav (Block A, non-veg, ₹120 meal cap) at **Tue 7:30 PM** on the **Now** tab. His Tuesday mess dinner is Lauki Kofta + Roti, rated 2/5 and skipped 3 of 4 times → **65% skip risk (high)** → a push notification slides in. In `DEMO_MODE=1` its copy is replayed from the real captured LLM run and the card says **Copy: Cached from a real run · Gemini · gemini-3.8-flash**.
2. **Open the nudge.** Tap the push notification (or **Mess Rescue now**). The nudge card shows tonight's dish, risk and reasons, and **3 picks under ₹120 to pay** from different kitchens: Butter Chicken Roll **₹77 to pay** (₹109 item, MESS50 · save ₹50), Ghee Masala Dosa **₹85 to pay** (₹89 item, VEG25 · save ₹22) and Grilled Chicken Protein Bowl **₹119 to pay** (₹149 item, MESS50 · save ₹50). Each card states its payable total, coupon and item price, plus "mock only" tags on protein and ETA.
3. **Add to cart.** The top pick is already staged: **Add to cart · ₹77** (₹109 Butter Chicken Roll + ₹15 delivery/platform fee assumption + ₹3 tax − ₹50 MESS50). Review the bill on the cart screen — fee and tax are labelled assumptions, and the monthly budget is charged at the payable total (₹860 → ₹783).
4. **Try the simulation.** Tap **Place order (simulated)** — clearly labelled, local-only, and hidden in live mode. A fake confirmation appears, then tracking moves Placed → Preparing → Out for delivery → Delivered via the adapter's tracking tools.
5. **Inspect the trace.** Expand **What the agent did** on the Now or Cart screen. It lists every adapter call with tool name, arguments, a short result, duration, mode (`simulated`), source (`cache`/`llm`) and label. In demo replay every row says **Cached from a real run · Gemini · gemini-3.8-flash**.
6. **Upload the mess photo.** Tap **Edit setup** → **Upload menu photo** → pick `data/mess-menu.jpg`. In `DEMO_MODE=1` the SHA-256 matches the captured photo, so the form is filled with the 28 dishes the real vision model read from the board and shows **Cached from a real run · gemini · gemini-3.8-flash · took 42.0 s**. Any other photo shows the exact reason and falls back to the sample week. Saving keeps any non-English original dish text (`originalName`) shown in the dish sheet.
7. **Change the prediction.** On **This week**, tap any dish and change its rating (for example Rajma Chawal dropping from 4★ to 1★ moves that meal from 22% to 81% skip risk). On the nudge card, **Mess was fine** / **Not tonight** change tonight's meal: Aarav's 65% risk becomes 56% (below the 60% threshold, so the rescue stands down) or 69%, and the reasons update. These edits change the scenario fingerprint, so the demo replay yields to the local rule-based agent, labelled simulated.
8. **Switch personas.** Use the **Demo** pill (bottom-left on desktop, above the nav on mobile):
   - **Aarav** · Tue 7:30 PM dinner → nudged (65%). Cached real-AI replay in `DEMO_MODE=1`.
   - **Meera** · Wed 12:45 PM lunch → nudged (80%). She is veg, high-protein, cap ₹140, so picks are veg with 20 g+ protein; top pick Paneer Quinoa Bowl ₹108 to pay. At Tue dinner she is only 15%, so the agent does not nudge. (Rule-based agent, labelled simulated.)
   - **Rohan** · Fri 8:00 PM dinner → nudged (68%), cap ₹99. Top pick Butter Chicken Roll is ₹109 before coupon but **₹77 to pay** with MESS50, so it fits the ₹99 payable cap. (Rule-based agent, labelled simulated.)
   - **New student** opens onboarding; **Reset persona** / **Edit setup** restores or edits the active profile.
9. **Reload.** State persists in `localStorage` (`mess-rescue:state:v1`), validated with zod. A corrupt entry falls back to the Aarav seed.

## What works now (M2)

- **Onboarding** — name, hostel block A/B/C, per-meal cap (₹60–600, applied to the final payable total), monthly budget (₹500–20,000, must cover the cap), editable delivery + platform fee assumption (₹0–100, default ₹15), veg / any, high-protein toggle, editable 7-day × 4-slot mess menu. **Upload menu photo** posts to `/api/parse-menu`: in `DEMO_MODE=1` it replays the captured real vision parse of `data/mess-menu.jpg` (28 dishes, typo-for-typo as printed) and labels it **Cached from a real run**; any failure shows the exact reason and loads the sample week with a visible fallback note. English dish names only; non-English cells keep `originalName`, shown in the dish sheet.
- **This week** — 7 days × 4 meal slots colour-coded by skip risk (green / amber / red), with the reasons on each cell. Tap a dish to open the rating sheet: rate 1–5 stars or clear the rating. Changes recalculate predictions and can cross the 60% nudge threshold live.
- **Now (tonight's nudge)** — simulated push notification, nudge card with dish, risk, reasons and three picks. Each pick shows the **payable total** (after best coupon + fee + 5% tax), the item price, its coupon chip and savings, ETA, veg mark and protein ("mock only" where applicable). The nudge/card copy comes from the captured real LLM run (**Copy: Cached from a real run · Gemini · gemini-3.8-flash**) for the seeded Aarav scenario, and from the rule-based generator otherwise. Tap a pick to re-stage the cart through the adapter ("Chosen"). Feedback buttons **Mess was fine** / **Not tonight** update both the prediction and the dish/slot skip history.
- **Cart & simulated order** — staged top pick, itemised bill, coupon, labelled assumption lines for the delivery/platform fee and 5% tax, monthly budget charged at the payable total, "Review cart", and **Place order (simulated)** → confirmation → tracking timeline that auto-advances on a timer by calling the adapter's tracking tools.
- **What the agent did** — collapsible trace panel on Now and Cart showing agent calls, local simulation step and tracking calls, with mode/source badges and source labels (e.g. **Cached from a real run · Gemini · gemini-3.8-flash**).
- **LLM layer (`lib/llm/`)** — provider-agnostic `LlmProvider`: **Gemini** (`generateContent`, function calling with `thoughtSignature` round-trip, JSON mode, usage metadata) and one **OpenAI-compatible** chat-completions provider. Retries on 429/5xx/network with configurable timeout. Used for photo → zod-validated `WeekMenu`, a guarded tool-calling agent loop, and zod-validated nudge/card copy.
- **Server routes** — `POST /api/parse-menu` and `POST /api/agent` keep keys server-side. `DEMO_MODE=1` replays the committed capture by photo SHA-256 / scenario fingerprint; `DEMO_MODE=0` with a key makes real LLM calls against the mock adapter; no key or any error falls back cleanly.
- **Capture** — `npm run capture` runs the real provider once (vision parse + LLM tool loop + copy), compares the parsed menu with the photo transcription, writes `data/cache/real-ai-run.json`, and prints the parsed menu grid, photo match/mismatches, provider + model and elapsed time. Failure exits non-zero with the exact reason and leaves the fixture fallback working.
- **Demo controls** — floating pill with the three seeded personas, fresh onboarding and reset; hidden with `?presenter=0`.
- **Persistence** — profile (including the fee assumption), menu + source, ratings, feedback, staged cart, simulated order, tracking step and trace survive reloads. Old saved states are migrated with the default ₹15 fee.
- **Layout** — editorial desktop panel + 420 px phone frame; mobile-first single column at 390 px; no horizontal overflow at 1440×950 or 390×844.

## What is mocked, simulated or not built yet

| Area | Current M2 behaviour |
| --- | --- |
| **Swiggy adapter** | Always the mock (`lib/swiggy/mock.ts`). Every call is traced with `mode: "simulated"`. No Swiggy network calls. Live MCP is not built (M5 skipped unless access is confirmed). |
| **Restaurants, menu, coupons** | Fictional fixtures: 10 restaurants, 64 items, 3 coupons (`MESS50`, `VEG25`, `FREEDEL`). Not real Swiggy listings or offers. |
| **LLM calls** | Real only when `DEMO_MODE=0` and a provider key is set. With `DEMO_MODE=1` the app replays `data/cache/real-ai-run.json` (produced by a real Gemini run via `npm run capture`) tagged **Cached from a real run**, and uses deterministic rules for every other scenario, tagged simulated / rule-based. |
| **Menu from photo** | Real vision parse in live mode; cached replay of the captured parse for `data/mess-menu.jpg` in demo mode. Other photos cannot be parsed in `DEMO_MODE=1` and fall back to the sample week with the reason shown. |
| **Tool loop & copy** | Live LLM tool loop in live mode; cached replay for the seeded Aarav scenario in demo mode; rule-based agent and deterministic copy everywhere else. The LLM never sees a real Swiggy menu or order tool. |
| **Order placement** | **Never real.** No order, confirmation or payment tool exists in the adapter interface, LLM allowlist, mock, client or routes. "Place order (simulated)" is a local simulator outside the `SwiggyAdapter` interface; it creates a `SIM-n` local record and a synthetic trace entry labelled `Local simulator, not an MCP tool`. Hidden in live mode when that exists. |
| **Tracking** | Simulated locally; `track_food_order` / `get_food_delivery_status` respond from the mock order record. |
| **Skip prediction** | A transparent weighted heuristic (`lib/skip/model.ts`), not trained ML. Ratings, skip history, day/slot prior and tonight's feedback drive it. |
| **Personas & histories** | Fictional seeded students (Aarav, Meera, Rohan) with made-up ratings and skip histories. |
| **Swiggy dashboard (`/swiggy`)** | Not built yet (M3): demand heatmap, nudge funnel/impact calculator, batching lever and survey-driven evidence, plus the wide-format survey importer. |
| **Storage / auth** | Browser `localStorage` + two stateless server routes. No database, accounts or analytics. |
| **Pricing assumptions** | The delivery/platform fee is an editable whole-rupee assumption (default ₹15, not real Swiggy pricing); tax is a fixed 5% assumption rounded on the discounted food subtotal. |

## How the agent decides

When tonight's meal becomes eligible, the client posts the student's state to `POST /api/agent`. In `DEMO_MODE=1` a matching captured scenario replays from cache and stops there. Otherwise the local **rule-based agent** runs on the client against the mock adapter; in live mode (`DEMO_MODE=0` + key) the server runs the **LLM agent** instead, with the same guardrails.

### Rule-based agent (`lib/agent/rescue.ts`)

1. Compute P(skip) for the current day + slot. If it is below **0.60**, or the student has used **2 nudges this week** (`MAX_NUDGES_PER_WEEK`, configurable), or this meal was already nudged, stop — no adapter call is made.
2. `search_menu({ query: slot, maxPrice: effectiveCap + ₹60 headroom, maxEtaMin: 35, vegFilter?, minProteinG? })` through the traced adapter. The coarse price ceiling is deliberately wider than the cap because coupons and fees change the payable total.
3. `fetch_food_coupons` for up to 8 candidate kitchens (`COUPON_FETCH_LIMIT`), then filter defensively for diet, high-protein, ETA, **final payable total ≤ effective meal cap** and remaining monthly budget; rank deterministically; pick the top **3**, preferring different kitchens, each with a one-line reason and its own payable total/coupon.
4. `update_food_cart` (top pick, quantity 1) → `apply_food_coupon` (best applicable coupon by rupee savings) → `get_food_cart`.
5. Return picks, coupon, savings, monthly budget left, staged cart and the full trace. Choosing another pick replays the same steps for that item.

### LLM agent (`lib/llm/`)

- **Providers** (`providers.ts`): **Gemini** `generateContent` with function declarations, `thoughtSignature` round-trip and JSON mode; one **OpenAI-compatible** `/chat/completions` provider. Timeout default 120 s (`LLM_TIMEOUT_MS`), retries with backoff on 429/5xx/network errors, readable `LlmHttpError` details.
- **Photo → menu** (`menu-parse.ts`): sends the image + a strict prompt, extracts JSON (tolerates Markdown fences), normalises into a `WeekMenu` and validates with zod: exactly 7 days × 4 slots, English `name`, optional `originalName` preserved only when the photo text is non-English, veg inferred from meat/fish/egg words. `menu-photo.ts` compares against the hand transcription of `data/mess-menu.jpg` for the capture report.
- **Tool loop** (`agent-loop.ts`): max 8 rounds (`MAX_LLM_ROUNDS`); the model can only call the 5 allowlisted tools (`search_menu`, `fetch_food_coupons`, `update_food_cart`, `apply_food_coupon`, `get_food_cart`). Any other name — including anything order/payment-like — is rejected without execution and returned to the model as an error. Tool arguments are zod-validated. A guardrail verifies every pick's payable total (best fetched coupon + fee + tax) against the effective cap and remaining budget, enforces quantity 1 / single restaurant / applicable coupon, recomputes picks from everything searched with the item the model staged promoted to the top only if it fits, and stages the top pick via the guardrail if the model stalls or leaves an invalid/missing cart.
- **Copy** (`copy.ts`): a separate JSON-mode call writes `{ nudgeCopy, cardCopy }` from facts built only from the staged result; zod checks both lengths and trims whitespace. Numbers in the prompt come from the computed result (never from the model's imagination).
- **Cache & replay** (`cache.ts`): `CaptureCache` v1 (zod-validated) stores the menu parse + scenario runs, keyed by image SHA-256 and scenario fingerprint (`scenario.ts`: canonical JSON → SHA-256). Replay deep-clones the result, re-numbers the trace and relabels every entry `source: "cache"` with **Cached from a real run · Gemini · gemini-3.8-flash**.

### Skip model (`lib/skip/model.ts`)

Weighted, explainable blend; weights renormalise when a signal is absent:

| Signal | Weight | Value |
| --- | --- | --- |
| Rating | 0.45 | 1 → 0.92, 2 → 0.64, 3 → 0.45, 4 → 0.20, 5 → 0.06 |
| Skip history | 0.30 | skipped ÷ total for that dish + slot |
| Day/slot prior | 0.10 | slot base + day offset, clamped 0.05–0.90 |
| Tonight's feedback | 0.15 | "Mess was fine" → 0.05, "Not tonight" → 0.95 |

- Probability is clamped to 0.02–0.98 and rounded to 2 decimals.
- Risk bands: **high ≥ 0.60** (nudge threshold), **medium ≥ 0.40**, **low below 0.40**.
- A veg student looking at a non-veg dish is floored at **0.90** with the reason "Non-veg dish - outside your veg preference".
- Feedback also updates skip history for that dish + slot; switching between "Mess was fine" and "Not tonight" reverses the previous event first, so repeated taps don't double-count.
- Example — Aarav, Tue dinner, Lauki Kofta + Roti: rating 2 (0.64), history 3/4 (0.75), prior 0.36 → `(0.64×0.45 + 0.75×0.30 + 0.36×0.10) ÷ 0.85 = 0.65`.

### Budget & pricing (`lib/budget/`)

- **Monthly remaining** = `monthlyBudget − spentThisMonth`, never below 0.
- **Per-meal cap** is compared with the **final payable total after the best applicable coupon, delivery/platform fee and 5% tax** — never the item price or subtotal. `fitsBudget({ payable, profile, spentThisMonth })` rejects a pick when `payable` is above the effective meal cap or above what's left of the monthly budget.
- **Effective meal cap** = `min(perMealCap, remaining)`. The monthly budget is charged at the payable total (`budgetLeftAfter = remaining − cart.pricing.toPay`).
- **Fee assumption** = `profile.assumedFees`, editable in setup (whole rupees, 0–100, default **₹15**), described in the UI as "Delivery + platform fee (₹) · assumption". Prices are whole rupees; tax is a fixed 5% assumption. None of these are real Swiggy pricing.
- **Coupons** (fictional sample data):
  - `MESS50` — flat ₹50 off, minimum subtotal ₹99.
  - `VEG25` — 25% off up to ₹40, minimum ₹79, fully veg cart only.
  - `FREEDEL` — delivery fee waived (the profile's fee assumption), minimum ₹60.
- **Bill** (whole rupees): `discount` from coupon; `taxes = round(5% × (subtotal − discount))`; `deliveryFee = assumedFees` unless waived; `savings = discount + waived delivery`; `toPay = subtotal − discount + deliveryFee + taxes`.
- The best coupon is chosen by highest rupee savings, ties broken by coupon code. Every pick card shows this `payable` total (and the item price beside it) so a ₹109 roll with MESS50 displays as **₹77 to pay** inside a ₹120 cap.

## Assumptions

- Delivery/platform fee is an **editable assumption** (default **₹15**) and tax is a fixed **5%** on the discounted food subtotal (rounded to the nearest rupee); prices are whole rupees — all sample assumptions, not Swiggy's real pricing.
- Coupons, restaurant names, menus, ratings, ETAs, protein values, user names and histories are **fictional fixtures**.
- Default limits: per-meal cap **₹120**, monthly budget **₹2,500**, high-protein threshold **20 g**, max ETA **35 min**, nudge threshold **0.60**, max **2 nudges per student per week**, search price headroom **₹60**, max **8 coupon fetches**, max **8 LLM rounds**.
- Ratings and skip-history entries are entered or seeded by hand; there is no real order-history integration.
- The 7:30 PM "demo clock" is a seeded scenario time (Tue dinner), not the wall clock. Switching personas resets to that persona's trigger meal.
- `localStorage` can be cleared at any time; there is no server-side state. `.env` is the only place for real keys, and it is gitignored.

## Not in the real Swiggy API (mock-only fields)

The adapter mirrors the real Swiggy Food MCP tool names, but these pieces are **mock-only simulations of an API gap** and are labelled as such in the UI (protein and ETA chips say "mock only"; the nudge card carries a **MOCK ONLY** note):

- **Protein grams (`proteinG`)** on menu items — the real `search_menu` response does not expose nutrition data. The UI labels protein values "mock only". A real product would need a nutrition source such as an EatRight-style food database, or campus mess/student-order context, to tag dishes reliably.
- **`minProteinG`, `maxEtaMin` and arbitrary `maxPrice` filters** on `search_menu` — not real tool parameters. Real filtering would have to happen after fetching results, or use whatever filters the live MCP actually exposes. The onboarding and nudge UI carry "Mock only" notes for protein-based filters and ETA limits.
- **Veg filter**: the real `search_menu` has a `vegFilter`; the mock accepts a boolean in the same spirit.
- **Delivery/platform fee (editable assumption) and 5% tax** — prototype pricing assumptions, not real Swiggy fee or tax data.
- **Order placement and payment tools** are deliberately absent everywhere, including the LLM tool definitions. Any real flow must stop at cart review.

## Tests & QA

`npm run test` runs 90 Vitest tests in Node:

- `tests/skip-model.test.ts` — weights, risk thresholds, rating monotonicity, unrated fallback, feedback effects and history reversals, diet-mismatch floor, persona triggers.
- `tests/budget.test.ts` — remaining budget, effective payable cap, purchase guard boundaries, nudge eligibility/quota, coupon quotes, pricing, editable fee assumption, best-coupon tie-break.
- `tests/menu.test.ts` — sample week shape and schema rejection, time/slot helpers, fixture counts/ranges/schema for restaurants, 64 items and 3 coupons.
- `tests/agent.test.ts` — full rule-agent flow for all three personas, exact trace order/args/metadata, guards (threshold, quota, already-nudged, no-picks, monthly cap), defensive payable filtering, coupon fetch limit, restaging, simulated order + tracking, and assertions that **no order or payment method/tool exists** on the adapter, mock, simulator or client.
- `tests/llm.test.ts` — config defaults/overrides, provider request/response mapping for Gemini (tools, thought signatures, usage) and OpenAI-compatible (network mocked), retry/error details, tool allowlist (5 tools, no order/payment names), zod tool args, scenario fingerprint stability, menu parse validation + `originalName` handling, photo comparison (`&`/`+` tolerance), capture cache round-trip/corruption/replay tagging, and that the committed capture matches the photo (28/28) and replays the seeded Aarav scenario offline.
- `tests/llm-agent.test.ts` — scripted fake provider, no network: 6-round tool loop + copy, payable cap enforced on picks/cart, order/payment tool calls rejected and guardrail completion, eligibility guards skip the LLM, bad copy fails with `LlmCopyError`.
- `tests/api.test.ts` — route handlers in `DEMO_MODE=1`: `/api/agent` replays a cached scenario tagged "Cached from a real run" with trace source `cache`, returns `fallback` for other scenarios / missing cache / malformed input; `/api/parse-menu` replays only the captured photo, returns clear 404/400/415 details otherwise.

Browser QA (M1 + M2) uses `agent-browser` with Chrome at 1440×950 and 390×844: onboarding grid and save, photo upload cached replay, nudge → cart → simulated order → tracking to Delivered, feedback changes, week ratings, persona switching, `?presenter=0`, persistence across reload, and clean console/page errors.

## Project structure

```text
app/
  layout.tsx, globals.css, page.tsx      # app shell, fonts, layer setup, student entry
  api/parse-menu/route.ts                # POST photo -> zod WeekMenu (cached replay or live vision)
  api/agent/route.ts                     # POST scenario -> rescue (cached replay, live LLM loop, or fallback)
components/
  providers.tsx                          # Astryx ThemeProvider + RescueProvider
  student/                               # Onboarding, WeekView, TonightView, CartView,
                                         # TracePanel, DemoControls, EditorialPanel, PhoneChrome, ui
lib/
  types.ts, schemas.ts, format.ts        # shared types, zod schemas, formatters
  skip/model.ts                          # explainable P(skip) model
  budget/budget.ts, coupons.ts           # payable cap, monthly remainder, quota, fee assumption, coupons & pricing
  agent/rescue.ts                        # rule-based tool loop, defensive filters, ranking, restage
  llm/
    types.ts, config.ts, env.ts, providers.ts   # provider-agnostic Gemini + OpenAI-compatible clients
    menu-parse.ts, menu-photo.ts                # photo -> WeekMenu + expectation comparison
    tools.ts, scenario.ts                       # 5-tool allowlist + arg schemas; scenario fingerprint
    agent-loop.ts, copy.ts, cache.ts            # guarded tool loop, nudge/card copy, capture cache & replay
  swiggy/adapter.ts, mock.ts, traced.ts, client.ts, *-types.ts
  seed/menu.ts, personas.ts, swiggy.ts   # sample mess week, 3 personas, mock Swiggy fixtures
  state/types.ts, reducer.ts, seed.ts, persistence.ts, store.tsx
  theme/                                 # built Astryx theme (mess-rescue.css/.js)
data/
  mess-menu.jpg, mess-menu.png           # mess menu board photo used for capture / upload
  cache/real-ai-run.json                 # captured real Gemini run (menu parse + Aarav scenario)
scripts/
  capture.ts                             # `npm run capture`
tests/                                   # Vitest unit tests (7 files)
docs/DEMO_SCRIPT.md                      # presenter script and appendix
# planned for M3: data/survey.example.csv, data/survey.json, scripts/import-survey.ts,
# lib/dashboard/, components/swiggy/, app/swiggy/page.tsx
```

## Roadmap

- **M2 — LLM layer + real-AI replay (`done`):** Gemini (default) + one OpenAI-compatible provider; mess-menu photo → validated menu JSON; guarded agent tool loop and nudge copy; `npm run capture` stores one real run in `data/cache/`; `DEMO_MODE=1` replays the cache tagged "Cached from a real run" with rule-based fallback.
- **M3 — Swiggy dashboard + survey:** `/swiggy` demand heatmap, nudge funnel, impact calculator, batching lever, campus evidence card; wide-format survey importer with `n` and "Directional" badges when `n < 30`; `data/survey.example.csv` sample + `import-survey` script.
- **M4 — Polish + delivery:** full browser QA, final screenshots, demo video script, final README.
- **M5 — Live MCP (only if access is confirmed):** optional live client against the real Food MCP with an allowlist and no order/payment tools.

## Dependencies

- **Runtime:** Next.js 16 (App Router), React 19, TypeScript (strict), Tailwind CSS v4, zod 4, Astryx (`@astryxdesign/core`, custom built theme), `cross-env`.
- **Dev/test:** Vitest 5, tsx, ESLint 9/10 (Next config), `@types/node`, `@types/react`.
- **External services:** LLM provider calls only — Gemini by default, or one OpenAI-compatible endpoint. `DEMO_MODE=1` needs neither keys nor network. No Swiggy API, MCP or database calls.

See [PLAN.md](./PLAN.md) for the full build plan and milestone log.
