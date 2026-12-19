import { DAYS, SLOTS, type Day, type Slot, type WeekMenu } from "@/lib/types";

/**
 * Transcription of data/mess-menu.jpg (HOSTEL MESS MENU, 19 Dec – 25 Dec 2026).
 * Used by `npm run capture` to report whether the vision parse matches the
 * photo, and by tests. Wording follows the printed board.
 */
export const PHOTO_MENU_EXPECTATION: Record<Day, Record<Slot, string>> = {
  Mon: {
    breakfast: "Idli + Chutney",
    lunch: "Sambar Rice + Poriyal",
    snacks: "Tea + Biscuit",
    dinner: "Chapathi + Dal",
  },
  Tue: {
    breakfast: "Dosa + Chutney",
    lunch: "Veg Pulao + Raita",
    snacks: "Evening Snacks (Samosa)",
    dinner: "Rice + Sambar",
  },
  Wed: {
    breakfast: "Pongal + Chutney",
    lunch: "Curd Rice + Pickle",
    snacks: "Tea + Bun",
    dinner: "Chapathi + Mixed Veg",
  },
  Thu: {
    breakfast: "Idli + Sambar",
    lunch: "Tomato Rice + Raitha",
    snacks: "Tea + Cookies",
    dinner: "Rice + Rasam",
  },
  Fri: {
    breakfast: "Dosa + Chutney",
    lunch: "Veg Biryani + Raita",
    snacks: "Tifin (Vada)",
    dinner: "Chapathi + Dal Fry",
  },
  Sat: {
    breakfast: "Pongal + Chutney",
    lunch: "Sambar Rice + Poriyal",
    snacks: "Tea + Biscuits",
    dinner: "Rice + Curd",
  },
  Sun: {
    breakfast: "Idli + Chutney",
    lunch: "Curd Rice + Pickle",
    snacks: "Tea + Bun",
    dinner: "Chapathi + Sambar",
  },
};

/** Tolerant comparison: case, punctuation, "&" vs "+", brackets and spacing. */
export function normalizeDishText(text: string): string {
  return text
    .toLowerCase()
    .replace(/&/g, " + ")
    .replace(/[^a-z0-9+]+/g, " ")
    .replace(/\s*\+\s*/g, " + ")
    .trim()
    .replace(/\s+/g, " ");
}

export interface PhotoMismatch {
  day: Day;
  slot: Slot;
  expected: string;
  actual: string;
}

export interface PhotoMatchResult {
  matches: boolean;
  matchedCells: number;
  totalCells: number;
  mismatches: PhotoMismatch[];
}

export function compareMenuToPhoto(
  menu: WeekMenu,
  expected: Record<Day, Record<Slot, string>> = PHOTO_MENU_EXPECTATION,
): PhotoMatchResult {
  const mismatches: PhotoMismatch[] = [];
  let matchedCells = 0;
  let totalCells = 0;
  for (const day of DAYS) {
    for (const slot of SLOTS) {
      totalCells += 1;
      const want = expected[day][slot];
      const got = menu[day][slot].name;
      if (normalizeDishText(want) === normalizeDishText(got)) {
        matchedCells += 1;
      } else {
        mismatches.push({ day, slot, expected: want, actual: got });
      }
    }
  }
  return { matches: mismatches.length === 0, matchedCells, totalCells, mismatches };
}

/** Plain-text grid used in the capture report. */
export function formatMenuGrid(menu: WeekMenu): string {
  const names = SLOTS.map((slot) => slot.charAt(0).toUpperCase() + slot.slice(1));
  const rows = DAYS.map((day) => {
    const cells = SLOTS.map((slot) => {
      const dish = menu[day][slot];
      return `${dish.isVeg ? "V" : "N"} ${dish.name}`;
    });
    return `${day.padEnd(3)} | ${cells.join(" | ")}`;
  });
  return [`Day | ${names.join(" | ")}`, ...rows].join("\n");
}
