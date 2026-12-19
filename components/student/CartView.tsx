"use client";

import { useEffect, useState } from "react";
import { Button } from "@astryxdesign/core/Button";
import {
  TRACKING_STAGES,
  type Cart,
  type SimulatedOrder,
  type TrackingStage,
} from "@/lib/types";
import { formatRupees } from "@/lib/format";
import { useRescue } from "@/lib/state/store";
import { AppHeader } from "@/components/student/PhoneChrome";
import {
  BagIcon,
  CheckIcon,
  ClockIcon,
  ShieldIcon,
  TicketIcon,
} from "@/components/student/icons";
import { MobileFooter, VegMark } from "@/components/student/ui";
import { TracePanel } from "@/components/student/TracePanel";

const STAGE_COPY: Record<TrackingStage, { title: string; hint: string }> = {
  Placed: { title: "Order placed", hint: "The local simulator created this order." },
  Preparing: { title: "Preparing", hint: "The kitchen is cooking your order." },
  "Out for delivery": { title: "Out for delivery", hint: "A simulated campus rider is on the way." },
  Delivered: { title: "Delivered", hint: "Handed over at the hostel gate." },
};

function EmptyCart() {
  const { navigate } = useRescue();
  return (
    <div className="animate-rise">
      <h1 className="font-display text-[28px] font-semibold leading-none tracking-tight text-ink">
        Your cart is empty
      </h1>
      <p className="mt-2 text-sm leading-relaxed text-muted">
        Add a rescue pick from tonight&apos;s nudge and it shows up here for review.
      </p>
      <div className="mt-5 rounded-2xl border border-dashed border-line-strong bg-card/70 p-6 text-center">
        <span className="mx-auto grid h-12 w-12 place-items-center rounded-2xl bg-brand-soft text-brand-deep">
          <BagIcon className="h-6 w-6" />
        </span>
        <p className="mt-3 text-sm font-semibold text-ink">Nothing staged yet</p>
        <p className="mx-auto mt-1 max-w-[28ch] text-xs leading-relaxed text-muted">
          The agent only stages a cart after skip risk crosses 60% and you add a pick.
        </p>
        <Button
          className="mt-4"
          label="See tonight's picks"
          variant="secondary"
          onClick={() => navigate("tonight")}
        />
      </div>
      <div className="mt-4 flex items-start gap-2.5 rounded-2xl bg-paper p-4 text-xs leading-relaxed text-muted">
        <ShieldIcon className="mt-0.5 h-4 w-4 shrink-0 text-brand-deep" />
        <span>
          Nothing in this prototype places a real order. The adapter has no order or payment
          tool at all.
        </span>
      </div>
    </div>
  );
}

function CartReview({ cart }: { cart: Cart }) {
  const { state, navigate, placeOrder } = useRescue();
  const [placing, setPlacing] = useState(false);
  if (!state) return null;

  const pricing = cart.pricing;
  const monthlyLeftBefore = Math.max(0, state.profile.monthlyBudget - state.spentThisMonth);
  const monthlyLeftAfter = Math.max(0, monthlyLeftBefore - pricing.toPay);
  const coupon = cart.coupon;

  const handlePlace = async () => {
    if (placing) return;
    setPlacing(true);
    try {
      await placeOrder();
    } finally {
      setPlacing(false);
    }
  };

  return (
    <div className="animate-rise">
      <div className="flex items-center justify-between gap-2">
        <h1 className="font-display text-[28px] font-semibold leading-none tracking-tight text-ink">
          Review cart
        </h1>
        <span className="shrink-0 rounded-full bg-brand-soft px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.07em] text-brand-deep">
          Simulated checkout
        </span>
      </div>
      <p className="mt-2 text-sm leading-relaxed text-muted">
        The real flow stops here. Check the bill (fee and tax are labelled assumptions),
        then run the local simulation to see tracking.
      </p>

      <div className="mt-4 rounded-2xl border border-line bg-card p-4">
        <div className="flex items-start justify-between gap-2">
          <div>
            <p className="text-[15px] font-semibold leading-snug text-ink">
              {cart.restaurantName}
            </p>
            <p className="mt-0.5 text-xs text-muted">
              {cart.etaMin} min ETA* · mock restaurant near campus
            </p>
          </div>
          <span className="shrink-0 rounded-full bg-paper px-2 py-0.5 text-[10px] font-semibold text-muted">
            One kitchen
          </span>
        </div>

        <ul className="mt-3 space-y-3 border-t border-line pt-3">
          {cart.items.map((line) => (
            <li key={line.menuItemId} className="flex items-start justify-between gap-3">
              <div className="flex min-w-0 items-start gap-2">
                <VegMark isVeg={line.isVeg} className="mt-1" />
                <div className="min-w-0">
                  <p className="text-sm font-medium leading-snug text-ink">{line.name}</p>
                  <p className="mt-0.5 text-xs text-muted">
                    Qty {line.quantity}
                    {line.proteinG != null ? ` · ${line.proteinG} g protein (mock only)` : ""}
                  </p>
                </div>
              </div>
              <p className="shrink-0 text-sm font-semibold tabular-nums text-ink">
                {formatRupees(line.price * line.quantity)}
              </p>
            </li>
          ))}
        </ul>
      </div>

      {coupon ? (
        <div className="mt-3 flex items-start gap-2.5 rounded-2xl border border-brand/25 bg-brand-soft/60 px-3.5 py-3">
          <TicketIcon className="mt-0.5 h-4 w-4 shrink-0 text-brand-deep" />
          <div className="min-w-0 flex-1">
            <p className="text-[13px] font-semibold leading-snug text-ink">
              {coupon.code} applied{" "}
              <span className="font-normal text-muted">· {coupon.title}</span>
            </p>
            <p className="mt-0.5 text-[11px] leading-snug text-muted">
              {coupon.description} Mock coupon from the simulated adapter.
            </p>
          </div>
          <p className="shrink-0 text-[13px] font-bold text-brand-deep">
            {pricing.discount > 0
              ? `−${formatRupees(pricing.discount)}`
              : pricing.deliveryFee === 0
                ? "Free delivery"
                : "Applied"}
          </p>
        </div>
      ) : null}

      <dl className="mt-3 space-y-2 rounded-2xl border border-line bg-card p-4 text-sm">
        <div className="flex justify-between gap-3">
          <dt className="text-muted">Item subtotal</dt>
          <dd className="font-medium tabular-nums text-ink">
            {formatRupees(pricing.itemSubtotal)}
          </dd>
        </div>
        {pricing.discount > 0 ? (
          <div className="flex justify-between gap-3 text-risk-low">
            <dt>Coupon discount</dt>
            <dd className="font-semibold tabular-nums">−{formatRupees(pricing.discount)}</dd>
          </div>
        ) : null}
        <div className="flex justify-between gap-3">
          <dt className="text-muted">
            Delivery &amp; platform fee{" "}
            <span className="text-[10.5px] text-faint">(assumption)</span>
          </dt>
          <dd className="font-medium tabular-nums text-ink">
            {pricing.deliveryFee === 0 ? (
              <span className="font-semibold text-risk-low">
                Free{" "}
                <span className="font-normal text-faint line-through">
                  {formatRupees(state.profile.assumedFees)}
                </span>
              </span>
            ) : (
              formatRupees(pricing.deliveryFee)
            )}
          </dd>
        </div>
        <div className="flex justify-between gap-3">
          <dt className="text-muted">
            Taxes (5%) <span className="text-[10.5px] text-faint">(assumption)</span>
          </dt>
          <dd className="font-medium tabular-nums text-ink">{formatRupees(pricing.taxes)}</dd>
        </div>
        <div className="flex items-baseline justify-between gap-3 border-t border-dashed border-line-strong pt-2.5">
          <dt className="font-display text-lg font-semibold tracking-tight text-ink">To pay</dt>
          <dd className="font-display text-2xl font-semibold tabular-nums tracking-tight text-ink">
            {formatRupees(pricing.toPay)}
          </dd>
        </div>
        {pricing.savings > 0 ? (
          <p className="text-right text-[11px] font-semibold text-risk-low">
            You save {formatRupees(pricing.savings)} on this order
          </p>
        ) : null}
      </dl>

      <div className="mt-3 rounded-2xl bg-paper p-4">
        <div className="flex items-center justify-between gap-2">
          <p className="text-[13px] font-semibold text-ink">Monthly Swiggy budget</p>
          <p className="text-[11px] font-medium tabular-nums text-muted">
            {formatRupees(state.spentThisMonth)} of {formatRupees(state.profile.monthlyBudget)}{" "}
            spent
          </p>
        </div>
        <p className="mt-1.5 text-xs text-muted">
          Left after this order:{" "}
          <span className="font-semibold tabular-nums text-ink">
            {formatRupees(monthlyLeftAfter)}
          </span>{" "}
          <span className="text-faint">(was {formatRupees(monthlyLeftBefore)})</span>
        </p>
        <p className="mt-1 text-[11px] leading-snug text-muted">
          Sample budget, charged at the payable total. Only a simulated order changes this number.
        </p>
      </div>

      <div className="mt-4">
        <Button
          label={placing ? "Placing simulated order…" : "Place order (simulated)"}
          variant="primary"
          size="lg"
          width="100%"
          isLoading={placing}
          onClick={() => {
            void handlePlace();
          }}
        />
        <p className="mt-2 flex items-start justify-center gap-1.5 text-[11px] leading-relaxed text-muted">
          <ShieldIcon className="mt-[1px] h-3.5 w-3.5 shrink-0 text-brand-deep" />
          <span>
            Simulated only. No real Swiggy order is placed and no payment is taken.
          </span>
        </p>
        <button
          type="button"
          onClick={() => navigate("tonight")}
          className="focus-ring mt-2 w-full rounded-xl py-2 text-center text-xs font-semibold text-muted transition hover:text-ink"
        >
          Back to tonight&apos;s picks
        </button>
      </div>

      <p className="mt-1 text-[11px] leading-snug text-muted">
        *ETA is a mock-only field; real Swiggy menu results don&apos;t include it.
      </p>

      <TracePanel entries={state.trace} />
    </div>
  );
}

function TrackingTimeline({ order, step }: { order: SimulatedOrder; step: number }) {
  return (
    <section
      aria-labelledby="tracking-heading"
      className="mt-4 rounded-2xl border border-line bg-card p-4"
    >
      <div className="flex items-center justify-between gap-2">
        <h2
          id="tracking-heading"
          className="flex items-center gap-2 font-display text-lg font-semibold tracking-tight text-ink"
        >
          <ClockIcon className="h-4 w-4 text-brand-deep" />
          Tracking
        </h2>
        <span className="rounded-full bg-paper px-2.5 py-1 text-[10.5px] font-semibold text-muted">
          Step {Math.min(step + 1, 4)} of 4 · simulated
        </span>
      </div>

      <ol className="mt-3" aria-live="polite">
        {TRACKING_STAGES.map((stage, index) => {
          const isDelivered = index === 3 && step === 3;
          const isComplete = index < step || isDelivered;
          const isCurrent = index === step && !isDelivered;
          const copy = STAGE_COPY[stage];
          const isLast = index === TRACKING_STAGES.length - 1;
          return (
            <li key={stage} className="flex gap-3">
              <div className="flex flex-col items-center">
                <span
                  className={`mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-full border transition-colors ${
                    isComplete
                      ? "border-brand bg-brand text-ink"
                      : isCurrent
                        ? "animate-pulse-ring border-brand bg-card"
                        : "border-line-strong bg-card"
                  }`}
                >
                  {isComplete ? (
                    <CheckIcon className="h-3.5 w-3.5" strokeWidth={2.6} />
                  ) : isCurrent ? (
                    <span className="h-2 w-2 rounded-full bg-brand" />
                  ) : (
                    <span className="h-1.5 w-1.5 rounded-full bg-line-strong" />
                  )}
                </span>
                {!isLast ? (
                  <span
                    className={`my-1 w-[2px] flex-1 rounded-full transition-colors ${
                      index < step ? "bg-brand" : "bg-line"
                    }`}
                  />
                ) : null}
              </div>
              <div className={`min-w-0 flex-1 ${isLast ? "pb-0" : "pb-4"}`}>
                <p
                  className={`flex items-center gap-2 text-[14px] font-semibold leading-snug ${
                    isComplete || isCurrent ? "text-ink" : "text-faint"
                  }`}
                >
                  {copy.title}
                  {isCurrent ? (
                    <span className="rounded-full bg-brand-soft px-2 py-0.5 text-[10px] font-bold text-brand-deep">
                      Now
                    </span>
                  ) : null}
                </p>
                <p
                  className={`mt-0.5 text-xs leading-snug ${
                    isComplete || isCurrent ? "text-muted" : "text-faint"
                  }`}
                >
                  {copy.hint}
                </p>
              </div>
            </li>
          );
        })}
      </ol>

      {step >= 3 ? (
        <p className="mt-2 rounded-xl bg-brand-soft px-3 py-2.5 text-xs leading-relaxed text-brand-deep">
          Delivered (simulated). {formatRupees(order.total)} was added to this month&apos;s
          sample spend.
        </p>
      ) : (
        <p className="mt-2 text-[11px] leading-relaxed text-muted">
          Tracking advances every couple of seconds through the mock adapter&apos;s{" "}
          <code className="font-mono">track_food_order</code> and{" "}
          <code className="font-mono">get_food_delivery_status</code> calls.
        </p>
      )}
    </section>
  );
}

function OrderConfirmation({
  order,
  step,
}: {
  order: SimulatedOrder;
  step: number;
}) {
  const { state, navigate } = useRescue();
  if (!state) return null;

  return (
    <div className="animate-rise">
      <div className="rounded-[24px] bg-ink p-5 text-paper">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-brand px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.08em] text-ink">
          Simulated order
        </span>
        <div className="mt-3.5 flex items-start gap-3">
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-brand text-ink">
            <CheckIcon className="h-5 w-5" strokeWidth={2.4} />
          </span>
          <div>
            <h1 className="font-display text-[26px] font-semibold leading-[1.05] tracking-tight text-paper">
              Dinner sorted, on paper.
            </h1>
            <p className="mt-1.5 text-[13px] leading-relaxed text-paper/70">
              Order {order.orderId} was created by the local simulator, not by Swiggy. No
              payment was taken.
            </p>
          </div>
        </div>
      </div>

      <div className="mt-4 rounded-2xl border border-line bg-card p-4">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[15px] font-semibold text-ink">{order.restaurantName}</p>
            <p className="mt-0.5 text-xs leading-snug text-muted">
              {order.items.map((item) => `${item.name} × ${item.quantity}`).join(", ")}
            </p>
          </div>
          <p className="shrink-0 font-display text-xl font-semibold tracking-tight text-ink">
            {formatRupees(order.total)}
          </p>
        </div>
        <p className="mt-2 border-t border-line pt-2 text-xs text-muted">
          Placed {order.placedAtLabel} · ETA {order.etaMin} min · mock restaurant
        </p>
      </div>

      <TrackingTimeline order={order} step={step} />

      <div className="mt-4 grid gap-2">
        <Button
          label="Back to Tonight"
          variant="secondary"
          width="100%"
          onClick={() => navigate("tonight")}
        />
      </div>

      <TracePanel entries={state.trace} />
    </div>
  );
}

export function CartScreen() {
  const { state, advanceTracking } = useRescue();
  const orderId = state?.order?.orderId ?? null;
  const trackingStep = state?.trackingStep ?? 0;
  const screen = state?.screen;

  useEffect(() => {
    if (!orderId || trackingStep >= 3 || screen !== "cart") return;
    const delay = trackingStep === 0 ? 1300 : 1700;
    const timer = window.setTimeout(() => {
      void advanceTracking();
    }, delay);
    return () => window.clearTimeout(timer);
  }, [orderId, trackingStep, screen, advanceTracking]);

  if (!state) return null;
  const order = state.order;
  const cart = state.cartAdded ? state.cart : null;

  return (
    <div className="min-h-full">
      <AppHeader />
      <div className="px-5 pb-5 pt-5">
        {order ? (
          <OrderConfirmation order={order} step={state.trackingStep} />
        ) : cart ? (
          <CartReview cart={cart} />
        ) : (
          <EmptyCart />
        )}
      </div>
      <MobileFooter />
    </div>
  );
}
