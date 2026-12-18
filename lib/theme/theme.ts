import { defineTheme } from "@astryxdesign/core/theme";
import { neutralTheme } from "@astryxdesign/theme-neutral";

/**
 * Mess Rescue theme: built on Astryx's neutral theme with the brief's warm
 * paper canvas, white cards and orange accent. Built to CSS with
 * `npx astryx theme build lib/theme/theme.ts --out lib/theme/mess-rescue.css`.
 */
export const messRescueTheme = defineTheme({
  name: "mess-rescue",
  extends: neutralTheme,
  tokens: {
    "--color-accent": ["#FC8019", "#FC8019"],
    "--color-on-accent": ["#1F1A17", "#1F1A17"],
    "--color-background-body": ["#FAF6F1", "#FAF6F1"],
    "--color-background-card": ["#FFFFFF", "#FFFFFF"],
    "--color-background-surface": ["#FFFFFF", "#FFFFFF"],
    "--color-text-primary": ["#1F1A17", "#1F1A17"],
    "--color-text-secondary": ["#7A6F68", "#7A6F68"],
  },
});
