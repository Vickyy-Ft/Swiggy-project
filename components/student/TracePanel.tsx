"use client";

import { useState } from "react";
import { Badge } from "@astryxdesign/core/Badge";
import { compactArgs } from "@/lib/format";
import type { TraceEntry } from "@/lib/types";
import { ChevronDownIcon, TerminalIcon } from "@/components/student/icons";

function modeLabel(entry: TraceEntry): string {
  if (entry.mode === "live") return "LIVE MCP";
  if (entry.source === "cache") return "CACHED";
  return "SIMULATED";
}

/**
 * Collapsible trace of every adapter call: tool name, args, short result
 * summary, duration and mode. Shown on the nudge card and the cart screen.
 */
export function TracePanel({
  entries,
  title = "What the agent did",
  defaultOpen = false,
}: {
  entries: TraceEntry[];
  title?: string;
  defaultOpen?: boolean;
}) {
  const [open, setOpen] = useState(defaultOpen);
  if (entries.length === 0) return null;

  const hasLive = entries.some((entry) => entry.mode === "live");
  const cachedEntry = entries.find((entry) => entry.source === "cache");
  const hasCached = Boolean(cachedEntry);
  const cachedSourceLabel = cachedEntry?.sourceLabel ?? null;

  return (
    <section className="mt-5 overflow-hidden rounded-2xl border border-line bg-card">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
        className="focus-ring flex w-full items-center justify-between gap-2 px-4 py-3 text-left"
      >
        <span className="flex min-w-0 items-center gap-2.5">
          <span className="grid h-8 w-8 shrink-0 place-items-center rounded-xl bg-paper text-ink">
            <TerminalIcon className="h-4 w-4" />
          </span>
          <span className="min-w-0">
            <span className="block text-[13px] font-semibold text-ink">{title}</span>
            <span className="mt-1 flex flex-wrap items-center gap-2">
              <span className="text-[11px] text-muted">
                {entries.length} {entries.length === 1 ? "call" : "calls"} ·{" "}
                {hasLive ? "live Swiggy adapter" : "simulated adapter"}
              </span>
              {hasCached ? (
                <Badge label="Cached from a real run" variant="orange" />
              ) : null}
            </span>
            {cachedSourceLabel ? (
              <span className="mt-1 block text-[11px] font-medium text-ink/80">
                {cachedSourceLabel.replace(/^Cached from a real run · /, "")}
              </span>
            ) : null}
          </span>
        </span>
        <ChevronDownIcon
          className={`h-4 w-4 shrink-0 text-muted transition-transform ${open ? "rotate-180" : ""}`}
        />
      </button>

      {open ? (
        <div className="border-t border-line px-4 pb-3">
          <ol className="divide-y divide-line/70">
            {entries.map((entry) => (
              <li key={`${entry.step}-${entry.tool}-${entry.id}`} className="py-3">
                <div className="flex items-center gap-2">
                  <span className="w-4 shrink-0 text-right text-[11px] font-semibold tabular-nums text-faint">
                    {entry.step}
                  </span>
                  <code className="min-w-0 flex-1 truncate font-mono text-[12px] font-medium text-ink">
                    {entry.tool}
                  </code>
                  <Badge
                    label={modeLabel(entry)}
                    variant={entry.mode === "live" ? "green" : "neutral"}
                  />
                </div>
                <p className="mt-1.5 pl-6 text-[12px] leading-snug text-ink/85">
                  {entry.resultSummary}
                </p>
                <div className="mt-1 flex items-start justify-between gap-2 pl-6">
                  <p className="min-w-0 break-words font-mono text-[10.5px] leading-relaxed text-muted">
                    {compactArgs(entry.args)}
                  </p>
                  <span className="shrink-0 font-mono text-[10.5px] tabular-nums text-faint">
                    {entry.durationMs} ms
                  </span>
                </div>
                {entry.sourceLabel ? (
                  <p className="mt-1 pl-6 text-[10.5px] text-faint">{entry.sourceLabel}</p>
                ) : null}
              </li>
            ))}
          </ol>
          <p className="mt-1 rounded-xl bg-paper px-3 py-2 text-[11px] leading-relaxed text-muted">
            Tool names mirror the real Swiggy Food MCP server. This adapter has no
            order-placement or payment tool.
          </p>
        </div>
      ) : null}
    </section>
  );
}
