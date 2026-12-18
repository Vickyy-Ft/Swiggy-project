"use client";

import { useEffect, useState, type ReactNode } from "react";
import type { Day, Slot } from "@/lib/types";
import type { Screen } from "@/lib/state/types";
import { useRescue } from "@/lib/state/store";
import { BottomNav, LoadingScreen, PhoneShell } from "@/components/student/PhoneChrome";
import { EditorialPanel } from "@/components/student/EditorialPanel";
import { DemoControls } from "@/components/student/DemoControls";
import { Onboarding } from "@/components/student/Onboarding";
import { DishSheet, WeekScreen } from "@/components/student/WeekView";
import { TonightScreen } from "@/components/student/TonightView";
import { CartScreen } from "@/components/student/CartView";

export function StudentExperience({ showDemoControls = true }: { showDemoControls?: boolean }) {
  const { state, navigate } = useRescue();
  const [selected, setSelected] = useState<{ day: Day; slot: Slot } | null>(null);

  const handleNavigate = (screen: Screen) => {
    setSelected(null);
    navigate(screen);
  };

  const screen = state?.screen ?? null;
  const orderId = state?.order?.orderId ?? null;

  // Each screen starts at its top; the shell keeps one scroll container.
  useEffect(() => {
    const scroller = document.querySelector<HTMLElement>(".phone-scroll");
    if (scroller) scroller.scrollTop = 0;
  }, [screen, orderId]);

  let content: ReactNode;
  if (!state || !screen) {
    content = <LoadingScreen />;
  } else if (screen === "onboarding") {
    content = <Onboarding />;
  } else if (screen === "week") {
    content = <WeekScreen onSelect={(day, slot) => setSelected({ day, slot })} />;
  } else if (screen === "tonight") {
    content = <TonightScreen />;
  } else {
    content = <CartScreen />;
  }

  const overlay =
    selected && state && screen === "week" ? (
      <DishSheet
        day={selected.day}
        slot={selected.slot}
        onClose={() => setSelected(null)}
      />
    ) : null;

  const nav =
    state && screen !== "onboarding" ? <BottomNav onNavigate={handleNavigate} /> : null;

  return (
    <div className="min-h-dvh overflow-x-clip bg-paper text-ink lg:grid lg:grid-cols-[minmax(0,1fr)_500px]">
      <EditorialPanel />
      <main className="relative flex min-h-dvh flex-col lg:items-center lg:justify-center lg:px-6 lg:py-6">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute right-[-6rem] top-[8%] hidden h-[420px] w-[420px] rounded-full bg-brand/10 blur-3xl lg:block"
        />
        <PhoneShell nav={nav} overlay={overlay}>
          {content}
        </PhoneShell>
      </main>
      <DemoControls visible={showDemoControls} />
    </div>
  );
}
