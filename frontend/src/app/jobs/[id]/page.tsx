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
import Radar from "@/components/Radar";
import { DEFAULT_LEAD_FILTERS, filterLeads, type LeadFilters } from "@/lib/leadFilters";
import { usePolling } from "@/hooks/usePolling";

interface PageProps {
  params: Promise<{ id: string }>;
}

function formatDateTime(iso: string | null): string {
  if (!iso) return "—";
  return new Date(iso).toLocaleString([], { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit", second: "2-digit" });
}

function elapsedStr(start: string | null, end: string | null): string | null {
  if (!start) return null;
  const ms = new Date(end ?? new Date()).getTime() - new Date(start).getTime();
  if (ms < 60_000) return `${Math.round(ms / 1000)}s`;
  const mins = Math.floor(ms / 60_000);
  return `${mins}m ${Math.round((ms % 60_000) / 1000)}s`;
}

function LoadingSkeleton() {
  return (
    <div className="animate-pulse space-y-5">
      <div className="h-5 w-32 rounded-full bg-white/10" />
      <div className="panel p-6">
        <div className="mb-4 h-6 w-24 rounded-full bg-white/10" />
        <div className="mb-2 h-9 w-72 rounded bg-white/10" />
        <div className="h-3 w-40 rounded bg-white/5" />
      </div>
    </div>
  );
}

function Meta({ label, children, mono = true }: { label: string; children: React.ReactNode; mono?: boolean }) {
  return (
    <div className="min-w-0">
      <div className="label !text-[10px]">{label}</div>
      <p className={`mt-1 truncate text-sm text-ink/80 ${mono ? "font-mono" : ""}`}>{children}</p>
    </div>
  );
}

export default function JobDetailPage({ params }: PageProps) {
  const { id } = use(params);
  const [job,        setJob]        = useState<Job | null>(null);
  const [logs,       setLogs]       = useState<string[]>([]);
  const [leads,      setLeads]      = useState<Lead[]>([]);
  const [leadsTotal, setLeadsTotal] = useState(0);
  const [leadsErr,   setLeadsErr]   = useState("");
  const [filters,    setFilters]    = useState<LeadFilters>(DEFAULT_LEAD_FILTERS);
  const [pageErr,    setPageErr]    = useState("");
  const [canceling,  setCanceling]  = useState(false);

  const isActive   = job?.status === "pending" || job?.status === "running";
  const isComplete = job?.status === "completed";
  const isFailed   = job?.status === "failed";

  const refresh = useCallback(async () => {
    try {
      const [jobData, logData] = await Promise.all([getJob(id), getJobLogs(id, 200)]);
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

  const back = (
    <Link href="/" className="inline-flex items-center gap-1.5 font-mono text-xs font-semibold uppercase tracking-[0.14em] text-ink/55 transition-colors hover:text-lime">
      ← Back to Dashboard
    </Link>
  );

  if (pageErr) {
    return (
      <div className="space-y-5">
        {back}
        <div className="rounded-2xl border border-bad/40 bg-bad/10 p-5 text-sm text-bad">{pageErr}</div>
      </div>
    );
  }

  if (!job) {
    return (
      <div className="space-y-5">
        <div className="h-4 w-40 animate-pulse rounded-full bg-white/10" />
        <LoadingSkeleton />
      </div>
    );
  }

  const title     = job.search_query ?? `Search ${job.id.slice(0, 8)}`;
  const elapsed   = elapsedStr(job.started_at, job.completed_at ?? null);
  const totalOut  = job.lead_count;
  const noResults = isComplete && totalOut === 0 && !job.has_output;
  const visibleLeads = filterLeads(leads, filters);
  const collected = job.progress?.collected ?? job.processed_rows ?? 0;

  return (
    <div className="space-y-6">
      {back}

      {/* Header */}
      <section className="panel panel--glow relative overflow-hidden p-6 md:p-8">
        <div className="pointer-events-none absolute -right-20 -top-20 h-64 w-64 rounded-full bg-lime/10 blur-3xl" aria-hidden="true" />
        <div className="relative">
          <div className="mb-4 flex flex-wrap items-start justify-between gap-4">
            <div className="flex flex-wrap items-center gap-3">
              <StatusBadge status={job.status} />
              {elapsed && isComplete && <span className="font-mono text-xs text-ink/45">{elapsed}</span>}
            </div>
            <div className="flex items-center gap-3">
              {isActive && (
                <button onClick={handleCancel} disabled={canceling} className="btn-ghost btn-danger disabled:opacity-50">
                  {canceling ? "Canceling…" : "Cancel Job"}
                </button>
              )}
              {isComplete && job.has_output && (
                <a href={downloadUrl(id)} download className="btn-lime !px-5 !py-2.5">↓ Download ZIP</a>
              )}
            </div>
          </div>

          <h1 className="break-words font-display text-4xl font-bold leading-tight tracking-tight md:text-6xl">{title}</h1>

          <div className="mt-6 grid grid-cols-2 gap-x-6 gap-y-4 sm:grid-cols-4">
            <Meta label="Job ID">{job.id.slice(0, 13)}…</Meta>
            <Meta label="Created">{formatDateTime(job.created_at)}</Meta>
            <Meta label="Started">{formatDateTime(job.started_at)}</Meta>
            <Meta label={isComplete ? "Finished" : "Elapsed"}>{isComplete ? formatDateTime(job.completed_at) : (elapsed ?? "—")}</Meta>
          </div>

          {/* Live scan */}
          {isActive && (
            <div className="mt-7 grid items-center gap-8 border-t border-white/10 pt-7 md:grid-cols-[220px_1fr]">
              <div className="mx-auto w-[200px] md:w-full"><Radar count={collected} active /></div>
              <div>
                {job.progress ? (
                  <JobStatusBar progress={job.progress} requested={job.max_leads} large />
                ) : (
                  <div className="font-display text-2xl text-ink">
                    {job.status === "pending" ? "Queued — waiting for a free slot…" : "Running…"}
                  </div>
                )}
                <div className="mt-6 grid grid-cols-3 gap-3 font-mono">
                  {[
                    { k: "Found", v: job.progress?.found ?? "—" },
                    { k: "Collected", v: collected },
                    { k: "Skipped", v: job.progress?.skipped ?? 0 },
                  ].map(s => (
                    <div key={s.k} className="rounded-xl border border-white/10 bg-white/[0.03] px-3 py-3 text-center">
                      <div className="text-2xl font-semibold tabular-nums text-lime">{s.v}</div>
                      <div className="label mt-1 !text-[9px]">{s.k}</div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {noResults && (
            <div className="mt-6 rounded-xl border border-warn/35 bg-warn/10 px-4 py-3 text-sm text-warn">
              <p className="mb-0.5 font-semibold">No leads found</p>
              <p className="text-xs opacity-90">{job.error_message ?? "This search returned no results. Try a broader area or a different keyword."}</p>
            </div>
          )}

          {isFailed && job.error_message && (
            <div className="mt-6 rounded-xl border border-bad/40 bg-bad/10 px-4 py-3 text-sm text-bad">
              <p className="mb-0.5 font-semibold">Error</p>
              <p className="break-all font-mono text-xs">{job.error_message}</p>
            </div>
          )}
        </div>
      </section>

      {/* Stats */}
      {isComplete && totalOut > 0 && (
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
          <StatCard label="Leads collected" value={totalOut} color="lime" subtitle={`requested: ${job.max_leads}`} />
          <StatCard label="With a phone" value={leads.filter(l => (l.phone ?? "").trim()).length} color="teal" subtitle={leads.length ? `of ${leads.length} loaded` : undefined} />
          <StatCard label="With a website" value={leads.filter(l => (l.website ?? "").trim()).length} color="slate" subtitle={leads.length ? `of ${leads.length} loaded` : undefined} />
        </div>
      )}

      {/* Leads */}
      {isComplete && !noResults && (
        <section>
          <div className="mb-4 flex items-baseline gap-3">
            <h2 className="font-display text-2xl font-bold">Leads</h2>
            {leadsTotal > 0 && (
              <span className="font-mono text-xs text-ink/45">
                {leadsTotal > leads.length ? `${leads.length} of ${leadsTotal} loaded` : `${leadsTotal} total`}
              </span>
            )}
          </div>

          {leadsErr && <div className="mb-4 rounded-xl border border-warn/35 bg-warn/10 px-4 py-3 text-sm text-warn">{leadsErr}</div>}

          {leads.length === 0 && !leadsErr && (
            <div className="rounded-2xl border border-dashed border-white/15 py-8 text-center text-sm text-ink/45">
              No leads preview available — download the ZIP to view all results.
            </div>
          )}

          {leads.length > 0 && (
            <LeadFilterBar filters={filters} onChange={setFilters} shown={visibleLeads.length} total={leads.length} />
          )}

          {leads.length > 0 && visibleLeads.length === 0 && (
            <div className="rounded-2xl border border-dashed border-white/15 py-8 text-center text-sm text-ink/45">No leads match these filters.</div>
          )}

          {visibleLeads.length > 0 && (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {visibleLeads.map((lead, i) => (
                <LeadCard key={`${lead.maps_url ?? ""}|${lead.name ?? ""}|${i}`} lead={lead} index={leads.indexOf(lead) + 1} />
              ))}
            </div>
          )}
        </section>
      )}

      {/* Log */}
      <section>
        <h2 className="label mb-3 !text-ink/80">Run log</h2>
        <LogViewer lines={logs} isLive={!!isActive} maxHeight="520px" />
      </section>
    </div>
  );
}
