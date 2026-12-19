"use client";

import Link from "next/link";
import { PERSONA_SEEDS } from "@/lib/seed/personas";
import { useRescue } from "@/lib/state/store";
import { formatClock } from "@/lib/format";
import { ArrowUpRightIcon, BrandMark, ShieldIcon } from "@/components/student/icons";

const STEPS = [
  {
    title: "Read the mess week",
    body: "A student stars dishes they've tried. Skip history builds quietly with every meal.",
  },
  {
    title: "Predict the skip",
    body: "Rating, habit and the day's pattern give one explainable risk number. Below 60%, nobody gets nudged.",
  },
  {
    title: "Stage a rescue",
    body: "Above 60%, the agent searches menus, fetches coupons and builds a cart, capped by meal and monthly budgets.",
  },
  {
    title: "Stop at review",
    body: "The adapter has no order or payment tool. “Place order (simulated)” is a clearly labelled local demo prop.",
  },
];

export function EditorialPanel() {
  const { state, resetPersona } = useRescue();

  return (
    <section className="editorial-surface relative hidden min-h-dvh flex-col justify-between overflow-hidden border-r border-line px-10 py-7 lg:flex xl:px-16">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-24 top-20 h-72 w-72 rounded-full bg-brand/10 blur-3xl"
      />

      <div className="relative">
        <header className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <BrandMark className="h-10 w-10 rounded-xl" />
            <span className="font-display text-[22px] font-semibold tracking-tight text-ink">
              Mess Rescue
            </span>
          </div>
          <span className="rounded-full border border-line bg-card/70 px-3 py-1 text-[11px] font-semibold text-muted">
            Swiggy student case study · prototype
          </span>
        </header>

        <div className="mx-auto mt-8 max-w-[620px] xl:mt-10">
          <h1 className="font-display text-[clamp(3rem,5vw,4.7rem)] font-semibold leading-[0.93] tracking-[-0.035em] text-ink">
            Skip the mess.
            <br />
            Not dinner.
          </h1>
          <p className="mt-4 max-w-[54ch] text-[15px] leading-relaxed text-ink/70">
            A student-side Swiggy agent that notices when hostel dinner is about to go wrong.
            It reads the mess week, predicts which meals a student will skip, and sends one
            timely nudge with picks that fit their budget, diet and evening.
          </p>

          <ol className="mt-6 grid grid-cols-2 gap-x-7 gap-y-4">
            {STEPS.map((step, index) => (
              <li key={step.title} className="flex gap-3">
                <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full border border-ink/15 bg-card font-display text-[13px] font-semibold text-ink">
                  {index + 1}
                </span>
                <div>
                  <h2 className="text-[14px] font-semibold leading-tight text-ink">
                    {step.title}
                  </h2>
                  <p className="mt-1 text-[12.5px] leading-relaxed text-muted">{step.body}</p>
                </div>
              </li>
            ))}
          </ol>
        </div>
      </div>

      <div className="relative mx-auto mt-6 w-full max-w-[620px]">
        <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
          <h2 className="text-[13px] font-semibold text-ink">Try a seeded student</h2>
          <span className="text-[11px] text-muted">
            Each opens on the meal where the agent should step in.
          </span>
        </div>

        <div className="mt-2.5 grid grid-cols-3 gap-2">
          {PERSONA_SEEDS.map((seed) => {
            const active = state?.personaId === seed.id;
            return (
              <button
                key={seed.id}
                type="button"
                aria-pressed={active}
                onClick={() => resetPersona(seed.id)}
                className={`focus-ring group rounded-2xl border p-3 text-left transition ${
                  active
                    ? "border-brand bg-card shadow-[0_16px_30px_-24px_rgba(252,128,25,0.9)]"
                    : "border-line/80 bg-card/60 hover:border-line-strong hover:bg-card"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={`grid h-7 w-7 place-items-center rounded-full text-[11px] font-bold ${
                      active ? "bg-brand text-ink" : "bg-brand-soft text-brand-deep"
                    }`}
                  >
                    {seed.profile.name.slice(0, 1)}
                  </span>
                  <span className="text-[10.5px] font-semibold text-muted">
                    {formatClock(seed.triggerClock)}
                  </span>
                </div>
                <p className="mt-2 font-display text-[16px] font-semibold leading-none text-ink">
                  {seed.profile.name}
                </p>
                <p className="mt-1 line-clamp-2 text-[11px] leading-snug text-muted">
                  {seed.tagline}
                </p>
              </button>
            );
          })}
        </div>

        <footer className="mt-5 flex flex-col gap-1.5 border-t border-line pt-3.5 text-[11px] leading-relaxed text-muted">
          <p className="flex items-start gap-1.5">
            <ShieldIcon className="mt-[1px] h-3.5 w-3.5 shrink-0 text-brand-deep" />
            <span>
              Prototype, not affiliated with Swiggy. Restaurants, dishes, prices, budgets and
              students are fictional sample data. No real orders or payments are placed.
            </span>
          </p>
          <p>
            Built with Next.js, Astryx and a mock Swiggy Food MCP adapter. Use the demo
            controls to jump between students.
          </p>
          <Link
            href="/swiggy"
            className="focus-ring mt-1.5 inline-flex w-fit items-center gap-1.5 rounded-full border border-line bg-card px-3 py-1.5 text-[11px] font-semibold text-ink transition hover:border-line-strong"
          >
            Open the Swiggy-side dashboard
            <ArrowUpRightIcon className="h-3 w-3" />
          </Link>
        </footer>
      </div>
    </section>
  );
}
