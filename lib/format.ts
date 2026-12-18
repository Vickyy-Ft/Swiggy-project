import type { Day, DemoClock, Slot } from "@/lib/types";
import { DAY_LABELS, SLOT_LABELS } from "@/lib/types";

export function slugify(value: string): string {
  return value
    .toLowerCase()
    .replace(/&/g, "and")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export function mealKey(day: Day, slot: Slot): string {
  return `${day}:${slot}`;
}

export function parseMealKey(key: string): { day: Day; slot: Slot } | null {
  const [day, slot] = key.split(":");
  const days: Day[] = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
  const slots: Slot[] = ["breakfast", "lunch", "snacks", "dinner"];
  if (!days.includes(day as Day) || !slots.includes(slot as Slot)) return null;
  return { day: day as Day, slot: slot as Slot };
}

export function historyKey(dishId: string, slot: Slot): string {
  return `${dishId}:${slot}`;
}

export function dishIdFromHistoryKey(key: string): string {
  return key.slice(0, key.lastIndexOf(":"));
}

export function slotFromHistoryKey(key: string): Slot {
  return key.slice(key.lastIndexOf(":") + 1) as Slot;
}

const DAY_SHORT: Record<Day, string> = {
  Mon: "Mon",
  Tue: "Tue",
  Wed: "Wed",
  Thu: "Thu",
  Fri: "Fri",
  Sat: "Sat",
  Sun: "Sun",
};

export function formatTime12h(minutes: number): string {
  const normalized = ((minutes % 1440) + 1440) % 1440;
  const h24 = Math.floor(normalized / 60);
  const mins = normalized % 60;
  const suffix = h24 >= 12 ? "PM" : "AM";
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return `${h12}:${String(mins).padStart(2, "0")} ${suffix}`;
}

/** "Tue 7:30 PM" */
export function formatClock(clock: DemoClock): string {
  return `${DAY_SHORT[clock.day]} ${formatTime12h(clock.minutes)}`;
}

/** Meals switch at 10:30, 15:00 and 18:30. */
export function slotForMinutes(minutes: number): Slot {
  const m = ((minutes % 1440) + 1440) % 1440;
  if (m < 10 * 60 + 30) return "breakfast";
  if (m < 15 * 60) return "lunch";
  if (m < 18 * 60 + 30) return "snacks";
  return "dinner";
}

/** "Tuesday dinner" */
export function formatMealLabel(day: Day, slot: Slot): string {
  return `${DAY_LABELS[day]} ${SLOT_LABELS[slot].toLowerCase()}`;
}

/** "Tonight's mess" for evening meals, "Today's lunch" / "Today's breakfast" otherwise. */
export function messHeading(slot: Slot): string {
  if (slot === "dinner" || slot === "snacks") return "Tonight's mess";
  return slot === "lunch" ? "Today's lunch" : "Today's breakfast";
}

/** Same phrase in lowercase, for use mid-sentence. */
export function messPhrase(slot: Slot): string {
  return messHeading(slot).toLowerCase();
}

export function formatRupees(amount: number): string {
  return `₹${Math.round(amount).toLocaleString("en-IN")}`;
}

export function formatPercent(ratio: number): string {
  return `${Math.round(ratio * 100)}%`;
}

export function initialsOf(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  return parts
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export function compactArgs(args: Record<string, unknown>): string {
  const entries = Object.entries(args).filter(([, value]) => value !== undefined);
  if (entries.length === 0) return "no args";
  return entries
    .map(([key, value]) => {
      if (typeof value === "string") return `${key}="${value}"`;
      if (Array.isArray(value)) return `${key}=[${value.length}]`;
      if (value && typeof value === "object") return `${key}={…}`;
      return `${key}=${String(value)}`;
    })
    .join(" · ");
}
