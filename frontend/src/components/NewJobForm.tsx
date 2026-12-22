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
  if (!Number.isInteger(n) || raw.includes(".")) return "Whole number";
  if (n < LEAD_MIN) return `Min ${LEAD_MIN}`;
  if (n > LEAD_MAX) return `Max ${LEAD_MAX}`;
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
      setQuery("");
    } catch (e2: unknown) {
      setError(e2 instanceof Error ? e2.message : "Something went wrong");
    } finally {
      setLoading(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="panel panel--glow relative overflow-hidden p-6 md:p-8">
      <div className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-lime/10 blur-3xl" aria-hidden="true" />

      <div className="relative">
        <label htmlFor="query" className="label !text-lime">What are you looking for?</label>

        <div className="mt-3 flex flex-col gap-3 md:flex-row md:items-stretch">
          <div className="relative flex-1">
            <svg viewBox="0 0 24 24" className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-lime" aria-hidden="true">
              <circle cx="11" cy="11" r="7" fill="none" stroke="currentColor" strokeWidth="2" />
              <path d="M20 20l-4-4" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
            </svg>
            <input
              id="query"
              value={query}
              onChange={e => setQuery(e.target.value)}
              placeholder='e.g. "cafes in Mumbai"'
              maxLength={200}
              required
              autoComplete="off"
              className="field !h-[60px] !rounded-2xl !pl-12 !text-lg"
            />
          </div>

          <div className="relative md:w-36">
            <input
              id="lead-count"
              type="text"
              inputMode="numeric"
              value={leadCount}
              onChange={e => handleLeadCountChange(e.target.value)}
              aria-label="How many leads"
              placeholder="50"
              className={`field !h-[60px] !rounded-2xl text-center font-mono !text-lg ${leadError ? "!border-bad" : ""}`}
            />
            <span className="pointer-events-none absolute right-3 top-1.5 font-mono text-[9px] uppercase tracking-[0.16em] text-ink/40">leads</span>
          </div>

          <button type="submit" disabled={!canSubmit} className="btn-lime !h-[60px] !rounded-2xl !px-8 !text-base">
            {loading && <span className="h-4 w-4 animate-spin rounded-full border-2 border-[#04120a]/30 border-t-[#04120a]" />}
            {loading ? "Starting…" : "Find leads"}
            {!loading && <span aria-hidden="true">→</span>}
          </button>
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-2">
          <span className="label mr-1">Try</span>
          {EXAMPLES.map(ex => (
            <button key={ex} type="button" className="chip" onClick={() => setQuery(ex)}>{ex}</button>
          ))}
        </div>
        {leadError && <p className="mt-2 font-mono text-xs text-bad">Leads: {leadError} (1–{LEAD_MAX})</p>}

        <div className="mt-6 grid gap-4 border-t border-white/10 pt-5 md:grid-cols-[1fr_1.2fr]">
          <div className="flex items-start gap-3">
            <input
              id="skip-seen"
              type="checkbox"
              checked={skipSeen}
              onChange={e => setSkipSeen(e.target.checked)}
              className="mt-1 h-4 w-4 cursor-pointer rounded border-white/30 bg-transparent text-lime focus:ring-lime"
            />
            <label htmlFor="skip-seen" className="cursor-pointer select-none text-sm text-ink/80">
              Skip leads I&apos;ve already extracted
              <span className="mt-0.5 block text-xs text-ink/45">
                Matched by Google Maps listing and phone number
                {seenCount !== null && seenCount > 0 && (
                  <>
                    {" · "}<span className="font-mono">{seenCount}</span> remembered{" · "}
                    <button type="button" onClick={handleClearHistory} className="font-semibold text-lime hover:underline">
                      Clear history
                    </button>
                  </>
                )}
              </span>
            </label>
          </div>

          <ColumnPicker value={columnChoice} onChange={setColumnChoice} onColumnsLoaded={setColumnKeys} />
        </div>

        {error && (
          <div className="mt-4 flex items-start gap-2.5 rounded-xl border border-bad/40 bg-bad/10 px-4 py-3">
            <span className="mt-0.5 shrink-0 text-bad">✕</span>
            <p className="text-sm text-bad">{error}</p>
          </div>
        )}

        {lastJob && !error && (
          <div className="mt-4 flex items-center justify-between rounded-xl border border-lime/30 bg-lime/10 px-4 py-3">
            <div className="flex items-center gap-2.5">
              <span className="text-lime">✓</span>
              <span className="text-sm font-semibold text-lime">Search started</span>
            </div>
            <Link href={`/jobs/${lastJob.id}`} className="font-mono text-xs font-semibold uppercase tracking-[0.14em] text-lime underline underline-offset-4">
              Watch →
            </Link>
          </div>
        )}
      </div>
    </form>
  );
}
