import { z } from "zod";
import {
  DAYS,
  HOSTEL_BLOCKS,
  SLOTS,
  TRACKING_STAGES,
  type Cart,
  type CartLine,
  type CartPricing,
  type Coupon,
  type DeliveryStatus,
  type DemoClock,
  type MenuDish,
  type Profile,
  type Rating,
  type RescueResult,
  type Restaurant,
  type SimulatedOrder,
  type SkipHistory,
  type SkipPrediction,
  type TraceEntry,
  type TrackedOrder,
  type WeekMenu,
} from "@/lib/types";

/* ---------- primitives ---------- */

export const daySchema = z.enum(DAYS);
export const slotSchema = z.enum(SLOTS);
export const hostelBlockSchema = z.enum(HOSTEL_BLOCKS);
export const ratingSchema: z.ZodType<Rating> = z.union([
  z.literal(1),
  z.literal(2),
  z.literal(3),
  z.literal(4),
  z.literal(5),
]);

export const clockSchema: z.ZodType<DemoClock> = z.object({
  day: daySchema,
  minutes: z.number().int().min(0).max(1439),
});

/* ---------- menu & fixtures ---------- */

export const menuDishSchema: z.ZodType<MenuDish> = z.object({
  id: z.string().min(1),
  name: z.string().trim().min(1),
  originalName: z.string().trim().min(1).optional(),
  isVeg: z.boolean(),
});

export const dayMenuSchema = z.object({
  breakfast: menuDishSchema,
  lunch: menuDishSchema,
  snacks: menuDishSchema,
  dinner: menuDishSchema,
});

export const weekMenuSchema: z.ZodType<WeekMenu> = z.object({
  Mon: dayMenuSchema,
  Tue: dayMenuSchema,
  Wed: dayMenuSchema,
  Thu: dayMenuSchema,
  Fri: dayMenuSchema,
  Sat: dayMenuSchema,
  Sun: dayMenuSchema,
});

export const restaurantSchema: z.ZodType<Restaurant> = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  area: z.string().min(1),
  cuisines: z.array(z.string().min(1)),
  rating: z.number().min(1).max(5),
  etaMin: z.number().int().min(1),
  isVegOnly: z.boolean(),
});

export const couponSchema: z.ZodType<Coupon> = z.object({
  code: z.string().min(1),
  title: z.string().min(1),
  description: z.string().min(1),
  minSubtotal: z.number().min(0),
  discountType: z.enum(["flat", "percent"]),
  value: z.number().min(0),
  maxDiscount: z.number().min(0).nullable(),
  requiresVeg: z.boolean().optional(),
  waivesDeliveryFee: z.boolean().optional(),
  restaurantIds: z.array(z.string()).optional(),
});

/* ---------- profile & skip model ---------- */

export const profileSchema: z.ZodType<Profile> = z.object({
  id: z.string().min(1),
  name: z.string().trim().min(1).max(40),
  hostelBlock: hostelBlockSchema,
  perMealCap: z.number().int().min(60).max(600),
  monthlyBudget: z.number().int().min(500).max(20000),
  assumedFees: z.number().int().min(0).max(100),
  diet: z.enum(["veg", "any"]),
  highProtein: z.boolean(),
});

export const skipHistorySchema: z.ZodType<SkipHistory> = z
  .object({
    skipped: z.number().int().min(0),
    total: z.number().int().min(0),
  })
  .refine((value) => value.skipped <= value.total, {
    message: "skipped cannot exceed total",
  });

export const skipPredictionSchema: z.ZodType<SkipPrediction> = z.object({
  probability: z.number().min(0).max(1),
  risk: z.enum(["low", "medium", "high"]),
  reasons: z.array(z.string()),
});

/* ---------- cart & orders ---------- */

export const cartLineSchema: z.ZodType<CartLine> = z.object({
  menuItemId: z.string().min(1),
  name: z.string().min(1),
  price: z.number().min(0),
  quantity: z.number().int().min(1),
  isVeg: z.boolean(),
  proteinG: z.number().nullable(),
});

export const cartPricingSchema: z.ZodType<CartPricing> = z.object({
  itemSubtotal: z.number().min(0),
  discount: z.number().min(0),
  deliveryFee: z.number().min(0),
  taxes: z.number().min(0),
  toPay: z.number().min(0),
  savings: z.number().min(0),
});

export const cartSchema: z.ZodType<Cart> = z.object({
  cartId: z.string().min(1),
  restaurantId: z.string().min(1),
  restaurantName: z.string().min(1),
  etaMin: z.number().int().min(1),
  items: z.array(cartLineSchema).min(1),
  coupon: couponSchema.nullable(),
  pricing: cartPricingSchema,
  addressId: z.string().min(1),
});

export const trackingStageSchema = z.enum(TRACKING_STAGES);

export const trackedOrderSchema: z.ZodType<TrackedOrder> = z.object({
  orderId: z.string().min(1),
  title: z.string().min(1),
  subtitle: z.string().min(1),
  etaText: z.string().min(1),
  orderStatus: z.string().min(1),
  progressPercentage: z.number().min(0).max(100),
  stage: trackingStageSchema,
});

export const deliveryStatusSchema: z.ZodType<DeliveryStatus> = z.object({
  orderId: z.string().min(1),
  delivered: z.boolean(),
  cancelled: z.boolean(),
  etaText: z.string().min(1),
  statusText: z.string().min(1),
  deliveryBy: z.string().nullable(),
  pollIntervalSec: z.number().int().min(1),
});

export const simulatedOrderSchema: z.ZodType<SimulatedOrder> = z.object({
  orderId: z.string().min(1),
  mealKey: z.string().min(1),
  restaurantName: z.string().min(1),
  items: z.array(z.object({ name: z.string(), quantity: z.number().int().min(1) })).min(1),
  total: z.number().min(0),
  placedAtLabel: z.string().min(1),
  etaMin: z.number().int().min(1),
});

/* ---------- trace & rescue ---------- */

export const traceEntrySchema: z.ZodType<TraceEntry> = z.object({
  id: z.string().min(1),
  step: z.number().int().min(1),
  tool: z.string().min(1),
  args: z.record(z.string(), z.unknown()),
  resultSummary: z.string(),
  durationMs: z.number().min(0),
  mode: z.enum(["simulated", "live"]),
  ok: z.boolean(),
  source: z.enum(["rules", "llm", "simulation", "cache"]),
  sourceLabel: z.string().optional(),
});

export const rescueResultSchema: z.ZodType<RescueResult> = z.object({
  mealKey: z.string().min(1),
  day: daySchema,
  slot: slotSchema,
  dish: menuDishSchema,
  prediction: skipPredictionSchema,
  nudgeCopy: z.string(),
  cardCopy: z.string(),
  picks: z.array(
    z.object({
      item: z.object({
        id: z.string(),
        name: z.string(),
        restaurantId: z.string(),
        restaurantName: z.string(),
        category: z.enum([
          "rolls",
          "wraps",
          "biryani",
          "protein-bowls",
          "south-indian",
          "snacks",
          "north-indian",
        ]),
        price: z.number(),
        isVeg: z.boolean(),
        proteinG: z.number().nullable(),
        etaMin: z.number(),
        rating: z.number(),
        description: z.string(),
        slots: z.array(slotSchema),
        tags: z.array(z.string()),
      }),
      reason: z.string(),
      payable: z.number().min(0),
      coupon: couponSchema.nullable(),
      savings: z.number().min(0),
      pricing: cartPricingSchema,
    }),
  ),
  coupon: couponSchema.nullable(),
  cart: cartSchema.nullable(),
  savings: z.number(),
  budgetLeftBefore: z.number(),
  budgetLeftAfter: z.number(),
  trace: z.array(traceEntrySchema),
  adapterMode: z.enum(["simulated", "live"]),
  copySource: z.enum(["rules", "llm", "cached"]),
  aiLabel: z.string(),
  clockLabel: z.string(),
});

/* ---------- small maps used in state ---------- */

export const ratingsMapSchema = z.record(z.string(), ratingSchema);
export const historyMapSchema = z.record(z.string(), skipHistorySchema);
export const feedbackMapSchema = z.record(z.string(), z.enum(["ate", "skip"]));
