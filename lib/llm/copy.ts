import { z } from "zod";
import { formatRupees } from "@/lib/format";
import { extractJsonText } from "@/lib/llm/providers";
import type { LlmGenerateResult, LlmProvider } from "@/lib/llm/types";
import {
  DAY_LABELS,
  SLOT_LABELS,
  type Cart,
  type Day,
  type MenuDish,
  type RescuePick,
  type SkipPrediction,
  type Slot,
} from "@/lib/types";

export const rescueCopySchema = z.object({
  nudgeCopy: z.string().trim().min(12).max(200),
  cardCopy: z.string().trim().min(12).max(240),
});

export type RescueCopy = z.infer<typeof rescueCopySchema>;

export class LlmCopyError extends Error {
  readonly detail: string;

  constructor(detail: string) {
    super(`Nudge copy failed: ${detail}`);
    this.name = "LlmCopyError";
    this.detail = detail;
  }
}

export interface RescueCopyInput {
  studentName: string;
  day: Day;
  slot: Slot;
  dish: MenuDish;
  prediction: SkipPrediction;
  /** Effective per-meal cap in whole rupees; applies to the payable total. */
  cap: number;
  remainingBefore: number;
  remainingAfter: number;
  picks: RescuePick[];
  cart: Cart | null;
  assumedFees: number;
  taxRatePercent: number;
}

export const COPY_SYSTEM = `You write short, warm, concrete product copy for Mess Rescue, a student hostel app.
You never invent prices, coupons, dishes, restaurants or timings: use only the facts in the user message.
Never say or imply that an order was placed, confirmed or paid for. The student still has to review the cart.
Return strict JSON only, with exactly two string keys: "nudgeCopy" and "cardCopy".`;

function pct(value: number): number {
  return Math.round(value * 100);
}

export function buildCopyFacts(input: RescueCopyInput): Record<string, unknown> {
  const top = input.picks[0];
  return {
    student: {
      name: input.studentName,
      meal: `${DAY_LABELS[input.day]} ${SLOT_LABELS[input.slot].toLowerCase()}`,
      messDish: input.dish.name,
      messDishIsVeg: input.dish.isVeg,
      skipRiskPercent: pct(input.prediction.probability),
      skipRiskLevel: input.prediction.risk,
      skipReasons: input.prediction.reasons,
    },
    budget: {
      perMealCapInRupees: input.cap,
      capAppliesTo: "final payable total after coupon, delivery/platform fee and tax",
      remainingMonthlyBudgetBefore: input.remainingBefore,
      remainingMonthlyBudgetAfterStagedCart: input.remainingAfter,
      pricedWith: {
        deliveryAndPlatformFeeAssumptionInRupees: input.assumedFees,
        taxPercent: input.taxRatePercent,
      },
    },
    picks: input.picks.map((pick, index) => ({
      rank: index + 1,
      dish: pick.item.name,
      restaurant: pick.item.restaurantName,
      itemPriceInRupees: pick.item.price,
      couponCode: pick.coupon?.code ?? null,
      couponSavingInRupees: pick.coupon ? pick.savings : 0,
      payableTotalInRupees: pick.payable,
    })),
    stagedCart: input.cart
      ? {
          restaurant: input.cart.restaurantName,
          item: input.cart.items[0]?.name ?? null,
          itemPriceInRupees: input.cart.pricing.itemSubtotal,
          couponCode: input.cart.coupon?.code ?? null,
          discountInRupees: input.cart.pricing.discount,
          deliveryFeeInRupees: input.cart.pricing.deliveryFee,
          taxesInRupees: input.cart.pricing.taxes,
          payableTotalInRupees: input.cart.pricing.toPay,
          savingsInRupees: input.cart.pricing.savings,
        }
      : null,
    topPick: top
      ? {
          dish: top.item.name,
          restaurant: top.item.restaurantName,
          payableTotalInRupees: top.payable,
          couponCode: top.coupon?.code ?? null,
        }
      : null,
  };
}

export function buildCopyPrompt(input: RescueCopyInput): string {
  const facts = buildCopyFacts(input);
  const top = input.picks[0];
  const noPicks = !top;
  return `Write two pieces of copy for this student's rescue nudge.

FACTS (the only numbers and names you may use):
${JSON.stringify(facts, null, 2)}

RULES
- "nudgeCopy": the push-notification line, 1-2 short sentences, max 170 characters. Mention the mess dish and, if there is a top pick, name it with its exact payable total and (when present) the coupon code. Make clear the cap is compared with the amount to pay, not the item price.
- "cardCopy": the line above the pick list, 1-2 short sentences, max 220 characters. ${
    noPicks
      ? "Say plainly that no rescue fits the cap right now and suggest raising the per-meal cap or fee assumption in setup, or skipping the rescue."
      : `Mention that there are ${input.picks.length} pick${input.picks.length === 1 ? "" : "s"} under the ${formatRupees(input.cap)} cap, and that the payable totals include coupon, delivery/platform fee and tax.`
  }
- Do not add exclamation marks, emoji, hashtags, markdown or quotes around the whole text.
- Do not mention ETA, ratings, protein or anything not present in FACTS.
- Plain English a hostel student would actually read. No corporate or salesy wording.
- Output ONLY JSON: {"nudgeCopy":"...","cardCopy":"..."}`;
}

export interface GeneratedCopy extends RescueCopy {
  rawText: string;
  result: LlmGenerateResult;
}

export async function generateRescueCopy(
  provider: LlmProvider,
  input: RescueCopyInput,
): Promise<GeneratedCopy> {
  const result = await provider.generate({
    system: COPY_SYSTEM,
    messages: [{ role: "user", content: buildCopyPrompt(input) }],
    json: true,
    temperature: 0.3,
    maxOutputTokens: 1024,
  });

  let parsedJson: unknown;
  try {
    parsedJson = JSON.parse(extractJsonText(result.text));
  } catch {
    throw new LlmCopyError("the model did not return valid JSON for the copy.");
  }
  const validated = rescueCopySchema.safeParse(parsedJson);
  if (!validated.success) {
    const issues = validated.error.issues
      .slice(0, 4)
      .map((issue) => `${issue.path.join(".") || "root"}: ${issue.message}`)
      .join("; ");
    throw new LlmCopyError(`the JSON did not match {nudgeCopy, cardCopy} (${issues}).`);
  }
  const cleaned: RescueCopy = {
    nudgeCopy: validated.data.nudgeCopy.replace(/\s+/g, " ").trim(),
    cardCopy: validated.data.cardCopy.replace(/\s+/g, " ").trim(),
  };
  return { ...cleaned, rawText: result.text, result };
}
