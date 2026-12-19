"use client";

import { useState, type ReactNode } from "react";
import Link from "next/link";
import { PERSONA_SEEDS } from "@/lib/seed/personas";
import { useRescue } from "@/lib/state/store";
import { formatClock } from "@/lib/format";
import { ArrowUpRightIcon, SparkleIcon } from "@/components/student/icons";

function PanelBody({ onPicked }: { onPicked?: () => void }) {
  const { state, resetPersona, startOnboarding } = useRescue();

  return (
    <div>
      <div className="flex items-center justify-between gap-2">
        <p className="text-[12px] font-semibold text-ink">Demo controls</p>
        <span className="rounded-full bg-paper px-2 py-0.5 text-[9.5px] font-bold uppercase tracking-[0.07em] text-muted">
          Simulated
        </span>
      </div>
      <p className="mt-1 text-[11px] leading-snug text-muted">
        Swap seeded students. Each opens at the meal where the agent should step in. Add{" "}
        <code className="rounded bg-paper px-1 py-0.5 font-mono text-[10px] text-ink">
          ?presenter=0
        </code>{" "}
        to hide this panel.
      </p>

      <div className="mt-2.5 space-y-1.5">
        {PERSONA_SEEDS.map((seed) => {
          const active = state?.personaId === seed.id;
          return (
            <button
              key={seed.id}
              type="button"
              aria-pressed={active}
              onClick={() => {
                resetPersona(seed.id);
                onPicked?.();
              }}
              className={`focus-ring flex w-full items-center gap-2 rounded-xl border px-2.5 py-2 text-left transition ${
                active
                  ? "border-brand bg-brand-soft"
                  : "border-line bg-card hover:border-line-strong"
              }`}
            >
              <span
                className={`grid h-7 w-7 shrink-0 place-items-center rounded-full text-[11px] font-bold ${
                  active ? "bg-brand text-ink" : "bg-paper text-muted"
                }`}
              >
                {seed.profile.name.slice(0, 1)}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[12px] font-semibold text-ink">
                  {seed.profile.name} · Block {seed.profile.hostelBlock}
                </span>
                <span className="block truncate text-[10.5px] text-muted">
                  {formatClock(seed.triggerClock)} trigger · ₹{seed.profile.perMealCap} cap
                </span>
              </span>
              {active ? (
                <span className="shrink-0 text-[9.5px] font-bold uppercase tracking-[0.06em] text-brand-deep">
                  Active
                </span>
              ) : null}
            </button>
          );
        })}
      </div>

      <div className="mt-2 grid grid-cols-2 gap-1.5">
        <button
          type="button"
          onClick={() => {
            startOnboarding("fresh");
            onPicked?.();
          }}
          className="focus-ring rounded-xl border border-line bg-card px-2 py-2 text-[11px] font-semibold text-ink transition hover:border-line-strong"
        >
          New student
        </button>
        <button
          type="button"
          onClick={() => {
            if (state && state.personaId !== "custom") resetPersona(state.personaId);
            else startOnboarding("edit");
            onPicked?.();
          }}
          className="focus-ring rounded-xl border border-line bg-card px-2 py-2 text-[11px] font-semibold text-ink transition hover:border-line-strong"
        >
          {state?.personaId === "custom" ? "Edit setup" : "Reset persona"}
        </button>
      </div>

      <Link
        href="/swiggy"
        onClick={() => onPicked?.()}
        className="focus-ring mt-1.5 flex items-center justify-between gap-2 rounded-xl border border-line bg-card px-2.5 py-2 text-[11px] font-semibold text-ink transition hover:border-line-strong"
      >
        Swiggy-side dashboard
        <ArrowUpRightIcon className="h-3 w-3" />
      </Link>
    </div>
  );
}

function TogglePill({
  open,
  onClick,
  label = "Demo controls",
  className = "",
}: {
  open: boolean;
  onClick: () => void;
  label?: string;
  className?: string;
}) {
  return (
    <button
      type="button"
      aria-expanded={open}
      aria-label="Demo controls"
      onClick={onClick}
      className={`focus-ring inline-flex items-center gap-1.5 rounded-full border border-line bg-card px-3.5 py-2 text-xs font-semibold text-ink shadow-[0_12px_24px_-12px_rgba(31,26,23,0.45)] transition hover:border-line-strong ${className}`}
    >
      <SparkleIcon className="h-3.5 w-3.5 text-brand-deep" />
      {label}
    </button>
  );
}

function Popover({ children }: { children: ReactNode }) {
  return (
    <div className="animate-rise w-[272px] rounded-2xl border border-line bg-card/95 p-3 shadow-[0_24px_50px_-24px_rgba(31,26,23,0.5)] backdrop-blur-md">
      {children}
    </div>
  );
}

export function DemoControls({ visible }: { visible: boolean }) {
  const [open, setOpen] = useState(false);
  if (!visible) return null;

  return (
    <>
      <aside
        aria-label="Demo controls"
        className="fixed bottom-4 left-4 z-50 hidden flex-col items-start lg:flex"
      >
        {open ? (
          <div className="mb-2">
            <Popover>
              <PanelBody onPicked={() => setOpen(false)} />
            </Popover>
          </div>
        ) : null}
        <TogglePill open={open} onClick={() => setOpen((value) => !value)} />
      </aside>

      <div className="fixed bottom-[86px] right-3 z-50 flex flex-col items-end lg:hidden">
        {open ? (
          <div className="mb-2">
            <Popover>
              <PanelBody onPicked={() => setOpen(false)} />
            </Popover>
          </div>
        ) : null}
        <TogglePill open={open} label="Demo" onClick={() => setOpen((value) => !value)} />
      </div>
    </>
  );
}
