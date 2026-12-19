# Mess Rescue — 2-minute demo script

> Target runtime: **~2:00** (student app ~1:15, Swiggy side ~0:35, close ~0:10). Times are guides; the beats matter more than the clock.
>
> **Truthfulness rules to keep on screen and in your words:** `SIMULATED DATA` stays visible · say "simulated order" whenever you click it · "Cached from a real run" means a real LLM run replayed offline (not live inference) · every dashboard number that is not from `data/survey.json` is labelled Sample/Assumption · the adapter has no order, confirmation or payment tool.

## Before you present

1. `npm run demo` (builds and serves with `DEMO_MODE=1`; offline, no keys needed). Open `http://localhost:3000/?presenter=0`.
2. Use a fresh profile: DevTools → Application → Local Storage → clear `mess-rescue:state:*`, or click **Reset persona** in the Demo pill on a clean run. Without `?presenter=0`, the Demo pill is visible at bottom-left on desktop.
3. Have `data/mess-menu.jpg` handy for the photo-upload beat.
4. Optional backup: `http://localhost:3000/swiggy` in a second tab, so a reload never breaks the flow. If the survey is still collecting, the dashboard shows **SAMPLE SURVEY** from the fake 7-dinner fixture `data/survey.example.csv` (10 respondents, rows like `Mon dinner: Aloo Gobhi + Roti`) — say that out loud. Once real responses exist, run `npm run import-survey -- <google-forms.csv>` (writes `data/survey.json`, schema v2) and reload `/swiggy`.
5. Recording setup: 1920×1080 full screen, browser zoom 100%, DevTools closed, OS/browser notifications off (Do Not Disturb). The full checklist is in the README.
6. Do **not** rely on network. Do not show `.env`.

## Beat sheet

### 0:00–0:12 — Hook + open the student app

- Show `/?presenter=0` on the **Now** tab.
- **Say:** "Hostel students skip mess dinners they expect to be bad, then order outside — usually late and over budget. Mess Rescue predicts that skip from their own ratings and habits, and stages one budget-fit rescue order before they open another app."
- Point at the persistent **SIMULATED DATA** badge and the seeded student header: **Aarav · Tue 7:30 PM · ₹120 cap**.

### 0:12–0:38 — The nudge (cached real AI)

- The push notification is on screen: "Tuesday dinner is Lauki Kofta + Roti, but you can get Butter Chicken Roll for a total of ₹77 to pay with code MESS50, well under your ₹120 per-meal cap."
- Tap **Mess Rescue now**.
- Point out, in order:
  - **Tonight's mess:** Lauki Kofta + Roti, **65% skip risk (high)**; reasons "You rated it 2/5" and "Skipped this 3 of 4 times".
  - **Copy label:** **Copy: Cached from a real run · Gemini · gemini-3.8-flash · Tue 7:30 PM**.
    **Say:** "That nudge line and card copy came from a real Gemini run that called our mock Swiggy tools. In demo mode we replay the saved run offline and label it; it is not a live model call right now."
  - **3 picks under ₹120 to pay** — best first, different kitchens. Each card shows the **payable total** first: Butter Chicken Roll **₹77 to pay** (₹109 item, `MESS50 · save ₹50`) · Ghee Masala Dosa **₹85 to pay** (₹89 item, `VEG25 · save ₹22`) · Grilled Chicken Protein Bowl **₹119 to pay** (₹149 item, `MESS50 · save ₹50`).
  - **Cap semantics:** "The cap isn't the item price — it's what you actually pay after the best coupon, the delivery/platform fee and 5% tax. The ₹149 bowl still fits under ₹120 because it comes to ₹119 to pay." *(A great non-obvious example from the captured run.)*
  - **Mock-only tags:** protein grams and ETA say **mock only**; the **MOCK ONLY** note says the real Swiggy menu API doesn't expose protein/ETA filters and the fee is an editable assumption.

### 0:38–0:58 — Review cart (stop before real order)

- Tap **Add to cart · ₹77**.
- On the cart screen point out: Rolls & Co. · Butter Chicken Roll qty 1 · item subtotal ₹109 · coupon −₹50 · **Delivery & platform fee (assumption) ₹15** · **Taxes (5%) (assumption) ₹3** · **To pay ₹77** · budget **₹860 before, minus ₹77 to pay** → **₹783 left** of the ₹2,500 monthly budget (charged at the payable total).
- **Say:** "The real flow stops right here at cart review. There is no order, confirmation or payment tool in the adapter, the LLM's tool list, or the API routes — on purpose."
- *(Optional, if ahead of time)* Tap **Place order (simulated)**. Say "simulated, local only — it never leaves this browser" while the fake confirmation appears. Tracking advances through Placed → Preparing → Out for delivery → Delivered (`SIM-1001`, simulated).
- Expand **What the agent did**. The header shows the orange **Cached from a real run** badge and **Gemini · gemini-3.8-flash**; the rows are `search_menu`, `fetch_food_coupons`, `update_food_cart`, `apply_food_coupon`, `get_food_cart` — 12 calls, each with mode **simulated**, a **CACHED** tag and the source label **Cached from a real run · Gemini · gemini-3.8-flash**. **Say:** "Every adapter call is traced — tool, arguments, result, duration, simulated/live mode, and where the decision came from."

### 0:58–1:15 — The mess photo → validated menu (vision)

- Tap **Back to tonight's picks**, then **Edit setup** (pencil in the phone header).
- Point out **Delivery + platform fee (₹) · assumption** and the note that the cap applies to what you pay after coupon, fee and 5% tax.
- Tap **Upload menu photo** and choose `data/mess-menu.jpg`.
- In `DEMO_MODE=1` it replays the captured vision parse from `data/cache/menu.json` and fills the grid: **Cached from a real run · Gemini · gemini-3.8-flash · took 42.0 s. 28 dishes read**. **Menu source: Cached from a real run.**
- **Say:** "The same real run read this photographed mess board with Gemini vision into a zod-validated 7-day, 4-slot menu — 28 of 28 cells match the board, including the printed spelling 'Tifin (Vada)'. In live mode a new photo goes to the provider; in demo mode only this captured photo replays and anything else falls back with a visible reason."
- Point at a non-English `originalName` example if you have one (optional), then **Back to app** without saving.

### 1:15–1:50 — Swiggy side: `/swiggy` dashboard

- Open `/swiggy` (↗ in the student phone header, the “Open the Swiggy-side dashboard” link in the left panel, or the direct URL). Point at the persistent **SIMULATED DATA** badge and the **Evidence source** card in the hero: it names `data/survey.example.csv`, badges **SAMPLE SURVEY** and says it is a fake fixture until `npm run import-survey` writes `data/survey.json`. **Say:** “Every survey figure here comes with its sample size n, and while the real form is still collecting, this is a fake 10-respondent fixture, clearly labelled SAMPLE.”
- **KPI row:** **10** respondents (n=10, Directional) · baseline **40%** on skipped nights (n=10, Directional) · weakest mess meal **Tue dinner 1.60/5** (n=10) · peak Swiggy demand **Mon dinner 56%** (n=9).
- **01 Demand map:** 7 days × 4 meals. **Say:** “Each cell tells you where its number came from. Where the survey has an individual per-day meal row — here the seven dinner rows — the Swiggy share is used directly and marked **Measured**: Mon 56%, Tue 44%, Wed 33%, Thu 22%, Fri 22%, Sat 11%, Sun 11%, each n=9 and Directional. No day index is applied to measured cells. Where day-level data is missing, the model would multiply a survey share by the day-of-week index and mark it **Assumed shape** with a striped fill and dashed border — that’s the only place the day-index assumption applies. Cells with no survey data say **No data**, never a sample value: here breakfast, lunch and snacks — 21 cells — are No data.”
  - Point at the summary **7 measured · 0 assumed shape · 21 no data**, the **Cell provenance** legend, and the callout **Measured peak: Monday Dinner at 56%** (5 of 9 ordered-outside answers chose Swiggy, n=9, Directional; no day index applied).
- **02 Campus evidence:** headline comparison on **individual meals** — 3 lowest-rated vs 3 best-rated:
  - **3 lowest-rated meals** (avg rating 2.03/5): Tue dinner 1.60, Mon dinner 2.10, Wed dinner 2.40 → **74% ordered outside** (20 of 27 pooled answers, n=27, Directional; Swiggy alone 44%).
  - **3 best-rated meals** (avg rating 4.17/5): Sat dinner 4.50, Thu dinner 4.20, Sun dinner 3.80 → **37% ordered outside** (10 of 27, n=27, Directional; Swiggy alone 15%).
  - **+37 pts** more outside orders on the lowest-rated meals. Explain `n=27` is pooled ordered-outside answers across the 3 meals per group (out of 30 possible), not 27 students; `didn't order` stays in the denominator, so outside = Swiggy + another app + local shop. Both groups are Directional because n < 30.
  - **Say:** “The survey form is seven dinner rows, so this compares individual meals — not breakfast/lunch/snacks/dinner slots. If the survey only had slot rows, the card would say the comparison isn’t available instead of faking it.”
  - Dark baseline card **40%** (4 of 10 · n=10 · Directional); skip-night behaviour bars **Ordered on Swiggy 40%**, another app 20%, local shop 20%, Maggi/snacks 10%, skipped 10%, each with n and Directional; stats weakest **Tue dinner 1.60/5**, best **Sat dinner 4.50/5**, peak Swiggy share **Mon dinner 56%** (n=9), overall rating **3.13/5** (n=70); tap **Next quote** once. **Say:** “With n=10 every survey row is badged Directional — a signal, not statistical significance — and that badge disappears only when a row has n ≥ 30.”
- **03 Nudge funnel & impact calculator:** keyboard or drag the **Nudge coverage** slider from **60% → 70%** (two ArrowRight presses). Read the live change: *Nudged* **10,080 → 11,760**, *Orders converted* 776 → 906, **Incremental orders +543 → +634/wk** (**+8.1% → +9.4% vs the 6,720 baseline**), **Incremental GMV ₹86,930 → ₹1,01,418/wk**, **Orders with Mess Rescue 7,263 → 7,354/wk**.
  - **Break-even readout:** point at **“Would have ordered on Swiggy anyway” rate at which incremental orders hit zero → 100% · Linear readout**. **Say:** “On our linear model, incremental orders only hit zero if every nudge conversion would have happened anyway. Today we assume 30% would have ordered anyway — that’s 70 points of headroom, and every +10 points removes about 78 orders a week, roughly ₹12,419 of GMV. It’s a linear restatement of the incrementality assumption, not a measured threshold.”
  - **Say:** “Only the baseline share and its n come from the survey. Every funnel rate, the 2,000-student scope, 28 meals a week, incrementality and ₹160 average order value are labelled assumptions — this is a calculator, not measured lift.”
- **04 Batching lever:** point at the what-if defaults — 45% of nudge-driven orders batched, 3 orders/trip, **₹35 per trip + ₹6 per extra stop**: **543 trips vs 776 solo** (233 fewer), **₹20,413 vs ₹27,166/week**, **Weekly delivery saving ₹6,753** (~25% lower cost-to-serve). Optionally nudge *Orders per batched trip* to 4 and watch it fall further. **Say:** “This is a planning what-if with invented trip costs — not Swiggy cost-to-serve data.”
- **Read me:** “What's measured, what's assumed” — survey individual meal rows, ordered-outside answers, skip action and quotes vs modelled assumptions (day index only on assumed-shape cells, funnel rates, break-even as a linear restatement, batching costs) vs deliberately absent (real Swiggy orders, payments, accounts, live MCP). Footer: **Prototype, not affiliated with Swiggy.**
- *(If the real survey has been imported before the demo: say “Imported from `<file>` on `<date>`”, point at **Imported survey**, and show a row that now has n ≥ 30 and no Directional badge.)*

### 1:50–2:00 — Close

- **Say:** "Mess Rescue turns a likely skipped mess meal into one helpful, budget-safe nudge and stops at cart review. The student app, the LLM layer with real captured runs, and the Swiggy-side dashboard are working. Everything about Swiggy is mocked or simulated — no real orders, no payments — and live MCP stays out unless we get access."
- Leave on the nudge or the dashboard, with the **SIMULATED DATA** / SAMPLE labels visible.

## Appendix — Not in the real Swiggy API (say this if asked)

These are prototype assumptions or mock-only fields. They are labelled in the UI and must not be presented as real Swiggy capabilities:

- **Protein grams (`proteinG`)** and the **high-protein filter (`minProteinG`)** — the real `search_menu` response does not expose nutrition data. Mock-only simulation of an API gap (a real product would need a nutrition data source or campus mess context).
- **ETA minutes (`etaMin`) and `maxEtaMin` filter** — not real `search_menu` parameters in this prototype; the mock supports them so the agent can show a time-aware pick.
- **Arbitrary `maxPrice` search filter** — mock convenience; the real flow would filter after fetching or use whatever the live MCP exposes. The rule agent searches with a coarse ceiling (`cap + ₹60`) and re-checks the true payable total locally.
- **Delivery/platform fee (₹15 default, editable 0–100) and 5% tax** — labelled assumptions, not Swiggy's pricing.
- **Coupons** — three fictional sample coupons (`MESS50`, `VEG25`, `FREEDEL`) served by the mock adapter.
- **Restaurants, menus, ratings, students and histories** — fictional fixtures (10 restaurants, 64 items).
- **LLM tools** — only the 5 allowed tools exist: `search_menu`, `fetch_food_coupons`, `update_food_cart`, `apply_food_coupon`, `get_food_cart`. There is **no order, confirmation, checkout or payment tool** anywhere. The LLM in live mode still talks only to the mock Swiggy adapter (`mode: "simulated"`); live MCP is not built.
- **Demo caches** — two files from one real Gemini run (`gemini-3.8-flash`): `data/cache/menu.json` holds the vision parse of `data/mess-menu.jpg` (28/28 cells match the transcription; the printed typo "Tifin (Vada)" is preserved) and `data/cache/agent.json` holds the LLM agent loop for the seeded Aarav Tuesday-dinner scenario. Anything outside that exact photo/scenario replays from rules and is labelled simulated. In live mode (`DEMO_MODE=0` + key) the same routes call the real provider instead.
- **Dashboard assumptions (not Swiggy data)** — survey fixture: 10 invented respondents × 7 weekly dinners. Heatmap: per-day survey row used directly where present; day-of-week demand index (normalised Mon .836, Tue .875, Wed .894, Thu .933, Fri 1.108, Sat 1.225, Sun 1.128, mean 1.00) applied only where day-level data is missing and marked assumed shape; cells without data say No data. Funnel: 2,000 students in scope; 28 mess meals/student/week; 30% high-risk; 60% nudge coverage; 55% open; 40% stage a cart; 35% convert; 70% incremental (i.e. 30% would have ordered anyway); ₹160 AOV; break-even readout is a linear restatement where incremental orders hit zero at a 100% anyway rate. Batching: 45% of nudge-driven orders batched at 3 per trip; ₹35 per delivery trip and ₹6 per extra stop. Only the survey items (meal ratings, ordered-outside answers, skip-night action split, quotes) come from the survey — and each survey percentage shows its `n` (Directional when n < 30). All are sliders or labelled assumptions on `/swiggy`.

## Reset between takes

- Demo pill → **Reset persona** (or clear `localStorage` key `mess-rescue:state:v1`).
- If you saved the uploaded photo menu, tap **Use sample menu** or reset the persona before the next take so the cached Aarav scenario still matches.
- Reload; the Now tab should show Aarav at Tue 7:30 PM with the push notification.
