"use client";

import { useCallback, useEffect, useState } from "react";
import { checkHealth, listJobs, type Job } from "@/lib/api";
import NewJobForm from "@/components/NewJobForm";
import JobCard from "@/components/JobCard";
import { usePolling } from "@/hooks/usePolling";

// ── Skeleton loader ──────────────────────────────────────────

function JobSkeleton() {
  return (
    <div className="bg-white border border-slate-200 rounded-xl p-4 animate-pulse">
      <div className="flex items-center gap-2 mb-3">
        <div className="h-5 w-28 bg-slate-200 rounded-full" />
        <div className="h-5 w-20 bg-slate-100 rounded-full" />
      </div>
      <div className="h-4 w-52 bg-slate-200 rounded mb-2" />
      <div className="h-3 w-32 bg-slate-100 rounded" />
    </div>
  );
}

// ── Empty state ──────────────────────────────────────────────

function EmptyState() {
  return (
    <div className="text-center py-16 px-6">
      <div className="text-4xl mb-3">🛰️</div>
      <h3 className="text-sm font-semibold text-slate-700 mb-1">No jobs yet</h3>
      <p className="text-xs text-slate-400 max-w-xs mx-auto">
        Type anything on the left, like “cafes in Mumbai” or “tourist spots in Goa”, then click Find leads.
      </p>
    </div>
  );
}

// ── Main page ────────────────────────────────────────────────

export default function Dashboard() {
  const [jobs,    setJobs]    = useState<Job[]>([]);
  const [loading, setLoading] = useState(true);
  const [healthy, setHealthy] = useState<boolean | null>(null);

  // ── Data fetching ────────────────────────────────────────

  const fetchJobs = useCallback(async () => {
    try {
      const data = await listJobs(50);
      setJobs(data);
    } catch {
      // silently ignore — backend may not be up yet
    } finally {
      setLoading(false);
    }
  }, []);

  const checkBackend = useCallback(async () => {
    setHealthy(await checkHealth());
  }, []);

  useEffect(() => {
    checkBackend();
    fetchJobs();
  }, [checkBackend, fetchJobs]);

  // Poll every 2 s while any job is active (keeps the status bar feeling live)
  const hasActive = jobs.some(j => j.status === "pending" || j.status === "running");
  usePolling(fetchJobs, 2000, hasActive);

  // Check backend health every 5 s
  usePolling(checkBackend, 5_000, true);

  function handleJobCreated(job: Job) {
    setJobs(prev => [job, ...prev]);
  }

  // ── Stats summary ────────────────────────────────────────

  const running  = jobs.filter(j => j.status === "running").length;
  const complete = jobs.filter(j => j.status === "completed").length;
  const failed   = jobs.filter(j => j.status === "failed").length;

  return (
    <div>
      {/* ── Page header ─────────────────────────────────── */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Find leads</h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Search anything on Google Maps and export contact-ready leads
          </p>
        </div>
        <div className="flex items-center gap-3">
          {/* Backend health indicator */}
          {healthy !== null && (
            <span className={`flex items-center gap-1.5 text-xs font-medium px-2.5 py-1.5 rounded-full border ${
              healthy
                ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                : "bg-red-50 text-red-700 border-red-200"
            }`}>
              <span className={`w-1.5 h-1.5 rounded-full ${healthy ? "bg-emerald-500" : "bg-red-500"}`} />
              {healthy ? "Backend online" : "Backend offline"}
            </span>
          )}
          {/* Job count badges */}
          {jobs.length > 0 && (
            <div className="hidden sm:flex items-center gap-2 text-xs text-slate-500">
              {running > 0  && <span className="bg-blue-50 text-blue-700 border border-blue-100 px-2 py-0.5 rounded-full font-medium">{running} running</span>}
              {complete > 0 && <span className="bg-emerald-50 text-emerald-700 border border-emerald-100 px-2 py-0.5 rounded-full font-medium">{complete} done</span>}
              {failed > 0   && <span className="bg-red-50 text-red-700 border border-red-100 px-2 py-0.5 rounded-full font-medium">{failed} failed</span>}
            </div>
          )}
        </div>
      </div>

      {/* ── Two-column layout ────────────────────────────── */}
      <div className="flex gap-6 items-start">

        {/* Left — sticky form */}
        <div className="w-[400px] xl:w-[440px] shrink-0 sticky top-[88px]">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-sm font-semibold text-slate-700">New search</h2>
          </div>
          <NewJobForm onJobCreated={handleJobCreated} />
        </div>

        {/* Right — scrollable job list */}
        <div className="flex-1 min-w-0">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-sm font-semibold text-slate-700">Recent Jobs</h2>
            <button
              onClick={fetchJobs}
              className="text-xs text-slate-500 hover:text-slate-700 transition-colors flex items-center gap-1"
            >
              ↻ Refresh
            </button>
          </div>

          {loading ? (
            <div className="space-y-3">
              {[1, 2, 3].map(i => <JobSkeleton key={i} />)}
            </div>
          ) : jobs.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-xl">
              <EmptyState />
            </div>
          ) : (
            <div className="space-y-3">
              {jobs.map(job => (
                <JobCard key={job.id} job={job} onCancel={fetchJobs} />
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
