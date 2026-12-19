"use client";

import { useEffect } from "react";
import { DAYS, SLOTS, SLOT_LABELS, type Day, type RiskLevel, type Slot } from "@/lib/types";
import { formatMealLabel } from "@/lib/format";
import { MAX_NUDGES_PER_WEEK } from "@/lib/budget/budget";
import { predictMealSkip } from "@/lib/skip/model";
import { useRescue } from "@/lib/state/store";
import { AppHeader } from "@/components/student/PhoneChrome";
import { CloseIcon, StarIcon } from "@/components/student/icons";
import {
  MobileFooter,
  RISK_STYLE,
  RiskMeter,
  RiskPill,
  Stars,
  VegMark,
} from "@/components/student/ui";

export function WeekScreen({
  onSelect,
}: {
  onSelect: (day: Day, slot: Slot) => void;
}) {
  const { state, currentSlot } = useRescue();
  if (!state) return null;

  const riskLevels: RiskLevel[] = ["low", "medium", "high"];

  return (
    <div className="min-h-full">
      <AppHeader />
      <div className="px-5 pb-5 pt-5">
        <h1 className="font-display text-[28px] font-semibold leading-none tracking-tight text-ink">
          This week&apos;s mess
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-muted">
          Tap any dish to rate it and see why it&apos;s risky. Colours show predicted skip risk
          for you.
        </p>

        <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-[11px] font-medium text-muted">
          {riskLevels.map((level) => (
            <span key={level} className="inline-flex items-center gap-1.5">
              <span className={`h-2 w-2 rounded-full ${RISK_STYLE[level].dot}`} />
              {RISK_STYLE[level].label}
            </span>
          ))}
        </div>

        <div className="mt-4 rounded-3xl border border-line bg-card p-2 shadow-[0_18px_40px_-32px_rgba(31,26,23,0.35)]">
          <div className="grid grid-cols-[30px_repeat(4,minmax(0,1fr))] gap-1 pb-1.5 pt-1">
            <span aria-hidden="true" />
            {SLOTS.map((slot) => (
              <span
                key={slot}
                className="text-center text-[10px] font-semibold text-muted"
                title={SLOT_LABELS[slot]}
              >
                {SLOT_LABELS[slot]}
              </span>
            ))}
          </div>

          <div className="space-y-1">
            {DAYS.map((day) => {
              const isToday = state.clock.day === day;
              return (
                <div
                  key={day}
                  className="grid grid-cols-[30px_repeat(4,minmax(0,1fr))] items-stretch gap-1"
                >
                  <span className="flex flex-col items-center justify-center gap-1 text-[11px] font-semibold text-muted">
                    {day}
                    {isToday ? (
                      <span className="h-1.5 w-1.5 rounded-full bg-brand" title="Demo clock is here" />
                    ) : null}
                  </span>
                  {SLOTS.map((slot) => {
                    const dish = state.menu[day][slot];
                    const prediction = predictMealSkip({
                      profile: state.profile,
                      menu: state.menu,
                      ratings: state.ratings,
                      history: state.history,
                      feedback: state.feedback,
                      day,
                      slot,
                    });
                    const style = RISK_STYLE[prediction.risk];
                    const pct = Math.round(prediction.probability * 100);
                    const rating = state.ratings[dish.id] ?? null;
                    const isNow = isToday && slot === currentSlot;
                    return (
                      <button
                        key={slot}
                        type="button"
                        onClick={() => onSelect(day, slot)}
                        aria-label={`${dish.name}, ${formatMealLabel(day, slot)}, ${style.label}, ${pct}% skip risk${rating ? `, rated ${rating} of 5` : ", not rated"}`}
                        className={`focus-ring relative flex h-[64px] flex-col justify-between rounded-xl p-1.5 text-left transition active:scale-[0.97] ${style.soft} ${
                          isNow
                            ? "shadow-[inset_0_0_0_2px_var(--color-brand)]"
                            : "hover:shadow-[inset_0_0_0_1px_rgba(31,26,23,0.12)]"
                        }`}
                      >
                        <span className="flex items-start gap-1">
                          <VegMark
                            isVeg={dish.isVeg}
                            className="mt-[1px] h-2.5 w-2.5 rounded-[2px] border-[1.3px]"
                          />
                          <span className="line-clamp-2 text-[10.5px] font-semibold leading-[1.15] text-ink">
                            {dish.name}
                          </span>
                        </span>
                        <span className="flex items-center justify-between">
                          <span className={`text-[10px] font-bold tabular-nums ${style.text}`}>
                            {pct}%
                          </span>
                          {rating ? (
                            <span className="inline-flex items-center gap-0.5 text-[9.5px] font-semibold text-ink/70">
                              <StarIcon filled className="h-2.5 w-2.5 text-brand" />
                              {rating}
                            </span>
                          ) : (
                            <span className="text-[9.5px] font-medium text-ink/40">Rate</span>
                          )}
                        </span>
                      </button>
                    );
                  })}
                </div>
              );
            })}
          </div>
        </div>

        <p className="mt-3 text-xs leading-relaxed text-muted">
          Risk comes from your star ratings, how often you&apos;ve skipped a dish, and the day
          and meal. Tap any cell to see the reasons.
        </p>

        <div className="mt-4 rounded-2xl border border-line bg-card p-4">
          <div className="flex items-center justify-between gap-2">
            <p className="text-[13px] font-semibold text-ink">Nudges this week</p>
            <span className="inline-flex items-center gap-1.5" aria-hidden="true">
              {Array.from({ length: MAX_NUDGES_PER_WEEK }).map((_, index) => (
                <span
                  key={index}
                  className={`h-2 w-5 rounded-full ${
                    index < state.nudgesThisWeek ? "bg-brand" : "bg-line"
                  }`}
                />
              ))}
            </span>
          </div>
          <p className="mt-1.5 text-xs leading-relaxed text-muted">
            {state.nudgesThisWeek >= MAX_NUDGES_PER_WEEK
              ? "Both nudges for this week are used. The agent stays quiet until next week."
              : `${state.nudgesThisWeek} of ${MAX_NUDGES_PER_WEEK} sent. At most ${MAX_NUDGES_PER_WEEK} a week, only above 60% skip risk, once per meal.`}
          </p>
        </div>
      </div>
      <MobileFooter />
    </div>
  );
}

export function DishSheet({
  day,
  slot,
  onClose,
}: {
  day: Day;
  slot: Slot;
  onClose: () => void;
}) {
  const { state, currentSlot, rateDish, clearRating } = useRescue();

  useEffect(() => {
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [onClose]);

  if (!state) return null;

  const dish = state.menu[day][slot];
  const rating = state.ratings[dish.id] ?? null;
  const prediction = predictMealSkip({
    profile: state.profile,
    menu: state.menu,
    ratings: state.ratings,
    history: state.history,
    feedback: state.feedback,
    day,
    slot,
  });
  const style = RISK_STYLE[prediction.risk];
  const pct = Math.round(prediction.probability * 100);
  const isNow = state.clock.day === day && currentSlot === slot;

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center lg:absolute lg:z-30">
      <button
        type="button"
        aria-label="Close dish details"
        onClick={onClose}
        className="absolute inset-0 cursor-default bg-ink/45 backdrop-blur-[2px]"
      />
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="dish-sheet-title"
        className="animate-rise relative max-h-[88%] w-full max-w-[420px] overflow-y-auto rounded-t-[28px] bg-card px-5 pb-7 pt-3 shadow-[0_-24px_60px_-24px_rgba(31,26,23,0.45)] lg:max-w-none"
      >
        <div className="mx-auto h-1 w-10 rounded-full bg-line-strong" aria-hidden="true" />

        <div className="mt-4 flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-xs font-medium text-muted">
              {formatMealLabel(day, slot)}
              {isNow ? " · tonight" : ""}
            </p>
            <h2
              id="dish-sheet-title"
              className="mt-1 flex items-start gap-2 font-display text-[24px] font-semibold leading-[1.08] tracking-tight text-ink"
            >
              <VegMark isVeg={dish.isVeg} className="mt-1.5" />
              <span>{dish.name}</span>
            </h2>
            {dish.originalName ? (
              <p className="mt-1 text-xs text-muted">Menu text: {dish.originalName}</p>
            ) : null}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="focus-ring grid h-9 w-9 shrink-0 place-items-center rounded-full border border-line bg-paper text-ink transition hover:border-line-strong"
          >
            <CloseIcon className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-5">
          <p className="text-sm font-medium text-ink">How was it when you ate it?</p>
          <div className="mt-1 flex items-center gap-1">
            <Stars
              value={rating}
              onChange={(next) => rateDish(dish.id, next)}
              size="lg"
              label={`Rate ${dish.name}`}
            />
            <span className="ml-1 text-xs font-semibold text-muted">
              {rating ? `${rating}/5` : "Not rated yet"}
            </span>
          </div>
          {rating ? (
            <button
              type="button"
              onClick={() => clearRating(dish.id)}
              className="focus-ring mt-0.5 rounded-full text-xs font-semibold text-muted underline decoration-line-strong underline-offset-2 transition hover:text-ink"
            >
              Clear rating
            </button>
          ) : null}
        </div>

        <div className={`mt-4 rounded-2xl p-4 ${style.soft}`}>
          <div className="flex items-end justify-between gap-3">
            <div>
              <p className="text-xs font-medium text-ink/70">Predicted skip risk</p>
              <p className="mt-1 font-display text-[34px] font-semibold leading-none tracking-tight text-ink">
                {pct}%
              </p>
            </div>
            <RiskPill risk={prediction.risk} />
          </div>
          <div className="mt-3">
            <RiskMeter probability={prediction.probability} risk={prediction.risk} />
          </div>
          <div className="mt-1.5 flex justify-between text-[10px] font-medium text-ink/55">
            <span>Calm</span>
            <span>Nudge line · 60%</span>
            <span>Skip likely</span>
          </div>
        </div>

        <div className="mt-4">
          <p className="text-xs font-semibold text-muted">Why this number</p>
          <ul className="mt-2 space-y-1.5">
            {prediction.reasons.map((reason, index) => (
              <li
                key={`${reason}-${index}`}
                className="flex items-start gap-2 text-sm leading-snug text-ink/85"
              >
                <span className="mt-[7px] h-1.5 w-1.5 shrink-0 rounded-full bg-brand" />
                {reason}
              </li>
            ))}
          </ul>
        </div>

        <p className="mt-4 rounded-xl bg-paper px-3 py-2.5 text-xs leading-relaxed text-muted">
          Rate a dish or answer the nudge and this number updates straight away. The agent
          nudges only when skip risk reaches 60%.
        </p>
      </section>
    </div>
  );
}
