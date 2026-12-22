# Swiggy Campus — Food for Thought 2.0

**Live demos:**
- **Production:** [https://swiggy-deploy-temp.vercel.app/](https://swiggy-deploy-temp.vercel.app/)

> **Competition notice:** Built for **Swiggy Food for Thought 2.0** (*"What should Swiggy build next for India's college students?"*). Per the competition's Consent & Usage terms, keep submitted prototypes and materials private until Swiggy approves public sharing.

---

## Why we built this

Living in a college hostel or commuting from home comes with the same everyday headache: **what do I eat today without running out of money before the end of the month?**

- **If you live in a hostel**, you've already paid for mess food for the whole semester. Some days it's genuinely great — other days it's cold or repetitive. Without honest ratings from your own hostelmates, you either force yourself to eat a bad meal or spend ₹150–₹200 ordering alone.
- **If you're a day scholar**, you rush out in the morning and leave your lunchbox on the kitchen counter. Ordering restaurant food every time that happens adds up fast, even though someone at home already cooked for you.
- **Even when you celebrate with friends** after exams or a club meeting, nobody wants to be the person who breaks their ₹300 emergency cash trying to figure out discounts and splitting the bill in a group chat.

**Swiggy Campus** solves all of these inside the familiar Swiggy experience — no separate app to download, no fake discounts, and no guessing.

![Swiggy Campus home page with location selector, navigation, H2C banner, and live MessMate card](docs/screenshots/01-home-campus.png)

---

## Latest UI Screenshots (Redesigned)

| View | Screenshot |
| --- | --- |
| **Homepage & 4 Student Services** | ![Redesigned Homepage](docs/screenshots/01-homepage.png) |
| **Home 2 Campus (`/h2c`)** | ![Home 2 Campus](docs/screenshots/02-home-2-campus.png) |
| **MessMate (`/messmate`)** | ![MessMate](docs/screenshots/03-messmate.png) |
| **BudgetBuddy (`BB` Drawer)** | ![BudgetBuddy](docs/screenshots/04-budgetbuddy.png) |
| **Campus Dineout (`/dineout`)** | ![Campus Dineout](docs/screenshots/05-campus-dineout.png) |
| **Swiggy Mobile Preview (`412px`)** | ![Mobile View](docs/screenshots/06-mobile-view.png) |

---

## Everything inside, explained simply

### 1. The Everyday Swiggy Campus Hub

Right on the home screen, you get the normal Swiggy experience — area search and map pin selection, food categories, live offers (`SWIGGY60`, `FLAT125`, `FREEDEL`, `BOGO`, `SWIGGY40`, `WELCOME75`), restaurant filters, cart, checkout, order history, and demo sign-in — **plus three new campus shortcuts** sitting naturally in the top bar and home feed:

- **H2C** (bring your homemade lunchbox from home to college)
- **MessMate** (today's hostel mess quality + hostel group delivery pools)
- **Dineout** (pre-book group tables and split the bill before you go)

![Home feed showing the MessMate AI card, Campus Dineout banner, food categories, and coupon strip](docs/screenshots/02-campus-hub-banners.png)

---

### 2. MessMate AI (`/messmate`) — Honest daily mess ratings

Instead of relying on random WhatsApp rants, verified students in the same hostel rate each meal slot — **Breakfast, Lunch, Snacks, and Dinner** — across six everyday things: taste, freshness, hygiene, quantity, variety, and overall satisfaction (only during IST meal windows).

What makes it trustworthy:
- **It waits for 10 real reviews before sounding the alarm.** One or two grumpy ratings won't trigger a "mess is bad, go order outside" alert. Until 10 verified students weigh in, it calmly says *"Not enough reviews yet."*
- **Spam & raid protection.** If a bunch of ratings suddenly flood in at once, a built-in burst detector flags them for the **Hostel Management** view instead of skewing the score.
- **It protects your wallet honestly.** If today's mess meal scores **4.0★ or higher**, MessMate literally tells you to eat at the mess for **₹0 extra** and save your cash. Only when it dips **below 3.0★** does it surface outside alternatives — showing the **exact final payable price** (menu price + delivery + packaging + platform fee + 5% GST − best coupon), never sneaky pre-tax prices.
- **Try all 6 demo scenarios right in the UI.** Switch between Live Mode, Excellent Lunch (4.6★), Poor Lunch (2.2★), ₹100 Budget Limit, Auto Pool Dinner (2.1★), Pool Checkout, and Insufficient Reviews (6/10) with one click.

![MessMate AI dashboard showing Scenario 2 (Poor Hostel Lunch 2.2/5 from 48 verified students) with BudgetBuddy guidance](docs/screenshots/04-messmate-today.png)

It also tracks the full week in **Weekly Analytics** — showing your 7-day rating trend, slot-by-slot averages, most common complaints (like *cold food* or *repeated menu*), outside spend, and how well you stayed inside your budget.

![MessMate AI Weekly Analytics showing 7-day quality trend, slot comparison, common complaints, and budget adherence](docs/screenshots/07-messmate-analytics.png)

---

### 3. Hostel Gate Delivery Pooling — Split the ₹49 fee

Ordering a ₹110 dosa alone hurts when delivery and platform fees pile on top. **Hostel Delivery Pooling** fixes that by matching students from the **same hostel, same restaurant, and same hostel gate** within a live countdown timer.

- Everyone picks their own dish and pays individually (no awkward "bro, send me ₹142 later").
- Once **4 or more confirmed orders** join the pool, the **₹49 delivery fee splits evenly** across everyone and the **₹2 platform fee drops to ₹0**.
- With 12 students at **Dosa Adda**, the delivery share drops all the way to **₹5 per student** — saving **₹46** compared to ordering solo.
- Every student gets their own **private 4-digit OTP** at pickup so nobody mixes up bags at the gate.

![Hostel Delivery Pooling tab showing an unlocked 12/14 Dosa Adda pool at ₹5/student and a 3/4 pool needing one more order](docs/screenshots/06-messmate-pools.png)

---

### 4. Home 2 Campus — H2C (`/h2c` & `/h2c/parent`)

Forgot your homemade lunchbox on the kitchen table? **H2C** uses Swiggy's rider network during quieter pre-lunch hours to pick up a sealed tiffin from home and hand it to you at your college gate — **before your lunch break starts**.

How it works in 4 simple steps:
1. **Home Pickup** — drop a pin on the map, add your parent/guardian's name and phone (masked everywhere outside the form).
2. **College Drop** — pick your college, gate, and lunch-break time (routes are checked up to 80 km so it never promises an impossible delivery).
3. **Choose a Plan** — compare **Express** (₹29 base), **Scheduled** (₹24 base with recurring weekdays), or **Smart Pooled** (shared with 1–2 nearby students going to the same college) side-by-side against the cheapest restaurant meal.
4. **Parent Confirmation & Gate OTP** — your parent gets a secure **30-minute HMAC-signed link** (`/h2c/parent`) to tap *"Food Ready"*, *"Preparing"*, or *"Cancel"*. No rider gets dispatched until your parent confirms it's packed. At the college gate, handover is protected by a 4-digit OTP.

![Home 2 Campus booking page showing the 4-step flow, smart restaurant comparison, and BudgetBuddy balance check](docs/screenshots/08-h2c-landing.png)

---

### 5. Campus Dineout & Squad Split (`/dineout`)

College isn't just about surviving hostel food — it's also post-exam treats, birthday squads, club meetups, and late-night hangouts. **Campus Dineout** shows 6 student-friendly spots near campus with stacked savings:

- **20–35% OFF** pre-booked table discounts
- **Extra ₹60–₹120 Campus Student ID bonus** once the group bill hits the venue's minimum
- **Live Squad Size stepper (2–12 friends)** that recalculates every venue's net bill and your individual share instantly
- **Green / Amber Budget Check** — warns you right away if a hangout would eat into your protected **₹300 emergency reserve**, and only logs *your own share* in BudgetBuddy (cancel anytime to credit your share back!)

![Campus Dineout & Squad Split grid showing 4-friend live calculations with green and amber budget flags](docs/screenshots/09-dineout-squad.png)

Tap **Split & Reserve Table** on any spot to adjust time slot, group size, and estimated bill before confirming:

![Interactive Dineout bill split modal showing 25% pre-book discount, ₹100 Student ID bonus, net group bill, and individual share](docs/screenshots/10-dineout-modal.png)

---

### 6. BudgetBuddy × Swiggy MCP — An AI helper that doesn't hallucinate

Click the floating orange **BB** button anywhere in the app to open **BudgetBuddy**. It has five tabs — **Planner, Chat, History, Plan, and Recipes** — to help you plan your weekly/monthly food allowance.

Under the hood, the Chat tab connects to our real **Swiggy Campus MCP server** (`/api/swiggy-mcp`, JSON-RPC 2.0, `protocolVersion: 2025-03-26`). Instead of letting an AI make up dish prices or fake coupon codes, BudgetBuddy calls **5 real, inspectable tools**:

| MCP Tool | What it actually does | Safety rule |
| --- | --- | --- |
| `swiggy_search_menu` | Filters live menu dishes by craving, veg preference, and safe daily ₹ limit | Zero invented dishes or prices |
| `swiggy_get_coupons` | Checks all 6 coupons (`SWIGGY60`, `FLAT125`, `FREEDEL`, `BOGO`, `SWIGGY40`, `WELCOME75`) and tells you what unlocks next | Exact minimum-spend math |
| `swiggy_stage_cart` | Calculates exact payable price with the best coupon and prepares a one-tap cart preview | **Never buys silently** — waits for your click |
| `swiggy_dineout_search` | Finds campus Dineout venues with pre-book %, ID bonus, and per-person split | Checked against your daily cap |
| `swiggy_campus_insights` | Pulls live MessMate ratings, open pools, and H2C route fee comparisons | Enforces the 10-review minimum |

And notice how transparent it is — every reply shows a collapsible **"Swiggy MCP · tools ran"** trace with execution times and a one-tap **Stage in Cart** confirmation button:

![BudgetBuddy Chat drawer showing expanded Swiggy MCP tool trace and one-tap Stage in Cart button](docs/screenshots/11-budgetbuddy-mcp.png)

---

### 7. Built for phones too

Every screen — Home, H2C, MessMate, Dineout, Cart, and BudgetBuddy — adapts cleanly to mobile screens with a bottom navigation bar.

<p align="center">
  <img src="docs/screenshots/12-mobile-home.png" alt="Mobile view of Swiggy Campus home screen with bottom navigation bar" width="320" />
</p>

---

## Verified pricing math (from the actual code)

Every rupee number in this README, the presentation deck, and the demo video comes directly from the live formulas in `src/messmateLogic.js`, `src/h2cLogic.js`, and `src/catalogData.js`:

| Scenario | Breakdown | Final payable / share |
| --- | --- | --- |
| **Solo restaurant order** (₹110 Masala Dosa, non-coupon) | ₹110 + ₹49 delivery + ₹3 pkg + ₹2 platform + ₹6 GST | **₹170** (₹121 with `FREEDEL`) |
| **Hostel Gate Pool (4+ orders)** (₹110 Masala Dosa) | ₹110 + ₹13 delivery share + ₹3 pkg + ₹0 platform + ₹6 GST | **₹132** (73% lower delivery fee) |
| **H2C Express (4 km home→college)** | ₹29 base + ₹30 distance (3 extra km × ₹10) + ₹9 handling + ₹5 platform | **₹73** |
| **H2C Scheduled (4 km)** | ₹24 base + ₹30 distance + ₹9 handling + ₹5 platform | **₹68** |
| **H2C Smart Pooled (4 km, 3 students)** | Shared trip ÷ 3 + ₹9 sealed handling | **₹30 / student** |
| **Prepaid hostel mess (≥ 4.0★)** | Already paid in semester fees | **₹0 extra today** |

---

## Project structure

```text
Swiggy/
├── api/
│   ├── budget-chat.js     # BudgetBuddy AI handler (Gemini/Groq + MCP pipeline + local fallback)
│   ├── h2c.js             # H2C quotes & HMAC-SHA256 signed parent confirmation links
│   ├── location.js        # Location search & reverse geocoding (Google Maps + OpenStreetMap fallback)
│   ├── messmate.js        # Hostel verification, review validation, burst check & AI summaries
│   └── swiggy-mcp.js      # JSON-RPC 2.0 Swiggy Campus MCP server (5 tools)
├── src/
│   ├── App.jsx            # Main Swiggy experience, BudgetBuddy drawer, cart, checkout & routing
│   ├── catalogData.js     # Menu items, offers, Dineout campus spots & bill-split calculator
│   ├── MessMate.jsx       # MessMate AI dashboard, alternatives & Hostel Gate Pooling UI
│   ├── MessMateManagement.jsx # Weekly analytics, student profile & Hostel Management view
│   ├── MessMateModals.jsx # Rating, hygiene report, pool checkout & notifications modals
│   ├── messmateLogic.js   # IST windows, 10-review gate, burst detector & exact pricing engine
│   ├── H2C.jsx            # Home 2 Campus booking flow & Parent Confirmation page
│   ├── h2cLogic.js        # Haversine distance, fee calculator, feasibility & pooling rules
│   └── Dineout.jsx        # Campus Dineout discovery & interactive Squad Bill Split modal
├── tests/
│   ├── llm-agent.test.ts  # 6 tests for BudgetBuddy, MessMate AI & Swiggy MCP server
│   └── messmate.test.mjs  # 9 regression tests for IST clock, pool parity, H2C & API guards
├── docs/screenshots/      # Real screenshots captured from the live deployed app
└── deliverables/
    ├── Swiggy_Campus_Food_for_Thought_2.0.pptx  # 7-slide presentation deck
    ├── Swiggy_Campus_Walkthrough.mp4            # 1080p narrated walkthrough video (Sarvam AI voice)
    └── Swiggy_Campus_Walkthrough.srt            # Synced subtitle file
```

---

## Run it locally

1. **Install dependencies**
   ```bash
   npm install
   ```
2. **Optional environment variables** (create a `.env` file locally — never commit API keys)
   - `GEMINI_API_KEY` or `GROQ_API_KEY` — enables live AI phrasing in BudgetBuddy & MessMate (falls back gracefully to deterministic local answers without a key!)
   - `LOCATION_API_KEY` — optional Google Maps Places/Geocoding key (falls back to OpenStreetMap Nominatim)
   - `H2C_TOKEN_SECRET` — optional HMAC secret for signing `/h2c/parent` confirmation links
   - `H2C_LINK_TTL_MINUTES` — optional token expiry in minutes (default: `30`)
3. **Start the dev server**
   ```bash
   npm run dev
   ```
4. **Run the automated test suites**
   ```bash
   node --test tests/messmate.test.mjs
   node --experimental-strip-types --test tests/llm-agent.test.ts
   ```
   Latest local run: **9/9 MessMate & H2C regression tests passing** and **6/6 AI & Swiggy MCP tests passing**.
5. **Build & lint**
   ```bash
   npm run build
   npm run lint
   ```

---

## Deliverables (Food for Thought 2.0)

- **Presentation (`deliverables/Swiggy_Campus_Food_for_Thought_2.0.pptx`)** — 7-slide widescreen deck covering the campus problem, transparent primary research anchor, 4-module solution, live user journey screenshots, Swiggy MCP architecture, unit economics, and 3-phase rollout plan. *(If uploading under a strict 5-slide limit, use Slides 2, 3, 4, 6, and 7.)*
- **Walkthrough Video (`deliverables/Swiggy_Campus_Walkthrough.mp4`)** — 1080p narrated demo built with a HyperFrames HTML timeline composition, rendered via Playwright + FFmpeg, and voiced with **Sarvam AI** (`bulbul:v4-flash`, Indian English).
- **Subtitles (`deliverables/Swiggy_Campus_Walkthrough.srt`)** — sentence-synced SRT captions matching the voiceover.

---

*Built with React 19, Vite, Vercel Serverless Functions, Swiggy Campus MCP (JSON-RPC 2.0), FFmpeg, HyperFrames composition architecture, and Sarvam AI voice narration.*
