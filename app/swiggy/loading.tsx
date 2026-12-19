import { BrandMark, SparkleIcon } from "@/components/student/icons";
import { SimBadge } from "@/components/student/ui";

export default function SwiggyDashboardLoading() {
  return (
    <div className="min-h-dvh bg-paper text-ink">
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
          <SimBadge />
        </div>
      </header>

      <main
        className="mx-auto max-w-[1240px] px-4 pb-14 pt-7 sm:px-5 lg:px-8 lg:pt-10"
        aria-busy="true"
        aria-live="polite"
      >
        <p className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.14em] text-brand-deep">
          <SparkleIcon className="h-3.5 w-3.5" />
          Loading survey evidence…
        </p>
        <div className="mt-3 h-9 w-full max-w-[560px] animate-pulse rounded-xl bg-line/50 sm:h-11" />
        <div className="mt-3 h-4 w-full max-w-[520px] animate-pulse rounded-lg bg-line/40" />
        <div className="mt-2 h-4 w-full max-w-[430px] animate-pulse rounded-lg bg-line/40" />

        <div className="mt-6 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {[0, 1, 2, 3].map((item) => (
            <div
              key={item}
              className="rounded-2xl border border-line bg-card p-3.5 sm:p-4"
            >
              <div className="h-3 w-24 animate-pulse rounded bg-line/50" />
              <div className="mt-3 h-8 w-28 animate-pulse rounded-lg bg-line/45" />
              <div className="mt-2.5 h-3 w-36 animate-pulse rounded bg-line/35" />
            </div>
          ))}
        </div>

        <div className="mt-5 grid gap-5 lg:grid-cols-[minmax(0,1.55fr)_minmax(0,1fr)]">
          <div className="min-h-[360px] animate-pulse rounded-3xl border border-line bg-card p-5" />
          <div className="min-h-[360px] animate-pulse rounded-3xl border border-line bg-card p-5" />
        </div>
        <div className="mt-5 min-h-[280px] animate-pulse rounded-3xl border border-line bg-card p-5" />
      </main>

      <footer className="border-t border-line bg-paper">
        <div className="mx-auto max-w-[1240px] px-4 py-6 text-[10.5px] leading-relaxed text-muted sm:px-5 lg:px-8">
          <span className="font-semibold text-ink">Prototype, not affiliated with Swiggy.</span>{" "}
          Loading the survey data and modelled assumptions…
        </div>
      </footer>
    </div>
  );
}
