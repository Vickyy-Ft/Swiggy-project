"use client";

import { Slider } from "@astryxdesign/core/Slider";
import type { BatchingInputs, BatchingModel } from "@/lib/dashboard/model";
import {
  AssumptionBadge,
  Card,
  MiniBar,
  Tag,
  formatInt,
  formatRupees,
} from "@/components/swiggy/ui";
import { TruckIcon } from "@/components/swiggy/icons";

export function BatchingCard({
  model,
  onChange,
}: {
  model: BatchingModel;
  onChange: (patch: Partial<BatchingInputs>) => void;
}) {
  const hasOrders = model.ordersPerWeek > 0;
  const tripsRatio =
    model.tripsWithoutBatching > 0
      ? (model.tripsWithBatching / model.tripsWithoutBatching) * 100
      : 0;

  return (
    <Card
      id="batching"
      eyebrow="04 · Cost-to-serve lever"
      title="Batch nearby rescue orders"
      description="A what-if for the delivery leg: group orders from the same kitchen and time window into one trip. Base volume is the funnel's modelled nudge-driven orders per week."
      tags={
        <>
          <AssumptionBadge label="What-if" />
          <Tag tone="sample">Costs · assumptions</Tag>
        </>
      }
    >
      <div className="grid gap-6 xl:grid-cols-[minmax(0,0.92fr)_minmax(0,1.08fr)]">
        <div>
          <div className="flex items-center gap-2">
            <h3 className="text-[10px] font-bold uppercase tracking-[0.12em] text-muted">
              Lever settings
            </h3>
            <AssumptionBadge />
          </div>
          <div className="mt-3 space-y-3.5">
            <div className="rounded-2xl border border-line bg-paper/50 p-3">
              <Slider
                label="Share of orders batched"
                description="Assumption · nudge-driven orders grouped into shared trips"
                value={model.inputs.batchingShare}
                min={0}
                max={100}
                step={5}
                onChange={(value: number) => onChange({ batchingShare: value })}
                formatValue={(value) => `${value}%`}
                valueDisplay="text"
                width="100%"
              />
            </div>
            <div className="rounded-2xl border border-line bg-paper/50 p-3">
              <Slider
                label="Orders per batched trip"
                description="Assumption · orders dropped on one route"
                value={model.inputs.ordersPerBatch}
                min={2}
                max={4}
                step={1}
                onChange={(value: number) => onChange({ ordersPerBatch: value })}
                formatValue={(value) => `${value} orders`}
                valueDisplay="text"
                width="100%"
              />
            </div>
          </div>
          <div className="mt-3 rounded-xl border border-line bg-card px-3 py-2 text-[10px] leading-relaxed text-muted">
            <span className="font-semibold text-ink">Cost assumptions:</span>{" "}
            {formatRupees(model.inputs.tripCost)} per delivery trip, plus{" "}
            {formatRupees(model.inputs.extraStopCost)} for every extra stop in a batched trip. Base
            volume: <span className="font-semibold tabular-nums text-ink">{formatInt(model.ordersPerWeek)}</span>{" "}
            nudge-driven orders/week from the funnel above (before the incrementality discount).
          </div>
        </div>

        <div className="min-w-0">
          <div className="grid gap-2.5 sm:grid-cols-3">
            <div className="rounded-2xl border border-line bg-paper/60 p-3">
              <p className="text-[9px] font-bold uppercase tracking-[0.08em] text-muted">
                Delivery trips / wk
              </p>
              <p className="mt-1.5 font-display text-[23px] font-semibold leading-none tabular-nums tracking-tight text-ink">
                {formatInt(model.tripsWithBatching)}
              </p>
              <p className="mt-1.5 text-[10px] leading-snug text-muted">
                vs {formatInt(model.tripsWithoutBatching)} solo ·{" "}
                <span className="font-semibold text-risk-low">
                  {formatInt(model.tripsSaved)} fewer
                </span>
              </p>
            </div>
            <div className="rounded-2xl border border-line bg-paper/60 p-3">
              <p className="text-[9px] font-bold uppercase tracking-[0.08em] text-muted">
                Cost per order
              </p>
              <p className="mt-1.5 font-display text-[23px] font-semibold leading-none tabular-nums tracking-tight text-ink">
                {model.costPerOrderWith !== null ? formatRupees(model.costPerOrderWith) : "—"}
              </p>
              <p className="mt-1.5 text-[10px] leading-snug text-muted">
                vs{" "}
                {model.costPerOrderWithout !== null
                  ? formatRupees(model.costPerOrderWithout)
                  : "—"}{" "}
                all-solo
              </p>
            </div>
            <div className="rounded-2xl border border-brand/30 bg-brand-soft p-3">
              <p className="text-[9px] font-bold uppercase tracking-[0.08em] text-brand-deep">
                Weekly delivery saving
              </p>
              <p className="mt-1.5 font-display text-[23px] font-semibold leading-none tabular-nums tracking-tight text-ink">
                {formatRupees(model.weeklySavings)}
              </p>
              <p className="mt-1.5 text-[10px] leading-snug text-muted">
                {model.savingsPercent !== null
                  ? `${Math.round(model.savingsPercent)}% lower cost-to-serve`
                  : "No orders in scope"}
              </p>
            </div>
          </div>

          <div className="mt-3 rounded-2xl border border-line bg-paper/60 p-3.5 sm:p-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <TruckIcon className="h-4 w-4 text-brand-deep" />
                <h3 className="text-[11px] font-bold uppercase tracking-[0.1em] text-ink">
                  Trips &amp; delivery cost per week
                </h3>
              </div>
              <span className="text-[9.5px] font-medium text-muted">Modelled · what-if</span>
            </div>

            <div className="mt-3.5 space-y-3">
              <div>
                <div className="flex items-baseline justify-between gap-2 text-[11px]">
                  <span className="font-semibold text-ink">All solo trips</span>
                  <span className="tabular-nums text-muted">
                    {formatInt(model.tripsWithoutBatching)} trips ·{" "}
                    <span className="font-semibold text-ink">
                      {formatRupees(model.costWithoutBatching)}
                    </span>
                  </span>
                </div>
                <MiniBar
                  percent={hasOrders ? 100 : 0}
                  label="All solo trips: baseline cost"
                  tone="muted"
                  className="mt-1.5"
                />
              </div>
              <div>
                <div className="flex items-baseline justify-between gap-2 text-[11px]">
                  <span className="font-semibold text-ink">With batching</span>
                  <span className="tabular-nums text-muted">
                    {formatInt(model.tripsWithBatching)} trips ·{" "}
                    <span className="font-semibold text-ink">
                      {formatRupees(model.costWithBatching)}
                    </span>
                  </span>
                </div>
                <MiniBar
                  percent={hasOrders ? tripsRatio : 0}
                  label="With batching: modelled trips and cost"
                  tone="brand"
                  className="mt-1.5"
                />
              </div>
            </div>

            <p className="mt-3 border-t border-line pt-2.5 text-[10px] leading-relaxed text-muted">
              {hasOrders ? (
                <>
                  {formatInt(model.batchedOrders)} of {formatInt(model.ordersPerWeek)} weekly orders
                  are batched into {formatInt(model.batches)} shared trips of up to{" "}
                  {model.inputs.ordersPerBatch}; {formatInt(model.soloOrders)} still go solo.{" "}
                </>
              ) : null}
              This is a planning what-if with invented trip costs — not Swiggy cost-to-serve data.
            </p>
          </div>
        </div>
      </div>
    </Card>
  );
}
