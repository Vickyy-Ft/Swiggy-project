"use client";

import { Theme } from "@astryxdesign/core/theme";
import { messRescueTheme } from "@/lib/theme/mess-rescue";
import { RescueProvider } from "@/lib/state/store";

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  return (
    <Theme theme={messRescueTheme} mode="light">
      {children}
    </Theme>
  );
}

export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <ThemeProvider>
      <RescueProvider>{children}</RescueProvider>
    </ThemeProvider>
  );
}
