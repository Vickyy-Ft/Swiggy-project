# Mess Rescue — 2-minute demo script

> Target runtime: **~2:00** (student app ~1:15, Swiggy side ~0:35, close ~0:10). Times are guides; the beats matter more than the clock.
>
> **Truthfulness rules to keep on screen and in your words:** `SIMULATED DATA` stays visible · say "simulated order" whenever you click it · "Cached from a real run" means a real LLM run replayed offline (not live inference) · every dashboard number that is not from `data/survey.json` is labelled Sample/Assumption · the adapter has no order, confirmation or payment tool.

## Before you present

1. `npm run demo` (builds and serves with `DEMO_MODE=1`; offline, no keys needed). Open `http://localhost:3000/?presenter=0`.
2. Use a fresh profile: DevTools → Application → Local Storage → clear `mess-rescue:state:*`, or click **Reset persona** in the Demo pill on a clean run. Without `?presenter=0`, the Demo pill is visible at bottom-left on desktop.
3. Have `data/mess-menu.jpg` handy for the photo-upload beat.
4. Optional backup: `http://localhost:3000/swiggy` in a second tab, so a reload never breaks the flow.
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

> Fill in exact click/scroll moments against the built dashboard; keep the labels visible.

- Open `/swiggy` (or switch tabs).
- **Demand heatmap:** day × meal slot skip/order demand — "where and when students skip the mess and order in." Say the data source tag out loud: **SAMPLE** if no survey import has run, or the imported `data/survey.json` with its sample size.
- **Nudge funnel:** move one slider and read the live change in nudged → cart → orders. **Say:** "Every number tied to the survey shows **n**; below n = 30 it's badged **Directional**, not significant."
- **Impact calculator:** change an assumption (e.g. redemption or average order value) and state that these are assumptions, not measured lift.
- **Batching lever:** show how grouping nearby orders lowers cost-to-serve; call it a what-if, not a Swiggy claim.
- **Campus evidence card:** quotes/percentages from the survey (`data/survey.json`) with n and Directional badges; if still on the fixture, say "this is sample data" plainly.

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
- **Demo cache** — `data/cache/real-ai-run.json` holds one real Gemini run (`gemini-3.8-flash`): vision parse of `data/mess-menu.jpg` (28/28 cells matched the transcription; typo "Tifin (Vada)" is what the board prints) and the LLM agent loop for the seeded Aarav Tuesday-dinner scenario. Anything outside that exact photo/scenario replays from rules and is labelled simulated.

## Reset between takes

- Demo pill → **Reset persona** (or clear `localStorage` key `mess-rescue:state:v1`).
- If you saved the uploaded photo menu, tap **Use sample menu** or reset the persona before the next take so the cached Aarav scenario still matches.
- Reload; the Now tab should show Aarav at Tue 7:30 PM with the push notification.
