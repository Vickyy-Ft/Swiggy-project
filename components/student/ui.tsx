import type { ReactNode } from "react";
import type { RiskLevel } from "@/lib/types";
import { StarIcon } from "@/components/student/icons";

export const RISK_STYLE: Record<
  RiskLevel,
  { label: string; text: string; soft: string; dot: string; bar: string; border: string; chip: string }
> = {
  low: {
    label: "Low risk",
    text: "text-risk-low",
    soft: "bg-risk-low-soft",
    dot: "bg-risk-low",
    bar: "bg-risk-low",
    border: "border-risk-low/25",
    chip: "bg-risk-low-soft text-risk-low",
  },
  medium: {
    label: "Medium risk",
    text: "text-risk-mid",
    soft: "bg-risk-mid-soft",
    dot: "bg-risk-mid",
    bar: "bg-risk-mid",
    border: "border-risk-mid/30",
    chip: "bg-risk-mid-soft text-risk-mid",
  },
  high: {
    label: "High risk",
    text: "text-risk-high",
    soft: "bg-risk-high-soft",
    dot: "bg-risk-high",
    bar: "bg-risk-high",
    border: "border-risk-high/25",
    chip: "bg-risk-high-soft text-risk-high",
  },
};

export function RiskPill({ risk, label }: { risk: RiskLevel; label?: string }) {
  const style = RISK_STYLE[risk];
  return (
    <span
      className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold ${style.chip}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${style.dot}`} />
      {label ?? style.label}
    </span>
  );
}

export function RiskMeter({ probability, risk }: { probability: number; risk: RiskLevel }) {
  const style = RISK_STYLE[risk];
  return (
    <div
      className="relative h-2 w-full overflow-hidden rounded-full bg-line"
      role="meter"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(probability * 100)}
      aria-label="Predicted skip risk"
    >
      <div
        className={`h-full rounded-full transition-[width] duration-500 ease-out ${style.bar}`}
        style={{ width: `${Math.max(4, Math.round(probability * 100))}%` }}
      />
      <span
        className="absolute inset-y-0 left-[60%] w-[1.5px] -translate-x-1/2 bg-ink/25"
        aria-hidden="true"
      />
    </div>
  );
}

export function VegMark({
  isVeg,
  className = "",
}: {
  isVeg: boolean;
  className?: string;
}) {
  return (
    <span
      className={`inline-flex h-3.5 w-3.5 shrink-0 items-center justify-center rounded-[3px] border-[1.5px] ${
        isVeg ? "border-risk-low" : "border-risk-high"
      } ${className}`}
      role="img"
      aria-label={isVeg ? "Vegetarian" : "Non-vegetarian"}
      title={isVeg ? "Veg" : "Non-veg"}
    >
      <span
        className={`h-1.5 w-1.5 rounded-full ${isVeg ? "bg-risk-low" : "bg-risk-high"}`}
      />
    </span>
  );
}

export function Stars({
  value,
  onChange,
  size = "md",
  label = "Rate this dish",
}: {
  value: number | null;
  onChange?: (rating: 1 | 2 | 3 | 4 | 5) => void;
  size?: "sm" | "md" | "lg";
  label?: string;
}) {
  const dimension = size === "lg" ? "h-8 w-8" : size === "sm" ? "h-3.5 w-3.5" : "h-6 w-6";
  if (!onChange) {
    return (
      <span className="inline-flex items-center gap-0.5 text-brand" aria-label={`Rated ${value ?? 0} of 5`}>
        {[1, 2, 3, 4, 5].map((star) => (
          <StarIcon
            key={star}
            filled={value != null && star <= value}
            className={`${dimension} ${value != null && star <= value ? "text-brand" : "text-line-strong"}`}
          />
        ))}
      </span>
    );
  }
  return (
    <div className="inline-flex items-center gap-1" role="group" aria-label={label}>
      {([1, 2, 3, 4, 5] as const).map((star) => {
        const selected = value != null && star <= value;
        return (
          <button
            key={star}
            type="button"
            onClick={() => onChange(star)}
            aria-label={`${star} star${star === 1 ? "" : "s"}`}
            aria-pressed={value === star}
            className="focus-ring rounded-lg p-1 transition-transform active:scale-90"
          >
            <StarIcon
              filled={selected}
              className={`${dimension} ${selected ? "text-brand" : "text-line-strong hover:text-brand/60"}`}
            />
          </button>
        );
      })}
    </div>
  );
}

export function SimBadge({ className = "" }: { className?: string }) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border border-brand/30 bg-brand-soft px-2 py-0.5 text-[9.5px] font-bold uppercase tracking-[0.09em] text-brand-deep ${className}`}
    >
      <span className="h-1.5 w-1.5 rounded-full bg-brand" aria-hidden="true" />
      Simulated data
    </span>
  );
}

export function MockOnlyNote({ children }: { children: ReactNode }) {
  return (
    <p className="mt-2 flex items-start gap-1.5 text-[11px] leading-snug text-muted">
      <span
        className="mt-[1px] inline-flex shrink-0 items-center rounded-[4px] bg-paper px-1.5 py-0.5 text-[9.5px] font-bold uppercase tracking-[0.06em] text-muted ring-1 ring-line"
      >
        Mock only
      </span>
      <span>{children}</span>
    </p>
  );
}

export function MobileFooter() {
  return (
    <footer className="px-5 pb-6 pt-4 text-center text-[11px] leading-relaxed text-faint lg:hidden">
      Prototype, not affiliated with Swiggy. All data is simulated.
    </footer>
  );
}
