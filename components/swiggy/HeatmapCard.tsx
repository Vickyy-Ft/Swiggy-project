import { DAY_LABELS } from "@/lib/types";
import type { HeatmapCell, HeatmapModel } from "@/lib/dashboard/model";
import { MEAL_ROW_LABELS } from "@/lib/dashboard/types";
import { Card, SurveySourceBadge, Tag } from "@/components/swiggy/ui";
import { GridIcon } from "@/components/swiggy/icons";

const HEAT_LEVELS = [
  { min: 50, label: "50%+", cell: "bg-brand/50" },
  { min: 40, label: "40–49%", cell: "bg-brand/40" },
  { min: 30, label: "30–39%", cell: "bg-brand/30" },
  { min: 20, label: "20–29%", cell: "bg-brand/20" },
  { min: 10, label: "10–19%", cell: "bg-brand/10" },
  { min: 0, label: "0–9%", cell: "bg-paper" },
] as const;

function heatClass(percent: number | null): string {
  if (percent === null) return "bg-paper";
  return HEAT_LEVELS.find((level) => percent >= level.min)?.cell ?? "bg-paper";
}

function cellLabel(cell: HeatmapCell): string {
  if (cell.percent === null) {
    return `${DAY_LABELS[cell.day]} ${MEAL_ROW_LABELS[cell.meal]}: no survey answers.`;
  }
  return `${DAY_LABELS[cell.day]} ${MEAL_ROW_LABELS[cell.meal]}: ${cell.percent}% estimated Swiggy demand (survey meal share ${cell.surveyPercent}%, n=${cell.n}${cell.directional ? ", directional" : ""}).`;
}

export function HeatmapCard({
  heatmap,
  origin,
}: {
  heatmap: HeatmapModel;
  origin: "sample" | "imported";
}) {
  const flat = heatmap.cells.flat().filter((cell) => cell.percent !== null);
  const peak = flat.reduce<HeatmapCell | null>(
    (best, cell) => (best === null || (cell.percent ?? 0) > (best.percent ?? 0) ? cell : best),
    null,
  );

  return (
    <Card
      id="demand"
      eyebrow="01 · Demand map"
      title="Where rescue demand lands"
      description="Estimated share of hostel students ordering on Swiggy, by day and mess slot. Meal shares are measured by the survey; the day-of-week spread is a modelling assumption (mean 1.0)."
      tags={
        <>
          <SurveySourceBadge origin={origin} />
          <Tag>Day index · assumption</Tag>
        </>
      }
    >
      <div className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.08em] text-muted">
        <GridIcon className="h-3.5 w-3.5 text-brand-deep" />
        Estimated Swiggy demand
      </div>

      <div className="mt-3 overflow-hidden rounded-2xl border border-line bg-paper/60 p-1.5 sm:p-2">
        <div className="grid grid-cols-[34px_repeat(4,minmax(0,1fr))] gap-1 sm:grid-cols-[44px_repeat(4,minmax(0,1fr))] sm:gap-1.5">
          <span aria-hidden="true" />
          {heatmap.meals.map((meal) => (
            <span
              key={meal}
              className="pb-1 text-center text-[9.5px] font-bold uppercase tracking-[0.06em] text-muted sm:text-[10px]"
            >
              {MEAL_ROW_LABELS[meal]}
            </span>
          ))}
          {heatmap.cells.map((row, dayIndex) => (
            <div key={heatmap.days[dayIndex]} className="contents">
              <span className="flex flex-col items-center justify-center rounded-lg bg-card/60 px-1 py-1">
                <span className="text-[10px] font-bold text-ink sm:text-[11px]">
                  {heatmap.days[dayIndex]}
                </span>
                <span
                  className="hidden text-[8.5px] font-medium text-faint sm:block"
                  title="Assumption: day-of-week demand index, mean 1.0"
                >
                  ×{heatmap.dayIndex[heatmap.days[dayIndex]].toFixed(2)}
                </span>
              </span>
              {row.map((cell) => (
                <div
                  key={`${cell.day}-${cell.meal}`}
                  title={cellLabel(cell)}
                  aria-label={cellLabel(cell)}
                  className={`flex min-h-[62px] flex-col justify-between rounded-lg p-1.5 ring-1 ring-inset ring-card/70 transition-colors sm:min-h-[66px] sm:p-2 ${heatClass(cell.percent)}`}
                >
                  <span className="font-display text-[15px] font-semibold leading-none tracking-tight text-ink sm:text-[17px]">
                    {cell.percent === null ? "—" : `${cell.percent}%`}
                  </span>
                  <span className="mt-1 flex flex-wrap items-center gap-1">
                    <span className="text-[8.5px] font-semibold tabular-nums text-ink/55">
                      n={cell.n}
                    </span>
                    {cell.directional ? (
                      <span
                        className="rounded-full bg-card/75 px-1 py-px text-[7.5px] font-bold uppercase tracking-[0.04em] text-risk-mid"
                        title={`n = ${cell.n} < 30: directional, not significant`}
                      >
                        Directional
                      </span>
                    ) : null}
                  </span>
                </div>
              ))}
            </div>
          ))}
        </div>
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-1.5">
        <span className="text-[9.5px] font-bold uppercase tracking-[0.08em] text-muted">
          Shading
        </span>
        {HEAT_LEVELS.map((level) => (
          <span key={level.label} className="inline-flex items-center gap-1 text-[9px] text-muted">
            <span
              className={`h-3 w-3 rounded-[3px] ring-1 ring-inset ring-line/80 ${level.cell}`}
              aria-hidden="true"
            />
            {level.label}
          </span>
        ))}
      </div>

      <div className="mt-3 rounded-xl bg-paper px-3 py-2 text-[10.5px] leading-relaxed text-muted">
        {peak ? (
          <>
            <span className="font-semibold text-ink">Modelled peak:</span>{" "}
            {DAY_LABELS[peak.day]} {MEAL_ROW_LABELS[peak.meal]} at{" "}
            <span className="font-semibold text-ink">{peak.percent}%</span> (meal survey share{" "}
            {peak.surveyPercent}%, n={peak.n}
            {peak.directional ? ", Directional" : ""}).{" "}
          </>
        ) : null}
        Every cell shows the survey <span className="font-semibold text-ink">n</span> for its meal
        row; results with n &lt; 30 are labelled Directional. The day index is not survey data.
      </div>
    </Card>
  );
}
