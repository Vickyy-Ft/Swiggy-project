# Swiggy Project

A responsive Vite and React Swiggy-style food delivery and campus dining experience featuring **Home 2 Campus (H2C)** lunchbox delivery, **BudgetBuddy AI**, **MessMate AI**, **Campus Dineout Squad Split**, and **Swiggy Campus MCP** integration.

## Live Demo

- **Production:** https://swiggy-deploy-temp.vercel.app/
- **Project Alias:** https://swiggy-deploy-temp-tau.vercel.app/

## Features

- **Food Delivery Core:** Location search and map selection, restaurant browsing, offers and coupons (with minimum order enforcement), cart and checkout, order history, live order tracking, saved addresses, and demo sign-in.
- **Home 2 Campus (H2C):** Animated lunchbox delivery banner (`public/h2c.mp4`), 4-step editable booking wizard (Express, Scheduled, and Smart Pooled pricing), 10-stage delivery tracking simulation, and HMAC-signed parent confirmation links (`/api/h2c`).
- **BudgetBuddy AI:** Floating saving assistant grounded in live menu, cart, coupon, and H2C data, with Planner, Chat (markdown tables/lists via Gemini with Groq fallback), History, editable 7-day Plan, and editable Recipes (`/api/budget-chat`).
- **MessMate AI:** Hostel food rating (IST rating window), pooling, and BudgetBuddy integration (`/api/messmate`).
- **Campus Dineout Squad Split:** Dineout discovery and group bill splitting (`src/Dineout.jsx`).
- **Swiggy Campus MCP:** Tool-calling server endpoint and trace integration (`/api/swiggy-mcp`).

## Local Development

```bash
npm install
npm run dev
```

## Build & Lint

```bash
npm run build
npm run lint
```

## Deployment

Hosted on Vercel with SPA rewrites configured in `vercel.json` for `/h2c` routes and serverless functions under `api/`.
