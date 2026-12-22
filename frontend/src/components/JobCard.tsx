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
      className="job-card-enter group block bg-white border border-slate-200 rounded-xl p-4 shadow-sm hover:shadow-md hover:border-slate-300 transition-all duration-150 cursor-pointer"
    >
      <div className="flex items-start justify-between gap-3 mb-2.5">
        <div className="flex items-center gap-2 flex-wrap min-w-0">
          <StatusBadge status={job.status} />
          {elapsed && isComplete && <span className="text-xs text-slate-400">· {elapsed}</span>}
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <span className="text-xs text-slate-400 whitespace-nowrap">{formatDate(job.created_at)}</span>
          {isActive && (
            <button
              onClick={handleCancel}
              disabled={cancelling}
              className="text-xs font-medium text-red-500 hover:text-red-700 hover:underline whitespace-nowrap disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {cancelling ? "Cancelling…" : "Cancel"}
            </button>
          )}
          <span className="text-xs font-medium text-orange-600 group-hover:text-orange-700 group-hover:underline whitespace-nowrap">
            View →
          </span>
        </div>
      </div>

      <p className="text-sm font-semibold text-slate-800 truncate mb-1">{title}</p>

      {job.progress && isActive && <JobStatusBar progress={job.progress} requested={job.max_leads} />}

      {isComplete && job.lead_count > 0 && (
        <div className="mt-3 flex items-center gap-1 flex-wrap">
          <span className="text-xs border px-2 py-0.5 rounded-full font-semibold bg-orange-50 text-orange-700 border-orange-100">
            {job.lead_count < job.max_leads
              ? `✓ ${job.lead_count} ${job.lead_count === 1 ? "lead" : "leads"} found (${job.max_leads} requested)`
              : `✓ ${job.lead_count} leads collected`}
          </span>
          {job.custom_columns && (
            <span className="text-[11px] bg-slate-50 text-slate-500 border border-slate-200 px-2 py-0.5 rounded-full">
              {job.export_columns ? `${job.export_columns.length} columns` : "Renamed columns"}
              {job.export_columns && job.export_renames ? " (renamed)" : ""}
            </span>
          )}
          {job.has_output && (
            <button
              onClick={e => { e.preventDefault(); e.stopPropagation(); window.location.href = downloadUrl(job.id); }}
              className="ml-auto text-xs bg-emerald-600 hover:bg-emerald-700 text-white px-3 py-1 rounded-lg font-medium transition-colors flex items-center gap-1"
            >
              ↓ Download
            </button>
          )}
        </div>
      )}

      {isComplete && job.lead_count === 0 && !job.has_output && (
        <p className="mt-2 text-xs text-amber-700 bg-amber-50 border border-amber-100 rounded-lg px-3 py-1.5">
          {job.error_message ?? "No leads found for this search."}
        </p>
      )}

      {isFailed && job.error_message && (
        <p className="mt-2 text-xs text-red-600 bg-red-50 border border-red-100 rounded-lg px-3 py-1.5 truncate">
          {job.error_message}
        </p>
      )}
    </Link>
  );
}
