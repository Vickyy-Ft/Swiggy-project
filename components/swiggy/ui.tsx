import type { ReactNode } from "react";
import { ProgressBar } from "@astryxdesign/core/ProgressBar";

const intFormat = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 0 });
const oneDecimalFormat = new Intl.NumberFormat("en-IN", {
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
});

export function formatInt(value: number): string {
  return intFormat.format(Math.round(value));
}

export function formatRupees(value: number): string {
  return `₹${formatInt(value)}`;
}

export function formatRating(value: number | null): string {
  return value === null ? "—" : value.toFixed(2);
}

export function formatPercent(value: number | null): string {
  return value === null ? "—" : `${value}%`;
}

export function formatLift(value: number | null): string {
  if (value === null) return "—";
  return `${value >= 0 ? "+" : ""}${oneDecimalFormat.format(value)}%`;
}

export function SurveySourceBadge({ origin }: { origin: "sample" | "imported" }) {
  const isSample = origin === "sample";
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[9.5px] font-bold uppercase tracking-[0.1em] ${
        isSample ? "bg-risk-mid-soft text-risk-mid" : "bg-risk-low-soft text-risk-low"
      }`}
    >
      <span
        className={`h-1.5 w-1.5 rounded-full ${isSample ? "bg-risk-mid" : "bg-risk-low"}`}
        aria-hidden="true"
      />
      {isSample ? "Sample survey" : "Imported survey"}
    </span>
  );
}

export function NPill({ n, className = "" }: { n: number; className?: string }) {
  return (
    <span
      className={`inline-flex items-center rounded-full bg-paper px-1.5 py-0.5 text-[9px] font-semibold tabular-nums text-muted ring-1 ring-line ${className}`}
      title={`n = ${n} respondents / answers for this question`}
    >
      n={n}
    </span>
  );
}

export function DirectionalBadge({
  n,
  threshold = 30,
  className = "",
}: {
  n: number;
  threshold?: number;
  className?: string;
}) {
  if (n >= threshold) return null;
  return (
    <span
      className={`inline-flex items-center rounded-full bg-risk-mid-soft px-1.5 py-0.5 text-[8.5px] font-bold uppercase tracking-[0.06em] text-risk-mid ${className}`}
      title={`n = ${n} < ${threshold}: directional, not statistically significant`}
    >
      Directional
    </span>
  );
}

/** A survey percentage that always carries its n (and Directional when n < 30). */
export function SurveyPercent({
  percent,
  n,
  className = "",
  threshold = 30,
  size = "md",
}: {
  percent: number | null;
  n: number;
  className?: string;
  threshold?: number;
  size?: "sm" | "md" | "lg";
}) {
  const valueClass =
    size === "lg"
      ? "font-display text-[30px] font-semibold leading-none tracking-tight text-ink"
      : size === "sm"
        ? "text-sm font-semibold tabular-nums text-ink"
        : "font-display text-xl font-semibold tabular-nums tracking-tight text-ink";
  return (
    <span className={`inline-flex flex-wrap items-center gap-1.5 ${className}`}>
      <span className={valueClass}>{formatPercent(percent)}</span>
      <NPill n={n} />
      <DirectionalBadge n={n} threshold={threshold} />
    </span>
  );
}

export function AssumptionBadge({ label = "Assumption" }: { label?: string }) {
  return (
    <span className="inline-flex items-center rounded-full bg-paper px-2 py-0.5 text-[8.5px] font-bold uppercase tracking-[0.08em] text-muted ring-1 ring-line">
      {label}
    </span>
  );
}

export function Tag({
  children,
  tone = "neutral",
}: {
  children: ReactNode;
  tone?: "neutral" | "brand" | "sample" | "live" | "dark";
}) {
  const styles = {
    neutral: "bg-paper text-muted ring-1 ring-line",
    brand: "bg-brand-soft text-brand-deep",
    sample: "bg-risk-mid-soft text-risk-mid",
    live: "bg-risk-low-soft text-risk-low",
    dark: "bg-ink text-paper",
  }[tone];
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[9px] font-bold uppercase tracking-[0.08em] ${styles}`}
    >
      {children}
    </span>
  );
}

export function Card({
  id,
  eyebrow,
  title,
  description,
  tags,
  children,
  className = "",
}: {
  id?: string;
  eyebrow?: string;
  title: string;
  description?: ReactNode;
  tags?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section
      id={id}
      className={`scroll-mt-24 rounded-3xl border border-line bg-card p-4 shadow-[0_1px_0_rgba(31,26,23,0.03)] sm:p-5 lg:p-6 ${className}`}
      aria-labelledby={id ? `${id}-title` : undefined}
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          {eyebrow ? (
            <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-brand-deep">
              {eyebrow}
            </p>
          ) : null}
          <h2
            id={id ? `${id}-title` : undefined}
            className="mt-1 font-display text-xl font-semibold leading-tight tracking-tight text-ink sm:text-[22px]"
          >
            {title}
          </h2>
          {description ? (
            <p className="mt-1.5 max-w-[62ch] text-[12.5px] leading-relaxed text-muted">
              {description}
            </p>
          ) : null}
        </div>
        {tags ? <div className="flex flex-wrap items-center gap-1.5">{tags}</div> : null}
      </div>
      <div className="mt-4">{children}</div>
    </section>
  );
}

export function MiniBar({
  percent,
  tone = "brand",
  label,
  className = "",
}: {
  percent: number | null;
  tone?: "brand" | "muted" | "risk";
  label: string;
  className?: string;
}) {
  const value = percent === null ? 0 : Math.max(0, Math.min(100, percent));
  const variant = tone === "risk" ? "warning" : tone === "muted" ? "neutral" : "accent";
  return (
    <div className={className}>
      <ProgressBar label={label} value={value} isLabelHidden variant={variant} />
    </div>
  );
}
