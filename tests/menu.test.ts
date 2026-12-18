import { describe, expect, it } from "vitest";
import { formatClock, formatMealLabel, formatTime12h, mealKey, messHeading, messPhrase, parseMealKey, slotForMinutes } from "@/lib/format";
import { couponSchema, restaurantSchema, weekMenuSchema } from "@/lib/schemas";
import { buildSampleWeekMenu, messDishId, sampleDishAt } from "@/lib/seed/menu";
import {
  MOCK_COUPONS,
  MOCK_MENU_ITEMS,
  MOCK_RESTAURANTS,
  getMockMenuItem,
  getMockRestaurant,
} from "@/lib/seed/swiggy";
import { CATEGORY_LABEL, DAYS, SLOTS, TRACKING_STAGES, isRating } from "@/lib/types";

describe("sample mess week", () => {
  it("has all 7 days × 4 slots with named dishes and veg flags", () => {
    const menu = buildSampleWeekMenu();
    expect(weekMenuSchema.safeParse(menu).success).toBe(true);
    expect(Object.keys(menu)).toEqual([...DAYS]);
    let count = 0;
    const dishIds = new Set<string>();
    for (const day of DAYS) {
      expect(Object.keys(menu[day])).toEqual([...SLOTS]);
      for (const slot of SLOTS) {
        const dish = menu[day][slot];
        expect(dish.id).toMatch(/^mess-/);
        expect(dish.name.trim().length).toBeGreaterThan(0);
        expect(typeof dish.isVeg).toBe("boolean");
        dishIds.add(dish.id);
        count += 1;
      }
    }
    expect(count).toBe(28);
    expect(dishIds.size).toBe(28);
  });

  it("contains the seeded trigger dishes and veg flags used by personas", () => {
    const menu = buildSampleWeekMenu();
    expect(menu.Tue.dinner).toEqual({
      id: "mess-lauki-kofta-roti",
      name: "Lauki Kofta + Roti",
      isVeg: true,
    });
    expect(menu.Mon.lunch.name).toBe("Rajma Chawal");
    expect(menu.Mon.lunch.isVeg).toBe(true);
    expect(menu.Wed.lunch.name).toBe("Cabbage Pulao + Raita");
    expect(menu.Wed.dinner).toEqual({
      id: "mess-egg-curry-rice",
      name: "Egg Curry + Rice",
      isVeg: false,
    });
    expect(menu.Thu.dinner.isVeg).toBe(false);
    expect(menu.Fri.dinner).toEqual({
      id: "mess-fish-curry-rice",
      name: "Fish Curry + Rice",
      isVeg: false,
    });
    // Only non-veg dinners are the differentiator for a veg student.
    const nonVegCells = DAYS.flatMap((day) =>
      SLOTS.filter((slot) => !menu[day][slot].isVeg).map((slot) => `${day}:${slot}`),
    );
    expect(nonVegCells).toEqual(["Wed:dinner", "Thu:dinner", "Fri:dinner"]);
  });

  it("builds stable dish ids and looks up cells", () => {
    expect(messDishId("Lauki Kofta + Roti")).toBe("mess-lauki-kofta-roti");
    expect(messDishId("  Chole Bhature  ")).toBe("mess-chole-bhature");
    expect(sampleDishAt("Sun", "dinner").name).toBe("Paneer Tikka + Roti");
    expect(sampleDishAt("Sun", "dinner").isVeg).toBe(true);
  });

  it("rejects malformed menus", () => {
    const missingDay = structuredClone(buildSampleWeekMenu()) as unknown as Record<string, unknown>;
    delete missingDay.Tue;
    expect(weekMenuSchema.safeParse(missingDay).success).toBe(false);

    const missingSlot = structuredClone(buildSampleWeekMenu());
    delete (missingSlot.Mon as Partial<typeof missingSlot.Mon>).snacks;
    expect(weekMenuSchema.safeParse(missingSlot).success).toBe(false);

    const blankName = structuredClone(buildSampleWeekMenu());
    blankName.Mon.lunch.name = "   ";
    expect(weekMenuSchema.safeParse(blankName).success).toBe(false);

    const badVegFlag = structuredClone(buildSampleWeekMenu()) as unknown as {
      Tue: { dinner: { isVeg: unknown } };
    };
    badVegFlag.Tue.dinner.isVeg = "yes";
    expect(weekMenuSchema.safeParse(badVegFlag).success).toBe(false);
  });
});

describe("time and meal helpers", () => {
  it("switches slots at 10:30, 15:00 and 18:30", () => {
    expect(slotForMinutes(0)).toBe("breakfast");
    expect(slotForMinutes(10 * 60 + 29)).toBe("breakfast");
    expect(slotForMinutes(10 * 60 + 30)).toBe("lunch");
    expect(slotForMinutes(15 * 60 - 1)).toBe("lunch");
    expect(slotForMinutes(15 * 60)).toBe("snacks");
    expect(slotForMinutes(18 * 60 + 29)).toBe("snacks");
    expect(slotForMinutes(18 * 60 + 30)).toBe("dinner");
    expect(slotForMinutes(23 * 60 + 59)).toBe("dinner");
    expect(slotForMinutes(24 * 60)).toBe("breakfast");
    expect(slotForMinutes(-1)).toBe("dinner");
  });

  it("formats clocks and meal labels", () => {
    expect(formatTime12h(0)).toBe("12:00 AM");
    expect(formatTime12h(45)).toBe("12:45 AM");
    expect(formatTime12h(12 * 60)).toBe("12:00 PM");
    expect(formatTime12h(19 * 60 + 30)).toBe("7:30 PM");
    expect(formatClock({ day: "Tue", minutes: 19 * 60 + 30 })).toBe("Tue 7:30 PM");
    expect(formatMealLabel("Tue", "dinner")).toBe("Tuesday dinner");
    expect(mealKey("Tue", "dinner")).toBe("Tue:dinner");
    expect(parseMealKey("Tue:dinner")).toEqual({ day: "Tue", slot: "dinner" });
    expect(parseMealKey("Funday:dinner")).toBeNull();
    expect(parseMealKey("Tue:brunch")).toBeNull();
    expect(parseMealKey("nope")).toBeNull();
  });

  it("uses slot-aware mess headings", () => {
    expect(messHeading("dinner")).toBe("Tonight's mess");
    expect(messHeading("snacks")).toBe("Tonight's mess");
    expect(messHeading("lunch")).toBe("Today's lunch");
    expect(messHeading("breakfast")).toBe("Today's breakfast");
    expect(messPhrase("dinner")).toBe("tonight's mess");
    expect(messPhrase("lunch")).toBe("today's lunch");
  });

  it("validates ratings and tracking stages", () => {
    expect(isRating(1)).toBe(true);
    expect(isRating(5)).toBe(true);
    expect(isRating(0)).toBe(false);
    expect(isRating(6)).toBe(false);
    expect(isRating(3.5)).toBe(false);
    expect(TRACKING_STAGES).toEqual(["Placed", "Preparing", "Out for delivery", "Delivered"]);
  });
});

describe("mock Swiggy fixtures", () => {
  it("has 10 fictional restaurants that pass schema validation", () => {
    expect(MOCK_RESTAURANTS).toHaveLength(10);
    expect(new Set(MOCK_RESTAURANTS.map((restaurant) => restaurant.id)).size).toBe(10);
    for (const restaurant of MOCK_RESTAURANTS) {
      expect(restaurantSchema.safeParse(restaurant).success).toBe(true);
      expect(getMockRestaurant(restaurant.id)).toBe(restaurant);
    }
    expect(MOCK_RESTAURANTS.filter((restaurant) => restaurant.isVegOnly).length).toBe(2);
  });

  it("has 64 menu items priced between ₹60 and ₹250 with mock-only nutrition and slot data", () => {
    expect(MOCK_MENU_ITEMS).toHaveLength(64);
    expect(new Set(MOCK_MENU_ITEMS.map((item) => item.id)).size).toBe(64);

    const prices = MOCK_MENU_ITEMS.map((item) => item.price);
    expect(Math.min(...prices)).toBe(60);
    expect(Math.max(...prices)).toBeLessThanOrEqual(250);
    expect(Math.max(...prices)).toBe(199);
    expect(prices.every((price) => Number.isInteger(price) && price >= 60 && price <= 250)).toBe(true);

    for (const item of MOCK_MENU_ITEMS) {
      expect(item.id.startsWith("mess-")).toBe(false);
      expect(getMockMenuItem(item.id)).toBe(item);
      const restaurant = getMockRestaurant(item.restaurantId);
      expect(restaurant).toBeDefined();
      expect(item.restaurantName).toBe(restaurant?.name);
      expect(item.rating).toBeGreaterThanOrEqual(1);
      expect(item.rating).toBeLessThanOrEqual(5);
      expect(item.etaMin).toBe(restaurant?.etaMin);
      expect(item.etaMin).toBeGreaterThan(0);
      expect(item.slots.length).toBeGreaterThan(0);
      expect(item.slots.every((slot) => SLOTS.includes(slot))).toBe(true);
      expect(typeof item.isVeg).toBe("boolean");
      // proteinG is a mock-only field: every fixture item has a number for the demo.
      expect(typeof item.proteinG).toBe("number");
      expect(item.proteinG).toBeGreaterThanOrEqual(0);
      expect(CATEGORY_LABEL[item.category]).toBeTruthy();
      expect(item.description.length).toBeGreaterThan(0);
      for (const slot of item.slots) expect(item.tags).toContain(`slot:${slot}`);
      expect(item.tags).toContain(item.category);
      expect(item.tags).toContain(item.isVeg ? "veg" : "non-veg");
      if ((item.proteinG ?? 0) >= 20) expect(item.tags).toContain("high-protein");
      // Only pure-veg restaurants should sell only veg items.
      if (restaurant?.isVegOnly) expect(item.isVeg).toBe(true);
    }

    const vegItems = MOCK_MENU_ITEMS.filter((item) => item.isVeg);
    const nonVegItems = MOCK_MENU_ITEMS.filter((item) => !item.isVeg);
    expect(vegItems.length).toBeGreaterThan(0);
    expect(nonVegItems.length).toBeGreaterThan(0);
    expect(vegItems.some((item) => (item.proteinG ?? 0) >= 20)).toBe(true);
  });

  it("covers every restaurant and dinner slot with menu items", () => {
    for (const restaurant of MOCK_RESTAURANTS) {
      const items = MOCK_MENU_ITEMS.filter((item) => item.restaurantId === restaurant.id);
      expect(items.length).toBeGreaterThan(0);
    }
    for (const slot of SLOTS) {
      expect(MOCK_MENU_ITEMS.some((item) => item.slots.includes(slot))).toBe(true);
    }
    expect(MOCK_MENU_ITEMS.filter((item) => item.slots.includes("dinner")).length).toBeGreaterThan(20);
  });

  it("has 3 valid sample coupons", () => {
    expect(MOCK_COUPONS).toHaveLength(3);
    expect(MOCK_COUPONS.map((coupon) => coupon.code)).toEqual(["MESS50", "VEG25", "FREEDEL"]);
    for (const coupon of MOCK_COUPONS) {
      expect(couponSchema.safeParse(coupon).success).toBe(true);
      expect(coupon.description).toMatch(/₹|Delivery/);
    }
  });
});
