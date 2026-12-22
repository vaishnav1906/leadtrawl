"use client";

import { useState } from "react";
import Link from "next/link";
import { cancelJob, downloadUrl, type Job } from "@/lib/api";
import { StatusBadge } from "@/components/StatusBadge";
import JobStatusBar from "@/components/JobStatusBar";

function formatTime(iso: string | null): string {
  if (!iso) return "—";
  return new Date(iso).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}

function formatDate(iso: string): string {
  const d = new Date(iso);
  if (d.toDateString() === new Date().toDateString()) return `Today ${formatTime(iso)}`;
  return d.toLocaleDateString([], { month: "short", day: "numeric" }) + " " + formatTime(iso);
}

function elapsedMs(start: string | null, end: string | null): string {
  if (!start) return "";
  const ms = new Date(end ?? new Date()).getTime() - new Date(start).getTime();
  if (ms < 60_000) return `${Math.round(ms / 1000)}s`;
  return `${Math.round(ms / 60_000)}m`;
}

interface Props {
  job: Job;
  onCancel?: () => void;
}

export default function JobCard({ job, onCancel }: Props) {
  const [cancelling, setCancelling] = useState(false);

  async function handleCancel(e: React.MouseEvent) {
    e.preventDefault();
    e.stopPropagation();
    if (cancelling) return;
    setCancelling(true);
    try {
      await cancelJob(job.id);
      onCancel?.();
    } catch {
      setCancelling(false);
    }
  }

  const isActive   = job.status === "pending" || job.status === "running";
  const isComplete = job.status === "completed";
  const isFailed   = job.status === "failed";
  const title = job.search_query ?? `Search ${job.id.slice(0, 8)}`;
  const elapsed = elapsedMs(job.started_at, job.completed_at ?? (isActive ? null : job.completed_at));

  return (
    <Link
      href={`/jobs/${job.id}`}
      className="job-card-enter group panel block p-5 transition-all duration-300 hover:-translate-y-0.5 hover:border-lime/40 hover:shadow-[0_20px_60px_rgba(0,0,0,0.45),0_0_40px_rgba(182,255,59,0.1)]"
    >
      <div className="mb-3 flex items-start justify-between gap-3">
        <div className="flex min-w-0 flex-wrap items-center gap-2.5">
          <StatusBadge status={job.status} />
          {elapsed && isComplete && <span className="font-mono text-xs text-ink/40">{elapsed}</span>}
        </div>
        <div className="flex shrink-0 items-center gap-3">
          <span className="whitespace-nowrap font-mono text-[11px] text-ink/40">{formatDate(job.created_at)}</span>
          {isActive && (
            <button
              onClick={handleCancel}
              disabled={cancelling}
              className="font-mono text-[11px] font-semibold uppercase tracking-wider text-bad/80 hover:text-bad disabled:opacity-50"
            >
              {cancelling ? "Cancelling…" : "Cancel"}
            </button>
          )}
          <span className="whitespace-nowrap font-mono text-[11px] font-semibold uppercase tracking-wider text-lime/80 transition-colors group-hover:text-lime">
            View →
          </span>
        </div>
      </div>

      <p className="truncate font-display text-2xl font-bold tracking-tight">{title}</p>

      {job.progress && isActive && <JobStatusBar progress={job.progress} requested={job.max_leads} />}

      {isComplete && job.lead_count > 0 && (
        <div className="mt-4 flex flex-wrap items-center gap-2.5">
          <span className="inline-flex items-baseline gap-2 rounded-full border border-lime/30 bg-lime/10 px-3.5 py-1">
            <span className="font-mono text-lg font-semibold tabular-nums text-lime">{job.lead_count}</span>
            <span className="text-xs font-semibold text-lime/90">
              {job.lead_count === 1 ? "lead" : "leads"} collected
              {job.lead_count < job.max_leads ? ` (${job.max_leads} requested)` : ""}
            </span>
          </span>
          {job.custom_columns && (
            <span className="rounded-full border border-white/10 bg-white/5 px-2.5 py-1 font-mono text-[10.5px] text-ink/55">
              {job.export_columns ? `${job.export_columns.length} columns` : "Renamed columns"}
              {job.export_columns && job.export_renames ? " (renamed)" : ""}
            </span>
          )}
          {job.has_output && (
            <button
              onClick={e => { e.preventDefault(); e.stopPropagation(); window.location.href = downloadUrl(job.id); }}
              className="btn-lime ml-auto !rounded-xl !px-4 !py-1.5 !text-xs"
            >
              ↓ Download
            </button>
          )}
        </div>
      )}

      {isComplete && job.lead_count === 0 && !job.has_output && (
        <p className="mt-3 rounded-xl border border-warn/30 bg-warn/10 px-3.5 py-2 text-xs text-warn">
          {job.error_message ?? "No leads found for this search."}
        </p>
      )}

      {isFailed && job.error_message && (
        <p className="mt-3 truncate rounded-xl border border-bad/35 bg-bad/10 px-3.5 py-2 text-xs text-bad">
          {job.error_message}
        </p>
      )}
    </Link>
  );
}
