# Mess Rescue

> A student case-study prototype. Simulated data, simulated orders, no real Swiggy orders or payments.
> Prototype, not affiliated with Swiggy.

An AI agent reads a hostel mess menu, predicts which meals a student is likely to skip, and nudges a budget-fit rescue order from Swiggy — then stops at cart review (or a clearly labelled local simulation).

**Status:** Milestone 1 of 5 — the complete student loop is working on deterministic, rule-based logic and a mock Swiggy adapter. The LLM layer + cached real-AI replay (M2), the Swiggy-side dashboard + survey importer (M3) and final polish (M4) are next. Live MCP (M5) stays out of scope unless access is confirmed. See [PLAN.md](./PLAN.md).

## Run it

Requires Node.js 20+ and npm.

```bash
npm install
npm run dev
# open http://localhost:3000
```

| Command | What it does |
| --- | --- |
| `npm run dev` | Next.js dev server at http://localhost:3000 |
| `npm run test` | Vitest unit tests (4 files, 61 tests) |
| `npm run test:watch` | Vitest in watch mode |
| `npm run typecheck` | `tsc --noEmit` |
| `npm run lint` | ESLint |
| `npm run build` | Production build |
| `npm run demo` | Builds and starts production with `DEMO_MODE=1` |

No environment variables are required in M1. `.env.example` lists the planned keys for later milestones (LLM providers, optional live MCP); secrets belong only in `.env` / `.env.local` and `.env*` is gitignored.

Open `http://localhost:3000/?presenter=0` to hide the floating **Demo** pill for a clean presentation.

## Quick demo (about 2 minutes)

1. **Load the app.** It opens as Aarav (Block A, non-veg, ₹120 meal cap) at **Tue 7:30 PM** on the **Now** tab. His Tuesday mess dinner is Lauki Kofta + Roti, rated 2/5 and skipped 3 of 4 times → **65% skip risk (high)** → a push notification slides in.
2. **Open the nudge.** Tap the push notification (or **Mess Rescue now**). The nudge card shows tonight's dish, risk and reasons, 3 rescue picks under his cap from different kitchens, a coupon, savings and monthly budget left.
3. **Add to cart.** The top pick is already staged: **Add to cart · ₹77** (₹109 Butter Chicken Roll + ₹15 delivery + ₹3 tax − ₹50 MESS50). Review the bill on the cart screen.
4. **Try the simulation.** Tap **Place order (simulated)** — clearly labelled, local-only, and hidden in live mode. A fake confirmation appears, then tracking moves Placed → Preparing → Out for delivery → Delivered via the adapter's tracking tools.
5. **Inspect the trace.** Expand **What the agent did** on the Now or Cart screen. It lists every adapter call with tool name, arguments, a short result, duration and mode.
6. **Change the prediction.** On **This week**, tap any dish and change its rating (for example Rajma Chawal dropping from 4★ to 1★ moves that meal from 22% to 81% skip risk). On the nudge card, **Mess was fine** / **Not tonight** change tonight's meal: Aarav's 65% risk becomes 56% (below the 60% threshold, so the rescue stands down) or 69%, and the reasons update.
7. **Switch personas.** Use the **Demo** pill (bottom-left on desktop, above the nav on mobile):
   - **Aarav** · Tue 7:30 PM dinner → nudged (65%).
   - **Meera** · Wed 12:45 PM lunch → nudged (80%). She is veg, high-protein, cap ₹140, so picks are veg with 20 g+ protein. At Tue dinner she is only 15%, so the agent does not nudge.
   - **Rohan** · Fri 8:00 PM dinner → nudged (68%), cap ₹99. Top pick ₹89 qualifies for VEG25 (₹22 off) because MESS50 needs ₹99+.
   - **New student** opens onboarding; **Reset persona** / **Edit setup** restores or edits the active profile.
8. **Reload.** State persists in `localStorage` (`mess-rescue:state:v1`), validated with zod. A corrupt entry falls back to the Aarav seed.

## What works now (M1)

- **Onboarding** — name, hostel block A/B/C, per-meal cap (₹60–600), monthly budget (₹500–20,000, must cover the cap), veg / any, high-protein toggle, editable 7-day × 4-slot mess menu. "Upload menu photo" accepts a photo in this offline build but falls back to the sample week with a visible note (vision parsing lands in M2); "Use sample menu" resets the grid.
- **This week** — 7 days × 4 meal slots colour-coded by skip risk (green / amber / red), with the reasons on each cell. Tap a dish to open the rating sheet: rate 1–5 stars or clear the rating. Changes recalculate predictions and can cross the 60% nudge threshold live.
- **Now (tonight's nudge)** — simulated push notification, nudge card with dish, risk, reasons, three picks (name, restaurant, price, ETA, veg mark, protein), coupon chip, savings and budget left. Tap a pick to re-stage the cart through the adapter ("Chosen"). Feedback buttons **Mess was fine** / **Not tonight** update both the prediction and the dish/slot skip history.
- **Cart & simulated order** — staged top pick, itemised bill, coupon, monthly budget left, "Review cart", and **Place order (simulated)** → confirmation → tracking timeline that auto-advances on a timer by calling the adapter's tracking tools.
- **What the agent did** — collapsible trace panel on Now and Cart showing agent calls, local simulation step and tracking calls, with mode/source badges.
- **Demo controls** — floating pill with the three seeded personas, fresh onboarding and reset; hidden with `?presenter=0`.
- **Persistence** — profile, menu, ratings, feedback, staged cart, simulated order, tracking step and trace survive reloads.
- **Layout** — editorial desktop panel + 420 px phone frame; mobile-first single column at 390 px; no horizontal overflow at 1440×950 or 390×844.

## What is mocked, simulated or not built yet

| Area | Current M1 behaviour |
| --- | --- |
| **Swiggy adapter** | Always the mock (`lib/swiggy/mock.ts`). Every call is traced with `mode: "simulated"`. No network calls. |
| **Restaurants, menu, coupons** | Fictional fixtures: 10 restaurants, 64 items, 3 coupons (`MESS50`, `VEG25`, `FREEDEL`). Not real Swiggy listings or offers. |
| **Order placement** | **Never real.** No order, confirmation or payment tool exists in the adapter interface, allowlist, mock or client. "Place order (simulated)" is a local simulator outside the `SwiggyAdapter` interface; it creates a `SIM-n` local record and a synthetic trace entry labelled `Local simulator, not an MCP tool`. Hidden in live mode when that exists. |
| **Tracking** | Simulated locally; `track_food_order` / `get_food_delivery_status` respond from the mock order record. |
| **Skip prediction** | A transparent weighted heuristic (`lib/skip/model.ts`), not trained ML. Ratings, skip history, day/slot prior and tonight's feedback drive it. |
| **Personas & histories** | Fictional seeded students (Aarav, Meera, Rohan) with made-up ratings and skip histories. |
| **Menu from photo** | Not yet: the upload button loads the sample week with an explicit fallback note. Vision parsing via the LLM/AI layer is M2. |
| **LLM copy & tool loop** | Not yet: copy is deterministic rule-based text; `aiLabel` says "Rule-based · simulated adapter". Gemini + an OpenAI-compatible provider and cached real-AI replay are M2. |
| **Swiggy dashboard (`/swiggy`)** | Not built yet (M3): demand heatmap, nudge funnel/impact calculator, batching lever and survey-driven evidence. |
| **Storage / auth** | Browser `localStorage` only. No database, accounts, server API routes or analytics. |
| **Dependencies** | In-memory mock data only; no live Swiggy MCP calls. |

## How the agent decides

1. Compute P(skip) for the current day + slot. If it is below **0.60**, or the student has used **2 nudges this week** (`MAX_NUDGES_PER_WEEK`, configurable), or this meal was already nudged, stop — no adapter call is made.
2. `search_menu({ query: slot, maxPrice: effectiveCap, maxEtaMin: 35, vegFilter?, minProteinG? })` through the traced adapter.
3. Filter defensively again for diet, high-protein, ETA, per-meal cap and remaining monthly budget; rank deterministically; pick the top **3**, preferring different kitchens, each with a one-line reason.
4. `fetch_food_coupons` → `update_food_cart` (top pick, quantity 1) → `apply_food_coupon` (best applicable coupon by rupee savings) → `get_food_cart`.
5. Return picks, coupon, savings, monthly budget left, staged cart and the full trace. Choosing another pick replays the same steps for that item.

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
- A veg student looking at a non-veg dish is floored at **0.90** with the reason "Non-veg dish — outside your veg preference".
- Feedback also updates skip history for that dish + slot; switching between "Mess was fine" and "Not tonight" reverses the previous event first, so repeated taps don't double-count.
- Example — Aarav, Tue dinner, Lauki Kofta + Roti: rating 2 (0.64), history 3/4 (0.75), prior 0.36 → `(0.64×0.45 + 0.75×0.30 + 0.36×0.10) ÷ 0.85 = 0.65`.

### Budget & pricing (`lib/budget/`)

- **Monthly remaining** = `monthlyBudget − spentThisMonth`, never below 0.
- **Effective meal cap** = `min(perMealCap, remaining)`. A pick is rejected if its price exceeds the per-meal cap, exceeds remaining budget, or its conservative no-coupon payable estimate (`price + ₹15 delivery + 5% tax`) exceeds remaining budget. No pick is ever recommended above the cap.
- **Coupons** (fictional sample data):
  - `MESS50` — flat ₹50 off, minimum subtotal ₹99.
  - `VEG25` — 25% off up to ₹40, minimum ₹79, fully veg cart only.
  - `FREEDEL` — delivery fee (₹15) waived, minimum ₹60.
- **Bill** (whole rupees): `discount` from coupon; `taxes = round(5% × (subtotal − discount))`; `deliveryFee = ₹15` unless waived; `savings = discount + waived delivery`; `toPay = subtotal − discount + deliveryFee + taxes`.
- The best coupon is chosen by highest rupee savings, ties broken by coupon code.

## Assumptions

- Delivery fee is **₹15**, tax is **5%** on the discounted food subtotal (rounded to the nearest rupee), and prices are whole rupees — all sample assumptions, not Swiggy's real pricing.
- Coupons, restaurant names, menus, ratings, ETAs, protein values, user names and histories are **fictional fixtures**.
- Default limits: per-meal cap **₹120**, monthly budget **₹2,500**, high-protein threshold **20 g**, max ETA **35 min**, nudge threshold **0.60**, max **2 nudges per student per week**.
- Ratings and skip-history entries are entered or seeded by hand; there is no real order-history integration.
- The 7:30 PM "demo clock" is a seeded scenario time (Tue dinner), not the wall clock. Switching personas resets to that persona's trigger meal.
- `localStorage` can be cleared at any time; there is no server-side state.

## Not in the real Swiggy API (mock-only fields)

The adapter mirrors the real Swiggy Food MCP tool names, but these pieces are **mock-only simulations of an API gap** and are labelled as such in the UI:

- **Protein grams (`proteinG`)** on menu items — the real `search_menu` response does not expose nutrition data. The UI labels protein values "mock only". A real product would need a nutrition source such as an EatRight-style food database, or campus mess/student-order context, to tag dishes reliably.
- **`minProteinG`, `maxEtaMin` and arbitrary `maxPrice` filters** on `search_menu` — not real tool parameters. Real filtering would have to happen after fetching results, or use whatever filters the live MCP actually exposes. The onboarding and nudge UI carry "Mock only" notes for protein-based filters and ETA limits.
- **Veg filter**: the real `search_menu` has a `vegFilter`; the mock accepts a boolean in the same spirit.
- **Order placement and payment tools** are deliberately absent everywhere. Any real flow must stop at cart review.

## Tests & QA

`npm run test` runs 61 Vitest tests in Node:

- `tests/skip-model.test.ts` — weights, risk thresholds, rating monotonicity, unrated fallback, feedback effects and history reversals, diet-mismatch floor, persona triggers.
- `tests/budget.test.ts` — remaining budget, effective cap, purchase guard boundaries, nudge eligibility/quota, coupon quotes, pricing, best-coupon tie-break.
- `tests/menu.test.ts` — sample week shape and schema rejection, time/slot helpers, fixture counts/ranges/schema for restaurants, 64 items and 3 coupons.
- `tests/agent.test.ts` — full rescue flow for all three personas, exact trace order/args/metadata, guards (threshold, quota, already-nudged, no-picks, monthly cap), defensive pick filtering, restaging, simulated order + tracking, and assertions that **no order or payment method/tool exists** on the adapter, mock, simulator or client.

Browser QA for M1 used `agent-browser` with Chrome at 1440×950 and 390×844: onboarding grid and save, nudge → cart → simulated order → tracking to Delivered, feedback changes, week ratings, persona switching, `?presenter=0`, persistence across reload, and clean console/page errors.

## Project structure

```text
app/
  layout.tsx, globals.css, page.tsx      # app shell, fonts, layer setup, student entry
components/
  providers.tsx                          # Astryx ThemeProvider + RescueProvider
  student/                               # Onboarding, WeekView, TonightView, CartView,
                                         # TracePanel, DemoControls, EditorialPanel, PhoneChrome, ui
lib/
  types.ts, schemas.ts, format.ts        # shared types, zod schemas, formatters
  skip/model.ts                          # explainable P(skip) model
  budget/budget.ts, coupons.ts           # caps, monthly remainder, quota, coupons & pricing
  agent/rescue.ts                        # rule-based tool loop, defensive filters, ranking
  swiggy/adapter.ts, mock.ts, traced.ts, client.ts, *-types.ts
  seed/menu.ts, personas.ts, swiggy.ts   # sample mess week, 3 personas, mock Swiggy fixtures
  state/types.ts, reducer.ts, seed.ts, persistence.ts, store.tsx
  theme/                                 # built Astryx theme (mess-rescue.css/.js)
tests/                                   # Vitest unit tests
# planned for M2–M4 (not created yet): data/survey.json, data/survey.example.csv,
# data/cache/ (captured AI run), docs/DEMO_SCRIPT.md
```

## Roadmap

- **M2 — LLM layer + real-AI replay:** Gemini (default) + one OpenAI-compatible provider; mess-menu photo → validated menu JSON; agent tool loop and nudge copy; `npm run capture` stores one real run in `data/cache/`; `DEMO_MODE=1` replays the cache tagged "Cached from a real run" with fixture fallback.
- **M3 — Swiggy dashboard + survey:** `/swiggy` demand heatmap, nudge funnel, impact calculator, batching lever, campus evidence card; wide-format survey importer with `n` and "Directional" badges when `n < 30`.
- **M4 — Polish + delivery:** full browser QA, `docs/DEMO_SCRIPT.md`, final README.
- **M5 — Live MCP (only if access is confirmed):** optional live client against the real Food MCP with an allowlist and no order/payment tools.

## Dependencies

- **Runtime:** Next.js 16 (App Router), React 19, TypeScript (strict), Tailwind CSS v4, zod 4, Astryx (`@astryxdesign/core`, custom built theme), `cross-env`.
- **Dev/test:** Vitest 5, tsx, ESLint 9/10 (Next config), `@types/node`, `@types/react`.
- **External services:** none in M1. Live Swiggy MCP, LLM providers and the survey importer are intentionally deferred to later milestones.

See [PLAN.md](./PLAN.md) for the full build plan and milestone log.
