"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { SLOT_LABELS } from "@/lib/types";
import { formatClock } from "@/lib/format";
import { useRescue } from "@/lib/state/store";
import type { Screen } from "@/lib/state/types";
import {
  ArrowUpRightIcon,
  BagIcon,
  BellIcon,
  BrandMark,
  CalendarIcon,
  PencilIcon,
} from "@/components/student/icons";
import { SimBadge } from "@/components/student/ui";

export function PhoneShell({
  children,
  nav,
  overlay,
}: {
  children: ReactNode;
  nav?: ReactNode;
  overlay?: ReactNode;
}) {
  return (
    <div className="relative mx-auto w-full lg:w-[430px]">
      <div className="relative overflow-hidden bg-paper lg:h-[min(860px,calc(100dvh-3rem))] lg:rounded-[3rem] lg:border-[10px] lg:border-ink lg:shadow-[0_44px_90px_-36px_rgba(31,26,23,0.55),0_0_0_1px_rgba(31,26,23,0.08)]">
        <div className="flex h-dvh flex-col lg:h-full">
          <div className="phone-scroll relative flex-1 overflow-y-auto overscroll-contain">
            {children}
          </div>
          {nav}
        </div>
        {overlay}
      </div>
    </div>
  );
}

export function AppHeader() {
  const { state, currentSlot, startOnboarding } = useRescue();
  if (!state) return null;
  return (
    <header className="sticky top-0 z-20 flex items-center justify-between gap-2 border-b border-line/80 bg-paper/90 px-5 py-3 backdrop-blur-md">
      <div className="flex min-w-0 items-center gap-2.5">
        <BrandMark className="h-8 w-8 rounded-[9px]" />
        <div className="min-w-0">
          <p className="font-display text-[15px] font-semibold leading-none tracking-tight text-ink">
            Mess Rescue
          </p>
          <p className="mt-1 truncate text-[11px] font-medium text-muted">
            {formatClock(state.clock)} · {SLOT_LABELS[currentSlot]}
          </p>
        </div>
      </div>
      <div className="flex shrink-0 items-center gap-1.5">
        <SimBadge />
        <Link
          href="/swiggy"
          aria-label="Swiggy-side dashboard"
          title="Swiggy-side dashboard"
          className="focus-ring grid h-8 w-8 place-items-center rounded-full border border-line bg-card text-ink transition hover:border-line-strong"
        >
          <ArrowUpRightIcon className="h-3.5 w-3.5" />
        </Link>
        <button
          type="button"
          onClick={() => startOnboarding("edit")}
          aria-label="Edit setup"
          title="Edit setup"
          className="focus-ring grid h-8 w-8 place-items-center rounded-full border border-line bg-card text-ink transition hover:border-line-strong"
        >
          <PencilIcon className="h-3.5 w-3.5" />
        </button>
      </div>
    </header>
  );
}

function NavItem({
  active,
  label,
  icon,
  onClick,
  dot,
  count,
}: {
  active: boolean;
  label: string;
  icon: ReactNode;
  onClick: () => void;
  dot?: boolean;
  count?: number;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-current={active ? "page" : undefined}
      className={`focus-ring flex w-full flex-col items-center gap-1 rounded-2xl px-2 py-2 text-[11px] font-semibold transition ${
        active
          ? "bg-brand-soft text-ink [&_svg]:text-brand-deep"
          : "text-muted hover:bg-paper hover:text-ink [&_svg]:text-muted"
      }`}
    >
      <span className="relative">
        {icon}
        {dot ? (
          <span className="absolute -right-1.5 -top-0.5 h-2 w-2 rounded-full bg-brand ring-2 ring-card" />
        ) : null}
      </span>
      <span className="flex items-center gap-1">
        {label}
        {count && count > 0 ? (
          <span className="inline-flex min-w-[16px] items-center justify-center rounded-full bg-ink px-1 text-[10px] font-bold leading-4 text-paper">
            {count}
          </span>
        ) : null}
      </span>
    </button>
  );
}

export function BottomNav({ onNavigate }: { onNavigate?: (screen: Screen) => void }) {
  const { state, navigate, currentMealKey } = useRescue();
  if (!state) return null;

  const go = (screen: Screen) => {
    onNavigate?.(screen);
    navigate(screen);
  };

  const cartCount =
    state.cartAdded && state.cart && !state.order
      ? state.cart.items.reduce((sum, line) => sum + line.quantity, 0)
      : 0;
  const hasUnopenedNudge = Boolean(
    state.rescue &&
      state.rescue.mealKey === currentMealKey &&
      state.rescue.picks.length > 0 &&
      !state.nudgeOpened &&
      !state.order,
  );

  return (
    <nav
      aria-label="Student app"
      className="relative z-20 border-t border-line bg-card/95 px-3 pb-[max(env(safe-area-inset-bottom),10px)] pt-2 backdrop-blur-md"
    >
      <ul className="grid grid-cols-3 gap-1">
        <li>
          <NavItem
            active={state.screen === "week"}
            label="This week"
            icon={<CalendarIcon className="h-5 w-5" />}
            onClick={() => go("week")}
          />
        </li>
        <li>
          <NavItem
            active={state.screen === "tonight"}
            label="Now"
            icon={<BellIcon className="h-5 w-5" />}
            onClick={() => go("tonight")}
            dot={hasUnopenedNudge}
          />
        </li>
        <li>
          <NavItem
            active={state.screen === "cart"}
            label="Cart"
            icon={<BagIcon className="h-5 w-5" />}
            onClick={() => go("cart")}
            count={cartCount}
          />
        </li>
      </ul>
    </nav>
  );
}

export function LoadingScreen() {
  return (
    <div className="flex min-h-[72dvh] flex-col items-center justify-center gap-3 px-8 text-center">
      <span className="animate-pulse-ring rounded-[14px]">
        <BrandMark className="h-12 w-12 rounded-[14px]" />
      </span>
      <p className="mt-1 font-display text-lg font-semibold tracking-tight text-ink">
        Waking up your mess week…
      </p>
      <p className="text-xs text-muted">Loading your saved setup from this browser.</p>
    </div>
  );
}
