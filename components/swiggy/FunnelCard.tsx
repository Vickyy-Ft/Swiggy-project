"use client";

import { Slider } from "@astryxdesign/core/Slider";
import type { ImpactInputs, ImpactModel } from "@/lib/dashboard/model";
import {
  AssumptionBadge,
  Card,
  DirectionalBadge,
  MiniBar,
  NPill,
  Tag,
  formatInt,
  formatLift,
  formatPercent,
  formatRupees,
} from "@/components/swiggy/ui";
import { LayersIcon } from "@/components/swiggy/icons";

function InputSlider({
  label,
  description,
  value,
  min,
  max,
  step,
  formatValue,
  onChange,
}: {
  label: string;
  description: string;
  value: number;
  min: number;
  max: number;
  step: number;
  formatValue: (value: number) => string;
  onChange: (value: number) => void;
}) {
  return (
    <Slider
      label={label}
      description={description}
      value={value}
      min={min}
      max={max}
      step={step}
      onChange={onChange}
      formatValue={formatValue}
      valueDisplay="text"
      width="100%"
    />
  );
}

export function FunnelCard({
  model,
  inputs,
  onChange,
}: {
  model: ImpactModel;
  inputs: ImpactInputs;
  onChange: (patch: Partial<ImpactInputs>) => void;
}) {
  const baseline = model.baseline;

  return (
    <Card
      id="funnel"
      eyebrow="03 · Nudge funnel & impact"
      title="From high-risk meal to order"
      description="Move the assumptions and watch the weekly funnel, baseline vs incremental orders, and modelled GMV change. Only the baseline share comes from the survey."
      tags={
        <>
          <Tag tone="sample">Rates · assumptions</Tag>
          <Tag>Baseline · survey</Tag>
        </>
      }
    >
      <div className="grid gap-6 xl:grid-cols-[minmax(0,0.92fr)_minmax(0,1.08fr)]">
        <div>
          <div className="flex items-center gap-2">
            <h3 className="text-[10px] font-bold uppercase tracking-[0.12em] text-muted">
              Model inputs
            </h3>
            <AssumptionBadge />
          </div>
          <div className="mt-3 space-y-3.5">
            <InputSlider
              label="Hostel students in scope"
              description="Assumption · one campus pilot"
              value={inputs.students}
              min={500}
              max={5000}
              step={100}
              formatValue={(value) => `${formatInt(value)} students`}
              onChange={(value) => onChange({ students: value })}
            />
            <InputSlider
              label="Meals predicted high-risk"
              description="Assumption · share of all mess meals"
              value={inputs.highRiskShare}
              min={10}
              max={60}
              step={1}
              formatValue={(value) => `${value}%`}
              onChange={(value) => onChange({ highRiskShare: value })}
            />
            <div className="rounded-2xl border border-line bg-paper/50 p-3">
              <div className="grid gap-3.5 sm:grid-cols-2">
                <InputSlider
                  label="Nudge coverage"
                  description="High-risk meals nudged"
                  value={inputs.nudgeCoverage}
                  min={20}
                  max={100}
                  step={5}
                  formatValue={(value) => `${value}%`}
                  onChange={(value) => onChange({ nudgeCoverage: value })}
                />
                <InputSlider
                  label="Nudge open rate"
                  description="Share of nudges opened"
                  value={inputs.openRate}
                  min={10}
                  max={100}
                  step={5}
                  formatValue={(value) => `${value}%`}
                  onChange={(value) => onChange({ openRate: value })}
                />
                <InputSlider
                  label="Reach cart review"
                  description="Opened nudges that stage a cart"
                  value={inputs.stageRate}
                  min={10}
                  max={100}
                  step={5}
                  formatValue={(value) => `${value}%`}
                  onChange={(value) => onChange({ stageRate: value })}
                />
                <InputSlider
                  label="Convert after review"
                  description="Staged carts that convert"
                  value={inputs.convertRate}
                  min={5}
                  max={80}
                  step={5}
                  formatValue={(value) => `${value}%`}
                  onChange={(value) => onChange({ convertRate: value })}
                />
              </div>
            </div>
            <div className="rounded-2xl border border-line bg-paper/50 p-3">
              <div className="grid gap-3.5 sm:grid-cols-2">
                <InputSlider
                  label="Incremental share"
                  description="Nudge orders that wouldn't have happened anyway"
                  value={inputs.incrementality}
                  min={10}
                  max={100}
                  step={5}
                  formatValue={(value) => `${value}%`}
                  onChange={(value) => onChange({ incrementality: value })}
                />
                <InputSlider
                  label="Average order value"
                  description="Assumption · whole rupees"
                  value={inputs.aov}
                  min={80}
                  max={350}
                  step={10}
                  formatValue={(value) => formatRupees(value)}
                  onChange={(value) => onChange({ aov: value })}
                />
              </div>
            </div>
          </div>
        </div>

        <div className="min-w-0">
          <div className="rounded-2xl border border-line bg-paper/60 p-3.5 sm:p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <LayersIcon className="h-4 w-4 text-brand-deep" />
                <h3 className="text-[11px] font-bold uppercase tracking-[0.1em] text-ink">
                  Weekly funnel
                </h3>
              </div>
              <span className="text-[9.5px] font-medium text-muted">
                Modelled counts · not measured
              </span>
            </div>
            <div className="mt-3.5 space-y-3">
              {model.stages.map((stage, index) => (
                <div key={stage.id}>
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="text-[11.5px] font-semibold text-ink">{stage.label}</span>
                    <span className="font-display text-[17px] font-semibold leading-none tabular-nums tracking-tight text-ink">
                      {formatInt(stage.count)}
                    </span>
                  </div>
                  <div className="mt-1.5 flex items-center gap-2">
                    <MiniBar
                      percent={stage.overallPercent}
                      label={`${stage.label}: ${formatInt(stage.count)} per week (${stage.overallPercent.toFixed(1)}% of high-risk meals)`}
                      tone="brand"
                      className="min-w-0 flex-1"
                    />
                    <span className="w-[86px] shrink-0 text-right text-[9.5px] font-medium tabular-nums text-muted">
                      {index === 0 ? "top of funnel" : `${stage.stepPercent}% of prev.`}
                    </span>
                  </div>
                </div>
              ))}
            </div>
            <p className="mt-3 border-t border-line pt-2.5 text-[10px] leading-relaxed text-muted">
              High-risk meals = students × 28 mess meals a week × high-risk share. Bars are relative
              to the top of the funnel. Each step applies its rate as an assumption.
            </p>
          </div>

          <div className="mt-3 grid gap-2.5 sm:grid-cols-3">
            <div className="rounded-2xl border border-line bg-card p-3">
              <p className="text-[9px] font-bold uppercase tracking-[0.08em] text-muted">
                Baseline orders
              </p>
              <p className="mt-1.5 font-display text-[25px] font-semibold leading-none tabular-nums tracking-tight text-ink">
                {baseline.ordersPerWeek !== null ? formatInt(baseline.ordersPerWeek) : "—"}
                <span className="ml-1 text-[10px] font-medium text-muted">/wk</span>
              </p>
              <div className="mt-2 flex flex-wrap items-center gap-1">
                <span className="text-[10px] font-medium text-muted">
                  survey baseline {formatPercent(baseline.sharePercent)}
                </span>
              </div>
              <div className="mt-1 flex flex-wrap items-center gap-1">
                <NPill n={baseline.n} />
                <DirectionalBadge n={baseline.n} />
              </div>
              <p className="mt-1.5 text-[9.5px] leading-snug text-muted">
                High-risk meals × survey Swiggy share ({baseline.swiggyCount} of {baseline.n}).
              </p>
            </div>

            <div className="rounded-2xl border border-brand/30 bg-brand-soft p-3">
              <p className="text-[9px] font-bold uppercase tracking-[0.08em] text-brand-deep">
                Incremental orders
              </p>
              <p className="mt-1.5 font-display text-[25px] font-semibold leading-none tabular-nums tracking-tight text-ink">
                +{formatInt(model.incrementalOrdersPerWeek)}
                <span className="ml-1 text-[10px] font-medium text-muted">/wk</span>
              </p>
              <div className="mt-2 flex flex-wrap items-center gap-1">
                <span className="text-[10px] font-semibold text-ink">
                  {formatLift(model.liftPercent)} vs baseline
                </span>
              </div>
              <div className="mt-1">
                <AssumptionBadge />
              </div>
              <p className="mt-1.5 text-[9.5px] leading-snug text-muted">
                Funnel conversions × {inputs.incrementality}% incremental share.
              </p>
            </div>

            <div className="rounded-2xl border border-line bg-card p-3">
              <p className="text-[9px] font-bold uppercase tracking-[0.08em] text-muted">
                Incremental GMV
              </p>
              <p className="mt-1.5 font-display text-[25px] font-semibold leading-none tabular-nums tracking-tight text-ink">
                {formatRupees(model.incrementalGmvWeekly)}
                <span className="ml-1 text-[10px] font-medium text-muted">/wk</span>
              </p>
              <p className="mt-2 text-[10px] font-medium text-muted">
                {formatRupees(model.incrementalGmvMonthly)} <span className="font-normal">/ 4-week month</span>
              </p>
              <div className="mt-1">
                <AssumptionBadge label={`AOV ${formatRupees(inputs.aov)}`} />
              </div>
              <p className="mt-1.5 text-[9.5px] leading-snug text-muted">
                Incremental orders × {formatRupees(inputs.aov)} average order value.
              </p>
            </div>
          </div>

          <div className="mt-3 rounded-2xl border border-dashed border-brand/45 bg-brand-soft/55 p-3">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <p className="text-[9px] font-bold uppercase tracking-[0.08em] text-brand-deep">
                  Break-even readout
                </p>
                <p className="mt-0.5 text-[11px] font-medium leading-snug text-ink">
                  “Would have ordered on Swiggy anyway” rate at which incremental orders hit zero
                </p>
              </div>
              <AssumptionBadge label="Linear readout" />
            </div>
            <div className="mt-2 flex flex-wrap items-end gap-x-4 gap-y-1.5">
              <p className="font-display text-[27px] font-semibold leading-none tracking-tight text-ink">
                {model.breakEvenAnywayPercent !== null ? `${model.breakEvenAnywayPercent}%` : "—"}
              </p>
              <p className="text-[10.5px] leading-snug text-muted">
                Assumed today:{" "}
                <span className="font-semibold text-ink">{model.anywayRatePercent}%</span> would have
                ordered anyway ({inputs.incrementality}% incremental)
                {model.anywayHeadroomPts !== null ? (
                  <>
                    {" "}
                    · <span className="font-semibold text-ink">{model.anywayHeadroomPts} pts</span> of
                    headroom
                  </>
                ) : null}
              </p>
            </div>
            <p className="mt-1.5 text-[9.5px] leading-snug text-muted">
              {model.breakEvenAnywayPercent !== null
                ? `Incremental orders = funnel conversions × (1 − anyway rate), so they only reach zero if every nudge conversion would have happened anyway. Each +10 pts of anyway rate removes about ${formatInt(model.ordersLostPerAnywayPoint * 10)} orders/wk (${formatRupees(model.ordersLostPerAnywayPoint * 10 * inputs.aov)} GMV/wk).`
                : "No nudge-driven conversions at these settings, so there is no break-even rate to show."}
            </p>
          </div>

          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl bg-paper px-3 py-2 text-[10.5px] leading-relaxed text-muted">
            <span>
              <span className="font-semibold text-ink">Orders with Mess Rescue:</span>{" "}
              <span className="font-semibold tabular-nums text-ink">
                {model.totalOrdersPerWeek !== null ? formatInt(model.totalOrdersPerWeek) : "—"}
              </span>{" "}
              modelled orders/week = baseline + incremental.
            </span>
            <Tag tone="brand">Not measured lift</Tag>
          </div>
        </div>
      </div>
    </Card>
  );
}
