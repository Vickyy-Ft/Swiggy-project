"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import type { DashboardSurveyLoaded, DashboardSurveyResult } from "@/lib/dashboard/load";
import {
  DEFAULT_BATCHING_INPUTS,
  DEFAULT_IMPACT_INPUTS,
  buildEvidence,
  buildHeatmap,
  computeBatching,
  computeImpact,
  type BatchingInputs,
  type ImpactInputs,
} from "@/lib/dashboard/model";
import { isDirectional } from "@/lib/dashboard/types";
import { BrandMark, SparkleIcon } from "@/components/student/icons";
import { SimBadge } from "@/components/student/ui";
import {
  AssumptionBadge,
  DirectionalBadge,
  NPill,
  SurveyPercent,
  SurveySourceBadge,
  Tag,
  formatRating,
} from "@/components/swiggy/ui";
import { ArrowUpRightIcon, InfoIcon } from "@/components/swiggy/icons";
import { HeatmapCard } from "@/components/swiggy/HeatmapCard";
import { EvidenceCard } from "@/components/swiggy/EvidenceCard";
import { FunnelCard } from "@/components/swiggy/FunnelCard";
import { BatchingCard } from "@/components/swiggy/BatchingCard";

function DashboardHeader() {
  return (
    <header className="sticky top-0 z-30 border-b border-line/80 bg-paper/90 backdrop-blur-md">
      <div className="mx-auto flex h-14 max-w-[1240px] items-center justify-between gap-3 px-4 sm:px-5 lg:px-8">
        <div className="flex min-w-0 items-center gap-2.5">
          <BrandMark className="h-8 w-8 rounded-[9px]" />
          <span className="font-display text-[15px] font-semibold tracking-tight text-ink">
            Mess Rescue
          </span>
          <span className="hidden rounded-full bg-card px-2 py-0.5 text-[10px] font-semibold text-muted ring-1 ring-line sm:inline-flex">
            Swiggy side
          </span>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <SimBadge />
          <Link
            href="/"
            className="focus-ring inline-flex items-center gap-1 rounded-full border border-line bg-card px-2.5 py-1.5 text-[11px] font-semibold text-ink transition hover:border-line-strong"
          >
            <span className="hidden sm:inline">Student app</span>
            <span className="sm:hidden">App</span>
            <ArrowUpRightIcon className="h-3 w-3" />
          </Link>
        </div>
      </div>
    </header>
  );
}

function KpiCard({
  label,
  tag,
  children,
  sub,
}: {
  label: string;
  tag?: React.ReactNode;
  children: React.ReactNode;
  sub: string;
}) {
  return (
    <div className="rounded-2xl border border-line bg-card p-3.5 sm:p-4">
      <div className="flex items-center justify-between gap-2">
        <p className="text-[9.5px] font-bold uppercase tracking-[0.1em] text-muted">{label}</p>
        {tag}
      </div>
      <div className="mt-2.5 flex min-h-[30px] flex-wrap items-center gap-1.5">{children}</div>
      <p className="mt-1.5 text-[10.5px] leading-snug text-muted">{sub}</p>
    </div>
  );
}

function ValueText({ children }: { children: React.ReactNode }) {
  return (
    <span className="font-display text-[29px] font-semibold leading-none tracking-tight text-ink sm:text-[31px]">
      {children}
    </span>
  );
}

function DashboardBody({ result }: { result: DashboardSurveyLoaded }) {
  const { survey, origin, sourceFile } = result;
  const heatmap = useMemo(() => buildHeatmap(survey), [survey]);
  const evidence = useMemo(() => buildEvidence(survey), [survey]);
  const [impactInputs, setImpactInputs] = useState<ImpactInputs>(DEFAULT_IMPACT_INPUTS);
  const [batchingInputs, setBatchingInputs] = useState<BatchingInputs>(DEFAULT_BATCHING_INPUTS);
  const impact = useMemo(() => computeImpact(survey, impactInputs), [survey, impactInputs]);
  const batching = useMemo(
    () => computeBatching(impact.drivenOrdersPerWeek, batchingInputs),
    [impact.drivenOrdersPerWeek, batchingInputs],
  );

  const sourceTag = (
    <Tag tone={origin === "sample" ? "sample" : "live"}>
      {origin === "sample" ? "Sample" : "Imported"}
    </Tag>
  );
  const lowest = evidence.lowestRatedMeal;
  const peakMeal = evidence.topSwiggyMeal;
  const baseline = evidence.baseline;

  return (
    <main>
      <div className="mx-auto max-w-[1240px] px-4 pb-14 pt-7 sm:px-5 lg:px-8 lg:pt-10">
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1.55fr)_minmax(0,1fr)] lg:items-end">
          <div>
            <p className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.14em] text-brand-deep">
              <SparkleIcon className="h-3.5 w-3.5" />
              Swiggy side · campus demand &amp; nudge economics
            </p>
            <h1 className="mt-2.5 font-display text-[33px] font-semibold leading-[1.02] tracking-tight text-ink sm:text-[42px] lg:text-[46px]">
              <span>Rescue demand</span>{" "}
              <span className="text-brand-deep">before it leaves campus.</span>
            </h1>
            <p className="mt-3 max-w-[60ch] text-[13px] leading-relaxed text-muted sm:text-sm">
              When hostel students skip the mess, where do they order instead, and which nudge
              moments convert? This view combines the campus survey with clearly labelled
              assumptions for the nudge funnel and batching cost-to-serve.
            </p>
          </div>

          <aside className="rounded-3xl bg-ink p-4 text-paper sm:p-5">
            <div className="flex items-center justify-between gap-2">
              <p className="text-[9.5px] font-bold uppercase tracking-[0.14em] text-paper/55">
                Evidence source
              </p>
              <SurveySourceBadge origin={origin} />
            </div>
            <p className="mt-2.5 break-all font-mono text-[11px] leading-relaxed text-paper/85">
              {sourceFile}
            </p>
            <p className="mt-1 text-[11.5px] leading-relaxed text-paper/65">{result.note}</p>
            <div className="mt-3 flex flex-wrap items-center gap-1.5">
              <span className="inline-flex items-center rounded-full bg-paper/10 px-2 py-0.5 text-[9.5px] font-semibold tabular-nums text-paper ring-1 ring-paper/10">
                n={survey.respondentCount} respondents
              </span>
              {isDirectional(survey.respondentCount) ? (
                <span className="inline-flex items-center rounded-full bg-risk-mid-soft px-2 py-0.5 text-[8.5px] font-bold uppercase tracking-[0.06em] text-risk-mid">
                  Directional · n &lt; 30
                </span>
              ) : null}
              <span className="inline-flex items-center rounded-full bg-paper/10 px-2 py-0.5 text-[9.5px] font-semibold text-paper/80 ring-1 ring-paper/10">
                {survey.quotes.length} quotes
              </span>
            </div>
          </aside>
        </div>

        <div className="mt-6 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <KpiCard
            label="Survey respondents"
            tag={sourceTag}
            sub={
              origin === "sample"
                ? `Fake fixture export · ${survey.quotes.length} sample quotes`
                : `Imported from ${survey.sourceFile}`
            }
          >
            <ValueText>{survey.respondentCount}</ValueText>
            <NPill n={survey.respondentCount} />
            <DirectionalBadge n={survey.respondentCount} />
          </KpiCard>

          <KpiCard
            label="Baseline · Swiggy on skipped nights"
            sub="Share of skip-night answers that chose Swiggy"
          >
            <SurveyPercent percent={baseline.sharePercent} n={baseline.n} size="lg" />
          </KpiCard>

          <KpiCard
            label="Weakest mess meal"
            sub={
              lowest
                ? `${lowest.shortLabel} · lowest average rating (1–5)`
                : "Lowest average rating (1–5) in the survey"
            }
          >
            {lowest ? (
              <>
                <ValueText>
                  {formatRating(lowest.rating)}
                  <span className="text-[15px] font-medium text-muted">/5</span>
                </ValueText>
                <span className="text-[11.5px] font-semibold text-ink">{lowest.shortLabel}</span>
                <NPill n={lowest.ratingN} />
                <DirectionalBadge n={lowest.ratingN} />
              </>
            ) : (
              <ValueText>—</ValueText>
            )}
          </KpiCard>

          <KpiCard
            label="Peak Swiggy demand"
            sub={
              peakMeal
                ? `${peakMeal.shortLabel} · highest meal Swiggy share (ordered-outside grid)`
                : "Highest meal Swiggy share (ordered-outside grid)"
            }
          >
            {peakMeal ? (
              <>
                <SurveyPercent
                  percent={peakMeal.swiggyShare}
                  n={peakMeal.outsideN}
                  size="lg"
                />
                <span className="text-[11.5px] font-semibold text-ink">
                  {peakMeal.shortLabel}
                </span>
              </>
            ) : (
              <ValueText>—</ValueText>
            )}
          </KpiCard>
        </div>

        <div className="mt-5 grid gap-5 lg:grid-cols-[minmax(0,1.55fr)_minmax(0,1fr)]">
          <HeatmapCard heatmap={heatmap} origin={origin} />
          <EvidenceCard evidence={evidence} origin={origin} sourceFile={sourceFile} />
        </div>

        <div className="mt-5">
          <FunnelCard
            model={impact}
            inputs={impactInputs}
            onChange={(patch) => setImpactInputs((current) => ({ ...current, ...patch }))}
          />
        </div>

        <div className="mt-5">
          <BatchingCard
            model={batching}
            onChange={(patch) => setBatchingInputs((current) => ({ ...current, ...patch }))}
          />
        </div>

        <section
          aria-labelledby="assumptions-title"
          className="mt-5 rounded-3xl border border-line bg-card p-4 sm:p-5 lg:p-6"
        >
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-brand-deep">
                Read me
              </p>
              <h2
                id="assumptions-title"
                className="mt-1 font-display text-xl font-semibold leading-tight tracking-tight text-ink sm:text-[22px]"
              >
                What&apos;s measured, what&apos;s assumed
              </h2>
            </div>
            <InfoIcon className="h-4 w-4 text-muted" />
          </div>
          <div className="mt-4 grid gap-3 md:grid-cols-3">
            <div className="rounded-2xl border border-line bg-paper/60 p-3.5">
              <div className="flex flex-wrap items-center gap-1.5">
                <h3 className="text-[11.5px] font-bold text-ink">From the survey</h3>
                <Tag>n = {survey.respondentCount}</Tag>
                {isDirectional(survey.respondentCount) ? (
                  <span className="rounded-full bg-risk-mid-soft px-1.5 py-0.5 text-[8.5px] font-bold uppercase tracking-[0.06em] text-risk-mid">
                    Directional
                  </span>
                ) : null}
              </div>
              <p className="mt-1.5 text-[11px] leading-relaxed text-muted">
                Individual meal ratings and ordered-outside answers (rows like “Mon dinner:
                &lt;dish&gt;”), the skip-night action, and optional free-text quotes. The demand map
                uses a per-day survey row directly wherever one exists; every percentage shows its
                n, and n &lt; 30 is labelled Directional, not significant.
              </p>
            </div>
            <div className="rounded-2xl border border-line bg-paper/60 p-3.5">
              <div className="flex flex-wrap items-center gap-1.5">
                <h3 className="text-[11.5px] font-bold text-ink">Modelled assumptions</h3>
                <AssumptionBadge />
              </div>
              <p className="mt-1.5 text-[11px] leading-relaxed text-muted">
                Day-of-week demand index (mean 1.0), applied only to heatmap cells whose day-level
                survey data is missing (marked <span className="font-semibold text-ink">assumed shape</span>
                ); 2,000 students in scope, 28 mess meals per student per week, high-risk share,
                nudge coverage, open / stage / convert rates, incremental share (the break-even
                readout is a linear restatement of that share, not a measured threshold), ₹160
                average order value, batching share and delivery trip costs. Move the sliders to
                test them — nothing here is measured lift or real Swiggy cost-to-serve data.
              </p>
            </div>
            <div className="rounded-2xl border border-line bg-paper/60 p-3.5">
              <div className="flex flex-wrap items-center gap-1.5">
                <h3 className="text-[11.5px] font-bold text-ink">Deliberately absent</h3>
                <Tag>Guardrail</Tag>
              </div>
              <p className="mt-1.5 text-[11px] leading-relaxed text-muted">
                Real Swiggy orders, payments, accounts and live MCP calls. The prototype stops at
                cart review on the student side and uses a labelled local simulation for tracking.
                All names, menus, prices and survey fixtures are invented.
              </p>
            </div>
          </div>
          <p className="mt-3 text-[10px] leading-relaxed text-faint">
            {origin === "sample"
              ? `Survey figures currently come from the fake fixture ${sourceFile}. Replace them with real responses via npm run import-survey -- <google-forms.csv>, which writes data/survey.json.`
              : `Survey figures come from ${sourceFile} via data/survey.json. Re-run npm run import-survey after the form closes to refresh them.`}
          </p>
        </section>
      </div>
    </main>
  );
}

function DashboardError({ result }: { result: Extract<DashboardSurveyResult, { ok: false }> }) {
  return (
    <main className="mx-auto max-w-[840px] px-4 pb-16 pt-10 sm:px-5 lg:px-8">
      <div className="rounded-3xl border border-risk-high/25 bg-card p-5 sm:p-8">
        <Tag tone="sample">Survey data error</Tag>
        <h1 className="mt-3 font-display text-[28px] font-semibold leading-tight tracking-tight text-ink sm:text-[32px]">
          The survey evidence couldn&apos;t be loaded.
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-muted">{result.error}</p>
        <pre className="mt-4 overflow-x-auto whitespace-pre-wrap rounded-2xl bg-paper p-4 font-mono text-[11px] leading-relaxed text-ink ring-1 ring-line">
          {result.detail}
        </pre>
        <div className="mt-4 rounded-2xl bg-paper p-4 text-[12px] leading-relaxed text-muted">
          <p className="font-semibold text-ink">How to fix it</p>
          <p className="mt-1">
            Run{" "}
            <code className="rounded bg-card px-1.5 py-0.5 font-mono text-[11px] text-ink ring-1 ring-line">
              npm run import-survey -- path/to/google-forms.csv
            </code>{" "}
            and check the column list it prints. The CSV needs one column per grid row using row
            labels like{" "}
            <code className="font-mono text-[11px]">
              Rate each dinner 1-5 [Mon dinner: Aloo Gobhi + Roti]
            </code>{" "}
            for the ratings grid and{" "}
            <code className="font-mono text-[11px]">
              Where did you order from? [Mon dinner: Aloo Gobhi + Roti]
            </code>{" "}
            for the ordered-outside grid (Swiggy / another app / local shop / didn&apos;t order), the
            skip-night multiple-choice column, and optionally one free-text quote column. One row
            per individual meal (or legacy slot-only rows like [Dinner], which import but cannot
            power the lowest-vs-best comparison). Remove or fix{" "}
            <code className="font-mono text-[11px]">{result.sourceFile}</code> to fall back to
            the SAMPLE fixture.
          </p>
        </div>
        <div className="mt-5">
          <Link
            href="/"
            className="focus-ring inline-flex items-center gap-1.5 rounded-full border border-line bg-paper px-3.5 py-2 text-xs font-semibold text-ink transition hover:border-line-strong"
          >
            Back to the student app
            <ArrowUpRightIcon className="h-3 w-3" />
          </Link>
        </div>
      </div>
    </main>
  );
}

export function DashboardView({ result }: { result: DashboardSurveyResult }) {
  return (
    <div className="min-h-dvh bg-paper text-ink">
      <DashboardHeader />
      {result.ok ? <DashboardBody result={result} /> : <DashboardError result={result} />}
      <footer className="border-t border-line bg-paper">
        <div className="mx-auto flex max-w-[1240px] flex-col gap-1.5 px-4 py-6 text-[10.5px] leading-relaxed text-muted sm:flex-row sm:items-center sm:justify-between sm:px-5 lg:px-8">
          <p>
            <span className="font-semibold text-ink">Prototype, not affiliated with Swiggy.</span>{" "}
            Survey figures are shown with n; modelled figures are assumptions.
          </p>
          <p>
            Source: {result.ok ? result.sourceFile : "survey data unavailable"} ·{" "}
            {result.ok && result.origin === "imported" ? "imported survey" : "SAMPLE until a real import"}
          </p>
        </div>
      </footer>
    </div>
  );
}
