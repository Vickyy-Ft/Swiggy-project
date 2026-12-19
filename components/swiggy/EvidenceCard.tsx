"use client";

import { useState } from "react";
import type { EvidenceModel } from "@/lib/dashboard/model";
import {
  DirectionalBadge,
  MiniBar,
  NPill,
  SurveyPercent,
  SurveySourceBadge,
  formatPercent,
  formatRating,
} from "@/components/swiggy/ui";
import { ArrowRightIcon, QuoteIcon } from "@/components/swiggy/icons";

function EvidenceStat({
  label,
  children,
  detail,
}: {
  label: string;
  children: React.ReactNode;
  detail: string;
}) {
  return (
    <div className="rounded-xl border border-line bg-paper/70 p-2.5">
      <p className="text-[9px] font-bold uppercase tracking-[0.08em] text-muted">{label}</p>
      <div className="mt-1">{children}</div>
      <p className="mt-1 text-[10px] leading-snug text-muted">{detail}</p>
    </div>
  );
}

export function EvidenceCard({
  evidence,
  origin,
  sourceFile,
}: {
  evidence: EvidenceModel;
  origin: "sample" | "imported";
  sourceFile: string;
}) {
  const [quoteIndex, setQuoteIndex] = useState(0);
  const quotes = evidence.quotes;
  const quote = quotes.length > 0 ? quotes[quoteIndex % quotes.length] : null;
  const baseline = evidence.baseline;
  const topAction = evidence.topSkipAction;
  const lowest = evidence.lowestRatedMeal;
  const peakMeal = evidence.topSwiggyMeal;

  return (
    <section
      id="evidence"
      aria-labelledby="evidence-title"
      className="scroll-mt-24 rounded-3xl border border-line bg-card p-4 shadow-[0_1px_0_rgba(31,26,23,0.03)] sm:p-5 lg:p-6"
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-brand-deep">
            02 · Campus evidence
          </p>
          <h2
            id="evidence-title"
            className="mt-1 font-display text-xl font-semibold leading-tight tracking-tight text-ink sm:text-[22px]"
          >
            What students told us
          </h2>
        </div>
        <SurveySourceBadge origin={origin} />
      </div>
      <p className="mt-1.5 text-[12.5px] leading-relaxed text-muted">
        {evidence.respondentCount} respondents, {quotes.length} free-text{" "}
        {quotes.length === 1 ? "quote" : "quotes"}. Every percentage carries its n; with n &lt;{" "}
        {evidence.directionalThreshold}, results are Directional.
      </p>

      <div className="mt-4 rounded-2xl bg-ink p-4 text-paper">
        <div className="flex items-center justify-between gap-2">
          <p className="text-[9px] font-bold uppercase tracking-[0.12em] text-paper/60">
            Baseline · skipped nights
          </p>
          <span className="rounded-full bg-paper/15 px-2 py-0.5 text-[8.5px] font-bold uppercase tracking-[0.08em] text-paper/80">
            Survey
          </span>
        </div>
        <div className="mt-2">
          <span className="font-display text-[38px] font-semibold leading-none tracking-tight">
            {formatPercent(baseline.sharePercent)}
          </span>
        </div>
        <p className="mt-1.5 text-[11.5px] leading-relaxed text-paper/70">
          of answers to “On nights you skipped the mess, what did you do?” chose{" "}
          <span className="font-semibold text-paper">Ordered on Swiggy</span>.
        </p>
        <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
          <span className="inline-flex items-center rounded-full bg-paper/15 px-2 py-0.5 text-[9px] font-semibold tabular-nums text-paper ring-1 ring-paper/15">
            {baseline.count} of {baseline.n} · n={baseline.n}
          </span>
          <DirectionalBadge n={baseline.n} threshold={evidence.directionalThreshold} />
        </div>
      </div>

      <div className="mt-4">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-[11px] font-bold uppercase tracking-[0.08em] text-muted">
            Skip-night behaviour
          </h3>
          <span className="text-[9.5px] text-faint">n per row</span>
        </div>
        <div className="mt-2 space-y-2">
          {evidence.skipActionDistribution.map((row) => (
            <div key={row.label}>
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11.5px] font-medium text-ink">{row.label}</span>
                <SurveyPercent
                  percent={row.sharePercent}
                  n={row.n}
                  threshold={evidence.directionalThreshold}
                  size="sm"
                />
              </div>
              <MiniBar
                percent={row.sharePercent}
                label={`${row.label}: ${formatPercent(row.sharePercent)}, n=${row.n}`}
                tone={row.label === baseline.label ? "brand" : "muted"}
                className="mt-1"
              />
            </div>
          ))}
        </div>
        {topAction ? (
          <p className="mt-2 text-[10px] leading-relaxed text-muted">
            Most common answer: <span className="font-semibold text-ink">{topAction.label}</span> at{" "}
            {formatPercent(topAction.sharePercent)} (n={topAction.n}
            {topAction.directional ? ", Directional" : ""}).
          </p>
        ) : null}
      </div>

      <div className="mt-4 grid grid-cols-2 gap-2">
        <EvidenceStat label="Weakest meal" detail={lowest ? `${lowest.label} · lowest average` : "No ratings yet"}>
          {lowest ? (
            <span className="flex flex-wrap items-center gap-1">
              <span className="font-display text-lg font-semibold leading-none text-ink">
                {formatRating(lowest.average)}/5
              </span>
              <NPill n={lowest.n} />
              <DirectionalBadge n={lowest.n} threshold={evidence.directionalThreshold} />
            </span>
          ) : (
            <span className="text-sm text-muted">—</span>
          )}
        </EvidenceStat>
        <EvidenceStat
          label="Peak Swiggy share"
          detail={peakMeal ? `${peakMeal.label} · ordered-outside grid` : "No answers yet"}
        >
          {peakMeal ? (
            <SurveyPercent
              percent={peakMeal.swiggyShare}
              n={peakMeal.n}
              threshold={evidence.directionalThreshold}
              size="sm"
            />
          ) : (
            <span className="text-sm text-muted">—</span>
          )}
        </EvidenceStat>
      </div>

      {quote ? (
        <figure className="mt-4 rounded-2xl border border-line bg-paper/70 p-3.5">
          <div className="flex items-start gap-2">
            <QuoteIcon className="mt-0.5 h-4 w-4 shrink-0 text-brand/70" />
            <blockquote
              className="text-[12px] font-medium leading-relaxed text-ink"
              aria-live="polite"
            >
              {quote}
            </blockquote>
          </div>
          <figcaption className="mt-2.5 flex items-center justify-between gap-2">
            <span className="text-[9.5px] font-medium text-muted">
              {origin === "sample" ? "Sample fixture quote" : "Survey quote"} ·{" "}
              {quotes.length > 0 ? `${(quoteIndex % quotes.length) + 1} of ${quotes.length}` : ""}
            </span>
            {quotes.length > 1 ? (
              <button
                type="button"
                onClick={() => setQuoteIndex((current) => (current + 1) % quotes.length)}
                className="focus-ring inline-flex items-center gap-1 rounded-full border border-line bg-card px-2.5 py-1 text-[10px] font-semibold text-ink transition hover:border-line-strong"
              >
                Next quote
                <ArrowRightIcon className="h-3 w-3" />
              </button>
            ) : null}
          </figcaption>
        </figure>
      ) : (
        <p className="mt-4 rounded-2xl border border-dashed border-line bg-paper/60 p-3 text-[11px] text-muted">
          No free-text quotes were captured in this survey.
        </p>
      )}

      <p className="mt-3 border-t border-line pt-2.5 text-[9.5px] leading-relaxed text-faint">
        Source: {sourceFile} · {origin === "sample" ? "SAMPLE fixture" : "imported survey"} ·{" "}
        n={evidence.respondentCount}
        {evidence.directional ? " · Directional (n < 30)" : ""}. Quotes are reproduced as written,
        shortened for display.
      </p>
    </section>
  );
}
