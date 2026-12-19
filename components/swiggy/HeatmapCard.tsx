import { DAY_LABELS } from "@/lib/types";
import type { HeatmapCell, HeatmapModel } from "@/lib/dashboard/model";
import { SLOT_ROW_LABELS } from "@/lib/dashboard/types";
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

function heatClass(percent: number): string {
  return HEAT_LEVELS.find((level) => percent >= level.min)?.cell ?? "bg-paper";
}

function placeLabel(cell: HeatmapCell): string {
  return `${DAY_LABELS[cell.day]} ${SLOT_ROW_LABELS[cell.slot]}`;
}

function cellLabel(cell: HeatmapCell): string {
  const where = placeLabel(cell);
  if (cell.provenance === "no-data") {
    return `${where}: No data — the survey has no answers for this day and meal.`;
  }
  const directional = cell.directional ? ", Directional (n < 30)" : "";
  if (cell.provenance === "measured") {
    return `${where}: ${cell.percent}% measured directly from the survey (${cell.swiggyCount} of ${cell.n} answers chose Swiggy, n=${cell.n}${directional}; no day index applied).`;
  }
  return `${where}: ${cell.percent}% assumed shape (survey share ${cell.surveyPercent}%, n=${cell.n}${directional}; day-level data missing, multiplied by the day index ${cell.dayIndexApplied?.toFixed(2) ?? "—"}).`;
}

function CellProvenanceTag({ cell }: { cell: HeatmapCell }) {
  if (cell.provenance === "measured") {
    return (
      <span
        className="inline-flex items-center gap-1 rounded-full bg-card/80 px-1.5 py-px text-[7.5px] font-bold uppercase tracking-[0.04em] text-ink/70"
        title="Measured: the survey has a per-day meal row for this cell; its Swiggy share is shown directly."
      >
        <span className="h-1.5 w-1.5 rounded-[2px] bg-brand-deep" aria-hidden="true" />
        Measured
      </span>
    );
  }
  return (
    <span
      className="inline-flex items-center gap-1 rounded-full border border-dashed border-brand/60 bg-card/85 px-1.5 py-px text-[7.5px] font-bold uppercase tracking-[0.04em] text-brand-deep"
      title={`Assumed shape: day-level data is missing, so the survey share (${cell.surveyPercent}%) is multiplied by the day index ×${cell.dayIndexApplied?.toFixed(2)}.`}
    >
      <span
        className="heat-assumed h-1.5 w-1.5 rounded-[2px] border border-dashed border-brand/70"
        aria-hidden="true"
      />
      Assumed shape
    </span>
  );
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
      description="Share of hostel students estimated to order on Swiggy, by day and mess slot. Where the survey has an individual meal row for that day, its answer is shown directly (measured). Missing day-level data is filled with the survey share × a day-of-week index and marked assumed shape; cells with no survey answers say No data — never a sample value."
      tags={
        <>
          <SurveySourceBadge origin={origin} />
          <Tag>Day index · assumption</Tag>
        </>
      }
    >
      <div className="flex flex-wrap items-center justify-between gap-2 text-[10px] font-semibold uppercase tracking-[0.08em] text-muted">
        <span className="inline-flex items-center gap-1.5">
          <GridIcon className="h-3.5 w-3.5 text-brand-deep" />
          Estimated Swiggy demand
        </span>
        <span className="font-medium normal-case tracking-normal text-faint">
          {heatmap.counts.measured} measured · {heatmap.counts.assumedShape} assumed shape ·{" "}
          {heatmap.counts.noData} no data
        </span>
      </div>

      <div className="mt-3 overflow-hidden rounded-2xl border border-line bg-paper/60 p-1.5 sm:p-2">
        <div className="grid grid-cols-[34px_repeat(4,minmax(0,1fr))] gap-1 sm:grid-cols-[44px_repeat(4,minmax(0,1fr))] sm:gap-1.5">
          <span aria-hidden="true" />
          {heatmap.slots.map((slot) => (
            <span
              key={slot}
              className="pb-1 text-center text-[9.5px] font-bold uppercase tracking-[0.06em] text-muted sm:text-[10px]"
            >
              {SLOT_ROW_LABELS[slot]}
            </span>
          ))}
          {heatmap.cells.map((row, dayIndex) => (
            <div key={heatmap.days[dayIndex]} className="contents">
              <span
                className="flex flex-col items-center justify-center rounded-lg bg-card/60 px-1 py-1"
                title="Day index is an assumption applied only to assumed-shape cells."
              >
                <span className="text-[10px] font-bold text-ink sm:text-[11px]">
                  {heatmap.days[dayIndex]}
                </span>
                <span className="hidden text-[8px] font-medium text-faint sm:block">
                  ×{heatmap.dayIndex[heatmap.days[dayIndex]].toFixed(2)}
                </span>
              </span>
              {row.map((cell) => {
                const base = "flex min-h-[70px] flex-col justify-between rounded-lg p-1.5 transition-colors sm:min-h-[76px] sm:p-2";
                if (cell.provenance === "no-data") {
                  return (
                    <div
                      key={`${cell.day}-${cell.slot}`}
                      title={cellLabel(cell)}
                      aria-label={cellLabel(cell)}
                      data-provenance="no-data"
                      className={`${base} items-center justify-center border border-dashed border-line-strong bg-paper/40 text-center`}
                    >
                      <span className="text-[10px] font-semibold leading-tight text-faint">
                        No data
                      </span>
                    </div>
                  );
                }
                const isMeasured = cell.provenance === "measured";
                return (
                  <div
                    key={`${cell.day}-${cell.slot}`}
                    title={cellLabel(cell)}
                    aria-label={cellLabel(cell)}
                    data-provenance={cell.provenance}
                    className={`${base} ${
                      isMeasured
                        ? `${heatClass(cell.percent ?? 0)} ring-1 ring-inset ring-card/70`
                        : "heat-assumed border border-dashed border-brand/60 bg-brand-soft/70"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-1">
                      <span className="font-display text-[15px] font-semibold leading-none tracking-tight text-ink sm:text-[17px]">
                        {cell.percent}%
                      </span>
                      {!isMeasured && cell.dayIndexApplied !== null ? (
                        <span
                          className="mt-px shrink-0 text-[7.5px] font-semibold tabular-nums text-brand-deep/80"
                          title={`Day index ×${cell.dayIndexApplied.toFixed(2)} (mean 1.00) is a modelling assumption.`}
                        >
                          ×{cell.dayIndexApplied.toFixed(2)}
                        </span>
                      ) : null}
                    </div>
                    <div className="mt-1 flex flex-wrap items-center gap-1">
                      <CellProvenanceTag cell={cell} />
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
                    </div>
                  </div>
                );
              })}
            </div>
          ))}
        </div>
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1.5">
        <span className="text-[9.5px] font-bold uppercase tracking-[0.08em] text-muted">
          Cell provenance
        </span>
        <span className="inline-flex items-center gap-1.5 text-[9px] text-muted">
          <span
            className="h-3.5 w-3.5 rounded-[4px] bg-brand/40 ring-1 ring-inset ring-line"
            aria-hidden="true"
          />
          Measured · survey value, no day index
        </span>
        <span className="inline-flex items-center gap-1.5 text-[9px] text-muted">
          <span
            className="heat-assumed h-3.5 w-3.5 rounded-[4px] border border-dashed border-brand/60 bg-brand-soft/70"
            aria-hidden="true"
          />
          Assumed shape · survey share × day index
        </span>
        <span className="inline-flex items-center gap-1.5 text-[9px] text-muted">
          <span
            className="h-3.5 w-3.5 rounded-[4px] border border-dashed border-line-strong bg-paper/40"
            aria-hidden="true"
          />
          No data · not in survey
        </span>
      </div>

      <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1.5">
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
        <span className="text-[9px] text-faint">(measured cells)</span>
      </div>

      <div className="mt-3 rounded-xl bg-paper px-3 py-2 text-[10.5px] leading-relaxed text-muted">
        {peak ? (
          <>
            <span className="font-semibold text-ink">
              {peak.provenance === "measured" ? "Measured peak" : "Modelled peak (assumed shape)"}:
            </span>{" "}
            {placeLabel(peak)} at <span className="font-semibold text-ink">{peak.percent}%</span>{" "}
            {peak.provenance === "measured" ? (
              <>
                — direct from the survey row ({peak.swiggyCount} of {peak.n} ordered-outside answers
                chose Swiggy, n={peak.n}
                {peak.directional ? ", Directional" : ""}). No day index applied.
              </>
            ) : (
              <>
                — survey share {peak.surveyPercent}% (n={peak.n}
                {peak.directional ? ", Directional" : ""}) × day index{" "}
                {peak.dayIndexApplied?.toFixed(2)} because that day has no survey row. Assumption.
              </>
            )}{" "}
          </>
        ) : (
          <span className="font-semibold text-ink">No survey answers yet.</span>
        )}
        {" "}
        <span className="block sm:inline">
          Every filled cell shows its answer count (n); n &lt; 30 is labelled Directional. The
          day-of-week index (mean 1.00) is a modelled assumption and is applied only to
          assumed-shape cells, never to measured survey values.
        </span>
      </div>
    </Card>
  );
}
