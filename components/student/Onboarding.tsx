"use client";

import { useEffect, useRef, useState, type ChangeEvent } from "react";
import { Button } from "@astryxdesign/core/Button";
import { Switch } from "@astryxdesign/core/Switch";
import { TextInput } from "@astryxdesign/core/TextInput";
import { DAYS, SLOTS } from "@/lib/types";
import type {
  Day,
  DietPreference,
  HostelBlock,
  MenuSource,
  Profile,
  Slot,
  WeekMenu,
} from "@/lib/types";
import { DAY_LABELS, HOSTEL_BLOCKS, SLOT_LABELS, SLOT_SHORT } from "@/lib/types";
import { llmSourceLabel } from "@/lib/llm/config";
import { buildSampleWeekMenu, makeDish } from "@/lib/seed/menu";
import { defaultOnboardingProfile } from "@/lib/seed/personas";
import { useRescue } from "@/lib/state/store";
import {
  ArrowLeftIcon,
  BrandMark,
  SparkleIcon,
  UploadIcon,
} from "@/components/student/icons";
import { MockOnlyNote, SimBadge, VegMark } from "@/components/student/ui";

interface GridCell {
  name: string;
  originalName?: string;
  isVeg: boolean;
}
type MenuGrid = Record<Day, Record<Slot, GridCell>>;

function toGrid(menu: WeekMenu): MenuGrid {
  const grid = {} as MenuGrid;
  for (const day of DAYS) {
    const dayGrid = {} as Record<Slot, GridCell>;
    for (const slot of SLOTS) {
      dayGrid[slot] = {
        name: menu[day][slot].name,
        originalName: menu[day][slot].originalName,
        isVeg: menu[day][slot].isVeg,
      };
    }
    grid[day] = dayGrid;
  }
  return grid;
}

function gridFromSample(): MenuGrid {
  return toGrid(buildSampleWeekMenu());
}

function gridToMenu(grid: MenuGrid): WeekMenu {
  const menu = {} as WeekMenu;
  for (const day of DAYS) {
    const dayMenu = {} as WeekMenu[Day];
    for (const slot of SLOTS) {
      dayMenu[slot] = makeDish(
        grid[day][slot].name,
        grid[day][slot].isVeg,
        grid[day][slot].originalName,
      );
    }
    menu[day] = dayMenu;
  }
  return menu;
}

/** Wrapping, auto-growing dish-name field so long sample names never clip. */
function DishNameInput({
  value,
  onChange,
  label,
  isInvalid,
}: {
  value: string;
  onChange: (value: string) => void;
  label: string;
  isInvalid: boolean;
}) {
  const ref = useRef<HTMLTextAreaElement | null>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${el.scrollHeight}px`;
  }, [value]);

  return (
    <textarea
      ref={ref}
      rows={2}
      value={value}
      onChange={(event) => onChange(event.target.value)}
      onKeyDown={(event) => {
        if (event.key === "Enter") event.preventDefault();
      }}
      aria-label={label}
      aria-invalid={isInvalid || undefined}
      spellCheck={false}
      className="block min-h-[27px] w-full resize-none overflow-hidden rounded-lg bg-transparent px-1 pt-0.5 text-[10.5px] font-medium leading-[1.25] text-ink outline-none"
    />
  );
}

const SOURCE_LABEL: Record<MenuSource, string> = {
  sample: "Sample week",
  "upload-fallback": "Sample week (photo fallback)",
  parsed: "Parsed from photo",
  cached: "Cached from a real run",
  llm: "AI-filled draft",
};

export function Onboarding() {
  const { state, saveSetup, navigate } = useRescue();
  const mode = state?.setupMode ?? "fresh";

  const [initial] = useState<{
    profile: Profile;
    menu: WeekMenu;
    menuSource: MenuSource;
  }>(() => {
    if (state && mode === "edit") {
      return { profile: state.profile, menu: state.menu, menuSource: state.menuSource };
    }
    return {
      profile: defaultOnboardingProfile(),
      menu: buildSampleWeekMenu(),
      menuSource: "sample",
    };
  });

  const [name, setName] = useState(initial.profile.name);
  const [block, setBlock] = useState<HostelBlock>(initial.profile.hostelBlock);
  const [capText, setCapText] = useState(String(initial.profile.perMealCap));
  const [budgetText, setBudgetText] = useState(String(initial.profile.monthlyBudget));
  const [feesText, setFeesText] = useState(String(initial.profile.assumedFees));
  const [diet, setDiet] = useState<DietPreference>(initial.profile.diet);
  const [highProtein, setHighProtein] = useState(initial.profile.highProtein);
  const [grid, setGrid] = useState<MenuGrid>(() => toGrid(initial.menu));
  const [menuSource, setMenuSource] = useState<MenuSource>(initial.menuSource);
  const [uploadNote, setUploadNote] = useState<string | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [parsing, setParsing] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const fileRef = useRef<HTMLInputElement | null>(null);

  const cap = Number(capText);
  const budget = Number(budgetText);
  const fees = Number(feesText);
  const capValid = Number.isInteger(cap) && cap >= 60 && cap <= 600;
  const budgetValid = Number.isInteger(budget) && budget >= 500 && budget <= 20000;
  const feesValid = Number.isInteger(fees) && fees >= 0 && fees <= 100;
  const budgetCoversCap = budgetValid && capValid ? budget >= cap : true;
  const nameValid = name.trim().length > 0;
  const menuComplete = DAYS.every((day) =>
    SLOTS.every((slot) => grid[day][slot].name.trim().length > 0),
  );
  const canSave = nameValid && capValid && budgetValid && feesValid && budgetCoversCap && menuComplete;

  const nameError =
    submitted && !nameValid ? "Add a name so the nudge knows who it's for." : undefined;
  const capError =
    submitted && !capValid ? "Use a whole number between ₹60 and ₹600." : undefined;
  const budgetError =
    submitted && !budgetValid
      ? "Use a whole number between ₹500 and ₹20,000."
      : submitted && !budgetCoversCap
        ? "The monthly budget should be at least your per-meal cap."
        : undefined;
  const feesError =
    submitted && !feesValid ? "Use a whole number between ₹0 and ₹100." : undefined;

  const setCell = (day: Day, slot: Slot, patch: Partial<GridCell>) => {
    setGrid((current) => ({
      ...current,
      [day]: {
        ...current[day],
        [slot]: { ...current[day][slot], ...patch },
      },
    }));
  };

  const loadSample = (note: string) => {
    setGrid(gridFromSample());
    setMenuSource("sample");
    setUploadNote(note);
    setUploadError(null);
  };

  const fallbackToSample = (file: File, detail: string) => {
    setGrid(gridFromSample());
    setMenuSource("upload-fallback");
    setUploadNote(null);
    setUploadError(
      `Couldn't read "${file.name}": ${detail} The sample week was loaded instead so you can still edit and save.`,
    );
  };

  const handleFile = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file || parsing) return;

    setParsing(true);
    setUploadError(null);
    setUploadNote("Reading the menu photo with the vision model…");

    void (async () => {
      try {
        const body = new FormData();
        body.append("file", file);
        const response = await fetch("/api/parse-menu", { method: "POST", body });
        const payload = (await response.json().catch(() => null)) as
          | {
              menu?: WeekMenu;
              source?: "parsed" | "cached";
              provider?: string;
              model?: string;
              durationMs?: number;
              cachedAt?: string;
              error?: string;
              detail?: string;
            }
          | null;
        if (!response.ok || !payload?.menu) {
          const reason =
            payload?.detail || payload?.error || `the menu service returned ${response.status}.`;
          fallbackToSample(file, reason);
          return;
        }
        const parsed = payload.menu;
        setGrid(toGrid(parsed));
        setMenuSource(payload.source === "cached" ? "cached" : "parsed");
        const secs = payload.durationMs != null ? `${(payload.durationMs / 1000).toFixed(1)} s` : null;
        const providerLabel =
          payload.provider === "gemini" || payload.provider === "openai-compatible"
            ? llmSourceLabel({ provider: payload.provider, model: payload.model ?? "" })
            : [payload.provider, payload.model].filter(Boolean).join(" · ");
        const sourceTag = payload.source === "cached" ? "Cached from a real run" : "Parsed from photo";
        const tag = `${sourceTag}${providerLabel ? ` · ${providerLabel}` : ""}${secs ? ` · took ${secs}` : ""}`;
        setUploadNote(
          `${tag}. 28 dishes read; check any dish below and tap a veg label to switch it.`,
        );
        setUploadError(null);
      } catch (error) {
        fallbackToSample(
          file,
          error instanceof Error ? error.message : "the request failed before a menu came back.",
        );
      } finally {
        setParsing(false);
      }
    })();
  };

  const handleSave = () => {
    setSubmitted(true);
    if (!canSave) return;
    const profile: Profile = {
      id: "custom",
      name: name.trim(),
      hostelBlock: block,
      perMealCap: cap,
      monthlyBudget: budget,
      assumedFees: fees,
      diet,
      highProtein,
    };
    saveSetup({
      profile,
      menu: gridToMenu(grid),
      menuSource,
      mode,
    });
  };

  return (
    <div className="flex min-h-full flex-col">
      <header className="flex items-center justify-between px-5 pb-2 pt-4">
        <div className="flex items-center gap-2.5">
          <BrandMark className="h-8 w-8 rounded-[9px]" />
          <div>
            <p className="font-display text-[15px] font-semibold leading-none tracking-tight text-ink">
              Mess Rescue
            </p>
            <p className="mt-1 text-[11px] font-medium text-muted">
              Student setup · saved in this browser
            </p>
          </div>
        </div>
        <SimBadge />
      </header>

      <div className="px-5 pb-8 pt-3">
        <button
          type="button"
          onClick={() => navigate("tonight")}
          className="focus-ring inline-flex items-center gap-1.5 rounded-full py-1 text-xs font-semibold text-muted transition hover:text-ink"
        >
          <ArrowLeftIcon className="h-3.5 w-3.5" />
          Back to app
        </button>

        <h1 className="mt-3 font-display text-[30px] font-semibold leading-[1.02] tracking-tight text-ink">
          {mode === "fresh" ? "Set up your rescue." : "Edit your rescue."}
        </h1>
        <p className="mt-2 max-w-[34ch] text-sm leading-relaxed text-muted">
          Tell the agent what a normal night looks like: your budget, your diet and your mess
          week.
        </p>

        <form
          className="mt-6 space-y-5"
          onSubmit={(event) => {
            event.preventDefault();
            handleSave();
          }}
        >
          <TextInput
            label="Your name"
            value={name}
            onChange={setName}
            placeholder="e.g. Aarav"
            isRequired
            autoComplete="given-name"
            status={nameError ? { type: "error", message: nameError } : undefined}
          />

          <fieldset>
            <legend className="text-sm font-medium text-ink">Hostel block</legend>
            <div className="mt-2 grid grid-cols-3 gap-2" role="radiogroup" aria-label="Hostel block">
              {HOSTEL_BLOCKS.map((option) => {
                const selected = block === option;
                return (
                  <button
                    key={option}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    onClick={() => setBlock(option)}
                    className={`focus-ring rounded-2xl border px-3 py-3 text-left transition ${
                      selected
                        ? "border-brand bg-brand-soft shadow-[inset_0_0_0_1px_var(--color-brand)]"
                        : "border-line bg-card hover:border-line-strong"
                    }`}
                  >
                    <span className="block text-[11px] font-medium text-muted">Block</span>
                    <span className="mt-0.5 block font-display text-lg font-semibold leading-none text-ink">
                      {option}
                    </span>
                  </button>
                );
              })}
            </div>
          </fieldset>

          <div className="grid grid-cols-2 gap-3">
            <TextInput
              label="Per-meal cap (₹ to pay)"
              value={capText}
              onChange={setCapText}
              inputMode="numeric"
              status={capError ? { type: "error", message: capError } : undefined}
            />
            <TextInput
              label="Monthly budget (₹)"
              value={budgetText}
              onChange={setBudgetText}
              inputMode="numeric"
              status={budgetError ? { type: "error", message: budgetError } : undefined}
            />
          </div>
          <p className="-mt-2 text-xs leading-relaxed text-muted">
            Your cap applies to what you actually pay: item price after coupon, plus the
            delivery/platform fee below and 5% tax. A pick can never come in above your cap
            or eat into what&apos;s left of the monthly budget.
          </p>
          <TextInput
            label="Delivery + platform fee (₹) · assumption"
            value={feesText}
            onChange={setFeesText}
            inputMode="numeric"
            status={feesError ? { type: "error", message: feesError } : undefined}
          />
          <p className="-mt-2 text-xs leading-relaxed text-muted">
            One editable prototype assumption, not real Swiggy pricing. Default ₹15; tax is
            5% of the discounted food total. Every pick card shows the payable total using it.
          </p>

          <fieldset>
            <legend className="text-sm font-medium text-ink">Food preference</legend>
            <div className="mt-2 grid grid-cols-2 gap-2" role="radiogroup" aria-label="Food preference">
              {(
                [
                  { value: "veg", title: "Veg only", sub: "Only veg picks", isVeg: true },
                  { value: "any", title: "Anything", sub: "Veg and non-veg", isVeg: false },
                ] as const
              ).map((option) => {
                const selected = diet === option.value;
                return (
                  <button
                    key={option.value}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    onClick={() => setDiet(option.value)}
                    className={`focus-ring flex items-start gap-2.5 rounded-2xl border px-3 py-3 text-left transition ${
                      selected
                        ? "border-brand bg-brand-soft shadow-[inset_0_0_0_1px_var(--color-brand)]"
                        : "border-line bg-card hover:border-line-strong"
                    }`}
                  >
                    <VegMark isVeg={option.isVeg} className="mt-0.5" />
                    <span>
                      <span className="block text-sm font-semibold text-ink">{option.title}</span>
                      <span className="mt-0.5 block text-xs text-muted">{option.sub}</span>
                    </span>
                  </button>
                );
              })}
            </div>
          </fieldset>

          <div className="rounded-2xl border border-line bg-card p-4">
            <Switch
              label="Prioritise high protein"
              description="Only show picks with 20 g or more protein."
              value={highProtein}
              onChange={setHighProtein}
            />
            <MockOnlyNote>
              Protein grams are mock-only. The real Swiggy menu API doesn&apos;t return
              nutrition data, so this filter runs on sample data only.
            </MockOnlyNote>
          </div>

          <section aria-labelledby="menu-heading" className="pt-1">
            <h2
              id="menu-heading"
              className="font-display text-xl font-semibold tracking-tight text-ink"
            >
              This week&apos;s mess menu
            </h2>
            <p className="mt-1 text-sm leading-relaxed text-muted">
              Upload a photo of the mess menu board, or edit the sample week below.
            </p>

            <div className="mt-3 grid grid-cols-2 gap-2">
              <button
                type="button"
                disabled={parsing}
                onClick={() => fileRef.current?.click()}
                className="focus-ring inline-flex items-center justify-center gap-2 rounded-2xl border border-dashed border-brand/50 bg-brand-soft px-3 py-3 text-[13px] font-semibold text-brand-deep transition hover:border-brand disabled:cursor-wait disabled:opacity-70"
              >
                <UploadIcon className="h-4 w-4" />
                {parsing ? "Reading menu photo…" : "Upload menu photo"}
              </button>
              <button
                type="button"
                onClick={() => loadSample("Sample week loaded. Every dish below is editable.")}
                className="focus-ring inline-flex items-center justify-center gap-2 rounded-2xl border border-line bg-card px-3 py-3 text-[13px] font-semibold text-ink transition hover:border-line-strong"
              >
                <SparkleIcon className="h-4 w-4 text-brand-deep" />
                Use sample menu
              </button>
              <input
                ref={fileRef}
                type="file"
                accept="image/*"
                className="sr-only"
                tabIndex={-1}
                aria-hidden="true"
                onChange={handleFile}
              />
            </div>

            {uploadNote ? (
              <p
                role="status"
                className="mt-2 rounded-xl bg-brand-soft px-3 py-2 text-xs leading-relaxed text-brand-deep"
              >
                {uploadNote}
              </p>
            ) : null}
            {uploadError ? (
              <p
                role="alert"
                className="mt-2 rounded-xl bg-risk-high-soft px-3 py-2 text-xs leading-relaxed text-risk-high"
              >
                {uploadError}
              </p>
            ) : null}

            <p className="mt-2 text-[11px] text-muted">
              Menu source: <span className="font-medium text-ink">{SOURCE_LABEL[menuSource]}</span>
              . Tap the veg label on a dish to switch it.
            </p>

            <div className="mt-3 rounded-2xl border border-line bg-card p-2">
              <div className="grid grid-cols-[26px_repeat(4,minmax(0,1fr))] gap-1 pb-1">
                <span aria-hidden="true" />
                {SLOTS.map((slot) => (
                  <span
                    key={slot}
                    className="text-center text-[10px] font-semibold text-muted"
                    title={SLOT_LABELS[slot]}
                  >
                    {SLOT_SHORT[slot]}
                  </span>
                ))}
              </div>
              <div className="space-y-1">
                {DAYS.map((day) => (
                  <div
                    key={day}
                    className="grid grid-cols-[26px_repeat(4,minmax(0,1fr))] items-stretch gap-1"
                  >
                    <span className="flex items-center justify-center text-[11px] font-semibold text-muted">
                      {day}
                    </span>
                    {SLOTS.map((slot) => {
                      const cell = grid[day][slot];
                      const missing = submitted && cell.name.trim().length === 0;
                      return (
                        <div
                          key={slot}
                          className={`flex flex-col rounded-xl border bg-paper/70 p-1 transition focus-within:border-brand focus-within:bg-card ${
                            missing ? "border-risk-high" : "border-transparent"
                          }`}
                        >
                          <DishNameInput
                            value={cell.name}
                            onChange={(name) => setCell(day, slot, { name })}
                            label={`${DAY_LABELS[day]} ${SLOT_LABELS[slot]} dish`}
                            isInvalid={missing}
                          />
                          <button
                            type="button"
                            onClick={() => setCell(day, slot, { isVeg: !cell.isVeg })}
                            aria-label={`Switch ${DAY_LABELS[day]} ${SLOT_LABELS[slot]} to ${
                              cell.isVeg ? "non-veg" : "veg"
                            }`}
                            className="focus-ring mt-0.5 inline-flex w-fit items-center gap-1 rounded-md px-1 py-0.5 text-[9px] font-semibold text-muted transition hover:bg-card hover:text-ink"
                          >
                            <VegMark isVeg={cell.isVeg} className="h-2.5 w-2.5 rounded-[2px]" />
                            {cell.isVeg ? "Veg" : "Non-veg"}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                ))}
              </div>
            </div>
            {submitted && !menuComplete ? (
              <p role="alert" className="mt-2 text-xs font-medium text-risk-high">
                Every meal needs a dish name before saving.
              </p>
            ) : null}
          </section>
        </form>
      </div>

      <div className="sticky bottom-0 z-20 mt-auto border-t border-line bg-card/95 px-5 pb-[max(env(safe-area-inset-bottom),16px)] pt-3.5 backdrop-blur-md">
        {submitted && !canSave ? (
          <p role="alert" className="mb-2 text-center text-xs font-medium text-risk-high">
            Fix the highlighted fields above to save.
          </p>
        ) : null}
        <Button
          label={mode === "fresh" ? "Save & see my week" : "Save changes"}
          variant="primary"
          size="lg"
          width="100%"
          onClick={handleSave}
        />
        <p className="mt-2 text-center text-[11px] text-muted">
          Nothing leaves this browser. All sample data is simulated.
        </p>
      </div>
    </div>
  );
}
