# Mess Rescue — Build Plan

> Prototype for a student case-study hackathon. Simulated data, simulated orders, no real Swiggy orders or payments.

## Product in one line

An AI agent reads a hostel mess menu, predicts which meals a student will skip, and nudges a budget-fit rescue order from Swiggy — then stops at cart review (or a clearly labelled local simulation).

## Milestones

- **M0 — Scaffold + Astryx spike** (`done`): Next.js 16 App Router + TS + Tailwind v4 + zod + vitest; Astryx theme built to CSS and layered with Tailwind; themed Astryx controls verified in browser.
- **M1 — End-to-end student loop without LLM** (`done`): mock Swiggy adapter + trace, explainable skip model, budget guards, seeded personas, rule-based agent, student screens (onboarding, week grid + rating sheet, tonight nudge + picks, cart + simulated order + tracking + trace panel). Unit tests. Commit.
- **M2 — LLM layer + real-AI replay** (`done`): Gemini default + one OpenAI-compatible provider; mess-menu photo → validated `WeekMenu`; guarded LLM tool loop + nudge/card copy; `npm run capture` ran a real Gemini run (`gemini-3.8-flash`) and saved the menu parse + seeded Aarav scenario; `DEMO_MODE=1` replays it tagged **Cached from a real run**, everything else falls back to the rule agent. `/api/parse-menu` + `/api/agent`, live-mode fallbacks. 4 new test files.
- **M3 — Swiggy dashboard + survey** (`done`): `/swiggy` (`force-dynamic`) with survey-driven demand map, campus evidence, nudge funnel + impact calculator, cost-to-serve batching lever, and a "what's measured / assumed / absent" card. Wide-format Google Forms importer (`npm run import-survey -- <csv>`, `lib/dashboard/survey.ts`) matching headers by pattern and hard-failing on unmapped columns/bad cells; `data/survey.example.csv` fake 10-respondent fixture. Every survey percentage shows `n` and **Directional** when `n < 30`; modelled numbers carry assumption labels. `data/survey.json` is only created by a real import. Committed as `987235f`.
- **M3.5 — Pre-M4 gap fixes** (`done`, uncommitted until the delivery commit):
  1. **Split real-AI caches:** `data/cache/menu.json` (vision parse) and `data/cache/agent.json` (Aarav scenario) replace `real-ai-run.json`; both replay under `DEMO_MODE=1` with the **Cached from a real run** badge in the onboarding note, nudge copy label and trace panel header + per-row labels, plus provider/model (`Gemini · gemini-3.8-flash`).
  2. **Individual-meal campus comparison:** survey schema v2 (row-based), 7-dinner fixture labelled `"Mon dinner: <dish>"` etc.; headline outside-order % on the 3 lowest-rated vs 3 best-rated individual meals with meal lists, pooled `n=27` per group and Directional badges; explicit unavailable reason for slot-only / too-few-meal surveys.
  3. **Break-even readout:** “would have ordered on Swiggy anyway” rate at which incremental orders hit zero, linear 100% readout, assumed-today 30%, 70 pts headroom, orders/GMV sensitivity per +10 pts, clearly labelled assumption.
  4. **Demand-map provenance:** measured per-day survey rows used directly (no day index); day index applied only where day-level data is missing, marked **Assumed shape**; cells with no data say **No data**, never a sample value; visually distinct measured / assumed-shape / no-data styles, counts and accessible labels.
- **M4 — Polish + delivery** (`done`): split-cache integration, dashboard rewrite (heatmap provenance, meal comparison, break-even, reshaped fixture/importer), docs; browser QA at 1920×1080 and 390×844, clean-clone offline verification, 1920×1080 slide screenshots in `docs/screens/`, recording checklist, final README.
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
  swiggy/page.tsx, swiggy/loading.tsx       # dashboard (force-dynamic) + loading skeleton
  api/parse-menu/route.ts, api/agent/route.ts  # server routes (LLM keys stay server-side; cache replay)
components/
  providers.tsx                            # Theme + app store providers
  student/                                 # Onboarding, WeekView, TonightView, CartView,
                                           # TracePanel, DemoControls, EditorialPanel, PhoneChrome, ui
  swiggy/                                  # DashboardView, HeatmapCard (provenance), EvidenceCard (meal comparison),
                                           # FunnelCard (break-even), BatchingCard, ui (n/Directional/SAMPLE badges)
lib/
  types.ts, schemas.ts, format.ts
  seed/menu.ts, seed/personas.ts, seed/swiggy.ts
  skip/model.ts                            # explainable P(skip)
  budget/budget.ts, budget/coupons.ts      # caps, remaining budget, nudge quota, coupon quote/pricing
  swiggy/adapter.ts, swiggy/mock.ts, swiggy/traced.ts, swiggy/client.ts
  agent/rescue.ts                          # rule-based tool loop (LLM loop shares adapter + validation)
  llm/                                     # provider-agnostic layer
    menu-parse.ts, menu-photo.ts, tools.ts, scenario.ts, agent-loop.ts, copy.ts
    cache.ts                               # split caches: menu.json + agent.json, replay tagging
  dashboard/
    types.ts, schema.ts, csv.ts, survey.ts  # v2 row-based survey schema, RFC 4180 CSV, header/row-label parsing
    model.ts, load.ts                       # provenance heatmap, funnel + break-even, batching, evidence comparison, loader
  state/types.ts, state/reducer.ts, state/store.tsx, state/persistence.ts
  theme/theme.ts, theme/mess-rescue.(css|js|d.ts)  # built Astryx theme
data/
  survey.example.csv                       # fake 10-respondent × 7-dinner wide-format fixture (SAMPLE fallback)
  survey.json                              # created only by `npm run import-survey` (not committed until real data)
  cache/menu.json                          # captured real Gemini vision parse (committed)
  cache/agent.json                         # captured real Gemini Aarav scenario (committed)
  mess-menu.jpg, mess-menu.png             # mess board photo
docs/DEMO_SCRIPT.md, docs/screens/, PLAN.md, README.md
scripts/capture.ts, scripts/import-survey.ts   # real LLM capture / row-based survey CSV importer
tests/                                     # vitest unit tests (8 files, 128 tests)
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
- Cache: `data/cache/menu.json` (vision parse keyed by image SHA-256, includes provider/model/duration/photo match) and `data/cache/agent.json` (scenarios keyed by canonical scenario fingerprint). `DEMO_MODE=1` replays matching menu/scenario tagged **Cached from a real run · Gemini · gemini-3.8-flash** (trace `source: "cache"`), otherwise signals fallback.

Every adapter call passes through the tracing wrapper and records tool name, args, short result summary, duration, mode (`simulated`/`live`), ok flag, and source (`rules`/`llm`/`simulation`/`cache`) + `sourceLabel`.

### Student state

- Seeded personas: **Aarav** (Block A, cap ₹120, budget ₹2,500, non-veg, no protein preference; low-rated Lauki Kofta + Roti on Tue dinner with 3/4 skips → ~65% risk), **Meera** (Block B, veg, high-protein, cap ₹140, budget ₹3,000; trigger Wed lunch, but low risk on Tue dinner), **Rohan** (Block C, cap ₹99, budget ₹1,800; trigger Fri dinner).
- Default first load: Aarav at Tue 7:30 PM so Tonight shows the push notification and rescue. Onboarding reachable via header "Edit setup" and from restore/reset.
- localStorage key `mess-rescue:state:v1`, validated with zod; corrupt state falls back to seed.

### Dashboard model (`lib/dashboard/`)

- Survey schema v2 (`SurveyData`): `{version: 2, source, sourceFile, importedAt, respondentCount, rows[], ratings.overall, orderedOutside.overall, skipAction, quotes}`. Each row has `id`, `label`, `day` (nullable), `slot`, `dish` (nullable), `ratings` summary, `orderedOutside` summary. Row labels like `"Mon dinner: <dish>"` parse day/slot/dish; legacy slot-only labels (`Dinner`, `Evening Snacks`, slot-prefixed descriptors) parse with `day: null`, `dish: null`.
- **Demand map:** 7 × 4 cells with `provenance`. Measured = per-day row with answers → `round(swiggy / n × 100)` directly, no index. Assumed shape = day-level data missing, base from a slot-only row or pooled measured day rows for the same slot → `round((swiggy / n) × 100 × DAY_DEMAND_INDEX[day])`, clamped 0–100, flagged `assumed-shape`. No data = no base/answers → `percent: null` (never 0 or a sample value). Normalised day index (mean 1.00): Mon .836, Tue .875, Wed .894, Thu .933, Fri 1.108, Sat 1.225, Sun 1.128. Fixture: 7 measured dinner cells (56, 44, 33, 22, 22, 11, 11, n=9 each), 21 no-data, 0 assumed shape.
- **Impact / funnel:** default students 2,000 × 28 meals × 30% high-risk = 16,800 high-risk meals/week; coverage 60% → 10,080 nudged; open 55% → 5,544; stage 40% → 2,218; convert 35% → 776 driven orders; incremental share 70% → +543/wk; AOV ₹160 → ₹86,930/wk (₹3,47,720/4-week month); baseline = high-risk × survey baseline share (40%, n=10) = 6,720/wk; total 7,263/wk (+8.1%, not measured lift). Break-even readout: `anywayRatePercent = 100 − incrementality`; `breakEvenAnywayPercent = driven > 0 ? 100 : null`; headroom pts = incrementality (70); orders lost per +1 pt = driven/100 (7.76 → ~78 per +10 pts, ₹12,419/wk). Linear restatement of the assumption, not a measured threshold.
- **Batching:** `ordersPerWeek = driven` (776 default); share 45% at 3 per trip → 349.2 batched orders in 116.4 batches + 426.8 solo = 543.2 trips vs 776 solo; cost with batching = solo×₹35 + batches×(₹35 + 2×₹6) = ₹20,413/wk vs ₹27,166; saving ₹6,753/wk (~25%). What-if with invented trip costs.
- **Evidence:** `meals[]` individual rows; baseline from skip action (40% n=10, Directional); action distribution with n; lowest/highest-rated meal; top Swiggy-share meal; overall rating (3.13/5, n=70). Headline comparison (`buildComparison`): day-level rated meals sorted by rating asc (index tie-break), first 3 = lowest group, last 3 reversed = highest group; pooled outside count = Swiggy + another app + local shop; `didn't order` stays in denominator `n`; each group shows average rating, outside %, pooled n, Swiggy-only %, directional (`n < 30`). Fixture: lowest 3 = Tue 1.60, Mon 2.10, Wed 2.40 (avg 2.03; outside 20/27 = 74%; Swiggy 44%); highest 3 = Sat 4.50, Thu 4.20, Sun 3.80 (avg 4.17; outside 10/27 = 37%; Swiggy 15%); gap +37 pts; pooled n=27 per group = Directional. Comparison unavailable (explicit reason) when no day-level rows (slot-only), fewer than 6 rated day-level meals, or none.

## Testing

- `tests/skip-model.test.ts` — monotonicity, thresholds, reasons, feedback effects, diet mismatch, persona triggers.
- `tests/budget.test.ts` — payable cap, editable fee assumption, monthly remaining, nudge quota, coupon quote/pricing.
- `tests/menu.test.ts` — menu schema, sample menu shape, fixture counts/ranges.
- `tests/agent.test.ts` — full rule-agent flow against traced mock adapter, filters, picks, trace order, no-order/no-payment assertions.
- `tests/llm.test.ts` — config, provider mapping (mocked fetch), retries, tool allowlist, scenario keys, menu parse, split cache round-trip/replay, committed captures health.
- `tests/llm-agent.test.ts` — scripted fake provider: tool loop, payable guardrails, rejected order/payment calls + guardrail completion, eligibility guards, copy errors.
- `tests/api.test.ts` — `/api/agent` and `/api/parse-menu` in `DEMO_MODE=1` (cached replay labels from split caches, fallback signals, validation errors).
- `tests/dashboard.test.ts` — row-label parsing, header pattern mapping (reword/reorder/metadata/duplicates/unpaired/unknown columns), RFC 4180 7-dinner fixture import + exact aggregates, cell normalisation + error details, n≥30 clears Directional, heatmap provenance, break-even/impact/batching/evidence math, loader SAMPLE/imported/v1/corrupt/missing, `import-survey` CLI success + failure exit codes.
- **8 files / 128 tests passing.** Browser QA with agent-browser at 1920×1080 and 390×844 (console clean, no horizontal overflow, M4 beat-by-beat) + clean-clone verification.

## Milestone notes

- **M2 capture:** real Gemini `gemini-3.8-flash` run: vision parse of `data/mess-menu.jpg` took ~42 s (2,092 tokens; 28/28 cells match the hand transcription after keeping the printed “Tifin (Vada)”), LLM tool loop + copy for the seeded Aarav Tue-dinner scenario (6 LLM rounds, 12 trace entries, 3 picks, Butter Chicken Roll ₹77 to pay with MESS50). Demo replay is instant and offline. Capture is split into `data/cache/menu.json` + `data/cache/agent.json` (both `provider: "gemini"`, `model: "gemini-3.8-flash"`, `capturedAt: 2026-12-19T05:01:10.976Z`).
- **M3.5 survey fixture (`data/survey.example.csv`):** 10 fake respondents, 18 columns (Timestamp + Roll number metadata ignored; 7 dinner rating columns 1–5; 7 paired ordered-outside columns; skip-night action; optional quote). Ratings: Mon 2.10, Tue 1.60, Wed 2.40, Thu 4.20, Fri 3.30, Sat 4.50, Sun 3.80 (overall 3.13, n=70). Ordered-outside (n=9 each): Mon 5/1/1/2, Tue 4/2/1/2, Wed 3/1/2/3, Thu 2/1/1/5, Fri 2/1/2/4, Sat 1/0/2/6, Sun 1/1/1/6 (Swiggy/another app/local shop/didn't order) → Swiggy shares 56/44/33/22/22/11/11%. Skip action n=10: Ordered on Swiggy 4 (40%), another app 2 (20%), local shop 2 (20%), room/snacks 1 (10%), skipped 1 (10%). 8 quotes. Headline comparison 74% (20/27) vs 37% (10/27), +37 pts, both Directional. Demand map: 7 measured dinner cells, 21 no-data, 0 assumed shape. Funnel defaults: 16,800 high-risk meals → 776 driven → +543 incremental (+8.1% vs 6,720 baseline), ₹86,930 GMV/wk, break-even readout 100% (70 pts headroom; +10 pts anyway removes ~78 orders / ₹12,419 GMV per week); batching 543 vs 776 trips, saving ₹6,753/wk.
- **M4 QA:** production build (`DEMO_MODE=1`) beat-by-beat at 1920×1080 and 390×844: `?presenter=0` hides Demo pill, onboarding cached upload, nudge cached copy, trace cached badge/provider/model/rows, cart → simulated order → tracking Delivered, week grid, persona switch (Aarav cached / Meera + Rohan rule-based), `/swiggy` (7 measured / 0 assumed / 21 no-data cells, quote carousel, sliders, break-even, batching), no horizontal overflow, clean console/page errors, localhost-only resource requests. `npx astryx doctor --built .next` 0 failures. Clean-clone check: fresh `npm ci` → `npm run build` → `npm run demo` with no `.env` and blank keys, replayed offline. Screenshots saved to `docs/screens/`.
- **Known remaining / unverified:** real survey import waits on live responses (fixture stays SAMPLE); M5 live MCP intentionally not built (needs explicit access confirmation); live LLM calls were not re-run during M4 (offline cache replay verified); video recording is manual.

## Assumptions (living list for README)

See [README.md](./README.md) — the dashboard assumptions, mock-only fields and break-even definitions are maintained there as the single source.
