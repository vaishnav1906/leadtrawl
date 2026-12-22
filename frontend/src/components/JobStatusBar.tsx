"use client";

import type { JobProgress, ProgressStage } from "@/lib/api";

const STAGE_STEPS: ProgressStage[] = ["looking", "searching", "found", "hunting", "wrapping_up"];

const STAGE_LABEL: Record<ProgressStage, string> = {
  queued: "Queued",
  looking: "Reading input",
  searching: "Searching",
  found: "Found",
  hunting: "Extracting",
  wrapping_up: "Finishing",
};

/**
 * Live status for an active job. The message and percentage come from the backend
 * (derived from the pipeline log), so it reflects how many leads were actually found,
 * not how many were requested.
 */
export default function JobStatusBar({ progress, requested, large = false }: { progress: JobProgress; requested: number; large?: boolean }) {
  const { stage, message, percent, found } = progress;
  const activeIdx = STAGE_STEPS.indexOf(stage);
  const fewerThanRequested = found !== null && found < requested;

  return (
    <div className={large ? "" : "mt-3"} role="status" aria-live="polite">
      <div className="mb-2 flex items-end justify-between gap-3">
        <span className={`flex min-w-0 items-center gap-2.5 font-medium text-ink ${large ? "font-display text-2xl md:text-3xl" : "text-sm"}`}>
          <span className="live-dot h-2 w-2 shrink-0 rounded-full bg-lime shadow-[0_0_10px_2px_rgba(182,255,59,0.7)]" />
          <span className="truncate">{message}…</span>
        </span>
        <span className={`font-mono font-semibold tabular-nums text-lime ${large ? "text-3xl" : "text-sm"}`}>{percent}%</span>
      </div>

      <div className={`w-full overflow-hidden rounded-full bg-white/10 ${large ? "h-3" : "h-1.5"}`}>
        <div
          className="h-full rounded-full bg-gradient-to-r from-lime to-teal shadow-[0_0_14px_rgba(182,255,59,0.6)] transition-all duration-700 ease-out"
          style={{ width: `${Math.max(3, Math.min(100, percent))}%` }}
        />
      </div>

      <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-[10.5px] uppercase tracking-[0.12em]">
          {STAGE_STEPS.map((s, i) => (
            <span key={s} className={i < activeIdx ? "text-lime" : i === activeIdx ? "font-semibold text-ink" : "text-ink/35"}>
              {i < activeIdx ? "✓ " : ""}{STAGE_LABEL[s]}
            </span>
          ))}
        </div>
        {fewerThanRequested && (
          <span className="rounded-full border border-warn/35 bg-warn/10 px-2.5 py-0.5 font-mono text-[10.5px] font-semibold text-warn">
            Only {found} available (you asked for {requested})
          </span>
        )}
      </div>
    </div>
  );
}
