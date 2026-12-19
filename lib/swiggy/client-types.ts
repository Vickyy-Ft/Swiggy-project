import type { PricingAssumptions } from "@/lib/budget/coupons";
import type { Cart, SimulatedOrder, TraceEntry } from "@/lib/types";
import type { SwiggyAdapter } from "@/lib/swiggy/adapter";
import type { MockSimulator } from "@/lib/swiggy/mock-types";
import type { TracedAdapter } from "@/lib/swiggy/traced";

export interface RescueClientOptions {
  cart?: Cart | null;
  order?: SimulatedOrder | null;
  trackingStep?: number;
  pricing?: PricingAssumptions;
}

export type TraceFlush = () => TraceEntry[];

export interface RescueClient {
  traced: TracedAdapter;
  adapter: SwiggyAdapter;
  simulator: MockSimulator;
  flushTrace: TraceFlush;
  placeSimulatedOrder(args: {
    cart: Cart;
    mealKey: string;
    placedAtLabel: string;
  }): Promise<SimulatedOrder>;
}
