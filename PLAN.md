# Mess Rescue — Build Plan

> Prototype for a student case-study hackathon. Simulated data, simulated orders, no real Swiggy orders or payments.

## Product in one line

An AI agent reads a hostel mess menu, predicts which meals a student will skip, and nudges a budget-fit rescue order from Swiggy — then stops at cart review (or a clearly labelled local simulation).

## Milestones

- **M0 — Scaffold + Astryx spike** (`done`): Next.js 16 App Router + TS + Tailwind v4 + zod + vitest; Astryx theme built to CSS and layered with Tailwind; themed Astryx controls verified in browser.
- **M1 — End-to-end student loop without LLM** (`done`): mock Swiggy adapter + trace, explainable skip model, budget guards, seeded personas, rule-based agent, student screens (onboarding, week grid + rating sheet, tonight nudge + picks, cart + simulated order + tracking + trace panel). Unit tests. Commit.
- **M2 — LLM layer + real-AI replay**: Gemini + one OpenAI-compatible provider; mess-menu photo → validated menu JSON; agent tool loop and nudge copy; `npm run capture` stores one real run in `data/cache/`; `DEMO_MODE=1` replays cache with a **Cached from a real run** tag; floating demo controls (clock jump, personas, reset, `?presenter=0`).
- **M3 — Swiggy dashboard + survey**: `/swiggy` with survey-driven Block A heatmap, funnel, incrementality baseline, cost-to-serve batching lever, campus evidence from `data/survey.json`; wide-format Google Forms importer (`npm run import-survey`) + `data/survey.example.csv`; every survey % shows `n` and Directional when `n < 30`. Commit.
- **M4 — Polish + delivery**: browser QA with agent-browser, responsive screenshots, console check, README, `docs/DEMO_SCRIPT.md` (including "Not in the real API"), `npm run demo`.
- **M5 — Live MCP** (only if access is confirmed; not planned otherwise).

## Stack & constraints

- Next.js 16 App Router, React 19, TypeScript strict, Tailwind v4, zod 4, vitest. No DB/auth. localStorage persistence, JSON fixtures.
- Astryx (`@astryxdesign/core` + built custom theme in `lib/theme/`) for Theme, Button, TextInput, Switch, Badge; Tailwind for layout and product-specific visuals. CSS layers declared first in `app/globals.css` (`reset, theme, base, astryx-base, astryx-theme, components, utilities`).
- Swiggy adapter mirrors real Food MCP tools: `search_restaurants`, `search_menu`, `get_restaurant_menu`, `fetch_food_coupons`, `apply_food_coupon`, `update_food_cart`, `get_food_cart`, `track_food_order`, `get_food_delivery_status`. No order or payment tool exists in the interface, runtime allowlist, or mock. Simulated order/tracking lives in a separate mock-only simulator, never an MCP tool.
- Mock-only extras not in the real API: item `proteinG`, `maxEtaMin` and `minProteinG` search filters, arbitrary `maxPrice` filter. Labelled in UI and README.
- Real flow ends at cart review. "Place order (simulated)" exists only in mock mode and is clearly labelled; live mode hides it.
- Every generated number that is not measured is tagged Sample / Assumption / Simulated.

## File tree

```
app/
  layout.tsx, globals.css, page.tsx        # student app shell
  swiggy/page.tsx                          # M3 dashboard (force-dynamic)
  api/parse-menu/route.ts, api/agent/route.ts  # M2 server routes (LLM keys stay server-side)
components/
  providers.tsx                            # Theme + app store providers
  student/                                 # PhoneShell, Onboarding, WeekGrid, DishSheet,
                                           # TonightView, NudgeCard, TracePanel, CartView,
                                           # TrackingTimeline, BottomNav
  swiggy/                                  # M3 cards/charts
lib/
  types.ts, schemas.ts, format.ts
  seed/menu.ts, seed/personas.ts, seed/swiggy.ts
  skip/model.ts                            # explainable P(skip)
  budget/budget.ts, budget/coupons.ts      # caps, remaining budget, nudge quota, coupon quote/pricing
  swiggy/adapter.ts, swiggy/mock.ts, swiggy/traced.ts, swiggy/client.ts
  agent/rescue.ts                          # rule-based tool loop (M2: LLM loop shares adapter + validation)
  llm/                                     # M2 provider-agnostic layer
  dashboard/                               # M3 heatmap, funnel, impact, survey reader
  state/types.ts, state/reducer.ts, state/store.tsx, state/persistence.ts
  theme/theme.ts, theme/mess-rescue.(css|js|d.ts)  # built Astryx theme
data/
  survey.json                              # empty template in repo
  survey.example.csv                       # M3 fake wide-format fixture
  cache/                                   # M2 captured real-AI run
docs/DEMO_SCRIPT.md, PLAN.md, README.md
scripts/capture.ts, scripts/import-survey.ts   # M2 / M3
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

- Per-meal cap applies to food subtotal (item price, before coupon); monthly budget remaining = `monthlyBudget − spentThisMonth`. Effective cap = `min(perMealCap, remainingBudget − estimated fees guard)`. No pick above cap or above remaining budget.
- Nudge quota: max 2 nudges per student per week (`MAX_NUDGES_PER_WEEK`, configurable); never nudge a meal twice; only when P(skip) ≥ 0.60.
- Coupons (mock, 3): `MESS50` ₹50 off min subtotal ₹99; `VEG25` 25% off up to ₹40 on fully veg carts, min ₹79; `FREEDEL` delivery fee waived, min ₹60.
- Pricing (₹, rounded to whole rupees): `discount` from coupon, `taxes = 5% × (subtotal − discount)`, `deliveryFee = 15` unless waived, `savings = discount + waived delivery`, `toPay = subtotal − discount + deliveryFee + taxes`. All values are sample assumptions.

### Agent (`lib/agent/rescue.ts`)

1. If P(skip) < 0.60, quota reached, or meal already nudged → no nudge.
2. `search_menu({ query: slot, vegFilter, maxPrice, minProteinG?, maxEtaMin? })`.
3. Filter defensively (cap, diet, protein, ETA, remaining budget), rank deterministically, pick top 3 with restaurant diversity, each with a one-line reason.
4. `fetch_food_coupons` → `update_food_cart` (top pick) → `apply_food_coupon` (best applicable) → `get_food_cart`.
5. Return picks, coupon, savings, monthly budget left, staged cart, full trace.

Every adapter call passes through the tracing wrapper and records tool name, args, short result summary, duration, mode (`simulated`/`live`), ok flag, and source (`rules`/`llm`/`simulation`).

### Student state

- Seeded personas: **Aarav** (Block A, cap ₹120, budget ₹2,500, non-veg, no protein preference; low-rated Lauki Kofta + Roti on Tue dinner with 3/4 skips → ~65% risk), **Meera** (Block B, veg, high-protein, cap ₹140, budget ₹3,000; trigger Wed lunch, but low risk on Tue dinner), **Rohan** (Block C, cap ₹99, budget ₹1,800; trigger Fri dinner).
- Default first load: Aarav at Tue 7:30 PM so Tonight shows the push notification and rescue. Onboarding reachable via header "Edit setup" and from restore/reset.
- localStorage key `mess-rescue:state:v1`, validated with zod; corrupt state falls back to seed.

## Testing

- `tests/skip-model.test.ts` — monotonicity, thresholds, reasons, feedback effects, diet mismatch, persona triggers.
- `tests/budget.test.ts` — cap and monthly remaining, nudge quota, coupon quote/pricing.
- `tests/menu.test.ts` — menu schema, sample menu shape, fixture counts/ranges.
- `tests/agent.test.ts` — full agent flow against traced mock adapter, filters, picks, trace order, no-order/no-payment assertions.
- Browser QA with agent-browser (no jsdom smoke test): student flow and `/swiggy`, console clean, desktop + mobile screenshots.

## Assumptions (living list for README)

See README once M4 lands; this file is updated as milestones complete.
