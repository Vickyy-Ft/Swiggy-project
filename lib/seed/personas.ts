import { historyKey, mealKey } from "@/lib/format";
import { messDishId } from "@/lib/seed/menu";
import type {
  Day,
  DemoClock,
  PersonaId,
  Profile,
  Rating,
  SkipHistory,
  Slot,
} from "@/lib/types";

export type SeedPersonaId = Exclude<PersonaId, "custom">;

export interface PersonaSeed {
  id: SeedPersonaId;
  tagline: string;
  blurb: string;
  profile: Profile;
  ratingEntries: [dishName: string, rating: Rating][];
  historyEntries: [dishName: string, slot: Slot, skipped: number, total: number][];
  spentThisMonth: number;
  triggerClock: DemoClock;
  triggerMeal: { day: Day; slot: Slot };
}

/**
 * Three seeded students for the demo. All names, tastes, budgets and habits
 * are fictional. Only Aarav triggers at the default Tue 7:30 PM demo clock;
 * Meera is low-risk on Tuesday dinner (shows targeting) and triggers at Wed
 * lunch; Rohan triggers at Fri dinner.
 */
export const PERSONA_SEEDS: PersonaSeed[] = [
  {
    id: "aarav",
    tagline: "Block A · non-veg · ₹120 meal cap",
    blurb: "Loves a good roll, hates Lauki Kofta night. Skips Tuesday dinner most weeks.",
    profile: {
      id: "aarav",
      name: "Aarav",
      hostelBlock: "A",
      perMealCap: 120,
      monthlyBudget: 2500,
      assumedFees: 15,
      diet: "any",
      highProtein: false,
    },
    spentThisMonth: 1640,
    triggerClock: { day: "Tue", minutes: 19 * 60 + 30 },
    triggerMeal: { day: "Tue", slot: "dinner" },
    ratingEntries: [
      ["Poha & Chai", 3],
      ["Rajma Chawal", 4],
      ["Veg Cutlet", 2],
      ["Aloo Gobhi + Roti", 3],
      ["Idli Sambar", 4],
      ["Chole Chawal", 3],
      ["Onion Pakoda", 2],
      ["Lauki Kofta + Roti", 2],
      ["Upma & Chutney", 2],
      ["Cabbage Pulao + Raita", 3],
      ["Masala Chai + Biscuit", 4],
      ["Egg Curry + Rice", 4],
      ["Aloo Paratha + Curd", 4],
      ["Sambar Rice + Poriyal", 3],
      ["Bread Pakora", 2],
      ["Chicken Curry + Rice", 5],
      ["Masala Dosa", 5],
      ["Veg Biryani + Raita", 3],
      ["Samosa", 4],
      ["Fish Curry + Rice", 2],
      ["Puri Bhaji", 3],
      ["Dal Makhani + Jeera Rice", 4],
      ["Bhel Puri", 4],
      ["Veg Hakka Noodles", 4],
      ["Chole Bhature", 4],
      ["Special Veg Thali", 4],
      ["Fruit Bowl", 2],
      ["Paneer Tikka + Roti", 4],
    ],
    historyEntries: [
      ["Lauki Kofta + Roti", "dinner", 3, 4],
      ["Upma & Chutney", "breakfast", 2, 3],
      ["Fish Curry + Rice", "dinner", 2, 4],
      ["Onion Pakoda", "snacks", 1, 4],
      ["Veg Cutlet", "snacks", 1, 4],
      ["Cabbage Pulao + Raita", "lunch", 1, 3],
    ],
  },
  {
    id: "meera",
    tagline: "Block B · veg · high-protein · ₹140 meal cap",
    blurb: "Vegetarian, trains in the evening and wants 20 g+ protein. Cabbage Pulao is her villain.",
    profile: {
      id: "meera",
      name: "Meera",
      hostelBlock: "B",
      perMealCap: 140,
      monthlyBudget: 3000,
      assumedFees: 15,
      diet: "veg",
      highProtein: true,
    },
    spentThisMonth: 1250,
    triggerClock: { day: "Wed", minutes: 12 * 60 + 45 },
    triggerMeal: { day: "Wed", slot: "lunch" },
    ratingEntries: [
      ["Poha & Chai", 4],
      ["Rajma Chawal", 4],
      ["Veg Cutlet", 3],
      ["Aloo Gobhi + Roti", 4],
      ["Idli Sambar", 5],
      ["Chole Chawal", 4],
      ["Onion Pakoda", 3],
      ["Lauki Kofta + Roti", 4],
      ["Upma & Chutney", 3],
      ["Cabbage Pulao + Raita", 1],
      ["Masala Chai + Biscuit", 4],
      ["Aloo Paratha + Curd", 4],
      ["Sambar Rice + Poriyal", 4],
      ["Bread Pakora", 3],
      ["Masala Dosa", 5],
      ["Veg Biryani + Raita", 4],
      ["Samosa", 3],
      ["Puri Bhaji", 4],
      ["Dal Makhani + Jeera Rice", 4],
      ["Bhel Puri", 4],
      ["Veg Hakka Noodles", 3],
      ["Chole Bhature", 4],
      ["Special Veg Thali", 4],
      ["Fruit Bowl", 3],
      ["Paneer Tikka + Roti", 5],
    ],
    historyEntries: [
      ["Cabbage Pulao + Raita", "lunch", 4, 5],
      ["Upma & Chutney", "breakfast", 1, 4],
      ["Lauki Kofta + Roti", "dinner", 0, 3],
      ["Bread Pakora", "snacks", 1, 4],
    ],
  },
  {
    id: "rohan",
    tagline: "Block C · non-veg · ₹99 meal cap",
    blurb: "Runs on a tight monthly budget. Fish Curry Friday is the night he orders out.",
    profile: {
      id: "rohan",
      name: "Rohan",
      hostelBlock: "C",
      perMealCap: 99,
      monthlyBudget: 1800,
      assumedFees: 15,
      diet: "any",
      highProtein: false,
    },
    spentThisMonth: 980,
    triggerClock: { day: "Fri", minutes: 20 * 60 },
    triggerMeal: { day: "Fri", slot: "dinner" },
    ratingEntries: [
      ["Poha & Chai", 3],
      ["Rajma Chawal", 4],
      ["Veg Cutlet", 2],
      ["Aloo Gobhi + Roti", 3],
      ["Idli Sambar", 3],
      ["Chole Chawal", 4],
      ["Onion Pakoda", 4],
      ["Lauki Kofta + Roti", 3],
      ["Upma & Chutney", 2],
      ["Cabbage Pulao + Raita", 2],
      ["Masala Chai + Biscuit", 4],
      ["Egg Curry + Rice", 4],
      ["Aloo Paratha + Curd", 3],
      ["Sambar Rice + Poriyal", 3],
      ["Bread Pakora", 4],
      ["Chicken Curry + Rice", 5],
      ["Masala Dosa", 4],
      ["Veg Biryani + Raita", 4],
      ["Samosa", 3],
      ["Fish Curry + Rice", 2],
      ["Puri Bhaji", 3],
      ["Dal Makhani + Jeera Rice", 5],
      ["Bhel Puri", 4],
      ["Veg Hakka Noodles", 4],
      ["Chole Bhature", 4],
      ["Special Veg Thali", 3],
      ["Fruit Bowl", 2],
      ["Paneer Tikka + Roti", 3],
    ],
    historyEntries: [
      ["Fish Curry + Rice", "dinner", 4, 5],
      ["Upma & Chutney", "breakfast", 2, 4],
      ["Lauki Kofta + Roti", "dinner", 1, 3],
      ["Paneer Tikka + Roti", "dinner", 1, 3],
      ["Chole Bhature", "breakfast", 0, 2],
    ],
  },
];

export function getPersonaSeed(id: SeedPersonaId): PersonaSeed {
  const seed = PERSONA_SEEDS.find((entry) => entry.id === id);
  if (!seed) throw new Error(`Unknown persona: ${id}`);
  return seed;
}

export function buildPersonaRatings(seed: PersonaSeed): Record<string, Rating> {
  const ratings: Record<string, Rating> = {};
  for (const [dishName, rating] of seed.ratingEntries) {
    ratings[messDishId(dishName)] = rating;
  }
  return ratings;
}

export function buildPersonaHistory(seed: PersonaSeed): Record<string, SkipHistory> {
  const history: Record<string, SkipHistory> = {};
  for (const [dishName, slot, skipped, total] of seed.historyEntries) {
    history[historyKey(messDishId(dishName), slot)] = { skipped, total };
  }
  return history;
}

export function triggerMealKey(seed: PersonaSeed): string {
  return mealKey(seed.triggerMeal.day, seed.triggerMeal.slot);
}

export function defaultOnboardingProfile(): Profile {
  return {
    id: "custom",
    name: "",
    hostelBlock: "A",
    perMealCap: 120,
    monthlyBudget: 2500,
    assumedFees: 15,
    diet: "any",
    highProtein: false,
  };
}
