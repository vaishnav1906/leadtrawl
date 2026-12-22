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
 * Status bar for an active job. The message and percentage come
 * from the backend (derived from the pipeline log), so it reflects how many leads
 * were actually found, not how many were requested.
 */
export default function JobStatusBar({ progress, requested }: { progress: JobProgress; requested: number }) {
  const { stage, message, percent, found } = progress;
  const activeIdx = STAGE_STEPS.indexOf(stage);
  const fewerThanRequested = found !== null && found < requested;

  return (
    <div className="mt-2.5" role="status" aria-live="polite">
      <div className="flex items-center justify-between gap-3 text-xs mb-1.5">
        <span className="flex items-center gap-2 text-slate-700 font-medium min-w-0">
          <span className="relative flex w-2 h-2 shrink-0">
            <span className="absolute inline-flex w-full h-full rounded-full bg-blue-400 opacity-75 animate-ping" />
            <span className="relative inline-flex w-2 h-2 rounded-full bg-blue-500" />
          </span>
          <span className="truncate">{message}…</span>
        </span>
        <span className="font-semibold text-slate-500 tabular-nums">{percent}%</span>
      </div>

      <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
        <div
          className="h-full rounded-full bg-gradient-to-r from-blue-500 to-sky-400 transition-all duration-700 ease-out animate-pulse"
          style={{ width: `${Math.max(3, Math.min(100, percent))}%` }}
        />
      </div>

      <div className="flex items-center justify-between mt-1.5 text-[10px] text-slate-400">
        <div className="flex items-center gap-1.5">
          {STAGE_STEPS.map((s, i) => (
            <span
              key={s}
              className={
                i < activeIdx ? "text-emerald-600" :
                i === activeIdx ? "text-blue-600 font-semibold" : ""
              }
            >
              {i < activeIdx ? "✓ " : ""}{STAGE_LABEL[s]}{i < STAGE_STEPS.length - 1 ? " ·" : ""}
            </span>
          ))}
        </div>
        {fewerThanRequested && (
          <span className="text-amber-600 font-medium">
            Only {found} available (you asked for {requested})
          </span>
        )}
      </div>
    </div>
  );
}
