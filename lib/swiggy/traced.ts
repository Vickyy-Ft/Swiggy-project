import { formatRupees } from "@/lib/format";
import type { AdapterMode, TraceEntry, TraceSource } from "@/lib/types";
import {
  ADAPTER_METHOD_TO_TOOL,
  type AdapterMethod,
  type SwiggyAdapter,
} from "@/lib/swiggy/adapter";

export interface TraceOptions {
  mode?: AdapterMode;
  source?: TraceSource;
  sourceLabel?: string;
}

export interface TracedAdapter {
  adapter: SwiggyAdapter;
  /** Returns trace entries recorded since the previous flush and clears the buffer. */
  flushTrace(): TraceEntry[];
  /** Update where subsequent calls are attributed from (e.g. rules -> LLM). */
  setSource(source: TraceSource, sourceLabel?: string): void;
}

function summarizeResult(method: AdapterMethod, result: unknown): string {
  switch (method) {
    case "searchRestaurants": {
      const r = result as Awaited<ReturnType<SwiggyAdapter["searchRestaurants"]>>;
      return r.restaurants.length === 0
        ? "0 restaurants matched"
        : `${r.restaurants.length} restaurant${r.restaurants.length === 1 ? "" : "s"} matched · top: ${r.restaurants[0].name}`;
    }
    case "searchMenu": {
      const r = result as Awaited<ReturnType<SwiggyAdapter["searchMenu"]>>;
      if (r.items.length === 0) return "0 items matched the filters";
      const cheapest = Math.min(...r.items.map((item) => item.price));
      const top = r.items[0];
      return `${r.total} item${r.total === 1 ? "" : "s"} matched · from ${formatRupees(cheapest)} · top: ${top.name}`;
    }
    case "getRestaurantMenu": {
      const r = result as Awaited<ReturnType<SwiggyAdapter["getRestaurantMenu"]>>;
      return `${r.restaurant.name} · ${r.items.length} items`;
    }
    case "fetchFoodCoupons": {
      const r = result as Awaited<ReturnType<SwiggyAdapter["fetchFoodCoupons"]>>;
      return r.coupons.length === 0
        ? "No coupons offered"
        : `${r.coupons.length} coupon${r.coupons.length === 1 ? "" : "s"} offered: ${r.coupons.map((c) => c.code).join(", ")}`;
    }
    case "applyFoodCoupon": {
      const r = result as Awaited<ReturnType<SwiggyAdapter["applyFoodCoupon"]>>;
      return r.applied
        ? `${r.couponCode} applied · save ${formatRupees(r.savings)}`
        : `${r.couponCode} not applied — ${r.message}`;
    }
    case "updateFoodCart": {
      const r = result as Awaited<ReturnType<SwiggyAdapter["updateFoodCart"]>>;
      const count = r.cart.items.reduce((sum, line) => sum + line.quantity, 0);
      return `${count} item${count === 1 ? "" : "s"} in cart at ${r.cart.restaurantName} · subtotal ${formatRupees(r.cart.pricing.itemSubtotal)}`;
    }
    case "getFoodCart": {
      const r = result as Awaited<ReturnType<SwiggyAdapter["getFoodCart"]>>;
      if (!r.cart) return "Cart is empty";
      return `Cart ${r.cart.cartId} · coupon ${r.cart.coupon?.code ?? "none"} · to pay ${formatRupees(r.cart.pricing.toPay)}`;
    }
    case "trackFoodOrder": {
      const r = result as Awaited<ReturnType<SwiggyAdapter["trackFoodOrder"]>>;
      if (r.orders.length === 0) return "No orders found";
      return r.orders.map((order) => `${order.orderId}: ${order.stage} (${order.progressPercentage}%)`).join(" · ");
    }
    case "getFoodDeliveryStatus": {
      const r = result as Awaited<ReturnType<SwiggyAdapter["getFoodDeliveryStatus"]>>;
      return `${r.orderId}: ${r.statusText}`;
    }
  }
}

/**
 * Wraps any SwiggyAdapter so every call is recorded: real MCP tool name,
 * arguments, short result summary, duration, mode and ok flag.
 */
export function traceAdapter(inner: SwiggyAdapter, options: TraceOptions = {}): TracedAdapter {
  const buffer: TraceEntry[] = [];
  let seq = 0;
  const mode: AdapterMode = options.mode ?? "simulated";
  let source: TraceSource = options.source ?? "rules";
  let sourceLabel = options.sourceLabel ?? "trace";

  function push(
    method: AdapterMethod,
    args: Record<string, unknown>,
    resultSummary: string,
    startedAt: number,
    ok: boolean,
  ): void {
    seq += 1;
    const entry: TraceEntry = {
      id: `trace-${seq}`,
      step: seq,
      tool: ADAPTER_METHOD_TO_TOOL[method],
      args,
      resultSummary,
      durationMs: Math.max(0, Math.round(performance.now() - startedAt)),
      mode,
      ok,
      source,
      ...(sourceLabel ? { sourceLabel } : {}),
    };
    buffer.push(entry);
  }

  async function call<T>(
    method: AdapterMethod,
    args: Record<string, unknown>,
    run: () => Promise<T>,
  ): Promise<T> {
    const startedAt = performance.now();
    try {
      const result = await run();
      push(method, args, summarizeResult(method, result), startedAt, true);
      return result;
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      push(method, args, `Error: ${message}`, startedAt, false);
      throw error;
    }
  }

  const adapter: SwiggyAdapter = {
    searchRestaurants: (args) =>
      call("searchRestaurants", { ...args }, () => inner.searchRestaurants(args)),
    searchMenu: (args) => call("searchMenu", { ...args }, () => inner.searchMenu(args)),
    getRestaurantMenu: (args) =>
      call("getRestaurantMenu", { ...args }, () => inner.getRestaurantMenu(args)),
    fetchFoodCoupons: (args) =>
      call("fetchFoodCoupons", { ...args }, () => inner.fetchFoodCoupons(args)),
    applyFoodCoupon: (args) =>
      call("applyFoodCoupon", { ...args }, () => inner.applyFoodCoupon(args)),
    updateFoodCart: (args) =>
      call("updateFoodCart", { ...args }, () => inner.updateFoodCart(args)),
    getFoodCart: (args) => call("getFoodCart", { ...args }, () => inner.getFoodCart(args)),
    trackFoodOrder: (args) => call("trackFoodOrder", { ...args }, () => inner.trackFoodOrder(args)),
    getFoodDeliveryStatus: (args) =>
      call("getFoodDeliveryStatus", { ...args }, () => inner.getFoodDeliveryStatus(args)),
  };

  return {
    adapter,
    flushTrace() {
      const entries = buffer.splice(0, buffer.length);
      seq = 0;
      return entries;
    },
    setSource(nextSource, nextLabel) {
      source = nextSource;
      sourceLabel = nextLabel ?? "";
    },
  };
}

/** Re-number trace steps and ids so appended entries read as one sequence. */
export function renumberTrace(entries: TraceEntry[], startAt: number): TraceEntry[] {
  return entries.map((entry, index) => ({
    ...entry,
    step: startAt + index + 1,
    id: `trace-${startAt + index + 1}`,
  }));
}

export type { AdapterMode };
