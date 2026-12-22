"use client";

import Link from "next/link";
import { FormEvent, useEffect, useState } from "react";
import { clearSeenLeads, getSeenLeadCount, startJob, type Job } from "@/lib/api";
import ColumnPicker, { DEFAULT_COLUMN_CHOICE, effectiveNames, validateColumnChoice, type ColumnChoice } from "@/components/ColumnPicker";

interface Props {
  onJobCreated: (job: Job) => void;
}

const EXAMPLES = [
  "cafes in Mumbai",
  "tourist spots in Goa",
  "gyms in Berlin",
  "wedding photographers in Jaipur",
  "ev charging stations in Austin",
];

const LEAD_MIN = 1;
const LEAD_MAX = 500;
const LEAD_DEFAULT = 50;

function validateLeadCount(raw: string): string {
  if (raw === "") return "";
  const n = Number(raw);
  if (!Number.isInteger(n) || raw.includes(".")) return "Must be a whole number";
  if (n < LEAD_MIN) return `Minimum is ${LEAD_MIN}`;
  if (n > LEAD_MAX) return `Maximum is ${LEAD_MAX}`;
  return "";
}

export default function NewJobForm({ onJobCreated }: Props) {
  const [query,        setQuery]        = useState("");
  const [leadCount,    setLeadCount]    = useState(String(LEAD_DEFAULT));
  const [leadError,    setLeadError]    = useState("");
  const [loading,      setLoading]      = useState(false);
  const [error,        setError]        = useState("");
  const [lastJob,      setLastJob]      = useState<Job | null>(null);
  const [columnChoice, setColumnChoice] = useState<ColumnChoice>(DEFAULT_COLUMN_CHOICE);
  const [columnKeys,   setColumnKeys]   = useState<string[]>([]);
  const [skipSeen,     setSkipSeen]     = useState(true);
  const [seenCount,    setSeenCount]    = useState<number | null>(null);

  const columnsValid = !columnChoice.enabled || validateColumnChoice(columnChoice, columnKeys) === "";
  const canSubmit = !loading && query.trim().length >= 2 && leadError === "" && leadCount !== "" && columnsValid;

  // How many leads earlier jobs extracted (refreshed after each job is queued)
  useEffect(() => {
    getSeenLeadCount().then(setSeenCount).catch(() => setSeenCount(null));
  }, [lastJob]);

  async function handleClearHistory() {
    if (!confirm("Forget every lead extracted so far? Future jobs will collect them again.")) return;
    try { await clearSeenLeads(); setSeenCount(0); } catch { /* backend offline: leave as is */ }
  }

  function handleLeadCountChange(val: string) {
    const cleaned = val.replace(/[^0-9]/g, "");
    setLeadCount(cleaned);
    setLeadError(validateLeadCount(cleaned));
  }

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const err = validateLeadCount(leadCount);
    if (err) { setLeadError(err); return; }

    setError("");
    setLastJob(null);
    setLoading(true);
    try {
      const job = await startJob({
        search_query: query.trim(),
        max_leads: Number(leadCount),
        column_mode: columnChoice.enabled ? columnChoice.mode : undefined,
        columns: columnChoice.enabled ? columnChoice.selected : undefined,
        column_names: columnChoice.enabled ? effectiveNames(columnChoice, columnKeys) : undefined,
        skip_seen: skipSeen,
      });
      setLastJob(job);
      onJobCreated(job);
      setQuery("");   // keep the lead count: the user likely wants the same next time
    } catch (e2: unknown) {
      setError(e2 instanceof Error ? e2.message : "Something went wrong");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="bg-white border border-slate-200 rounded-xl shadow-sm overflow-hidden">
      <div className="px-4 py-3 bg-slate-50 border-b border-slate-100">
        <p className="text-sm font-semibold text-slate-800">Search anything</p>
        <p className="text-[11px] text-slate-500 mt-0.5">
          Type what you want to find on Google Maps. Get names, phones, addresses, websites and ratings.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="p-4 space-y-3">
        <div>
          <label htmlFor="query" className="block text-xs font-medium text-slate-600 mb-1">
            What are you looking for? <span className="text-red-400">*</span>
          </label>
          <input
            id="query"
            value={query}
            onChange={e => setQuery(e.target.value)}
            placeholder='e.g. "cafes in Mumbai"'
            maxLength={200}
            required
            autoComplete="off"
            className="w-full border border-slate-300 rounded-lg px-3 py-2.5 text-sm placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-orange-400 focus:border-transparent transition"
          />
          <div className="flex flex-wrap gap-1.5 mt-2">
            {EXAMPLES.map(ex => (
              <button key={ex} type="button" onClick={() => setQuery(ex)}
                className="text-[11px] text-slate-500 bg-slate-50 hover:bg-orange-50 hover:text-orange-700 border border-slate-200 hover:border-orange-200 rounded-full px-2.5 py-1 transition-colors">
                {ex}
              </button>
            ))}
          </div>
        </div>

        <div>
          <label htmlFor="lead-count" className="block text-xs font-medium text-slate-600 mb-1">
            How many leads? <span className="text-red-400">*</span>
          </label>
          <input
            id="lead-count"
            type="text"
            inputMode="numeric"
            value={leadCount}
            onChange={e => handleLeadCountChange(e.target.value)}
            placeholder="e.g. 50"
            className={`w-full border rounded-lg px-3 py-2 text-sm placeholder-slate-400 focus:outline-none focus:ring-2 focus:border-transparent transition ${
              leadError ? "border-red-400 focus:ring-red-300" : "border-slate-300 focus:ring-orange-400"
            }`}
          />
          {leadError
            ? <p className="mt-1 text-xs text-red-500">{leadError}</p>
            : <p className="mt-1 text-xs text-slate-400">Up to {LEAD_MAX}. Fewer are returned if the search has fewer results.</p>}
        </div>

        <div className="flex items-start gap-2 -mt-1">
          <input
            id="skip-seen"
            type="checkbox"
            checked={skipSeen}
            onChange={e => setSkipSeen(e.target.checked)}
            className="mt-0.5 rounded border-slate-300 text-orange-500 focus:ring-orange-400"
          />
          <label htmlFor="skip-seen" className="text-xs text-slate-600 leading-snug select-none cursor-pointer">
            Skip leads I&apos;ve already extracted
            <span className="block text-[11px] text-slate-400">
              Matched by Google Maps listing and phone number
              {seenCount !== null && seenCount > 0 && (
                <>
                  {" · "}{seenCount} remembered{" · "}
                  <button type="button" onClick={handleClearHistory} className="text-orange-600 hover:underline">
                    Clear history
                  </button>
                </>
              )}
            </span>
          </label>
        </div>

        <ColumnPicker value={columnChoice} onChange={setColumnChoice} onColumnsLoaded={setColumnKeys} />

        {error && (
          <div className="flex items-start gap-2 bg-red-50 border border-red-200 rounded-lg px-3 py-2.5">
            <span className="text-red-500 mt-0.5 shrink-0">✕</span>
            <p className="text-sm text-red-700">{error}</p>
          </div>
        )}

        <button
          type="submit"
          disabled={!canSubmit}
          className={`w-full font-semibold py-2.5 rounded-lg text-sm transition-all text-white flex items-center justify-center gap-2 shadow-sm ${
            canSubmit ? "bg-orange-500 hover:bg-orange-600 active:bg-orange-700" : "bg-slate-400 cursor-not-allowed"
          }`}
        >
          {loading && <span className="w-3.5 h-3.5 rounded-full border-2 border-white/30 border-t-white animate-spin" />}
          {loading ? "Starting…" : "Find leads"}
        </button>

        {lastJob && !error && (
          <div className="flex items-center justify-between bg-emerald-50 border border-emerald-200 rounded-lg px-3 py-2.5">
            <div className="flex items-center gap-2">
              <span className="text-emerald-600">✓</span>
              <span className="text-sm text-emerald-800 font-medium">Search started</span>
            </div>
            <Link href={`/jobs/${lastJob.id}`}
              className="text-xs font-semibold text-emerald-700 hover:text-emerald-800 underline underline-offset-2">
              Watch →
            </Link>
          </div>
        )}
      </form>
    </div>
  );
}
