# Mess Rescue — Build Plan

> Prototype for a student case-study hackathon. Simulated data, simulated orders, no real Swiggy orders or payments.

## Product in one line

An AI agent reads a hostel mess menu, predicts which meals a student will skip, and nudges a budget-fit rescue order from Swiggy — then stops at cart review (or a clearly labelled local simulation).

## Milestones

- **M0 — Scaffold + Astryx spike** (`done`): Next.js 16 App Router + TS + Tailwind v4 + zod + vitest; Astryx theme built to CSS and layered with Tailwind; themed Astryx controls verified in browser.
- **M1 — End-to-end student loop without LLM** (`done`): mock Swiggy adapter + trace, explainable skip model, budget guards, seeded personas, rule-based agent, student screens (onboarding, week grid + rating sheet, tonight nudge + picks, cart + simulated order + tracking + trace panel). Unit tests. Commit.
- **M2 — LLM layer + real-AI replay** (`done`): Gemini default + one OpenAI-compatible provider; mess-menu photo → validated `WeekMenu`; guarded LLM tool loop + nudge/card copy; `npm run capture` ran a real Gemini run and saved the menu parse + seeded Aarav scenario to `data/cache/real-ai-run.json`; `DEMO_MODE=1` replays it tagged **Cached from a real run**, everything else falls back to the rule agent. `/api/parse-menu` + `/api/agent`, live-mode fallbacks, 4 new test files (90 tests total).
- **M3 — Swiggy dashboard + survey** (`done`): `/swiggy` (`force-dynamic`) with survey-driven demand heatmap (ordinal day-index assumption), campus evidence (skip-night baseline, action breakdown, ratings, quotes), nudge funnel + impact calculator, cost-to-serve batching lever, and a "what's measured / assumed / absent" card. Wide-format Google Forms importer (`npm run import-survey -- <csv>`, `lib/dashboard/survey.ts`) matching headers by pattern and hard-failing on unmapped columns/bad cells; `data/survey.example.csv` fake 10-respondent fixture. Every survey percentage shows `n` and **Directional** when `n < 30`; modelled numbers carry assumption labels. `data/survey.json` is only created by a real import. 25 new tests (115 total). Commit.
- **M4 — Polish + delivery** (`next`): browser QA with agent-browser, responsive screenshots, console check, README, `docs/DEMO_SCRIPT.md` (including "Not in the real API"), `npm run demo`.
- **M5 — Live MCP** (only if access is confirmed; not planned otherwise).

## Stack & constraints

- Next.js 16 App Router, React 19, TypeScript strict, Tailwind v4, zod 4, vitest. No DB/auth. localStorage persistence, JSON fixtures.
- Astryx (`@astryxdesign/core` + built custom theme in `lib/theme/`) for Theme, Button, TextInput, Switch, Badge; Tailwind for layout and product-specific visuals. CSS layers declared first in `app/globals.css` (`reset, theme, base, astryx-base, astryx-theme, components, utilities`).
- Swiggy adapter mirrors real Food MCP tools: `search_restaurants`, `search_menu`, `get_restaurant_menu`, `fetch_food_coupons`, `apply_food_coupon`, `update_food_cart`, `get_food_cart`, `track_food_order`, `get_food_delivery_status`. No order or payment tool exists in the interface, runtime allowlist, or mock. Simulated order/tracking lives in a separate mock-only simulator, never an MCP tool.
- Mock-only extras not in the real API: item `proteinG`, `maxEtaMin` and `minProteinG` search filters, arbitrary `maxPrice` filter, and the prototype payment assumptions (editable delivery/platform fee, fixed 5% tax). Labelled in UI, README and `docs/DEMO_SCRIPT.md`.
- Per-meal cap applies to the final payable total after the best coupon, delivery/platform fee and tax — never to item price or subtotal. Monthly budget is charged at the payable total.
- Real flow ends at cart review. "Place order (simulated)" exists only in mock mode and is clearly labelled; live mode hides it.
- Every generated number that is not measured is tagged Sample / Assumption / Simulated.

## File tree

```
app/
  layout.tsx, globals.css, page.tsx        # student app shell
  swiggy/page.tsx, swiggy/loading.tsx       # M3 dashboard (force-dynamic) + loading skeleton
  api/parse-menu/route.ts, api/agent/route.ts  # M2 server routes (LLM keys stay server-side)
components/
  providers.tsx                            # Theme + app store providers
  student/                                 # PhoneShell, Onboarding, WeekGrid, DishSheet,
                                           # TonightView, NudgeCard, TracePanel, CartView,
                                           # TrackingTimeline, BottomNav
  swiggy/                                  # M3 dashboard: DashboardView, HeatmapCard, EvidenceCard,
                                           # FunnelCard, BatchingCard, shared n/Directional/SAMPLE badges
lib/
  types.ts, schemas.ts, format.ts
  seed/menu.ts, seed/personas.ts, seed/swiggy.ts
  skip/model.ts                            # explainable P(skip)
  budget/budget.ts, budget/coupons.ts      # caps, remaining budget, nudge quota, coupon quote/pricing
  swiggy/adapter.ts, swiggy/mock.ts, swiggy/traced.ts, swiggy/client.ts
  agent/rescue.ts                          # rule-based tool loop (M2: LLM loop shares adapter + validation)
  llm/                                     # M2 provider-agnostic layer
  dashboard/                               # M3 survey schema/csv/import, heatmap/funnel/impact/batching/evidence, loader
  state/types.ts, state/reducer.ts, state/store.tsx, state/persistence.ts
  theme/theme.ts, theme/mess-rescue.(css|js|d.ts)  # built Astryx theme
data/
  survey.example.csv                       # M3 fake 10-respondent wide-format fixture (SAMPLE fallback)
  survey.json                              # created only by `npm run import-survey` (not committed until real data)
  cache/real-ai-run.json                   # captured real Gemini run (committed)
  mess-menu.jpg, mess-menu.png             # mess board photo
docs/DEMO_SCRIPT.md, PLAN.md, README.md
scripts/capture.ts, scripts/import-survey.ts   # real LLM capture / wide-format survey CSV importer
tests/                                     # vitest unit tests
```

## Core logic

### Skip model (`lib/skip/model.ts`)

Weighted, explainable blend of available signals (weights renormalise when a signal is absent):

| Signal | Weight | Value |
| --- | --- | --- |
| Rating | 0.45 | 1→0.92, 2→0.64, 3→0.45, 4→0.20, 5→0.06 |
| Skip history | 0.30 | skipped ÷ total for dish+slot |
| Day/slot prior | 0.10 | slot base + day offset, clamped 0.05–0.90 |
| Tonight's feedback | 0.15 | "Mess was fine" → 0.05, "Not tonight" → 0.95 |

- Clamp to 0.02–0.98, round to 2 decimals.
- Diet mismatch (veg student, non-veg dish) floors probability at 0.90 with reason "Non-veg dish — outside your veg preference".
- Risk: high ≥ 0.60 (nudge threshold), medium ≥ 0.40, low below.
- Feedback updates history too: "Mess was fine" adds an ate event; "Not tonight" adds a skip event. Re-selecting the other button reverses the previous event before applying the new one.
- Reasons are plain sentences: "You rated it 2/5", "Skipped this 3 of 4 times", "Tuesday dinner usually runs lower skip risk", "Tonight you said: mess was fine".

### Budget (`lib/budget/`)

- Per-meal cap applies to the **final payable total** after the best applicable coupon, the delivery/platform fee assumption and 5% tax (`fitsBudget({ payable, profile, spentThisMonth })`). `effectiveCap = min(perMealCap, remainingMonthlyBudget)`; monthly remaining = `monthlyBudget − spentThisMonth`. No pick above the payable cap or above remaining budget; the monthly budget is charged at the payable total.
- Delivery + platform fee is one editable assumption in setup (`profile.assumedFees`, ₹0–100, default ₹15); tax is a fixed 5% assumption on the discounted food subtotal (rounded). Both are labelled as assumptions in the UI.
- Nudge quota: max 2 nudges per student per week (`MAX_NUDGES_PER_WEEK`, configurable); never nudge a meal twice; only when P(skip) ≥ 0.60.
- Coupons (mock, 3): `MESS50` ₹50 off min subtotal ₹99; `VEG25` 25% off up to ₹40 on fully veg carts, min ₹79; `FREEDEL` waives the fee assumption, min ₹60.
- Pricing (₹, rounded to whole rupees): `discount` from coupon, `taxes = 5% × (subtotal − discount)`, `deliveryFee = assumedFees` unless waived, `savings = discount + waived delivery`, `toPay = subtotal − discount + deliveryFee + taxes`. All values are sample assumptions.

### Agent (`lib/agent/rescue.ts`, `lib/llm/`)

Rule-based agent (offline fallback, runs on the client):
1. If P(skip) < 0.60, quota reached, or meal already nudged → no nudge.
2. `search_menu({ query: slot, maxPrice: effectiveCap + 60, maxEtaMin: 35, vegFilter?, minProteinG? })` (coarse price ceiling gives coupon/fee headroom).
3. `fetch_food_coupons` for up to 8 candidate kitchens, then filter defensively on diet, protein, ETA, payable total ≤ effective cap and remaining monthly budget; rank deterministically, top 3 with restaurant diversity, each with coupon, payable total and one-line reason.
4. `update_food_cart` (top pick, qty 1) → `apply_food_coupon` (best applicable) → `get_food_cart`.
5. Return picks, coupon, savings, monthly budget left, staged cart, full trace.

LLM agent (M2, `lib/llm/`, live mode via `/api/agent`):
- Provider-agnostic `LlmProvider` with Gemini (`generateContent`, function calling + thought signatures, JSON mode) default and one OpenAI-compatible chat-completions alternative; retries/timeouts; readable `LlmHttpError`.
- Vision parse: photo → JSON → zod `WeekMenu` (7×4, English names, optional `originalName` only when the photo text is non-English), with photo-transcription comparison for capture.
- Tool loop: max 8 rounds; exactly 5 allowlisted tools (`search_menu`, `fetch_food_coupons`, `update_food_cart`, `apply_food_coupon`, `get_food_cart`); zod-validated args; any other tool (including order/payment names) rejected without execution; guardrails enforce the same payable cap, diet, ETA, coupon and budget rules, and stage the top pick if the model stalls.
- Copy: separate JSON-mode call → zod `{nudgeCopy, cardCopy}` built from computed facts only.
- Cache: `data/cache/real-ai-run.json` keyed by image SHA-256 and canonical scenario fingerprint; `DEMO_MODE=1` replays matching menu/scenario tagged **Cached from a real run** (trace `source: "cache"`), otherwise signals fallback.

Every adapter call passes through the tracing wrapper and records tool name, args, short result summary, duration, mode (`simulated`/`live`), ok flag, and source (`rules`/`llm`/`simulation`/`cache`) + `sourceLabel`.

### Student state

- Seeded personas: **Aarav** (Block A, cap ₹120, budget ₹2,500, non-veg, no protein preference; low-rated Lauki Kofta + Roti on Tue dinner with 3/4 skips → ~65% risk), **Meera** (Block B, veg, high-protein, cap ₹140, budget ₹3,000; trigger Wed lunch, but low risk on Tue dinner), **Rohan** (Block C, cap ₹99, budget ₹1,800; trigger Fri dinner).
- Default first load: Aarav at Tue 7:30 PM so Tonight shows the push notification and rescue. Onboarding reachable via header "Edit setup" and from restore/reset.
- localStorage key `mess-rescue:state:v1`, validated with zod; corrupt state falls back to seed.

## Testing

- `tests/skip-model.test.ts` — monotonicity, thresholds, reasons, feedback effects, diet mismatch, persona triggers.
- `tests/budget.test.ts` — payable cap, editable fee assumption, monthly remaining, nudge quota, coupon quote/pricing.
- `tests/menu.test.ts` — menu schema, sample menu shape, fixture counts/ranges.
- `tests/agent.test.ts` — full rule-agent flow against traced mock adapter, filters, picks, trace order, no-order/no-payment assertions.
- `tests/llm.test.ts` — config, provider mapping (mocked fetch), retries, tool allowlist, scenario keys, menu parse, cache round-trip/replay, committed capture health.
- `tests/llm-agent.test.ts` — scripted fake provider: tool loop, payable guardrails, rejected order/payment calls + guardrail completion, eligibility guards, copy errors.
- `tests/api.test.ts` — `/api/agent` and `/api/parse-menu` in `DEMO_MODE=1` (cached replay labels, fallback signals, validation errors).
- `tests/dashboard.test.ts` — header pattern mapping (reword/reorder/metadata/duplicates/unknown columns), RFC 4180 fixture import + exact aggregates, cell normalisation + error details, n≥30 clears Directional, heatmap/funnel/batching/evidence math, loader SAMPLE/imported/corrupt/missing, `import-survey` CLI success + failure exit codes.
- Browser QA with agent-browser: student flow and `/swiggy` at 1440×950 and 390×844, console clean, desktop + mobile screenshots.

## Milestone notes

- **M2 capture:** real Gemini `gemini-3.8-flash` run: vision parse of `data/mess-menu.jpg` took ~42 s (2,092 tokens; 28/28 cells match the hand transcription after correcting “Tifin (Vada)”), LLM tool loop + copy for the seeded Aarav Tue-dinner scenario (~6 min with `thinkingBudget: 0`, 6 rounds + copy, 3 picks, Butter Chicken Roll ₹77 to pay with MESS50, 12 trace calls). Demo replay is instant and offline.
- **M3 survey fixture (`data/survey.example.csv`):** 10 fake respondents, 12 columns (Timestamp, Roll number metadata ignored; 4 ratings; 4 ordered-outside rows; skip action; optional quote). Aggregates: ratings Breakfast 3.90 / Lunch 3.10 / Snacks 2.67 (n=9) / Dinner 1.90; Swiggy share of ordered-outside Breakfast 2/9 = 22%, Lunch 3/10 = 30%, Snacks 2/10 = 20%, Dinner 5/10 = 50%; skip-night action Ordered on Swiggy 4/10 = 40%, another app 2/10 = 20%, local shop 2/10 = 20%, room/snacks 1/10 = 10%, skipped 1/10 = 10%; 8 quotes. Every survey row is Directional at n < 30. Heatmap peak Saturday Dinner = 50% × 1.26 = 61% (day index is an assumption). Dashboard defaults: 2,000 students × 28 meals × 30% high-risk = 16,800 high-risk meals/week → 776 nudge-driven orders/week → 543 incremental (+8.1% vs 6,720 baseline), ₹86,930 incremental GMV/week; batching 45% at 3/trip saves 233 trips and ₹6,753/week.
- **M3 dashboard QA:** `/swiggy` at 1440×950 and 390×844 via agent-browser: quote carousel, keyboard-driven Astryx sliders (Nudge coverage 60% → 70%: nudged 10,080 → 11,760, incremental +543 → +634/wk, total 7,263 → 7,354), batching slider (orders/trip 3), no horizontal overflow (scrollWidth 390 = innerWidth), persistent SIMULATED DATA badge, clean console/page errors. `npm run build` with `DEMO_MODE=1` clean (`/swiggy` reported dynamic ƒ); `astryx doctor --built .next` 0 failures.

## Assumptions (living list for README)

See README once M4 lands; this file is updated as milestones complete.
