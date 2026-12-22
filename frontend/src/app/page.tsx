"use client";

import { useCallback, useEffect, useState } from "react";
import { getSeenLeadCount, listJobs, type Job } from "@/lib/api";
import NewJobForm from "@/components/NewJobForm";
import JobCard from "@/components/JobCard";
import Radar from "@/components/Radar";
import { usePolling } from "@/hooks/usePolling";

function JobSkeleton() {
  return (
    <div className="panel animate-pulse p-5">
      <div className="mb-4 h-5 w-28 rounded-full bg-white/10" />
      <div className="mb-2 h-7 w-64 rounded bg-white/10" />
      <div className="h-3 w-40 rounded bg-white/5" />
    </div>
  );
}

function EmptyState() {
  return (
    <div className="panel px-6 py-14 text-center">
      <div className="mx-auto mb-5 w-24 opacity-90"><Radar active={false} /></div>
      <h3 className="font-display text-xl font-bold">No searches yet</h3>
      <p className="mx-auto mt-1.5 max-w-xs text-sm text-ink/50">
        Type anything above, like “cafes in Mumbai” or “tourist spots in Goa”, then press Find leads.
      </p>
    </div>
  );
}

export default function Dashboard() {
  const [jobs,    setJobs]    = useState<Job[]>([]);
  const [loading, setLoading] = useState(true);
  const [seen,    setSeen]    = useState<number | null>(null);

  const fetchJobs = useCallback(async () => {
    try {
      setJobs(await listJobs(50));
    } catch {
      // backend may not be up yet
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { fetchJobs(); }, [fetchJobs]);
  useEffect(() => { getSeenLeadCount().then(setSeen).catch(() => setSeen(null)); }, [jobs.length]);

  // Poll every 2 s while any job is active (keeps the status feeling live)
  const hasActive = jobs.some(j => j.status === "pending" || j.status === "running");
  usePolling(fetchJobs, 2000, hasActive);

  function handleJobCreated(job: Job) {
    setJobs(prev => [job, ...prev]);
  }

  const running    = jobs.filter(j => j.status === "running");
  const totalLeads = jobs.reduce((n, j) => n + (j.lead_count || 0), 0);
  const radarCount = running.length ? (running[0].progress?.collected ?? running[0].processed_rows ?? 0) : totalLeads;

  return (
    <div>
      {/* Hero */}
      <section className="pb-8 pt-2">
        <p className="label !text-lime">Search anything · get the contacts</p>
        <h1 className="mt-3 font-display text-5xl font-bold leading-[0.95] tracking-tight md:text-7xl">
          What are we <span className="text-lime">trawling</span> for?
        </h1>
        <p className="mt-4 max-w-xl text-base text-ink/60">
          Type anything you would search on Google Maps. Get names, phones, addresses and websites, ready to export.
        </p>
      </section>

      <NewJobForm onJobCreated={handleJobCreated} />

      <div className="mt-10 grid items-start gap-8 lg:grid-cols-[1fr_320px]">
        {/* Jobs */}
        <section>
          <div className="mb-4 flex items-center justify-between">
            <h2 className="label !text-ink/80">Recent Jobs</h2>
            <button onClick={fetchJobs} className="btn-ghost !px-3 !py-1.5 !text-xs">↻ Refresh</button>
          </div>

          {loading ? (
            <div className="space-y-4">{[1, 2, 3].map(i => <JobSkeleton key={i} />)}</div>
          ) : jobs.length === 0 ? (
            <EmptyState />
          ) : (
            <div className="space-y-4">
              {jobs.map(job => <JobCard key={job.id} job={job} onCancel={fetchJobs} />)}
            </div>
          )}
        </section>

        {/* Overview */}
        <aside className="panel sticky top-24 p-6">
          <div className="mx-auto mb-5 w-48">
            <Radar count={radarCount} active={running.length > 0} />
          </div>
          <p className="label mb-4 text-center">{running.length ? "Scanning now" : "Standing by"}</p>
          <dl className="grid grid-cols-3 gap-3 text-center">
            {[
              { k: "Searches", v: jobs.length },
              { k: "Leads", v: totalLeads },
              { k: "Remembered", v: seen ?? 0 },
            ].map(s => (
              <div key={s.k} className="rounded-xl border border-white/10 bg-white/[0.03] px-2 py-3">
                <dd className="font-mono text-2xl font-semibold tabular-nums text-lime">{s.v.toLocaleString()}</dd>
                <dt className="label mt-1.5 !text-[9px]">{s.k}</dt>
              </div>
            ))}
          </dl>
        </aside>
      </div>
    </div>
  );
}
