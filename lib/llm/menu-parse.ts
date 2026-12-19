import { z } from "zod";
import { makeDish } from "@/lib/seed/menu";
import { DAYS, SLOTS, type WeekMenu } from "@/lib/types";
import { extractJsonText } from "@/lib/llm/providers";
import type { LlmImage, LlmProvider, LlmUsage } from "@/lib/llm/types";

const parsedDishSchema = z.object({
  name: z.string().trim().min(1),
  originalName: z.string().trim().min(1).nullable().optional(),
  isVeg: z.boolean(),
});

const parsedDaySchema = z.object({
  breakfast: parsedDishSchema,
  lunch: parsedDishSchema,
  snacks: parsedDishSchema,
  dinner: parsedDishSchema,
});

const parsedMenuSchema = z.object({
  days: z.object({
    Mon: parsedDaySchema,
    Tue: parsedDaySchema,
    Wed: parsedDaySchema,
    Thu: parsedDaySchema,
    Fri: parsedDaySchema,
    Sat: parsedDaySchema,
    Sun: parsedDaySchema,
  }),
});

export const MENU_PARSE_SYSTEM = `You read hostel mess menu photos and return strict JSON only.
Never invent dishes that are not on the board. If a cell is unreadable, make your best careful reading of the printed text rather than guessing a different dish.`;

export const MENU_PARSE_PROMPT = `Read this mess menu board and return ONLY valid JSON in exactly this shape:
{
  "days": {
    "Mon": { "breakfast": {"name": "...", "isVeg": true}, "lunch": {...}, "snacks": {...}, "dinner": {...} },
    "Tue": {...}, "Wed": {...}, "Thu": {...}, "Fri": {...}, "Sat": {...}, "Sun": {...}
  }
}
Rules:
- Always return all 7 days (Mon, Tue, Wed, Thu, Fri, Sat, Sun) and all 4 slots (breakfast, lunch, snacks, dinner).
- Each cell has one string: join items printed together with " + " in printed order, e.g. "Sambar Rice + Poriyal" or "Chapati + Dal".
- Write dish names in natural English. Keep the printed wording and spelling where it is already English (for example "Idli", "Dosa", "Pongal", "Sambar", "Rasam").
- If the printed text is not in English, translate the name to English in "name" and keep the original text verbatim in "originalName". Omit "originalName" for English menus.
- "isVeg" is true unless the dish clearly contains egg, meat, fish or seafood.
- No prose, no markdown, no commentary.`;

export class MenuParseError extends Error {
  readonly detail: string;

  constructor(detail: string) {
    super(`Menu parse failed: ${detail}`);
    this.name = "MenuParseError";
    this.detail = detail;
  }
}

export interface ParsedMenuOutput {
  menu: WeekMenu;
  provider: string;
  model: string;
  durationMs: number;
  usage?: LlmUsage;
  rawText: string;
}

export async function parseMenuPhoto(
  provider: LlmProvider,
  image: LlmImage,
): Promise<ParsedMenuOutput> {
  const result = await provider.generate({
    system: MENU_PARSE_SYSTEM,
    messages: [{ role: "user", content: MENU_PARSE_PROMPT, images: [image] }],
    json: true,
    temperature: 0,
    maxOutputTokens: 4096,
  });

  let parsedJson: unknown;
  try {
    parsedJson = JSON.parse(extractJsonText(result.text));
  } catch {
    throw new MenuParseError("the model did not return valid JSON for the menu.");
  }
  const validated = parsedMenuSchema.safeParse(parsedJson);
  if (!validated.success) {
    const issues = validated.error.issues
      .slice(0, 4)
      .map((issue) => `${issue.path.join(".") || "root"}: ${issue.message}`)
      .join("; ");
    throw new MenuParseError(`the JSON did not match the 7-day × 4-slot menu shape (${issues}).`);
  }

  const menu = {} as WeekMenu;
  for (const day of DAYS) {
    const dayMenu = {} as WeekMenu[typeof day];
    for (const slot of SLOTS) {
      const raw = validated.data.days[day][slot];
      dayMenu[slot] = makeDish(raw.name, raw.isVeg, raw.originalName ?? undefined);
    }
    menu[day] = dayMenu;
  }

  return {
    menu,
    provider: result.provider,
    model: result.model,
    durationMs: result.durationMs,
    usage: result.usage,
    rawText: result.text,
  };
}

/** Helpers for the capture summary / tests. */
export function flattenMenu(menu: WeekMenu): { day: string; slot: string; name: string; isVeg: boolean }[] {
  const rows: { day: string; slot: string; name: string; isVeg: boolean }[] = [];
  for (const day of DAYS) {
    for (const slot of SLOTS) {
      const dish = menu[day][slot];
      rows.push({ day, slot, name: dish.name, isVeg: dish.isVeg });
    }
  }
  return rows;
}
