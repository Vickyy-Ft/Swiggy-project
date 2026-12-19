import { z } from "zod";
import type { LlmToolDefinition } from "@/lib/llm/types";
import { SWIGGY_ADAPTER_TOOLS } from "@/lib/swiggy/adapter";

/**
 * Tools the LLM rescue agent may call. A strict subset of the 9 real-aligned
 * adapter tools: no tracking (there is no order to track) and, above all, no
 * order-placement, confirmation or payment tool of any kind.
 */
export const AGENT_TOOL_NAMES = [
  "search_menu",
  "fetch_food_coupons",
  "update_food_cart",
  "apply_food_coupon",
  "get_food_cart",
] as const;

export type AgentToolName = (typeof AGENT_TOOL_NAMES)[number];

const ADAPTER_ALLOWLIST: readonly string[] = SWIGGY_ADAPTER_TOOLS;

export function isAgentToolName(name: string): name is AgentToolName {
  return (AGENT_TOOL_NAMES as readonly string[]).includes(name) && ADAPTER_ALLOWLIST.includes(name);
}

/* ---------- zod argument schemas ---------- */

export const searchMenuToolArgs = z.object({
  query: z.string().trim().min(1).max(80),
  maxPrice: z.number().int().positive().max(10000).optional(),
  vegFilter: z.boolean().optional(),
  minProteinG: z.number().min(0).max(200).optional(),
  maxEtaMin: z.number().positive().max(240).optional(),
  limit: z.number().int().min(1).max(40).optional(),
});

export const fetchCouponsToolArgs = z.object({
  restaurantId: z.string().trim().min(1),
  addressId: z.string().trim().min(1).optional(),
});

export const updateCartToolArgs = z.object({
  restaurantId: z.string().trim().min(1),
  addressId: z.string().trim().min(1).optional(),
  cartItems: z
    .array(
      z.object({
        menuItemId: z.string().trim().min(1),
        quantity: z.number().int().min(1),
      }),
    )
    .min(1)
    .max(10),
});

export const applyCouponToolArgs = z.object({
  couponCode: z.string().trim().min(1),
  addressId: z.string().trim().min(1).optional(),
  cartId: z.string().trim().min(1).optional(),
});

export const getCartToolArgs = z.object({
  addressId: z.string().trim().min(1).optional(),
});

export type ToolArgsResult<T> = { ok: true; args: T } | { ok: false; error: string };

export function parseToolArgs<S extends z.ZodType>(
  schema: S,
  raw: Record<string, unknown>,
): ToolArgsResult<z.infer<S>> {
  const parsed = schema.safeParse(raw);
  if (parsed.success) return { ok: true, args: parsed.data };
  const error = parsed.error.issues
    .slice(0, 3)
    .map((issue) => `${issue.path.join(".") || "args"}: ${issue.message}`)
    .join("; ");
  return { ok: false, error };
}

/* ---------- JSON Schema tool definitions sent to providers ---------- */

const stringProp = (description: string) => ({ type: "STRING", description });
const numberProp = (description: string) => ({ type: "NUMBER", description });
const booleanProp = (description: string) => ({ type: "BOOLEAN", description });

export const AGENT_TOOL_DEFINITIONS: LlmToolDefinition[] = [
  {
    name: "search_menu",
    description:
      "Search the mock Swiggy menus for dishes suited to this meal. Returns items with id, name, restaurantId, restaurantName, category, price (₹), isVeg, proteinG (mock-only), etaMin and rating. maxPrice, minProteinG and maxEtaMin are mock-only filters.",
    parameters: {
      type: "OBJECT",
      properties: {
        query: stringProp("Meal slot to search: breakfast, lunch, snacks or dinner."),
        maxPrice: numberProp("Mock-only coarse item-price ceiling in rupees (cap + 60)."),
        vegFilter: booleanProp("True to return only vegetarian items (diet = veg)."),
        minProteinG: numberProp("Mock-only minimum protein grams (20 when highProtein is true)."),
        maxEtaMin: numberProp("Mock-only maximum ETA in minutes (35)."),
        limit: numberProp("Maximum items to return (optional)."),
      },
      required: ["query"],
    },
  },
  {
    name: "fetch_food_coupons",
    description:
      "Fetch coupons offered for a restaurant. Call for each shortlisted restaurant, then choose the best coupon for the staged item.",
    parameters: {
      type: "OBJECT",
      properties: {
        restaurantId: stringProp("Restaurant id from search_menu results."),
        addressId: stringProp("Delivery address id from the student context."),
      },
      required: ["restaurantId", "addressId"],
    },
  },
  {
    name: "update_food_cart",
    description:
      "Stage a rescue cart. Use exactly one item, quantity 1, from search_menu, at that item's restaurantId. Rejects items whose payable total does not fit the cap.",
    parameters: {
      type: "OBJECT",
      properties: {
        restaurantId: stringProp("Restaurant id of the item."),
        addressId: stringProp("Delivery address id from the student context."),
        cartItems: {
          type: "ARRAY",
          description: "Exactly one entry: [{ menuItemId, quantity: 1 }].",
          items: {
            type: "OBJECT",
            properties: {
              menuItemId: stringProp("Menu item id from search_menu results."),
              quantity: numberProp("Always 1."),
            },
            required: ["menuItemId", "quantity"],
          },
        },
      },
      required: ["restaurantId", "addressId", "cartItems"],
    },
  },
  {
    name: "apply_food_coupon",
    description:
      "Apply one fetched coupon code to the staged cart. Only coupons returned by fetch_food_coupons can be applied.",
    parameters: {
      type: "OBJECT",
      properties: {
        couponCode: stringProp("Coupon code, e.g. MESS50."),
        addressId: stringProp("Delivery address id from the student context."),
      },
      required: ["couponCode", "addressId"],
    },
  },
  {
    name: "get_food_cart",
    description:
      "Read the staged cart with its bill: itemSubtotal, discount, deliveryFee, taxes, toPay (payable total) and savings.",
    parameters: {
      type: "OBJECT",
      properties: {
        addressId: stringProp("Delivery address id from the student context."),
      },
      required: ["addressId"],
    },
  },
];
