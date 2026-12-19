"use client";

import { Button } from "@astryxdesign/core/Button";
import type { MenuDish, RescuePick, RescueResult, SkipPrediction } from "@/lib/types";
import { formatClock, formatRupees, messHeading, messPhrase } from "@/lib/format";
import { effectiveMealCap, MAX_NUDGES_PER_WEEK } from "@/lib/budget/budget";
import { NUDGE_THRESHOLD } from "@/lib/skip/model";
import { useRescue } from "@/lib/state/store";
import { AppHeader } from "@/components/student/PhoneChrome";
import {
  BrandMark,
  CheckIcon,
  ShieldIcon,
  TicketIcon,
} from "@/components/student/icons";
import {
  MobileFooter,
  MockOnlyNote,
  RISK_STYLE,
  RiskMeter,
  RiskPill,
  VegMark,
} from "@/components/student/ui";
import { TracePanel } from "@/components/student/TracePanel";

function pctOf(probability: number): number {
  return Math.round(probability * 100);
}

function MealRiskCard({
  prediction,
  dish,
}: {
  prediction: SkipPrediction;
  dish: MenuDish;
}) {
  const style = RISK_STYLE[prediction.risk];
  return (
    <div className="mt-4 rounded-2xl border border-line bg-card p-4">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-medium text-muted">Tonight&apos;s mess</p>
          <p className="mt-1 flex items-start gap-2 font-display text-xl font-semibold leading-[1.12] tracking-tight text-ink">
            <VegMark isVeg={dish.isVeg} className="mt-1" />
            <span>{dish.name}</span>
          </p>
        </div>
        <RiskPill risk={prediction.risk} />
      </div>
      <div className="mt-3 flex items-end justify-between">
        <p className="text-xs text-muted">Predicted skip risk</p>
        <p
          className={`font-display text-2xl font-semibold leading-none tracking-tight ${style.text}`}
        >
          {pctOf(prediction.probability)}%
        </p>
      </div>
      <div className="mt-2">
        <RiskMeter probability={prediction.probability} risk={prediction.risk} />
      </div>
      <ul className="mt-3 space-y-1.5">
        {prediction.reasons.map((reason, index) => (
          <li
            key={`${reason}-${index}`}
            className="flex items-start gap-2 text-xs leading-snug text-ink/75"
          >
            <span className={`mt-[5px] h-1.5 w-1.5 shrink-0 rounded-full ${style.dot}`} />
            {reason}
          </li>
        ))}
      </ul>
    </div>
  );
}

function PushPreview({ rescue }: { rescue: RescueResult }) {
  const { state, currentSlot, livePrediction, openNudge } = useRescue();
  if (!state || !livePrediction) return null;
  const prediction = livePrediction;

  return (
    <div>
      <p className="text-xs font-medium text-muted">{formatClock(state.clock)}</p>
      <h1 className="mt-1 font-display text-[28px] font-semibold leading-none tracking-tight text-ink">
        {messHeading(currentSlot)}
      </h1>

      <button
        type="button"
        onClick={openNudge}
        className="focus-ring animate-slide-in mt-4 block w-full rounded-[22px] bg-card p-4 text-left shadow-[0_24px_48px_-24px_rgba(31,26,23,0.45)] ring-1 ring-ink/5 transition hover:ring-brand/50"
      >
        <span className="flex items-center gap-2.5">
          <BrandMark className="h-9 w-9 rounded-[10px]" />
          <span className="min-w-0 flex-1">
            <span className="block text-[13px] font-semibold text-ink">Mess Rescue</span>
            <span className="block text-[11px] text-muted">now · simulated push</span>
          </span>
          <span className="rounded-full bg-brand-soft px-2 py-0.5 text-[9.5px] font-bold uppercase tracking-[0.08em] text-brand-deep">
            Simulated
          </span>
        </span>
        <span className="mt-2.5 block text-[15px] font-medium leading-snug text-ink">
          {rescue.nudgeCopy}
        </span>
        <span className="mt-3 flex items-center justify-between gap-2 text-xs font-semibold text-brand-deep">
          Tap to see your rescue picks
          <span className="rounded-full bg-brand px-2.5 py-1 text-[11px] font-bold text-ink">
            Open
          </span>
        </span>
      </button>
      <p className="mt-2 text-center text-[11px] text-muted">
        On a student&apos;s phone this arrives as a push notification.
      </p>

      <MealRiskCard prediction={prediction} dish={rescue.dish} />
    </div>
  );
}

function CalmState({ prediction }: { prediction: SkipPrediction }) {
  const { state, currentSlot, navigate } = useRescue();
  if (!state) return null;
  const dish = state.menu[state.clock.day][currentSlot];
  const pct = pctOf(prediction.probability);
  const quotaBlocked =
    prediction.probability >= NUDGE_THRESHOLD &&
    state.nudgesThisWeek >= MAX_NUDGES_PER_WEEK;

  return (
    <div className="animate-rise">
      <p className="text-xs font-medium text-muted">{formatClock(state.clock)}</p>
      <h1 className="mt-1 font-display text-[28px] font-semibold leading-[1.05] tracking-tight text-ink">
        {quotaBlocked ? "No nudge tonight. Weekly limit reached." : "The mess is safe tonight."}
      </h1>
      <p className="mt-2 text-sm leading-relaxed text-muted">
        {quotaBlocked
          ? `Skip risk is ${pct}%, but ${MAX_NUDGES_PER_WEEK} nudges are already used this week. The agent stays quiet so nudges don't turn into noise.`
          : `Skip risk is ${pct}%, below the ${pctOf(NUDGE_THRESHOLD)}% nudge line. No nudge, no picks staged.`}
      </p>

      <MealRiskCard prediction={prediction} dish={dish} />

      <div className="mt-4 rounded-2xl bg-paper p-4">
        <p className="flex items-center gap-2 text-[13px] font-semibold text-ink">
          <ShieldIcon className="h-4 w-4 text-brand-deep" />
          How nudging works
        </p>
        <ul className="mt-2 space-y-1.5 text-xs leading-relaxed text-muted">
          <li>Only when predicted skip risk is {pctOf(NUDGE_THRESHOLD)}% or higher.</li>
          <li>At most {MAX_NUDGES_PER_WEEK} per student per week, once per meal.</li>
          <li>Every pick&apos;s payable total fits the per-meal cap and what&apos;s left of the monthly budget.</li>
        </ul>
      </div>

      <p className="mt-3 text-xs leading-relaxed text-muted">
        Rate this dish in{" "}
        <button
          type="button"
          onClick={() => navigate("week")}
          className="focus-ring rounded font-semibold text-brand-deep underline underline-offset-2 hover:text-ink"
        >
          This week
        </button>{" "}
        to watch the risk react.
      </p>
    </div>
  );
}

function NoPicksCard({ rescue }: { rescue: RescueResult }) {
  const { state, startOnboarding, navigate } = useRescue();
  if (!state) return null;
  return (
    <div className="animate-rise">
      <p className="text-xs font-medium text-muted">{formatClock(state.clock)}</p>
      <h1 className="mt-1 font-display text-[28px] font-semibold leading-[1.05] tracking-tight text-ink">
        Nothing fits this budget.
      </h1>
      <p className="mt-2 text-sm leading-relaxed text-muted">{rescue.cardCopy}</p>

      <MealRiskCard prediction={rescue.prediction} dish={rescue.dish} />

      <div className="mt-4 grid gap-2">
        <Button
          label="Adjust budget or cap"
          variant="primary"
          width="100%"
          onClick={() => startOnboarding("edit")}
        />
        <Button
          label="Open This week"
          variant="ghost"
          width="100%"
          onClick={() => navigate("week")}
        />
      </div>

      <TracePanel entries={state.trace} />
    </div>
  );
}

function CheckingState() {
  const { state, currentSlot } = useRescue();
  return (
    <div className="animate-rise" role="status" aria-live="polite">
      <p className="text-xs font-medium text-muted">
        {state ? formatClock(state.clock) : messHeading(currentSlot)}
      </p>
      <h1 className="mt-1 font-display text-[28px] font-semibold leading-none tracking-tight text-ink">
        Checking {messPhrase(currentSlot)}…
      </h1>
      <p className="mt-2 text-sm leading-relaxed text-muted">
        Reading the menu, your budget and your ratings.
      </p>
      <div className="mt-4 space-y-2.5 rounded-2xl border border-line bg-card p-4">
        <div className="h-3 w-1/2 animate-pulse rounded-full bg-line" />
        <div className="h-8 w-1/3 animate-pulse rounded-xl bg-line" />
        <div className="h-2 w-full animate-pulse rounded-full bg-line" />
        <div className="h-3 w-2/3 animate-pulse rounded-full bg-line" />
      </div>
      <div className="mt-3 space-y-2.5 rounded-2xl border border-line bg-card p-4">
        <div className="h-3 w-2/5 animate-pulse rounded-full bg-line" />
        <div className="h-14 w-full animate-pulse rounded-xl bg-line" />
        <div className="h-14 w-full animate-pulse rounded-xl bg-line" />
      </div>
    </div>
  );
}

function ErrorState({ message }: { message: string }) {
  const { state, startOnboarding } = useRescue();
  return (
    <div className="animate-rise">
      <p className="text-xs font-medium text-muted">
        {state ? formatClock(state.clock) : "Tonight"}
      </p>
      <h1 className="mt-1 font-display text-[28px] font-semibold leading-[1.05] tracking-tight text-ink">
        The rescue agent hit a snag.
      </h1>
      <p className="mt-2 rounded-2xl border border-risk-high/25 bg-risk-high-soft px-4 py-3 text-sm leading-relaxed text-ink">
        {message}
      </p>
      <p className="mt-3 text-sm leading-relaxed text-muted">
        No nudge was sent. Check your setup and try again, or switch to a seeded student from
        the demo controls.
      </p>
      <div className="mt-4">
        <Button
          label="Edit setup"
          variant="secondary"
          width="100%"
          onClick={() => startOnboarding("edit")}
        />
      </div>
    </div>
  );
}

function FeedbackButton({
  active,
  label,
  hint,
  onClick,
}: {
  active: boolean;
  label: string;
  hint: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={`focus-ring rounded-xl border px-3 py-2.5 text-left transition ${
        active
          ? "border-ink bg-ink text-paper shadow-[0_10px_20px_-14px_rgba(31,26,23,0.7)]"
          : "border-line bg-card text-ink hover:border-line-strong"
      }`}
    >
      <span className="flex items-center justify-between gap-2">
        <span className="text-[13px] font-semibold">{label}</span>
        {active ? <CheckIcon className="h-3.5 w-3.5" strokeWidth={2.4} /> : null}
      </span>
      <span className={`mt-0.5 block text-[11px] ${active ? "text-paper/70" : "text-muted"}`}>
        {hint}
      </span>
    </button>
  );
}

function PickCard({
  pick,
  index,
  selected,
  busy,
  disabled,
  onChoose,
}: {
  pick: RescuePick;
  index: number;
  selected: boolean;
  busy: boolean;
  disabled: boolean;
  onChoose: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onChoose}
      disabled={disabled}
      aria-pressed={selected}
      className={`focus-ring block w-full rounded-2xl border p-3.5 text-left transition ${
        selected
          ? "border-brand bg-card shadow-[0_16px_32px_-24px_rgba(252,128,25,0.8)] ring-1 ring-brand"
          : "border-line bg-card hover:border-line-strong"
      } ${disabled && !busy ? "opacity-70" : ""}`}
    >
      <span className="flex items-center justify-between gap-2">
        <span
          className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
            selected ? "bg-brand text-ink" : "bg-paper text-muted"
          }`}
        >
          {index === 0 ? "Top pick" : `Pick ${index + 1}`}
        </span>
        {busy ? (
          <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-brand-deep">
            <span className="h-3 w-3 animate-spin rounded-full border-2 border-brand border-t-transparent" />
            Updating cart…
          </span>
        ) : selected ? (
          <span className="inline-flex items-center gap-1 text-[11px] font-bold text-brand-deep">
            <CheckIcon className="h-3.5 w-3.5" strokeWidth={2.4} />
            Chosen
          </span>
        ) : (
          <span className="text-[11px] font-semibold text-muted">Choose instead</span>
        )}
      </span>

      <span className="mt-2.5 flex items-start gap-2">
        <VegMark isVeg={pick.item.isVeg} className="mt-1" />
        <span className="min-w-0 flex-1">
          <span className="block text-[15px] font-semibold leading-snug text-ink">
            {pick.item.name}
          </span>
          <span className="mt-0.5 block text-xs text-muted">
            {pick.item.restaurantName} · ★ {pick.item.rating.toFixed(1)} · {pick.item.etaMin} min
          </span>
        </span>
        <span className="shrink-0 text-right">
          <span className="block font-display text-[19px] font-semibold leading-none text-ink">
            {formatRupees(pick.payable)}
          </span>
          <span className="mt-1 block text-[9.5px] font-medium leading-none text-muted">
            to pay · {formatRupees(pick.item.price)} item
          </span>
        </span>
      </span>

      <span className="mt-2 flex flex-wrap gap-1.5">
        {pick.coupon ? (
          <span className="inline-flex items-center gap-1 rounded-full bg-brand-soft px-2 py-0.5 text-[11px] font-semibold text-brand-deep">
            {pick.coupon.code} · save {formatRupees(pick.savings)}
          </span>
        ) : null}
        {pick.item.proteinG != null ? (
          <span className="inline-flex items-center gap-1 rounded-full bg-paper px-2 py-0.5 text-[11px] text-muted">
            <span className="font-bold text-ink">{pick.item.proteinG} g</span> protein
            <span className="text-faint">· mock only</span>
          </span>
        ) : null}
        <span className="inline-flex items-center gap-1 rounded-full bg-paper px-2 py-0.5 text-[11px] text-muted">
          <span className="font-bold text-ink">{pick.item.etaMin} min</span> ETA
          <span className="text-faint">· mock only</span>
        </span>
      </span>

      <span className="mt-2 block text-[13px] leading-snug text-ink/80">{pick.reason}</span>
    </button>
  );
}

function NudgeCard({ rescue }: { rescue: RescueResult }) {
  const {
    state,
    livePrediction,
    currentMealKey,
    swapBusyIndex,
    choosePick,
    addToCart,
    submitFeedback,
    navigate,
  } = useRescue();
  if (!state || !livePrediction) return null;

  const orderPlaced = Boolean(state.order && state.order.mealKey === rescue.mealKey);
  const dish = rescue.dish;
  const live = livePrediction;
  const pct = pctOf(live.probability);
  const sentPct = pctOf(rescue.prediction.probability);
  const changed = pct !== sentPct;
  const feedback = state.feedback[currentMealKey] ?? null;
  const cart = rescue.cart;
  const coupon = cart?.coupon ?? rescue.coupon;
  const savings = cart?.pricing.savings ?? 0;
  const cap = effectiveMealCap(state.profile, state.spentThisMonth);
  const pickCount = rescue.picks.length;

  let feedbackNote = `Nudge sent at ${sentPct}%. The nudge line is ${pctOf(NUDGE_THRESHOLD)}%.`;
  if (feedback === "ate") {
    feedbackNote =
      live.risk === "high"
        ? `You said the mess was fine. Risk is still ${pct}%.`
        : `You said the mess was fine. Risk dropped to ${pct}%, under the nudge line.`;
  } else if (feedback === "skip") {
    feedbackNote = `You said not tonight. Risk moved to ${pct}% and this meal is logged as skipped.`;
  }

  return (
    <div className="animate-rise">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="text-xs font-medium text-muted">{messHeading(rescue.slot)}</p>
          <h1 className="mt-0.5 flex items-center gap-2 font-display text-[24px] font-semibold leading-tight tracking-tight text-ink">
            <VegMark isVeg={dish.isVeg} />
            <span>{dish.name}</span>
          </h1>
        </div>
        <RiskPill risk={live.risk} />
      </div>

      <div className="mt-3 rounded-2xl border border-line bg-card p-4">
        <div className="flex items-end justify-between gap-3">
          <div>
            <p className="text-xs text-muted">Skip risk right now</p>
            <p
              className={`mt-1 font-display text-[34px] font-semibold leading-none tracking-tight ${RISK_STYLE[live.risk].text}`}
            >
              {pct}%
            </p>
          </div>
          <p className="max-w-[180px] text-right text-[11px] leading-snug text-muted">
            {feedbackNote}
          </p>
        </div>
        <div className="mt-3">
          <RiskMeter probability={live.probability} risk={live.risk} />
        </div>
        <ul className="mt-3 flex flex-wrap gap-1.5">
          {live.reasons.map((reason, index) => (
            <li
              key={`${reason}-${index}`}
              className="rounded-full bg-paper px-2 py-1 text-[11px] font-medium text-ink/75"
            >
              {reason}
            </li>
          ))}
        </ul>
        {changed ? (
          <p className="mt-2 text-[11px] text-muted">
            Recomputed after your feedback. The picks below were staged when the nudge went
            out.
          </p>
        ) : null}
      </div>

      <div className="mt-3.5 rounded-2xl bg-brand-soft/70 p-3.5">
        <p className="text-[13px] font-semibold text-ink">Are you eating at the mess?</p>
        <p className="mt-0.5 text-xs leading-snug text-muted">
          Your answer updates the skip model for this dish straight away.
        </p>
        <div className="mt-2.5 grid grid-cols-2 gap-2">
          <FeedbackButton
            active={feedback === "ate"}
            label="Mess was fine"
            hint="Logs that you ate it"
            onClick={() => submitFeedback(currentMealKey, dish.id, rescue.slot, "ate")}
          />
          <FeedbackButton
            active={feedback === "skip"}
            label="Not tonight"
            hint="Logs a skip"
            onClick={() => submitFeedback(currentMealKey, dish.id, rescue.slot, "skip")}
          />
        </div>
      </div>

      <div className="mt-4 flex items-start gap-2.5">
        <BrandMark className="h-8 w-8 rounded-[9px]" />
        <div className="min-w-0 flex-1 rounded-2xl rounded-tl-md border border-line bg-card px-3.5 py-3">
          <p className="text-sm leading-relaxed text-ink">{rescue.cardCopy}</p>
          <p className="mt-1.5 text-[11px] leading-snug text-muted">
            Copy: {rescue.aiLabel} · {rescue.clockLabel}
          </p>
        </div>
      </div>

      <div className="mt-5">
        <h2 className="font-display text-lg font-semibold tracking-tight text-ink">
          {pickCount} {pickCount === 1 ? "pick" : "picks"} under {formatRupees(cap)} to pay
        </h2>
        <p className="mt-0.5 text-xs leading-relaxed text-muted">
          Best first. The bold total is what you pay after coupon, delivery/platform fee and
          5% tax. Each fits your per-meal cap and what&apos;s left of your monthly budget.
        </p>
        <MockOnlyNote>
          Protein grams, ETA limits and filtered searches are mock-only; the real Swiggy menu
          API doesn&apos;t expose them. The delivery/platform fee is an editable assumption.
        </MockOnlyNote>

        <div className="mt-3 space-y-2.5">
          {rescue.picks.map((pick, index) => (
            <PickCard
              key={pick.item.id}
              pick={pick}
              index={index}
              selected={state.chosenPickIndex === index}
              busy={swapBusyIndex === index}
              disabled={swapBusyIndex !== null || orderPlaced}
              onChoose={() => {
                void choosePick(index);
              }}
            />
          ))}
        </div>
      </div>

      <div className="mt-4 grid grid-cols-2 gap-2">
        <div className="rounded-2xl border border-line bg-card p-3">
          <p className="flex items-center gap-1.5 text-[11px] font-medium text-muted">
            <TicketIcon className="h-3.5 w-3.5 text-brand-deep" />
            Coupon
          </p>
          {coupon && cart ? (
            <>
              <p className="mt-1 font-display text-[17px] font-semibold leading-none tracking-tight text-ink">
                {coupon.code}
              </p>
              <p className="mt-1.5 text-[11px] font-semibold text-risk-low">
                You save {formatRupees(savings)}
              </p>
            </>
          ) : (
            <>
              <p className="mt-1 font-display text-[17px] font-semibold leading-none tracking-tight text-ink">
                None yet
              </p>
              <p className="mt-1.5 text-[11px] text-muted">No eligible code on this cart</p>
            </>
          )}
        </div>
        <div className="rounded-2xl border border-line bg-card p-3">
          <p className="text-[11px] font-medium text-muted">Budget left after this</p>
          <p className="mt-1 font-display text-[19px] font-semibold leading-none tracking-tight text-ink">
            {formatRupees(rescue.budgetLeftAfter)}
          </p>
          <p className="mt-1.5 text-[11px] leading-snug text-muted">
            {formatRupees(rescue.budgetLeftBefore)} before, minus {formatRupees(cart?.pricing.toPay ?? 0)}{" "}
            to pay · {formatRupees(state.profile.monthlyBudget)} monthly
          </p>
        </div>
      </div>

      <div className="mt-4">
        <Button
          label={
            orderPlaced
              ? "View simulated order"
              : `${state.cartAdded ? "Go to cart" : "Add to cart"} · ${formatRupees(cart?.pricing.toPay ?? 0)}`
          }
          variant="primary"
          size="lg"
          width="100%"
          isDisabled={orderPlaced ? false : !cart || swapBusyIndex !== null}
          onClick={orderPlaced ? () => navigate("cart") : addToCart}
        />
        <p className="mt-2 text-center text-[11px] leading-relaxed text-muted">
          {orderPlaced
            ? "This order was simulated locally. No real Swiggy order was placed."
            : "You'll see the full bill before anything else happens. No order is placed automatically."}
        </p>
      </div>

      <TracePanel entries={state.trace} />
    </div>
  );
}

export function TonightScreen() {
  const { state, livePrediction, agentRunning, currentMealKey } = useRescue();
  if (!state || !livePrediction) return null;

  const rescue =
    state.rescue && state.rescue.mealKey === currentMealKey ? state.rescue : null;
  const hasPicks = Boolean(rescue && rescue.picks.length > 0);
  const showPush = Boolean(hasPicks && rescue && !state.nudgeOpened);
  const showCard = Boolean(hasPicks && rescue && state.nudgeOpened);
  const showNoPicks = Boolean(rescue && !hasPicks && !agentRunning);

  let body: React.ReactNode;
  if (showPush && rescue) {
    body = <PushPreview rescue={rescue} />;
  } else if (showCard && rescue) {
    body = <NudgeCard rescue={rescue} />;
  } else if (showNoPicks && rescue) {
    body = <NoPicksCard rescue={rescue} />;
  } else if (agentRunning) {
    body = <CheckingState />;
  } else if (state.agentError) {
    body = <ErrorState message={state.agentError} />;
  } else {
    body = <CalmState prediction={livePrediction} />;
  }

  return (
    <div className="min-h-full">
      <AppHeader />
      <div className="px-5 pb-5 pt-5">{body}</div>
      <MobileFooter />
    </div>
  );
}
