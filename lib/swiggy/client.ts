import type { RescueClientOptions, RescueClient, TraceFlush } from "@/lib/swiggy/client-types";
import { createMockSwiggyAdapter } from "@/lib/swiggy/mock";
import { traceAdapter } from "@/lib/swiggy/traced";

/**
 * Client-side rescue adapter factory. Always simulated in this build; the
 * live MCP adapter is intentionally out of scope unless access is confirmed.
 */
export function createRescueClient(options: RescueClientOptions = {}): RescueClient {
  const mock = createMockSwiggyAdapter({
    cart: options.cart ?? null,
    order: options.order ?? null,
    trackingStep: options.trackingStep ?? 0,
    pricing: options.pricing,
  });
  const traced = traceAdapter(mock, {
    mode: "simulated",
    source: "rules",
    sourceLabel: "Rule-based agent · mock adapter",
  });

  const flushTrace: TraceFlush = () => traced.flushTrace();

  return {
    traced,
    adapter: traced.adapter,
    simulator: mock.simulator,
    flushTrace,
    async placeSimulatedOrder(args) {
      return mock.simulator.placeSimulatedOrder(args);
    },
  };
}
