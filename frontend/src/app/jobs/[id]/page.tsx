"use client";

import { use, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { cancelJob, downloadUrl, getJob, getJobLeads, getJobLogs, type Job, type Lead } from "@/lib/api";
import { StatusBadge } from "@/components/StatusBadge";
import StatCard from "@/components/StatCard";
import LogViewer from "@/components/LogViewer";
import LeadCard from "@/components/LeadCard";
import JobStatusBar from "@/components/JobStatusBar";
import LeadFilterBar from "@/components/LeadFilterBar";
import { DEFAULT_LEAD_FILTERS, filterLeads, type LeadFilters } from "@/lib/leadFilters";
import { usePolling } from "@/hooks/usePolling";

interface PageProps {
  params: Promise<{ id: string }>;
}

function formatDateTime(iso: string | null): string {
  if (!iso) return "—";
  return new Date(iso).toLocaleString([], {
    month: "short", day: "numeric",
    hour: "2-digit", minute: "2-digit", second: "2-digit",
  });
}

function elapsedStr(start: string | null, end: string | null): string | null {
  if (!start) return null;
  const ms = new Date(end ?? new Date()).getTime() - new Date(start).getTime();
  if (ms < 60_000) return `${Math.round(ms / 1000)}s`;
  const mins = Math.floor(ms / 60_000);
  const secs = Math.round((ms % 60_000) / 1000);
  return `${mins}m ${secs}s`;
}

// ── Loading skeleton ─────────────────────────────────────────

function LoadingSkeleton() {
  return (
    <div className="space-y-5 animate-pulse">
      <div className="h-5 w-32 bg-slate-200 rounded-full" />
      <div className="bg-white border border-slate-200 rounded-xl p-5">
        <div className="flex gap-3 mb-4">
          <div className="h-6 w-20 bg-slate-200 rounded-full" />
          <div className="h-6 w-16 bg-slate-100 rounded-full" />
        </div>
        <div className="h-5 w-64 bg-slate-200 rounded mb-2" />
        <div className="h-3 w-40 bg-slate-100 rounded" />
      </div>
      <div className="bg-white border border-slate-200 rounded-xl h-48" />
    </div>
  );
}

// ── Page ─────────────────────────────────────────────────────

export default function JobDetailPage({ params }: PageProps) {
  const { id } = use(params);
  const [job,      setJob]      = useState<Job | null>(null);
  const [logs,     setLogs]     = useState<string[]>([]);
  const [leads,    setLeads]    = useState<Lead[]>([]);
  const [leadsTotal, setLeadsTotal] = useState(0);
  const [leadsErr, setLeadsErr] = useState("");
  const [filters, setFilters] = useState<LeadFilters>(DEFAULT_LEAD_FILTERS);
  const [pageErr,  setPageErr]  = useState("");
  const [canceling, setCanceling] = useState(false);

  const isActive   = job?.status === "pending" || job?.status === "running";
  const isComplete = job?.status === "completed";
  const isFailed   = job?.status === "failed";

  const refresh = useCallback(async () => {
    try {
      const [jobData, logData] = await Promise.all([
        getJob(id),
        getJobLogs(id, 200),
      ]);
      setJob(jobData);
      setLogs(logData.lines);

      if (jobData.status === "completed" && jobData.has_output && leads.length === 0) {
        try {
          const leadsData = await getJobLeads(id, jobData.export_renames, 500);
          setLeads(leadsData.leads);
          setLeadsTotal(leadsData.total);
        } catch (e: unknown) {
          setLeadsErr(e instanceof Error ? e.message : "Could not load leads");
        }
      }
    } catch (e: unknown) {
      setPageErr(e instanceof Error ? e.message : "Failed to load job");
    }
  }, [id, leads.length]);

  useEffect(() => { refresh(); }, [refresh]);

  // Poll every 3 s while the job is active
  usePolling(refresh, 3000, !!isActive);

  async function handleCancel() {
    if (!confirm("Cancel this job? It cannot be restarted.")) return;
    setCanceling(true);
    try {
      await cancelJob(id);
      await refresh();
    } catch (e: unknown) {
      alert(e instanceof Error ? e.message : "Failed to cancel");
    } finally {
      setCanceling(false);
    }
  }

  // ── Error state ──────────────────────────────────────────

  if (pageErr) {
    return (
      <div>
        <Link href="/" className="inline-flex items-center gap-1 text-sm text-slate-500 hover:text-slate-700 mb-5">
          ← Dashboard
        </Link>
        <div className="bg-red-50 border border-red-200 rounded-xl p-5 text-red-700 text-sm">
          {pageErr}
        </div>
      </div>
    );
  }

  // ── Loading state ────────────────────────────────────────

  if (!job) {
    return (
      <div>
        <div className="h-5 w-24 bg-slate-200 rounded-full animate-pulse mb-6" />
        <LoadingSkeleton />
      </div>
    );
  }

  // ── Derived data ─────────────────────────────────────────

  const title    = job.search_query ?? `Search ${job.id.slice(0, 8)}`;
  const pct      = job.processed_rows > 0
    ? Math.min(100, Math.round((job.processed_rows / job.max_leads) * 100))
    : null;
  const elapsed  = elapsedStr(job.started_at, job.completed_at ?? (isActive ? null : job.completed_at));
  const totalOut = job.lead_count;
  const noResults = isComplete && totalOut === 0 && !job.has_output;
  const visibleLeads = filterLeads(leads, filters);

  return (
    <div className="space-y-5">

      {/* ── Back nav ──────────────────────────────────────── */}
      <Link
        href="/"
        className="inline-flex items-center gap-1.5 text-sm text-slate-500 hover:text-slate-700 transition-colors"
      >
        ← Back to Dashboard
      </Link>

      {/* ── Job header card ───────────────────────────────── */}
      <div className="bg-white border border-slate-200 rounded-xl shadow-sm p-5">

        {/* Top row: badges + actions */}
        <div className="flex items-start justify-between gap-4 mb-4">
          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge status={job.status} />
            {elapsed && isComplete && (
              <span className="text-xs text-slate-400">· {elapsed}</span>
            )}
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {isActive && (
              <button
                onClick={handleCancel}
                disabled={canceling}
                className="text-xs bg-red-50 hover:bg-red-100 disabled:opacity-50 text-red-700 border border-red-200 px-3 py-1.5 rounded-lg font-medium transition-colors"
              >
                {canceling ? "Canceling…" : "Cancel Job"}
              </button>
            )}
            {isComplete && job.has_output && (
              <a
                href={downloadUrl(id)}
                download
                className="flex items-center gap-1.5 text-sm bg-emerald-600 hover:bg-emerald-700 text-white px-4 py-2 rounded-lg font-semibold transition-colors shadow-sm"
              >
                ↓ Download ZIP
              </a>
            )}
          </div>
        </div>

        {/* Title */}
        <h1 className="text-lg font-bold text-slate-900 mb-3">{title}</h1>

        {/* Timestamps */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-x-6 gap-y-1 text-xs text-slate-500 mb-1">
          <div>
            <span className="font-medium text-slate-600">Job ID</span>
            <p className="font-mono mt-0.5 truncate">{job.id}</p>
          </div>
          <div>
            <span className="font-medium text-slate-600">Created</span>
            <p className="mt-0.5">{formatDateTime(job.created_at)}</p>
          </div>
          <div>
            <span className="font-medium text-slate-600">Started</span>
            <p className="mt-0.5">{formatDateTime(job.started_at)}</p>
          </div>
          <div>
            <span className="font-medium text-slate-600">{isComplete ? "Finished" : "Elapsed"}</span>
            <p className="mt-0.5">
              {isComplete ? formatDateTime(job.completed_at) : (elapsed ?? "—")}
            </p>
          </div>
        </div>

        {/* ── Stage-based status bar ───────────────────────── */}
        {job.progress && isActive && (
          <div className="mt-4 pt-4 border-t border-slate-100">
            <JobStatusBar progress={job.progress} requested={job.max_leads} />
          </div>
        )}

        {/* ── Running: progress bar ───────────── */}
        {job.status === "running" && !job.progress && (
          <div className="mt-4 pt-4 border-t border-slate-100">
            {pct !== null ? (
              <>
                <div className="flex items-center justify-between text-xs text-slate-500 mb-2">
                  <span>
                    Collected{" "}
                    <span className="font-semibold text-slate-700">{job.processed_rows}</span>
                    {" / "}
                    <span className="font-semibold text-slate-700">{job.max_leads}</span>
                    {" leads"}
                  </span>
                  <span className="font-semibold text-slate-700">{pct}%</span>
                </div>
                <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-orange-500 rounded-full transition-all duration-700"
                    style={{ width: `${pct}%` }}
                  />
                </div>
              </>
            ) : (
              <div className="flex items-center gap-2 text-sm text-blue-600">
                <span className="w-2 h-2 rounded-full bg-blue-500 animate-pulse" />
                Pipeline running…
              </div>
            )}
          </div>
        )}

        {/* ── Pending ──────────────────────────────────────── */}
        {job.status === "pending" && !job.progress && (
          <div className="mt-4 pt-4 border-t border-slate-100 flex items-center gap-2 text-sm text-amber-600">
            <span className="w-2 h-2 rounded-full bg-amber-400 animate-pulse" />
            Queued — waiting for a free slot
          </div>
        )}

        {/* ── Completed: stats ─────────────────────────────── */}
        {isComplete && totalOut > 0 && (
          <div className="mt-4 pt-4 border-t border-slate-100">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <StatCard label="Leads collected" value={totalOut} color="orange" subtitle={`requested: ${job.max_leads}`} />
              <StatCard label="With a phone" value={leads.filter(l => (l.phone ?? "").trim()).length} color="emerald" subtitle={leads.length ? `of ${leads.length} loaded` : undefined} />
              <StatCard label="With a website" value={leads.filter(l => (l.website ?? "").trim()).length} color="slate" subtitle={leads.length ? `of ${leads.length} loaded` : undefined} />
            </div>
          </div>
        )}

        {/* ── Completed with nothing found ─────────────────── */}
        {noResults && (
          <div className="mt-4 pt-4 border-t border-slate-100">
            <div className="bg-amber-50 border border-amber-200 rounded-lg px-4 py-3 text-sm text-amber-800">
              <p className="font-semibold mb-0.5">No leads found</p>
              <p className="text-xs">{job.error_message ?? "This search returned no results. Try a broader area or a different keyword."}</p>
            </div>
          </div>
        )}

        {/* ── Failed: error ────────────────────────────────── */}
        {isFailed && job.error_message && (
          <div className="mt-4 pt-4 border-t border-slate-100">
            <div className="bg-red-50 border border-red-200 rounded-lg px-4 py-3 text-sm text-red-700">
              <p className="font-semibold mb-0.5">Error</p>
              <p className="font-mono text-xs break-all">{job.error_message}</p>
            </div>
          </div>
        )}
      </div>

      {/* ── Leads section ─────────────────────────────────── */}
      {isComplete && !noResults && (
        <div>
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-sm font-semibold text-slate-700">
              Leads
              {leadsTotal > 0 && (
                <span className="ml-2 text-xs font-normal text-slate-400">
                  {leadsTotal > leads.length ? `${leads.length} of ${leadsTotal} loaded` : `${leadsTotal} total`}
                </span>
              )}
            </h2>
          </div>

          {leadsErr && (
            <div className="bg-amber-50 border border-amber-200 rounded-lg px-4 py-3 text-sm text-amber-700 mb-3">
              {leadsErr}
            </div>
          )}

          {leads.length === 0 && !leadsErr && (
            <div className="text-sm text-slate-400 text-center py-6 border border-dashed border-slate-200 rounded-xl">
              No leads preview available — download the ZIP to view all results.
            </div>
          )}

          {leads.length > 0 && (
            <LeadFilterBar
              filters={filters}
              onChange={setFilters}
              shown={visibleLeads.length}
              total={leads.length}
            />
          )}

          {leads.length > 0 && visibleLeads.length === 0 && (
            <div className="text-sm text-slate-400 text-center py-6 border border-dashed border-slate-200 rounded-xl">
              No leads match these filters.
            </div>
          )}

          {visibleLeads.length > 0 && (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {visibleLeads.map((lead, i) => (
                <LeadCard key={`${lead.maps_url ?? ""}|${lead.name ?? ""}|${i}`} lead={lead} index={leads.indexOf(lead) + 1} />
              ))}
            </div>
          )}
        </div>
      )}

      {/* ── Log viewer ────────────────────────────────────── */}
      <div>
        <h2 className="text-sm font-semibold text-slate-700 mb-2">Run log</h2>
        <LogViewer lines={logs} isLive={!!isActive} maxHeight="520px" />
      </div>

    </div>
  );
}
