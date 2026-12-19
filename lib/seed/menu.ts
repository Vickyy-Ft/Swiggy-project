import { slugify } from "@/lib/format";
import type { Day, DayMenu, MenuDish, Slot, WeekMenu } from "@/lib/types";
import { DAYS, SLOTS } from "@/lib/types";

type DishSpec = [name: string, isVeg: boolean];

/**
 * Sample week at a fictional hostel mess. All dishes and ratings are fake
 * fixtures for the prototype. IDs are prefixed `mess-` so they never collide
 * with Swiggy mock menu item IDs.
 */
const SAMPLE_WEEK: Record<Day, Record<Slot, DishSpec>> = {
  Mon: {
    breakfast: ["Poha & Chai", true],
    lunch: ["Rajma Chawal", true],
    snacks: ["Veg Cutlet", true],
    dinner: ["Aloo Gobhi + Roti", true],
  },
  Tue: {
    breakfast: ["Idli Sambar", true],
    lunch: ["Chole Chawal", true],
    snacks: ["Onion Pakoda", true],
    dinner: ["Lauki Kofta + Roti", true],
  },
  Wed: {
    breakfast: ["Upma & Chutney", true],
    lunch: ["Cabbage Pulao + Raita", true],
    snacks: ["Masala Chai + Biscuit", true],
    dinner: ["Egg Curry + Rice", false],
  },
  Thu: {
    breakfast: ["Aloo Paratha + Curd", true],
    lunch: ["Sambar Rice + Poriyal", true],
    snacks: ["Bread Pakora", true],
    dinner: ["Chicken Curry + Rice", false],
  },
  Fri: {
    breakfast: ["Masala Dosa", true],
    lunch: ["Veg Biryani + Raita", true],
    snacks: ["Samosa", true],
    dinner: ["Fish Curry + Rice", false],
  },
  Sat: {
    breakfast: ["Puri Bhaji", true],
    lunch: ["Dal Makhani + Jeera Rice", true],
    snacks: ["Bhel Puri", true],
    dinner: ["Veg Hakka Noodles", true],
  },
  Sun: {
    breakfast: ["Chole Bhature", true],
    lunch: ["Special Veg Thali", true],
    snacks: ["Fruit Bowl", true],
    dinner: ["Paneer Tikka + Roti", true],
  },
};

export function messDishId(name: string): string {
  return `mess-${slugify(name)}`;
}

export function makeDish(name: string, isVeg: boolean, originalName?: string): MenuDish {
  const dish: MenuDish = { id: messDishId(name), name: name.trim(), isVeg };
  const original = originalName?.trim();
  if (original && original.toLowerCase() !== dish.name.toLowerCase()) {
    dish.originalName = original;
  }
  return dish;
}

export function buildSampleWeekMenu(): WeekMenu {
  const menu = {} as WeekMenu;
  for (const day of DAYS) {
    const dayMenu = {} as DayMenu;
    for (const slot of SLOTS) {
      const [name, isVeg] = SAMPLE_WEEK[day][slot];
      dayMenu[slot] = makeDish(name, isVeg);
    }
    menu[day] = dayMenu;
  }
  return menu;
}

/** Find an existing dish in the sample menu by cell, used when editing names. */
export function sampleDishAt(day: Day, slot: Slot): MenuDish {
  const [name, isVeg] = SAMPLE_WEEK[day][slot];
  return makeDish(name, isVeg);
}
