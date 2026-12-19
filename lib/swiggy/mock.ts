import {
  DEFAULT_PRICING,
  priceCart,
  quoteCoupon,
  type PricingAssumptions,
} from "@/lib/budget/coupons";
import {
  CAMPUS,
  MOCK_COUPONS,
  MOCK_MENU_ITEMS,
  MOCK_RESTAURANTS,
  getMockMenuItem,
  getMockRestaurant,
} from "@/lib/seed/swiggy";
import type {
  Cart,
  CartLine,
  Coupon,
  DeliveryStatus,
  MenuItem,
  Restaurant,
  SimulatedOrder,
  Slot,
  TrackingStage,
  TrackedOrder,
} from "@/lib/types";
import { SLOTS, TRACKING_STAGES } from "@/lib/types";
import type { SwiggyAdapter } from "@/lib/swiggy/adapter";
import type { MockSimulator } from "@/lib/swiggy/mock-types";

const STAGE_COPY: Record<TrackingStage, { status: string; progress: number; note: string }> = {
  Placed: { status: "Order placed", progress: 8, note: "Restaurant has received your order" },
  Preparing: { status: "Preparing", progress: 35, note: "Your food is being cooked fresh" },
  "Out for delivery": { status: "Out for delivery", progress: 70, note: "Rider is on the way to your hostel" },
  Delivered: { status: "Delivered", progress: 100, note: "Delivered to your hostel gate" },
};

function clone<T>(value: T): T {
  return structuredClone(value);
}

function normalize(text: string): string[] {
  return text
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter(Boolean);
}

function isSlotToken(token: string): token is Slot {
  return (SLOTS as readonly string[]).includes(token);
}

/** Query "dinner" means "items suited to dinner"; other queries match tokens. */
function matchesMenuQuery(item: MenuItem, query: string): boolean {
  const tokens = normalize(query);
  if (tokens.length === 0) return true;
  if (tokens.length === 1 && isSlotToken(tokens[0])) {
    return item.slots.includes(tokens[0]);
  }
  const haystack = [
    item.name,
    item.category,
    item.restaurantName,
    item.description,
    ...item.tags,
  ]
    .join(" ")
    .toLowerCase();
  return tokens.every((token) => haystack.includes(token));
}

function matchesRestaurantQuery(restaurant: Restaurant, query: string): boolean {
  const tokens = normalize(query);
  if (tokens.length === 0) return true;
  if (tokens.every((token) => ["nearby", "campus", "open", "now", "food"].includes(token))) {
    return true;
  }
  const haystack = [restaurant.name, restaurant.area, ...restaurant.cuisines].join(" ").toLowerCase();
  return tokens.some((token) => haystack.includes(token));
}

export interface MockAdapterOptions {
  cart?: Cart | null;
  order?: SimulatedOrder | null;
  trackingStep?: number;
  /** Prototype pricing assumptions (editable delivery/platform fee + 5% tax). */
  pricing?: PricingAssumptions;
}

export interface MockSwiggyAdapter extends SwiggyAdapter {
  readonly simulator: MockSimulator;
}

/**
 * Deterministic in-memory Swiggy Food mock. Honours prototype-only filters
 * (budget cap, veg, min protein, max ETA) and never talks to the network.
 * It has no order-placement tool; the local simulator below is separate and
 * only drives the clearly-labelled simulated order + tracking demo.
 */
export function createMockSwiggyAdapter(options: MockAdapterOptions = {}): MockSwiggyAdapter {
  const pricing = options.pricing ?? DEFAULT_PRICING;
  let cart: Cart | null = options.cart ? clone(options.cart) : null;
  let cartSeq = options.cart ? 2 : 1;

  const orders = new Map<string, { order: SimulatedOrder; step: number }>();
  let orderSeq = 1001;

  if (options.order) {
    orders.set(options.order.orderId, {
      order: clone(options.order),
      step: options.trackingStep ?? 0,
    });
    const numeric = Number(options.order.orderId.replace(/^SIM-/, ""));
    if (Number.isFinite(numeric) && numeric >= 1001) orderSeq = numeric + 1;
  }

  const adapter: SwiggyAdapter = {
    async searchRestaurants(args) {
      let restaurants = MOCK_RESTAURANTS.filter((restaurant) =>
        matchesRestaurantQuery(restaurant, args.query),
      );
      if (args.maxEtaMin != null) {
        restaurants = restaurants.filter((restaurant) => restaurant.etaMin <= args.maxEtaMin!);
      }
      if (args.vegOnly) {
        restaurants = restaurants.filter((restaurant) => restaurant.isVegOnly);
      }
      restaurants.sort((a, b) => b.rating - a.rating || a.etaMin - b.etaMin || a.id.localeCompare(b.id));
      const total = restaurants.length;
      const limit = args.limit ?? 10;
      return { restaurants: clone(restaurants.slice(0, limit)), total };
    },

    async searchMenu(args) {
      let items = MOCK_MENU_ITEMS.filter((item) => matchesMenuQuery(item, args.query));
      if (args.vegFilter) items = items.filter((item) => item.isVeg);
      if (args.maxPrice != null) items = items.filter((item) => item.price <= args.maxPrice!);
      if (args.minProteinG != null) {
        items = items.filter((item) => item.proteinG != null && item.proteinG >= args.minProteinG!);
      }
      if (args.maxEtaMin != null) items = items.filter((item) => item.etaMin <= args.maxEtaMin!);
      items.sort(
        (a, b) =>
          b.rating - a.rating || a.price - b.price || a.id.localeCompare(b.id),
      );
      const total = items.length;
      const limit = args.limit ?? 40;
      return { items: clone(items.slice(0, limit)), total };
    },

    async getRestaurantMenu(args) {
      const restaurant = getMockRestaurant(args.restaurantId);
      if (!restaurant) throw new Error(`Restaurant not found: ${args.restaurantId}`);
      const items = MOCK_MENU_ITEMS.filter((item) => item.restaurantId === args.restaurantId);
      return { restaurant: clone(restaurant), items: clone(items) };
    },

    async fetchFoodCoupons(args) {
      if (!getMockRestaurant(args.restaurantId)) {
        throw new Error(`Restaurant not found: ${args.restaurantId}`);
      }
      if (!args.addressId) throw new Error("addressId is required");
      const coupons = MOCK_COUPONS.filter(
        (coupon) =>
          (!coupon.restaurantIds || coupon.restaurantIds.includes(args.restaurantId)) &&
          (!args.couponCode || coupon.code === args.couponCode),
      );
      return { coupons: clone(coupons) };
    },

    async applyFoodCoupon(args) {
      if (!args.addressId) throw new Error("addressId is required");
      const coupon = MOCK_COUPONS.find((entry) => entry.code === args.couponCode);
      if (!coupon) {
        return {
          applied: false,
          couponCode: args.couponCode,
          discount: 0,
          savings: 0,
          message: "Coupon code is not valid",
        };
      }
      if (!cart || (args.cartId && args.cartId !== cart.cartId)) {
        return {
          applied: false,
          couponCode: args.couponCode,
          discount: 0,
          savings: 0,
          message: "No matching cart to apply this coupon to",
        };
      }
      const subtotal = cart.items.reduce((sum, line) => sum + line.price * line.quantity, 0);
      const allVeg = cart.items.every((line) => line.isVeg);
      const quote = quoteCoupon(coupon, subtotal, allVeg, pricing);
      if (!quote.applicable) {
        return {
          applied: false,
          couponCode: args.couponCode,
          discount: 0,
          savings: 0,
          message: `Not eligible — needs ₹${coupon.minSubtotal}+ subtotal${coupon.requiresVeg ? " and a fully veg cart" : ""}`,
        };
      }
      cart = {
        ...cart,
        coupon: clone(coupon),
        pricing: priceCart(subtotal, coupon, allVeg, pricing),
      };
      return {
        applied: true,
        couponCode: coupon.code,
        discount: cart.pricing.discount,
        savings: cart.pricing.savings,
        message: `${coupon.code} applied`,
      };
    },

    async updateFoodCart(args) {
      const restaurant = getMockRestaurant(args.restaurantId);
      if (!restaurant) throw new Error(`Restaurant not found: ${args.restaurantId}`);
      if (!Array.isArray(args.cartItems) || args.cartItems.length === 0) {
        throw new Error("cartItems must include at least one item");
      }

      const merged = new Map<string, number>();
      for (const entry of args.cartItems) {
        if (!Number.isInteger(entry.quantity) || entry.quantity < 1) {
          throw new Error(`Invalid quantity for ${entry.menuItemId}`);
        }
        merged.set(entry.menuItemId, (merged.get(entry.menuItemId) ?? 0) + entry.quantity);
      }

      const lines: CartLine[] = [];
      for (const [menuItemId, quantity] of merged) {
        const item = getMockMenuItem(menuItemId);
        if (!item) throw new Error(`Menu item not found: ${menuItemId}`);
        if (item.restaurantId !== restaurant.id) {
          throw new Error(
            `${item.name} belongs to ${item.restaurantName}; one restaurant per cart`,
          );
        }
        lines.push({
          menuItemId: item.id,
          name: item.name,
          price: item.price,
          quantity,
          isVeg: item.isVeg,
          proteinG: item.proteinG,
        });
      }

      const keepCoupon = cart && cart.restaurantId === restaurant.id ? cart.coupon : null;
      const subtotal = lines.reduce((sum, line) => sum + line.price * line.quantity, 0);
      const allVeg = lines.every((line) => line.isVeg);
      const couponApplicable =
        keepCoupon && quoteCoupon(keepCoupon, subtotal, allVeg, pricing).applicable ? keepCoupon : null;

      const cartId = cart ? cart.cartId : `mock-cart-${cartSeq++}`;
      const addressId = args.addressId ?? cart?.addressId ?? CAMPUS.addressId;
      cart = {
        cartId,
        restaurantId: restaurant.id,
        restaurantName: restaurant.name,
        etaMin: restaurant.etaMin,
        items: lines,
        coupon: couponApplicable ? clone(couponApplicable) : null,
        pricing: priceCart(subtotal, couponApplicable, allVeg, pricing),
        addressId,
      };
      return { cart: clone(cart) };
    },

    async getFoodCart(args) {
      if (!args.addressId) throw new Error("addressId is required");
      return { cart: cart ? clone(cart) : null };
    },

    async trackFoodOrder(args) {
      let tracked = [...orders.values()];
      if (args.orderId) tracked = tracked.filter((entry) => entry.order.orderId === args.orderId);
      const result: TrackedOrder[] = tracked.map(({ order, step }) => {
        const stage = TRACKING_STAGES[clampStep(step)];
        const copy = STAGE_COPY[stage];
        const etaRemaining =
          stage === "Delivered"
            ? "Delivered"
            : stage === "Out for delivery"
              ? `${Math.max(4, Math.round(order.etaMin * 0.35))} min`
              : `${order.etaMin} min`;
        return {
          orderId: order.orderId,
          title: order.restaurantName,
          subtitle: order.items.map((line) => `${line.name} × ${line.quantity}`).join(", "),
          etaText: etaRemaining,
          orderStatus: copy.status,
          progressPercentage: copy.progress,
          stage,
        };
      });
      return { orders: result };
    },

    async getFoodDeliveryStatus(args) {
      const entry = orders.get(args.orderId);
      if (!entry) {
        const missing: DeliveryStatus = {
          orderId: args.orderId,
          delivered: false,
          cancelled: false,
          etaText: "—",
          statusText: "Order not found",
          deliveryBy: null,
          pollIntervalSec: 2,
        };
        return missing;
      }
      const stage = TRACKING_STAGES[clampStep(entry.step)];
      const copy = STAGE_COPY[stage];
      return {
        orderId: entry.order.orderId,
        delivered: stage === "Delivered",
        cancelled: false,
        etaText: stage === "Delivered" ? "Delivered" : `${entry.order.etaMin} min`,
        statusText: `${copy.status} — ${copy.note}`,
        deliveryBy: stage === "Out for delivery" || stage === "Delivered" ? "Campus rider (simulated)" : null,
        pollIntervalSec: 2,
      };
    },
  };

  const simulator: MockSimulator = {
    async placeSimulatedOrder({ cart: placedCart, mealKey, placedAtLabel }) {
      const order: SimulatedOrder = {
        orderId: `SIM-${orderSeq++}`,
        mealKey,
        restaurantName: placedCart.restaurantName,
        items: placedCart.items.map((line) => ({ name: line.name, quantity: line.quantity })),
        total: placedCart.pricing.toPay,
        placedAtLabel,
        etaMin: placedCart.etaMin,
      };
      orders.set(order.orderId, { order, step: 0 });
      return clone(order);
    },

    setSimulatedStep(orderId, step) {
      const entry = orders.get(orderId);
      if (entry) entry.step = clampStep(step);
    },
  };

  return { ...adapter, simulator };
}

function clampStep(step: number): number {
  return Math.min(TRACKING_STAGES.length - 1, Math.max(0, Math.trunc(step)));
}

export type { Coupon };
