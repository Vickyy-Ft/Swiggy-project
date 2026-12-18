import type {
  Cart,
  CartItemInput,
  Coupon,
  DeliveryStatus,
  MenuItem,
  Restaurant,
  TrackedOrder,
} from "@/lib/types";

/**
 * The only tools this prototype will ever call on the Swiggy adapter.
 * Names mirror the real Swiggy Food MCP server (POST https://mcp.swiggy.com/food).
 * Order placement, confirmation and payment tools are deliberately absent.
 */
export const SWIGGY_ADAPTER_TOOLS = [
  "search_restaurants",
  "search_menu",
  "get_restaurant_menu",
  "fetch_food_coupons",
  "apply_food_coupon",
  "update_food_cart",
  "get_food_cart",
  "track_food_order",
  "get_food_delivery_status",
] as const;

export type SwiggyToolName = (typeof SWIGGY_ADAPTER_TOOLS)[number];

/** Real Food MCP tools that would place/confirm/pay for an order. Never wired up. */
export const FORBIDDEN_ORDER_TOOLS = [
  "place_food_order",
  "confirm_order",
  "check_payment_status",
  "get_payment_options",
] as const;

export const ADAPTER_METHOD_TO_TOOL: Record<AdapterMethod, SwiggyToolName> = {
  searchRestaurants: "search_restaurants",
  searchMenu: "search_menu",
  getRestaurantMenu: "get_restaurant_menu",
  fetchFoodCoupons: "fetch_food_coupons",
  applyFoodCoupon: "apply_food_coupon",
  updateFoodCart: "update_food_cart",
  getFoodCart: "get_food_cart",
  trackFoodOrder: "track_food_order",
  getFoodDeliveryStatus: "get_food_delivery_status",
};

export type AdapterMethod = keyof SwiggyAdapter;

/**
 * MOCK-ONLY filters: the real `search_menu` has no arbitrary max-price,
 * min-protein or max-ETA parameters. `vegFilter` exists in the real tool
 * (0 | 1); the rest are simulated here and documented as an API gap.
 */
export interface SearchMenuArgs {
  query: string;
  /** MOCK-ONLY max item price (real API has no arbitrary price ceiling). */
  maxPrice?: number;
  /** Real API `vegFilter`; mock takes a boolean. */
  vegFilter?: boolean;
  /** MOCK-ONLY: real API exposes no protein data. */
  minProteinG?: number;
  /** MOCK-ONLY: real API has no max-ETA filter. */
  maxEtaMin?: number;
  limit?: number;
}

export interface SearchRestaurantsArgs {
  query: string;
  /** MOCK-ONLY ETA filter. */
  maxEtaMin?: number;
  vegOnly?: boolean;
  limit?: number;
}

export interface GetRestaurantMenuArgs {
  restaurantId: string;
}

export interface FetchFoodCouponsArgs {
  restaurantId: string;
  addressId: string;
  couponCode?: string;
}

export interface ApplyFoodCouponArgs {
  couponCode: string;
  addressId: string;
  cartId?: string;
}

export interface UpdateFoodCartArgs {
  restaurantId: string;
  addressId?: string;
  cartItems: CartItemInput[];
}

export interface GetFoodCartArgs {
  addressId: string;
}

export interface TrackFoodOrderArgs {
  orderId?: string;
}

export interface GetFoodDeliveryStatusArgs {
  orderId: string;
}

export interface ApplyCouponResult {
  applied: boolean;
  couponCode: string;
  discount: number;
  savings: number;
  message: string;
}

/**
 * Adapter interface mirroring the real Swiggy Food MCP tool surface.
 * Note: search results are simplified to the fields this product uses.
 */
export interface SwiggyAdapter {
  searchRestaurants(args: SearchRestaurantsArgs): Promise<{ restaurants: Restaurant[]; total: number }>;
  searchMenu(args: SearchMenuArgs): Promise<{ items: MenuItem[]; total: number }>;
  getRestaurantMenu(args: GetRestaurantMenuArgs): Promise<{ restaurant: Restaurant; items: MenuItem[] }>;
  fetchFoodCoupons(args: FetchFoodCouponsArgs): Promise<{ coupons: Coupon[] }>;
  applyFoodCoupon(args: ApplyFoodCouponArgs): Promise<ApplyCouponResult>;
  updateFoodCart(args: UpdateFoodCartArgs): Promise<{ cart: Cart }>;
  getFoodCart(args: GetFoodCartArgs): Promise<{ cart: Cart | null }>;
  trackFoodOrder(args: TrackFoodOrderArgs): Promise<{ orders: TrackedOrder[] }>;
  getFoodDeliveryStatus(args: GetFoodDeliveryStatusArgs): Promise<DeliveryStatus>;
}

/** Method names that must never exist on any adapter implementation. */
export const FORBIDDEN_ADAPTER_METHODS = [
  "placeOrder",
  "placeFoodOrder",
  "place_food_order",
  "confirmOrder",
  "checkout",
  "pay",
  "makePayment",
  "checkPaymentStatus",
  "getPaymentOptions",
] as const;
