export const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"] as const;
export type Day = (typeof DAYS)[number];

export const SLOTS = ["breakfast", "lunch", "snacks", "dinner"] as const;
export type Slot = (typeof SLOTS)[number];

export const DAY_LABELS: Record<Day, string> = {
  Mon: "Monday",
  Tue: "Tuesday",
  Wed: "Wednesday",
  Thu: "Thursday",
  Fri: "Friday",
  Sat: "Saturday",
  Sun: "Sunday",
};

export const SLOT_LABELS: Record<Slot, string> = {
  breakfast: "Breakfast",
  lunch: "Lunch",
  snacks: "Snacks",
  dinner: "Dinner",
};

export const SLOT_SHORT: Record<Slot, string> = {
  breakfast: "Bfast",
  lunch: "Lunch",
  snacks: "Snacks",
  dinner: "Dinner",
};

export const HOSTEL_BLOCKS = ["A", "B", "C"] as const;
export type HostelBlock = (typeof HOSTEL_BLOCKS)[number];

export const RATING_VALUES = [1, 2, 3, 4, 5] as const;
export type Rating = (typeof RATING_VALUES)[number];

export function isRating(value: number): value is Rating {
  return value >= 1 && value <= 5 && Number.isInteger(value);
}

/* ---------- Mess menu ---------- */

export interface MenuDish {
  id: string;
  /** English name shown in the app. */
  name: string;
  /** Original wording when the menu photo was not in English. */
  originalName?: string;
  isVeg: boolean;
}

export type DayMenu = Record<Slot, MenuDish>;
export type WeekMenu = Record<Day, DayMenu>;

/* ---------- Student ---------- */

export type DietPreference = "veg" | "any";

export interface Profile {
  id: string;
  name: string;
  hostelBlock: HostelBlock;
  /**
   * Maximum the student pays per rescue meal, in whole rupees. This is the
   * payable total after coupon, delivery/platform fee and tax - not the item
   * price before fees.
   */
  perMealCap: number;
  monthlyBudget: number;
  /** Editable prototype assumption for the delivery + platform fee. */
  assumedFees: number;
  diet: DietPreference;
  highProtein: boolean;
}

export interface SkipHistory {
  skipped: number;
  total: number;
}

export type SkipFeedback = "ate" | "skip";
export type RiskLevel = "low" | "medium" | "high";

export interface SkipPrediction {
  probability: number;
  risk: RiskLevel;
  reasons: string[];
}

export interface DemoClock {
  day: Day;
  /** Minutes since midnight. */
  minutes: number;
}

export type PersonaId = "aarav" | "meera" | "rohan" | "custom";

export type MenuSource = "sample" | "upload-fallback" | "parsed" | "cached" | "llm";

/* ---------- Swiggy adapter (mirrors real Food MCP tools) ---------- */

export type MenuCategory =
  | "rolls"
  | "wraps"
  | "biryani"
  | "protein-bowls"
  | "south-indian"
  | "snacks"
  | "north-indian";

export const CATEGORY_LABEL: Record<MenuCategory, string> = {
  rolls: "Rolls",
  wraps: "Wraps",
  biryani: "Biryani",
  "protein-bowls": "Protein bowls",
  "south-indian": "South Indian",
  snacks: "Snacks & chaat",
  "north-indian": "North Indian",
};

export const CATEGORY_NOUN: Record<MenuCategory, string> = {
  rolls: "roll",
  wraps: "wrap",
  biryani: "biryani",
  "protein-bowls": "protein bowl",
  "south-indian": "South Indian plate",
  snacks: "snack",
  "north-indian": "home-style meal",
};

export interface Restaurant {
  id: string;
  name: string;
  area: string;
  cuisines: string[];
  rating: number;
  etaMin: number;
  isVegOnly: boolean;
}

export interface MenuItem {
  id: string;
  name: string;
  restaurantId: string;
  restaurantName: string;
  category: MenuCategory;
  price: number;
  isVeg: boolean;
  /**
   * MOCK ONLY. The real Swiggy Food MCP `search_menu` response does not
   * expose protein grams; do not expect this from live mode.
   */
  proteinG: number | null;
  etaMin: number;
  rating: number;
  description: string;
  /** MOCK ONLY convenience: which mess slots this item suits. */
  slots: Slot[];
  tags: string[];
}

export interface Coupon {
  code: string;
  title: string;
  description: string;
  minSubtotal: number;
  discountType: "flat" | "percent";
  value: number;
  maxDiscount: number | null;
  requiresVeg?: boolean;
  waivesDeliveryFee?: boolean;
  /** Mock fixture field: coupon is offered for these restaurants only (all when omitted). */
  restaurantIds?: string[];
}

export interface CouponQuote {
  applicable: boolean;
  discount: number;
  deliveryWaived: boolean;
  savings: number;
}

/* ---------- Cart & simulated orders ---------- */

export interface CartItemInput {
  menuItemId: string;
  quantity: number;
}

export interface CartLine {
  menuItemId: string;
  name: string;
  price: number;
  quantity: number;
  isVeg: boolean;
  proteinG: number | null;
}

export interface CartPricing {
  itemSubtotal: number;
  discount: number;
  deliveryFee: number;
  taxes: number;
  toPay: number;
  savings: number;
}

export interface Cart {
  cartId: string;
  restaurantId: string;
  restaurantName: string;
  etaMin: number;
  items: CartLine[];
  coupon: Coupon | null;
  pricing: CartPricing;
  addressId: string;
}

export type TrackingStage = "Placed" | "Preparing" | "Out for delivery" | "Delivered";

export const TRACKING_STAGES: readonly TrackingStage[] = [
  "Placed",
  "Preparing",
  "Out for delivery",
  "Delivered",
] as const;

export interface TrackedOrder {
  orderId: string;
  title: string;
  subtitle: string;
  etaText: string;
  orderStatus: string;
  progressPercentage: number;
  stage: TrackingStage;
}

export interface DeliveryStatus {
  orderId: string;
  delivered: boolean;
  cancelled: boolean;
  etaText: string;
  statusText: string;
  deliveryBy: string | null;
  pollIntervalSec: number;
}

/** Local, mock-only record. Never produced by an MCP tool. */
export interface SimulatedOrder {
  orderId: string;
  mealKey: string;
  restaurantName: string;
  items: { name: string; quantity: number }[];
  total: number;
  placedAtLabel: string;
  etaMin: number;
}

/* ---------- Agent output & trace ---------- */

export type AdapterMode = "simulated" | "live";
export type TraceSource = "rules" | "llm" | "simulation" | "cache";

export interface TraceEntry {
  id: string;
  /** 1-based step within the displayed trace. */
  step: number;
  tool: string;
  args: Record<string, unknown>;
  resultSummary: string;
  durationMs: number;
  mode: AdapterMode;
  ok: boolean;
  source: TraceSource;
  /** Optional human label, e.g. "gemini · gemini-2.5-flash" or "cached from a real run". */
  sourceLabel?: string;
}

export interface RescuePick {
  item: MenuItem;
  reason: string;
  /** What the student actually pays for this one-item rescue cart. */
  payable: number;
  coupon: Coupon | null;
  savings: number;
  pricing: CartPricing;
}

export type CopySource = "rules" | "llm" | "cached";

export interface RescueResult {
  mealKey: string;
  day: Day;
  slot: Slot;
  dish: MenuDish;
  prediction: SkipPrediction;
  nudgeCopy: string;
  cardCopy: string;
  picks: RescuePick[];
  coupon: Coupon | null;
  cart: Cart | null;
  savings: number;
  budgetLeftBefore: number;
  budgetLeftAfter: number;
  trace: TraceEntry[];
  adapterMode: AdapterMode;
  copySource: CopySource;
  aiLabel: string;
  clockLabel: string;
}
