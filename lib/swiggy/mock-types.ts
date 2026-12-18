import type { Cart, SimulatedOrder } from "@/lib/types";

/**
 * Local, mock-only simulation controls. Kept OUTSIDE the SwiggyAdapter
 * interface on purpose: there is no MCP tool for placing an order in this app.
 */
export interface MockSimulator {
  placeSimulatedOrder(args: {
    cart: Cart;
    mealKey: string;
    placedAtLabel: string;
  }): Promise<SimulatedOrder>;
  setSimulatedStep(orderId: string, step: number): void;
}
