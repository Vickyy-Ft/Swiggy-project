# Mess Rescue — 2-minute demo script

> Target runtime: **~2:00** (student app ~1:15, Swiggy side ~0:35, close ~0:10). Times are guides; the beats matter more than the clock.
>
> **Truthfulness rules to keep on screen and in your words:** `SIMULATED DATA` stays visible · say "simulated order" whenever you click it · "Cached from a real run" means a real LLM run replayed offline (not live inference) · every dashboard number that is not from `data/survey.json` is labelled Sample/Assumption · the adapter has no order, confirmation or payment tool.

## Before you present

1. `npm run demo` (builds and serves with `DEMO_MODE=1`; offline, no keys needed). Open `http://localhost:3000/?presenter=0`.
2. Use a fresh profile: DevTools → Application → Local Storage → clear `mess-rescue:state:*`, or click **Reset persona** in the Demo pill on a clean run. Without `?presenter=0`, the Demo pill is visible at bottom-left on desktop.
3. Have `data/mess-menu.jpg` handy for the photo-upload beat.
4. Optional backup: `http://localhost:3000/swiggy` in a second tab, so a reload never breaks the flow. If the survey is still collecting, the dashboard shows **SAMPLE SURVEY** from `data/survey.example.csv` — say that out loud. Once real responses exist, run `npm run import-survey -- <google-forms.csv>` (writes `data/survey.json`) and reload `/swiggy`.
5. Do **not** rely on network. Do not show `.env`.

## Beat sheet

### 0:00–0:12 — Hook + open the student app

- Show `/?presenter=0` on the **Now** tab.
- **Say:** "Hostel students skip mess dinners they expect to be bad, then order outside — usually late and over budget. Mess Rescue predicts that skip from their own ratings and habits, and stages one budget-fit rescue order before they open another app."
- Point at the persistent **SIMULATED DATA** badge and the seeded student header: **Aarav · Tue 7:30 PM · ₹120 cap**.

### 0:12–0:38 — The nudge (M2 cached real AI)

- The push notification is on screen: "Tuesday dinner is Lauki Kofta + Roti, but you can get Butter Chicken Roll for a total of ₹77 to pay with code MESS50, well under your ₹120 per-meal cap."
- Tap **Mess Rescue now**.
- Point out, in order:
  - **Tonight's mess:** Lauki Kofta + Roti, **65% skip risk (high)**; reasons "You rated it 2/5" and "Skipped this 3 of 4 times".
  - **Copy label:** **Copy: Cached from a real run · Gemini · gemini-3.8-flash · Tue 7:30 PM**.
    **Say:** "That nudge line and card copy came from a real Gemini run that called our mock Swiggy tools. In demo mode we replay the saved run offline and label it; it is not a live model call right now."
  - **3 picks under ₹120 to pay** — best first, different kitchens. Each card shows the **payable total** first: Butter Chicken Roll **₹77 to pay** (₹109 item, `MESS50 · save ₹50`) · Ghee Masala Dosa **₹85 to pay** (₹89 item, `VEG25 · save ₹22`) · Grilled Chicken Protein Bowl **₹119 to pay** (₹149 item, `MESS50 · save ₹50`).
  - **Cap semantics:** "The cap isn't the item price — it's what you actually pay after the best coupon, the delivery/platform fee and 5% tax. The ₹149 bowl still fits under ₹120 because it comes to ₹119 to pay." *(That's a great non-obvious example from the cached run.)*
  - **Mock-only tags:** protein grams and ETA say **mock only**; the **MOCK ONLY** note says the real Swiggy menu API doesn't expose protein/ETA filters and the fee is an editable assumption.

### 0:38–0:58 — Review cart (stop before real order)

- Tap **Add to cart · ₹77**.
- On the cart screen point out: Rolls & Co. · Butter Chicken Roll qty 1 · item subtotal ₹109 · coupon −₹50 · **Delivery & platform fee (assumption) ₹15** · **Taxes (5%) (assumption) ₹3** · **To pay ₹77** · budget **₹860 before, minus ₹77 to pay** → **₹783 left** of the ₹2,500 monthly budget (charged at the payable total).
- **Say:** "The real flow stops right here at cart review. There is no order, confirmation or payment tool in the adapter, the LLM's tool list, or the API routes — on purpose."
- *(Optional, if ahead of time)* Tap **Place order (simulated)**. Say "simulated, local only — it never leaves this browser" while the fake confirmation appears. Do not linger on tracking.
- Expand **What the agent did**. Point at tool rows (`search_menu`, `fetch_food_coupons`, `update_food_cart`, `apply_food_coupon`, `get_food_cart`), the mode **simulated** and the source **Cached from a real run · Gemini · gemini-3.8-flash**. **Say:** "Every adapter call is traced — tool, arguments, result, duration, simulated/live mode, and where the decision came from."

### 0:58–1:15 — The mess photo → validated menu (vision)

- Tap **Back to tonight's picks**, then **Edit setup**.
- Point out the new field **Delivery + platform fee (₹) · assumption** and the note that the cap applies to what you pay after coupon, fee and 5% tax.
- Tap **Upload menu photo** and choose `data/mess-menu.jpg`.
- In `DEMO_MODE=1` it replays the captured vision parse and fills the grid: **Cached from a real run · gemini · gemini-3.8-flash · took 42.0 s. 28 dishes read**. **Menu source: Cached from a real run.**
- **Say:** "The same real run read this photographed mess board with Gemini vision into a zod-validated 7-day, 4-slot menu. In live mode a new photo goes to the provider; in demo mode only this captured photo replays and anything else falls back with a visible reason."
- Point at a non-English `originalName` example if you have one (optional), then **Back to app** without saving.

### 1:15–1:50 — Swiggy side: `/swiggy` dashboard (M3)

- Open `/swiggy` (↗ in the student phone header, the “Open the Swiggy-side dashboard” link in the left panel, or the direct URL). Point at the persistent **SIMULATED DATA** badge and the **Evidence source** card in the hero: it names `data/survey.example.csv`, badges **SAMPLE SURVEY** and says it is a fake fixture until `npm run import-survey` writes `data/survey.json`. **Say:** “Every survey figure here comes with its sample size n, and while the real form is still collecting, this is the fake 10-respondent fixture, clearly labelled SAMPLE.”
- **KPI row:** 10 respondents · baseline **40%** on skipped nights (n=10, Directional) · weakest mess meal **Dinner 1.90/5** (n=10) · peak Swiggy demand **Dinner 50%** (n=10).
- **01 Demand map:** 7 days × 4 meals; point at cells carrying `n=9` / `n=10` and **Directional**. **Say:** “The meal shares come from the survey question ‘where did you order from on nights you ordered outside the mess?’. The day-of-week spread is a labelled assumption (index mean ×1.00).” Modelled peak: **Saturday Dinner 61%** (survey share 50% × 1.26).
- **02 Campus evidence:** dark baseline card **40%** (4 of 10 · n=10 · Directional); skip-night behaviour bars **Ordered on Swiggy 40%**, another app 20%, local shop 20%, Maggi/snacks 10%, skipped 10%, each with n and Directional; weakest meal **Dinner 1.90/5** (n=10) and peak Swiggy share **Dinner 50%** (n=10); tap **Next quote** once (e.g. “Dinner is the one meal I can't do…”). **Say:** “With n=10 every row is badged Directional — not statistically significant — and that badge disappears only when a row has n ≥ 30.”
- **03 Nudge funnel & impact calculator:** drag or keyboard the **Nudge coverage** slider from **60% → 70%** (two ArrowRight presses). Read the live change: *Nudged* **10,080 → 11,760**, *Orders converted* 776 → 906, **Incremental orders +543 → +634/wk** (**+8.1% → +9.4% vs baseline**), **Incremental GMV ₹86,930 → ₹1,01,418/wk**, **Orders with Mess Rescue 7,263 → 7,354/wk**. **Say:** “Only the baseline share and its n come from the survey. Every funnel rate, the 2,000-student scope, 28 meals a week, incrementality and ₹160 average order value are labelled assumptions — this is a calculator, not measured lift.”
- **04 Batching lever:** point at the what-if defaults — 45% of nudge-driven orders batched, 3 orders/trip, **₹35 per trip + ₹6 per extra stop**: **543 trips vs 776 solo** (233 fewer), **₹20,413 vs ₹27,166/week**, **Weekly delivery saving ₹6,753** (~25% lower cost-to-serve). Optionally nudge *Orders per batched trip* to 4 and watch it fall further. **Say:** “This is a planning what-if with invented trip costs — not Swiggy cost-to-serve data.”
- **Read me:** “What's measured, what's assumed” — survey ratings/outside-ordering/skip action/quotes vs modelled assumptions vs deliberately absent (real Swiggy orders, payments, accounts, live MCP). Footer: **Prototype, not affiliated with Swiggy.**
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
- **Demo cache** — `data/cache/real-ai-run.json` holds one real Gemini run (`gemini-3.8-flash`): vision parse of `data/mess-menu.jpg` (28/28 cells match the transcription; typo "Tifin (Vada)" is what the board prints) and the LLM agent loop for the seeded Aarav Tuesday-dinner scenario. Anything outside that exact photo/scenario replays from rules and is labelled simulated.
- **Dashboard assumptions (not Swiggy data)** — day-of-week demand index (Mon 0.86 … Sat 1.26, mean 1.00); 2,000 students in scope; 28 mess meals/student/week; 30% high-risk; 60% nudge coverage; 55% open; 40% stage a cart; 35% convert; 70% incremental; ₹160 AOV; 45% of orders batched at 3 per trip; ₹35 per delivery trip and ₹6 per extra stop. All are sliders or labelled assumptions on `/swiggy`. Only the baseline Swiggy share, meal ratings, ordered-outside shares, skip-night action split and quotes come from the survey — and each survey percentage shows its `n` (Directional when n < 30).

## Reset between takes

- Demo pill → **Reset persona** (or clear `localStorage` key `mess-rescue:state:v1`).
- If you saved the uploaded photo menu, tap **Use sample menu** or reset the persona before the next take so the cached Aarav scenario still matches.
- Reload; the Now tab should show Aarav at Tue 7:30 PM with the push notification.
