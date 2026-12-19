# Mess Rescue

> A student case-study prototype. Simulated data, simulated orders, no real Swiggy orders or payments.
> Prototype, not affiliated with Swiggy.

An AI agent reads a hostel mess menu, predicts which meals a student is likely to skip, and nudges a budget-fit rescue order from Swiggy — then stops at cart review (or a clearly labelled local simulation).

**Status:** Milestone 4 of 5 — polish + delivery. The student loop runs end to end with a real LLM layer (Gemini default + one OpenAI-compatible provider): vision menu parsing, a guarded tool-calling agent and generated nudge copy, replayed offline in `DEMO_MODE=1` from a real captured run split across `data/cache/menu.json` and `data/cache/agent.json`. The Swiggy-side dashboard at `/swiggy` shows a provenance-aware demand map (measured / assumed shape / no data), an individual-meal campus evidence comparison, a nudge funnel + impact calculator with a break-even readout, and a batching cost-to-serve lever. The survey fixture is reshaped to 7 weekly dinner rows (`Mon dinner: <dish>` … `Sun dinner: <dish>`) with a v2 row-based schema and Google Forms CSV importer (`npm run import-survey`). It still labels the fake `data/survey.example.csv` fixture **SAMPLE** until real responses are imported into `data/survey.json`. Live MCP (M5) stays out of scope unless access is confirmed. See [PLAN.md](./PLAN.md).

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
| `npm run test` | Vitest unit tests (8 files, 128 tests) |
| `npm run test:watch` | Vitest in watch mode |
| `npm run typecheck` | `tsc --noEmit` |
| `npm run lint` | ESLint |
| `npm run build` | Production build |
| `npm run demo` | Builds and starts production with `DEMO_MODE=1` (offline replay, no keys) |
| `npm run capture` | Runs the real LLM once (needs a key in `.env`): vision-parses `data/mess-menu.jpg` → `data/cache/menu.json`, runs the LLM tool loop for the seeded Aarav Tuesday-dinner scenario against the mock adapter → `data/cache/agent.json`, and prints the parsed menu, photo match, provider/model and elapsed time |
| `npm run import-survey -- <csv>` | Parses a wide-format Google Forms CSV (one row per respondent, grid rows labelled like `Mon dinner: <dish>`), prints the summary with `n` per share and the meal-level comparison, and writes the v2 `data/survey.json` (use `--out <file>` to write elsewhere). Hard-errors non-zero listing every unmapped column or bad cell and writes nothing |

**Environment:** copy `.env.example` to `.env` (gitignored; never commit real keys). `DEMO_MODE=1` needs no keys and makes no network calls. For live LLM calls set `DEMO_MODE=0` with `GEMINI_API_KEY` (default provider `gemini`, model `gemini-3.8-flash`) or `LLM_PROVIDER=openai-compatible` with `OPENAI_COMPAT_API_KEY` / `OPENAI_COMPAT_BASE_URL` / `OPENAI_COMPAT_MODEL`. Optional: `LLM_TIMEOUT_MS` (default 120000) and `GEMINI_THINKING_BUDGET` (`0` keeps Gemini Flash fast; the capture uses a 180 s timeout and 2 retries). Keys are read only in server route handlers and scripts — never sent to the browser.

Open `http://localhost:3000/?presenter=0` to hide the floating **Demo** pill for a clean presentation. Open `http://localhost:3000/swiggy` (↗ button in the phone header, the left-panel dashboard link, or the link inside Demo controls) for the Swiggy-side dashboard.

### What runs where

| Mode | Menu photo (`POST /api/parse-menu`) | Nudge agent (`POST /api/agent`) |
| --- | --- | --- |
| `DEMO_MODE=1` (demo, offline) | Replays the captured vision parse from `data/cache/menu.json` only when the uploaded file's SHA-256 matches `data/mess-menu.jpg`; any other photo gets a clear 404 reason and onboarding falls back to the sample week. Tagged **Cached from a real run · Gemini · gemini-3.8-flash**. | Replays the captured run from `data/cache/agent.json` only when the scenario fingerprint matches the seeded Aarav / Tue dinner / sample menu / fresh state; any other student, meal or edit gets a `fallback` signal and the client runs the local rule-based agent (tagged simulated). |
| `DEMO_MODE=0` + key | Real vision call to the configured provider; zod-validated `WeekMenu`; failures return the exact provider detail as a 502 and onboarding falls back with the visible reason. | Real LLM tool loop against the mock Swiggy adapter (still `mode: "simulated"` — no live MCP). On any failure the client falls back to the local rule-based agent. |
| No key, `DEMO_MODE=0` | Clear 503 explaining what to set. | Clear `fallback` reason; client uses the local rule-based agent. |

## Quick demo (about 2 minutes)

1. **Load the app.** It opens as Aarav (Block A, non-veg, ₹120 meal cap) at **Tue 7:30 PM** on the **Now** tab. His Tuesday mess dinner is Lauki Kofta + Roti, rated 2/5 and skipped 3 of 4 times → **65% skip risk (high)** → a push notification slides in. In `DEMO_MODE=1` its copy is replayed from the real captured LLM run and the card says **Copy: Cached from a real run · Gemini · gemini-3.8-flash**.
2. **Open the nudge.** Tap the push notification (or **Mess Rescue now**). The nudge card shows tonight's dish, risk and reasons, and **3 picks under ₹120 to pay** from different kitchens: Butter Chicken Roll **₹77 to pay** (₹109 item, MESS50 · save ₹50), Ghee Masala Dosa **₹85 to pay** (₹89 item, VEG25 · save ₹22) and Grilled Chicken Protein Bowl **₹119 to pay** (₹149 item, MESS50 · save ₹50). Each card states its payable total, coupon and item price, plus "mock only" tags on protein and ETA.
3. **Add to cart.** The top pick is already staged: **Add to cart · ₹77** (₹109 Butter Chicken Roll + ₹15 delivery/platform fee assumption + ₹3 tax − ₹50 MESS50). Review the bill on the cart screen — fee and tax are labelled assumptions, and the monthly budget is charged at the payable total (₹860 → ₹783).
4. **Try the simulation.** Tap **Place order (simulated)** — clearly labelled, local-only, and hidden in live mode. A fake confirmation appears, then tracking moves Placed → Preparing → Out for delivery → Delivered via the adapter's tracking tools.
5. **Inspect the trace.** Expand **What the agent did** on the Now or Cart screen. Its header shows the orange **Cached from a real run** badge with **Gemini · gemini-3.8-flash** for the replayed run. It lists every adapter call with tool name, arguments, a short result, duration, mode (`simulated`), per-row `CACHED` tag and the label **Cached from a real run · Gemini · gemini-3.8-flash**.
6. **Upload the mess photo.** Tap **Edit setup** → **Upload menu photo** → pick `data/mess-menu.jpg`. In `DEMO_MODE=1` the SHA-256 matches the captured photo, so the grid is filled from `data/cache/menu.json` with the 28 dishes the real vision model read from the board and shows **Cached from a real run · Gemini · gemini-3.8-flash · took 42.0 s**. Any other photo shows the exact reason and falls back to the sample week. Saving keeps any non-English original dish text (`originalName`) shown in the dish sheet.
7. **Change the prediction.** On **This week**, tap any dish and change its rating (for example Rajma Chawal dropping from 4★ to 1★ moves that meal from 22% to 81% skip risk). On the nudge card, **Mess was fine** / **Not tonight** change tonight's meal: Aarav's 65% risk becomes 56% (below the 60% threshold, so the rescue stands down) or 69%, and the reasons update. These edits change the scenario fingerprint, so the demo replay yields to the local rule-based agent, labelled simulated.
8. **Switch personas.** Use the **Demo** pill (bottom-left on desktop, above the nav on mobile):
   - **Aarav** · Tue 7:30 PM dinner → nudged (65%). Cached real-AI replay in `DEMO_MODE=1`.
   - **Meera** · Wed 12:45 PM lunch → nudged (80%). She is veg, high-protein, cap ₹140, so picks are veg with 20 g+ protein; top pick Paneer Quinoa Bowl ₹108 to pay. At Tue dinner she is only 15%, so the agent does not nudge. (Rule-based agent, labelled simulated.)
   - **Rohan** · Fri 8:00 PM dinner → nudged (68%), cap ₹99. Top pick Butter Chicken Roll is ₹109 before coupon but **₹77 to pay** with MESS50, so it fits the ₹99 payable cap. (Rule-based agent, labelled simulated.)
   - **New student** opens onboarding; **Reset persona** / **Edit setup** restores or edits the active profile.
9. **Reload.** State persists in `localStorage` (`mess-rescue:state:v1`), validated with zod. A corrupt entry falls back to the Aarav seed.
10. **Swiggy side.** Open `/swiggy` (the ↗ dashboard button in the student phone header, the “Open the Swiggy-side dashboard” link in the left panel / Demo controls, or the direct URL; the dashboard header’s **Student app** link comes back). It loads in a second, server-rendered with `force-dynamic`:
    - Until a real import exists, every survey figure comes from the fake `data/survey.example.csv` fixture (10 respondents, 7 dinner rows) and is labelled **SAMPLE** / **Sample survey**; the **Evidence source** card names the file and says so.
    - **Demand map (01):** 7 days × 4 meals. The fixture has per-day rows for dinner only, so those 7 cells are **Measured** (direct survey Swiggy share, no day index): Mon 56%, Tue 44%, Wed 33%, Thu 22%, Fri 22%, Sat 11%, Sun 11%, each `n=9`, **Directional**. The other 21 cells say **No data** — never a sample value. Missing day-level data would be filled with a survey share × the day-of-week index and marked **Assumed shape** (striped fill, dashed border, `×index` annotation); this fixture has 0 assumed-shape cells. The measured peak is **Monday Dinner 56%** (5 of 9 ordered-outside answers, n=9).
    - **Campus evidence (02):** headline comparison on **individual meals** — the 3 lowest-rated dinners (Tue 1.60, Mon 2.10, Wed 2.40; avg 2.03/5) had **74% outside orders** (20 of 27, n=27, Directional; Swiggy alone 44%) vs **37%** on the 3 best-rated dinners (Sat 4.50, Thu 4.20, Sun 3.80; avg 4.17/5; 10 of 27, n=27, Directional; Swiggy alone 15%) → **+37 pts**. “Outside” pools Swiggy + another app + local shop; “didn't order” stays in the denominator, so the pooled `n=27` is answers across the 3 meals per group (out of 30 possible). The skip-night baseline is **40%** (4 of 10 → n=10, Directional), with bars Ordered on Swiggy 40%, another app 20%, local shop 20%, Maggi/snacks 10%, skipped 10%; weakest meal **Tue dinner 1.60/5** (n=10), best **Sat dinner 4.50/5**, peak Swiggy share **Mon dinner 56%** (n=9), overall rating **3.13/5** (n=70), and an 8-quote carousel (**Next quote**).
    - **Nudge funnel & impact (03):** move **Nudge coverage** from 60% → 70% and watch *Nudged* go 10,080 → 11,760, orders converted 776 → 906, incremental orders +543 → +634/wk (+8.1% → +9.4% vs the 6,720 baseline), orders with Mess Rescue 7,263 → 7,354 and incremental GMV ₹86,930 → ₹1,01,418/wk. The **BREAK-EVEN READOUT** shows the “would have ordered on Swiggy anyway” rate at which incremental orders hit zero: **100%** on a linear readout (assumed today 30%, i.e. 70 pts of headroom); each +10 pts removes about 78 orders/wk (₹12,419 GMV/wk). It is labelled **Linear readout** — a restatement of the incremental-share assumption, not a measured threshold. Only the baseline share (40%, n=10, Directional) is survey data; every rate, the 2,000-student scope, 28 meals/student/week, incrementality and ₹160 AOV are labelled assumptions, and the total is marked **Not measured lift**.
    - **Batching lever (04):** default what-if with 45% of nudge-driven orders batched at 3 orders/trip, ₹35/trip and ₹6 per extra stop: 776 solo trips → 543 batched trips a week, ₹27,166 → ₹20,413, saving **₹6,753/week** (~25% lower cost-to-serve). Call it a what-if; costs are invented.
    - **Read me:** what's measured vs assumed vs deliberately absent; footer **Prototype, not affiliated with Swiggy.**
    - After the real survey closes: `npm run import-survey -- path/to/google-forms.csv` writes `data/survey.json` (schema v2); `/swiggy` switches the source badge to **Imported survey**, shows the real respondent count and only drops **Directional** when that row's `n ≥ 30`. An old version-1 slot-only `data/survey.json` renders an explicit error asking for a re-import. Rows labelled only with a slot (for example `Dinner`) still import, but the headline comparison shows **Not available** with the reason instead of faking it.

### Recording checklist

- [ ] **Reset state.** Clear `localStorage` (`mess-rescue:state:v1`) or use **Reset persona** in the Demo pill, then reload. Confirm Aarav is at Tue 7:30 PM with the push notification and the cart is empty.
- [ ] **Open `http://localhost:3000/?presenter=0`.** This hides the Demo pill so only the product UI is on screen.
- [ ] **Browser zoom at 100%.** Record at 1920×1080 full screen; hide bookmarks/extensions. At 100% zoom `innerWidth × innerHeight` should read 1920×1080 and the student app stays within one screen (`document.documentElement.scrollWidth === innerWidth`).
- [ ] **DevTools closed.** Console/page errors were checked clean during QA; close DevTools so no panels or cursors appear in frame.
- [ ] **Notifications off.** Turn on Do Not Disturb / turn off OS and browser notifications; the on-screen push notification is simulated inside the app.
- [ ] **Pre-open backup.** Have `data/mess-menu.jpg` ready for the upload beat and `/swiggy` open in a second tab.
- [ ] **Between takes.** Reset persona (the uploaded menu is reverted by reset), reload, confirm the Aarav nudge is back. Never show `.env`.

## What works now (M4)

- **Swiggy dashboard (`/swiggy`, `force-dynamic`)** — four cards plus a read-me, server-rendered from `lib/dashboard/load.ts`:
  - **Demand map** — 7 days × 4 meals with explicit cell provenance. Any per-day survey row with answers is used directly (**Measured**, no day index, heat-shaded, n and Directional). Only where a day's data is missing does the model multiply a survey share (a slot-only row, or pooled measured rows for the same slot) by the normalised day-of-week index (mean ×1.00) and mark those cells **Assumed shape** (striped fill via `.heat-assumed`, dashed border, `×index` annotation). Cells with no survey answers at all render **No data** and a null percent — never a sample value. Counts (`7 measured · 0 assumed shape · 21 no data` for the fixture), cell-provenance legend, shading legend, measured vs modelled peak callout, and an accessible `aria-label` per cell spell out the value, source, `n` and whether a day index was applied.
  - **Campus evidence** — headline comparison of outside-order share on the **3 lowest-rated vs 3 best-rated individual meals**, each group showing its meal list, average rating, pooled outside %, pooled `n` (answers across the 3 meals), Swiggy-only share, `n` pill and **Directional** when `n < 30`, plus the gap in points and a per-group directional note. With no day-level individual meals, fewer than 6 rated meals, or a slot-only survey, it renders an explicit **Not available** reason instead of a fake comparison. Also: the skip-night baseline card (survey skip-action column: 40%, 4 of 10, Directional), skip-action distribution bars, weakest/best-rated meal, peak Swiggy-share meal, overall rating, and an 8-quote carousel (**Next quote**). Every survey percentage carries its `n`.
  - **Nudge funnel & impact calculator** — sliders for students in scope, high-risk share, nudge coverage, open / stage / convert rates, incremental share and AOV. Shows the weekly funnel, baseline orders (survey Swiggy share × high-risk meals), incremental orders/week, incremental GMV/week and 4-week month, modelled orders with Mess Rescue, lift vs baseline, and a **Break-even readout**: the “would have ordered on Swiggy anyway” rate at which incremental orders hit zero (`100%` linear readout for any driven volume, assumed today `30%`, headroom in percentage points, orders/GMV removed per +10 pts), marked **Linear readout** / **Assumption**. Only the baseline share is survey data; the total is marked **Not measured lift**.
  - **Batching cost-to-serve lever** — what-if sliders for share of nudge-driven orders batched and orders per batched trip (2–4); shows trips/week, trips saved, cost per order, weekly saving, and trips/cost bars. Trip cost assumptions (₹35 per trip + ₹6 per extra stop) are labelled assumptions; base volume is the funnel's modelled orders/week before the incrementality discount.
  - **Read me** — “What's measured, what's assumed”: survey items (individual meal rows, ordered-outside answers, skip-night action, quotes; demand map uses per-day rows directly where present, n and Directional) vs modelled assumptions (day index only on assumed-shape cells, funnel rates, incrementality/break-even, AOV, batching costs) vs deliberately absent (real Swiggy orders, payments, accounts, live MCP).
  - **Source states** — `data/survey.json` if present (keeps **SAMPLE** if its `source` is `"sample"`, otherwise **Imported survey**, with import date and respondent count); otherwise parses `data/survey.example.csv` labelled **SAMPLE**; old v1 or corrupt/missing data renders a clear error card with the reason and fix. `app/swiggy/loading.tsx` provides a loading skeleton. Links both ways: the student phone header has an ↗ dashboard button (plus links in the left editorial panel and Demo controls), and the dashboard header’s **Student app** link returns to `/`.
- **Survey importer (`npm run import-survey -- <csv>`)** — reads a wide-format Google Forms export: one row per respondent, one column per question, grid questions as one column per grid row with the row label in square brackets. Rows are parsed from labels like `Mon dinner: Aloo Gobhi + Roti` into `day`, `slot` and `dish` (English dish name after the colon); legacy slot-only labels (`Dinner`, `Evening Snacks`, etc.) still import with `day: null` so they never fake an individual meal. Matches headers by pattern (not exact text), accepts reworded/reordered headers, ignores known metadata columns (Timestamp, Roll number, Name, Email, …), normalises answer wording, skips blank optional cells, and requires the dinner ratings grid (1–5) and paired ordered-outside grid (Swiggy / another app / local shop / didn't order) for the same rows, the skip-night multiple-choice question and optionally one free-text quote column. Unknown columns, duplicate/unpaired grid rows, unknown row labels, malformed quotes and unexpected cell values are hard errors (exit 1) listing every column/cell problem; nothing is written on failure. `data/survey.example.csv` is a 10-respondent fake export used for the SAMPLE fallback.
- **Survey data model (`lib/dashboard/`)** — `csv.ts` (RFC 4180 reader: quoted fields with commas, CRLF, BOM), `survey.ts` (header classifier, row-label parser, cell parsers, aggregation, `SurveyImportError`), `schema.ts` (zod `SurveyData` v2 with `rows[]` of individual meals + `day`/`slot`/`dish`), `model.ts` (provenance heatmap, impact + break-even, batching, evidence + meal comparison), `load.ts` (server loader), `types.ts` (`SLOT_ROWS`, labels, `DIRECTIONAL_THRESHOLD = 30`, `percentOf`).
- **Onboarding** — name, hostel block A/B/C, per-meal cap (₹60–600, applied to the final payable total), monthly budget (₹500–20,000, must cover the cap), editable delivery + platform fee assumption (₹0–100, default ₹15), veg / any, high-protein toggle, editable 7-day × 4-slot mess menu. **Upload menu photo** posts to `/api/parse-menu`: in `DEMO_MODE=1` it replays the captured real vision parse from `data/cache/menu.json` (28 dishes, typo-for-typo as printed, 42.0 s original duration) and labels it **Cached from a real run · Gemini · gemini-3.8-flash**; any failure shows the exact reason and loads the sample week with a visible fallback note. English dish names only; non-English cells keep `originalName`, shown in the dish sheet.
- **This week** — 7 days × 4 meal slots colour-coded by skip risk (green / amber / red), with the reasons on each cell. Tap a dish to open the rating sheet: rate 1–5 stars or clear the rating. Changes recalculate predictions and can cross the 60% nudge threshold live.
- **Now (tonight's nudge)** — simulated push notification, nudge card with dish, risk, reasons and three picks. Each pick shows the **payable total** (after best coupon + fee + 5% tax), the item price, its coupon chip and savings, ETA, veg mark and protein ("mock only" where applicable). The nudge/card copy comes from the captured real LLM run (**Copy: Cached from a real run · Gemini · gemini-3.8-flash**) for the seeded Aarav scenario, and from the rule-based generator otherwise. Tap a pick to re-stage the cart through the adapter ("Chosen"). Feedback buttons **Mess was fine** / **Not tonight** update both the prediction and the dish/slot skip history.
- **Cart & simulated order** — staged top pick, itemised bill, coupon, labelled assumption lines for the delivery/platform fee and 5% tax, monthly budget charged at the payable total, "Review cart", and **Place order (simulated)** → confirmation → tracking timeline that auto-advances on a timer by calling the adapter's tracking tools.
- **What the agent did** — collapsible trace panel on Now and Cart showing agent calls, local simulation step and tracking calls, with mode/source badges and source labels. When any entry came from the captured run, the header itself shows an orange Astryx **Cached from a real run** badge and the provider/model line (`Gemini · gemini-3.8-flash`); each replayed row shows `CACHED` and the full source label.
- **LLM layer (`lib/llm/`)** — provider-agnostic `LlmProvider`: **Gemini** (`generateContent`, function calling with `thoughtSignature` round-trip, JSON mode, usage metadata) and one **OpenAI-compatible** chat-completions provider. Retries on 429/5xx/network with configurable timeout. Used for photo → zod-validated `WeekMenu`, a guarded tool-calling agent loop, and zod-validated nudge/card copy.
- **Server routes** — `POST /api/parse-menu` and `POST /api/agent` keep keys server-side. `DEMO_MODE=1` replays the committed capture from `data/cache/menu.json` (by photo SHA-256) and `data/cache/agent.json` (by scenario fingerprint); `DEMO_MODE=0` with a key makes real LLM calls against the mock adapter; no key or any error falls back cleanly.
- **Capture** — `npm run capture` runs the real provider once (vision parse + LLM tool loop + copy), compares the parsed menu with the photo transcription, writes `data/cache/menu.json` and `data/cache/agent.json`, and prints the parsed menu grid, photo match/mismatches, provider + model and elapsed time. Failure exits non-zero with the exact reason and leaves the fixture fallback working.
- **Demo controls** — floating pill with the three seeded personas, fresh onboarding and reset; hidden with `?presenter=0`.
- **Persistence** — profile (including the fee assumption), menu + source, ratings, feedback, staged cart, simulated order, tracking step and trace survive reloads. Old saved states are migrated with the default ₹15 fee.
- **Layout** — editorial desktop panel + 420 px phone frame; mobile-first single column at 390 px; verified at 1920×1080 and 390×844 with no horizontal overflow and a clean console.

## What is mocked, simulated or not built yet

| Area | Current behaviour (M4) |
| --- | --- |
| **Swiggy adapter** | Always the mock (`lib/swiggy/mock.ts`). Every call is traced with `mode: "simulated"`. No Swiggy network calls. Live MCP is not built (M5 skipped unless access is confirmed). |
| **Restaurants, menu, coupons** | Fictional fixtures: 10 restaurants, 64 items, 3 coupons (`MESS50`, `VEG25`, `FREEDEL`). Not real Swiggy listings or offers. |
| **LLM calls** | Real only when `DEMO_MODE=0` and a provider key is set. With `DEMO_MODE=1` the app replays `data/cache/menu.json` and `data/cache/agent.json` (produced by a real Gemini `gemini-3.8-flash` run via `npm run capture`) tagged **Cached from a real run**, and uses deterministic rules for every other scenario, tagged simulated / rule-based. |
| **Menu from photo** | Real vision parse in live mode; cached replay of the captured parse for `data/mess-menu.jpg` in demo mode. Other photos cannot be parsed in `DEMO_MODE=1` and fall back to the sample week with the reason shown. |
| **Tool loop & copy** | Live LLM tool loop in live mode; cached replay for the seeded Aarav scenario in demo mode; rule-based agent and deterministic copy everywhere else. The LLM never sees a real Swiggy menu or order tool. |
| **Order placement** | **Never real.** No order, confirmation or payment tool exists in the adapter interface, LLM allowlist, mock, client or routes. "Place order (simulated)" is a local simulator outside the `SwiggyAdapter` interface; it creates a `SIM-n` local record and a synthetic trace entry labelled `Local simulator, not an MCP tool`. Hidden in live mode when that exists. |
| **Tracking** | Simulated locally; `track_food_order` / `get_food_delivery_status` respond from the mock order record. |
| **Skip prediction** | A transparent weighted heuristic (`lib/skip/model.ts`), not trained ML. Ratings, skip history, day/slot prior and tonight's feedback drive it. |
| **Personas & histories** | Fictional seeded students (Aarav, Meera, Rohan) with made-up ratings and skip histories. |
| **Swiggy dashboard (`/swiggy`)** | Server-rendered from `data/survey.json` or the fake `data/survey.example.csv` fixture (**SAMPLE**). The survey fixture's 10 respondents are invented. Modelled assumptions (day index on assumed-shape cells only, funnel rates, 2,000 students, AOV, incrementality/break-even, batching shares and trip costs) are labelled; no real Swiggy demand, GMV or cost-to-serve data is used. |
| **Storage / auth** | Browser `localStorage` + two stateless server routes. No database, accounts or analytics. |
| **Pricing assumptions** | The delivery/platform fee is an editable whole-rupee assumption (default ₹15, not real Swiggy pricing); tax is a fixed 5% assumption rounded on the discounted food subtotal. |

## How the agent decides

When tonight's meal becomes eligible, the client posts the student's state to `POST /api/agent`. In `DEMO_MODE=1` a matching captured scenario replays from `data/cache/agent.json` and stops there. Otherwise the local **rule-based agent** runs on the client against the mock adapter; in live mode (`DEMO_MODE=0` + key) the server runs the **LLM agent** instead, with the same guardrails.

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
- **Cache & replay** (`cache.ts`): split zod-validated cache files — `data/cache/menu.json` (`version: 1`, `capturedAt`, `provider`, `model`, `menu` keyed by image SHA-256) and `data/cache/agent.json` (`version: 1`, `capturedAt`, `provider`, `model`, `scenarios[]` keyed by canonical scenario fingerprint). Replay deep-clones the result, re-numbers the trace and relabels every entry `source: "cache"` with **Cached from a real run · Gemini · gemini-3.8-flash**. The committed capture is Gemini `gemini-3.8-flash`: photo parse 42.0 s (2,092 tokens, 28/28 cells match after keeping the printed spelling “Tifin (Vada)”) and 12 trace entries for the seeded Aarav Tuesday-dinner scenario.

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

### Swiggy dashboard assumptions (`/swiggy`)

- **Survey fixture:** `data/survey.example.csv` holds 10 invented respondents × 7 weekly dinner rows, 18 columns (Timestamp + Roll number metadata ignored; 7 dinner ratings; 7 paired ordered-outside columns; skip-night action; optional quote). `data/survey.json` does not exist until `npm run import-survey -- <csv>` is run; until then `/swiggy` parses the fixture and labels everything **SAMPLE**. Any imported file other than the example fixture is marked `imported` and badged **Imported survey**.
- **Small samples:** every survey percentage is rendered with its `n` (answers to that question/cell) and a **Directional** badge when `n < 30`. With the 10-respondent fixture, every survey row is Directional; the meal comparison's pooled `n=27` per group is also Directional.
- **Heatmap provenance:**
  - **Measured** — a per-day survey row for that day + slot with answers: show the survey Swiggy share directly (`round(swiggy / answers × 100)`); no day index.
  - **Assumed shape** — that day has no day-level row for the slot, but there is a slot-only row (legacy survey) or pooled measured day rows for the same slot with answers: `round((swiggy / base n) × dayIndex)`; labelled assumed shape.
  - **No data** — the survey has no answers to base the cell on (for example Breakfast/Lunch/Snacks in the 7-dinner fixture): `percent: null`, rendered as **No data**, never 0% or a sample value.
- **Day-of-week demand index (assumption, mean 1.00, applied to assumed-shape cells only):** raw Mon 0.86, Tue 0.90, Wed 0.92, Thu 0.96, Fri 1.14, Sat 1.26, Sun 1.16 → normalised Mon 0.836, Tue 0.875, Wed 0.894, Thu 0.933, Fri 1.108, Sat 1.225, Sun 1.128. Not survey data.
- **Fixture aggregates:** dinner ratings Mon 2.10, Tue 1.60, Wed 2.40, Thu 4.20, Fri 3.30, Sat 4.50, Sun 3.80 (overall 3.13/5, n=70). Ordered-outside (n=9 per dinner): Swiggy shares 56%, 44%, 33%, 22%, 22%, 11%, 11%. Skip-night action (n=10): Ordered on Swiggy 4 (40%), another app 2 (20%), local shop 2 (20%), room/snacks 1 (10%), skipped 1 (10%). 8 quotes.
- **Headline comparison:** sort rated day-level individual meals by average rating (ties by survey row order); take the 3 lowest and the 3 best (highest first). Pool each group's ordered-outside answers: outside = Swiggy + another app + local shop; `didn't order` remains in the denominator `n`; Swiggy-only share is shown alongside. Pooled `n=27` per group on the fixture (out of 30 possible answers) → Directional. Fewer than 6 rated day-level meals or slot-only rows → **Not available** with the reason.
- **Funnel defaults (assumptions):** 2,000 hostel students in scope, 28 mess meals per student per week, 30% high-risk → 16,800 high-risk meals/week; 60% nudge coverage → 10,080 nudged; 55% open → 5,544; 40% stage a cart → 2,218; 35% convert → 776 nudge-driven orders/week; 70% incremental → +543 incremental orders/week at ₹160 AOV → ₹86,930/week (4-week month ₹3,47,720); baseline orders = high-risk meals × survey Swiggy baseline share (40%, n=10, Directional) = 6,720/week; orders with Mess Rescue = 7,263/week (+8.1%, not measured lift). Break-even readout: with driven volume 776, assumed anyway rate is 30% (70 pts headroom); incremental orders reach zero only at a 100% anyway rate on the linear model. Each +10 pts of anyway rate removes 77.6 orders/wk (≈78, ₹12,419 GMV/wk). Null when driven volume is zero.
- **Batching defaults (what-if assumptions):** 45% of nudge-driven orders batched, 3 orders per batched trip, ₹35 per delivery trip and ₹6 per extra stop. Everything is computed from the funnel's nudge-driven orders/week (before the incrementality discount); default 776 orders → 543 trips vs 776 solo, ₹20,413 vs ₹27,166/week, saving ₹6,753/week. Not Swiggy cost-to-serve data.

## Survey import (Google Forms CSV)

1. Build the form to match the 7-dinner shape (about 3 minutes to fill): one grid rating each of the 7 weekly dinners 1–5 (rows like `Mon dinner: <dish>`); a second grid on the same 7 rows asking where the student ordered from on nights they skipped the mess (Swiggy / another app / local shop / didn't order); one multiple choice “On nights you skipped the mess, what did you do?”; and an optional quote. In Google Forms, open **Responses → Link to Sheets**, then **File → Download → Comma-separated values (.csv, current sheet)**.
2. Run `npm run import-survey -- path/to/responses.csv`. Add `--out path/to/survey.json` to write somewhere other than `data/survey.json`.
3. The importer expects one row per respondent and one column per question. Grid questions appear as one column per grid row with the row label in square brackets: for example `Rate each dinner 1-5 [Mon dinner: Aloo Gobhi + Roti]` and `On nights you ordered outside the mess, where did you order from? [Mon dinner: Aloo Gobhi + Roti]`. It parses the row label into day (`Mon`), slot (`dinner`) and dish (`Aloo Gobhi + Roti`). Legacy slot-only labels like `Dinner` still import (`day: null`) but cannot power the individual-meal comparison. Headers are matched by pattern and wording variants are normalised; known Google Forms metadata columns (Timestamp, Roll number, Name, Email, etc.) are ignored.
4. If any header cannot be mapped, a grid row is missing its pair, a row label is unknown, or any cell value is unexpected, the command exits non-zero, prints every offending column/cell, and writes nothing. Fix the sheet/CSV and re-run.
5. On success it writes `data/survey.json` (`SurveyData` v2, validated with zod). Reload `/swiggy`: the source card shows **Imported survey** with the file and date, individual-meal comparison is computed from the imported rows, and rows with `n ≥ 30` lose their **Directional** badge. An existing version-1 `data/survey.json` shows an explicit error card asking for a re-import.

## Not in the real Swiggy API (mock-only fields)

The adapter mirrors the real Swiggy Food MCP tool names, but these pieces are **mock-only simulations of an API gap** and are labelled as such in the UI (protein and ETA chips say "mock only"; the nudge card carries a **MOCK ONLY** note):

- **Protein grams (`proteinG`)** on menu items — the real `search_menu` response does not expose nutrition data. The UI labels protein values "mock only". A real product would need a nutrition source such as an EatRight-style food database, or campus mess/student-order context, to tag dishes reliably.
- **`minProteinG`, `maxEtaMin` and arbitrary `maxPrice` filters** on `search_menu` — not real tool parameters. Real filtering would have to happen after fetching results, or use whatever filters the live MCP actually exposes. The onboarding and nudge UI carry "Mock only" notes for protein-based filters and ETA limits.
- **Veg filter**: the real `search_menu` has a `vegFilter`; the mock accepts a boolean in the same spirit.
- **Delivery/platform fee (editable assumption) and 5% tax** — prototype pricing assumptions, not real Swiggy fee or tax data.
- **Order placement and payment tools** are deliberately absent everywhere, including the LLM tool definitions. Any real flow must stop at cart review.

## Tests & QA

`npm run test` runs 128 Vitest tests in 8 files in Node:

- `tests/skip-model.test.ts` — weights, risk thresholds, rating monotonicity, unrated fallback, feedback effects and history reversals, diet-mismatch floor, persona triggers.
- `tests/budget.test.ts` — remaining budget, effective payable cap, purchase guard boundaries, nudge eligibility/quota, coupon quotes, pricing, editable fee assumption, best-coupon tie-break.
- `tests/menu.test.ts` — sample week shape and schema rejection, time/slot helpers, fixture counts/ranges/schema for restaurants, 64 items and 3 coupons.
- `tests/agent.test.ts` — full rule-agent flow for all three personas, exact trace order/args/metadata, guards (threshold, quota, already-nudged, no-picks, monthly cap), defensive payable filtering, coupon fetch limit, restaging, simulated order + tracking, and assertions that **no order or payment method/tool exists** on the adapter, mock, simulator or client.
- `tests/llm.test.ts` — config defaults/overrides, provider request/response mapping for Gemini (tools, thought signatures, usage) and OpenAI-compatible (network mocked), retry/error details, tool allowlist (5 tools, no order/payment names), zod tool args, scenario fingerprint stability, menu parse validation + `originalName` handling, photo comparison (`&`/`+` tolerance), split cache round-trip/corruption/replay tagging (menu + agent), and that the committed captures match the photo (28/28) and replay the seeded Aarav scenario offline (provider `gemini`, model `gemini-3.8-flash`).
- `tests/llm-agent.test.ts` — scripted fake provider, no network: 6-round tool loop + copy, payable cap enforced on picks/cart, order/payment tool calls rejected and guardrail completion, eligibility guards skip the LLM, bad copy fails with `LlmCopyError`.
- `tests/api.test.ts` — route handlers in `DEMO_MODE=1`: `/api/agent` replays a cached scenario from `agent.json` tagged "Cached from a real run" with trace source `cache`, returns `fallback` for other scenarios / missing cache / malformed input; `/api/parse-menu` replays only the captured photo from `menu.json`, returns clear 404/400/415 details otherwise.
- `tests/dashboard.test.ts` — row-label parsing (`Mon dinner: <dish>` → day/slot/dish, legacy slot-only rows), pattern-based header mapping (reordered/reworded, metadata ignored, unknown columns/duplicate/unpaired rows rejected), RFC 4180 fixture import and exact 7-dinner aggregates (ratings, outside grid, skip action, 8 quotes), wording normalisation, bad-cell details, malformed CSV errors, n ≥ 30 clearing Directional on rows and both comparison groups, heatmap provenance (measured direct values, no-data cells never assumed, legacy/slot-only assumed shape, day index applied only to missing day rows, empty survey), break-even/impact math and sensitivity (zero funnel → null break-even), batching math and zero volume, evidence comparison (fixture 74% vs 37%, unavailable cases, mixed rows), loader SAMPLE/imported/v1/corrupt/missing states, and the `import-survey` CLI (exit non-zero + no output on errors; exit 0 + written v2 JSON + summary on a valid CSV).
- **Browser QA (M4):** production build (`DEMO_MODE=1`) walked beat by beat with `agent-browser` at **1920×1080** and **390×844**: `?presenter=0` hides the Demo pill, onboarding grid + cached photo replay, nudge card + cached copy label, trace header + per-row cached labels, cart bill + simulated order, tracking to Delivered, week grid, persona switching (Aarav cached / Meera and Rohan rule-based), `/swiggy` card by card (provenance cells, quote carousel, keyboard-driven sliders, break-even readout, batching lever), no horizontal overflow, persistent SIMULATED DATA badge, and clean console/page errors.
- **Slide screenshots (`docs/screens/`, all 1920×1080):** `01-nudge-card.png`, `01b-nudge-picks.png`, `02-agent-trace.png`, `03-cart.png`, `03b-cart-simulated-order.png`, `04-tracking-timeline.png`, `04b-tracking-delivered.png`, `05-demand-map.png`, `06-evidence-card.png`, `07-funnel-impact-break-even.png`, `08-batching-lever.png`.
- **Clean-clone check (M4):** verified from a fresh local clone (no `.env`, blank provider keys, no `data/survey.json`; both split caches committed): `npm ci` → `npm run build` → `npm run demo` on port 3001 succeeded. In the browser against that clone, `?presenter=0` replayed the cached nudge copy and picks, the trace showed the **Cached from a real run** header + `Gemini · gemini-3.8-flash` + `CACHED` rows, uploading `data/mess-menu.jpg` showed **…took 42.0 s. 28 dishes read**, and `/swiggy` rendered the SAMPLE fixture (7 measured / 0 assumed shape / 21 no data, 74% vs 37%, break-even). Every requested resource came from `localhost:3001` and page errors were empty. This was not a physical network disconnect, but `DEMO_MODE=1` makes no provider calls and no keys were present.

## Project structure

```text
app/
  layout.tsx, globals.css, page.tsx      # app shell, fonts, layer setup, student entry
  swiggy/page.tsx, swiggy/loading.tsx    # dashboard (force-dynamic) + loading skeleton
  api/parse-menu/route.ts                # POST photo -> zod WeekMenu (data/cache/menu.json replay or live vision)
  api/agent/route.ts                     # POST scenario -> rescue (data/cache/agent.json replay, live LLM loop, or fallback)
components/
  providers.tsx                          # Astryx ThemeProvider + RescueProvider
  student/                               # Onboarding, WeekView, TonightView, CartView,
                                         # TracePanel, DemoControls, EditorialPanel, PhoneChrome, ui
  swiggy/                                # DashboardView, HeatmapCard, EvidenceCard, FunnelCard,
                                         # BatchingCard, ui (SurveyPercent/n badges), icons
lib/
  types.ts, schemas.ts, format.ts        # shared types, zod schemas, formatters
  skip/model.ts                          # explainable P(skip) model
  budget/budget.ts, coupons.ts           # payable cap, monthly remainder, quota, fee assumption, coupons & pricing
  agent/rescue.ts                        # rule-based tool loop, defensive filters, ranking, restage
  llm/
    types.ts, config.ts, env.ts, providers.ts   # provider-agnostic Gemini + OpenAI-compatible clients
    menu-parse.ts, menu-photo.ts                # photo -> WeekMenu + expectation comparison
    tools.ts, scenario.ts                       # 5-tool allowlist + arg schemas; scenario fingerprint
    agent-loop.ts, copy.ts, cache.ts            # guarded tool loop, nudge/card copy, split capture caches & replay
  dashboard/
    types.ts, schema.ts, csv.ts, survey.ts      # survey vocabulary / v2 row schema, RFC 4180 CSV reader, header mapper + row-label parser + importer
    model.ts, load.ts                           # provenance heatmap, funnel + break-even, batching, evidence comparison + server loader
  swiggy/adapter.ts, mock.ts, traced.ts, client.ts, *-types.ts
  seed/menu.ts, personas.ts, swiggy.ts   # sample mess week, 3 personas, mock Swiggy fixtures
  state/types.ts, reducer.ts, seed.ts, persistence.ts, store.tsx
  theme/                                 # built Astryx theme (mess-rescue.css/.js)
data/
  survey.example.csv, survey.json        # fake 10-respondent × 7-dinner fixture; survey.json only exists after a real import
  mess-menu.jpg, mess-menu.png           # mess menu board photo used for capture / upload
  cache/menu.json, cache/agent.json      # captured real Gemini run: vision parse + Aarav scenario
scripts/
  capture.ts, import-survey.ts           # `npm run capture`, `npm run import-survey`
tests/                                   # Vitest unit tests (8 files, 128 tests)
docs/DEMO_SCRIPT.md                      # presenter script and appendix
docs/screens/                            # 1920×1080 QA/slide screenshots (nudge, trace, cart, tracking, dashboard cards)
```

## Roadmap

- **M2 — LLM layer + real-AI replay (`done`):** Gemini (default) + one OpenAI-compatible provider; mess-menu photo → validated menu JSON; guarded agent tool loop and nudge copy; `npm run capture` stores one real run across `data/cache/menu.json` and `data/cache/agent.json`; `DEMO_MODE=1` replays the caches tagged "Cached from a real run" with rule-based fallback.
- **M3 — Swiggy dashboard + survey (`done`, reshaped before M4):** `/swiggy` provenance demand map, nudge funnel + impact calculator with break-even readout, batching lever, campus evidence with individual-meal comparison; v2 row-based wide-format survey importer with `n` and "Directional" badges when `n < 30`; reshaped 7-dinner `data/survey.example.csv` sample + `import-survey` script. Dashboard reads `data/survey.json` once real responses are imported; until then it labels the fixture SAMPLE.
- **M4 — Polish + delivery (`done`):** split real-AI caches, reshaped survey + comparison + break-even + provenance heatmap, full browser QA at 1920×1080 and 390×844, clean-clone offline check, 1920×1080 screenshots, recording checklist, final README.
- **M5 — Live MCP (only if access is confirmed):** optional live client against the real Food MCP with an allowlist and no order/payment tools.

## Dependencies

- **Runtime:** Next.js 16 (App Router), React 19, TypeScript (strict), Tailwind CSS v4, zod 4, Astryx (`@astryxdesign/core`, custom built theme), `cross-env`.
- **Dev/test:** Vitest 5, tsx, ESLint 9/10 (Next config), `@types/node`, `@types/react`.
- **External services:** LLM provider calls only — Gemini by default, or one OpenAI-compatible endpoint. `DEMO_MODE=1` needs neither keys nor network. No Swiggy API, MCP or database calls.

See [PLAN.md](./PLAN.md) for the full build plan and milestone log.
