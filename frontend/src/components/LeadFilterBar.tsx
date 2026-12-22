"use client";

import {
  DEFAULT_LEAD_FILTERS, SORT_LABELS, isFiltering,
  type LeadFilters, type SortKey,
} from "@/lib/leadFilters";

interface Props {
  filters: LeadFilters;
  onChange: (next: LeadFilters) => void;
  shown: number;
  total: number;
}

const RATINGS = [4, 4.5];

export default function LeadFilterBar({ filters, onChange, shown, total }: Props) {
  const set = (patch: Partial<LeadFilters>) => onChange({ ...filters, ...patch });

  return (
    <div className="panel mb-5 space-y-3 p-4">
      <div className="flex flex-wrap items-center gap-3">
        <input
          type="search"
          value={filters.query}
          onChange={e => set({ query: e.target.value })}
          placeholder="Search name, category, area, phone…"
          aria-label="Search leads"
          className="field min-w-[200px] flex-1"
        />
        <select
          value={filters.sort}
          onChange={e => set({ sort: e.target.value as SortKey })}
          aria-label="Sort leads"
          className="field !w-auto cursor-pointer"
        >
          {(Object.keys(SORT_LABELS) as SortKey[]).map(k => (
            <option key={k} value={k} className="bg-surface">Sort: {SORT_LABELS[k]}</option>
          ))}
        </select>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {RATINGS.map(r => (
          <button key={r} type="button" className="chip" aria-pressed={filters.minRating === r}
            onClick={() => set({ minRating: filters.minRating === r ? 0 : r })}>
            ★ {r}+
          </button>
        ))}
        <span className="mx-1 h-4 w-px bg-white/15" aria-hidden />
        <button type="button" className="chip" aria-pressed={filters.hasPhone} onClick={() => set({ hasPhone: !filters.hasPhone })}>
          Has phone
        </button>
        <button type="button" className="chip" aria-pressed={filters.hasWebsite} onClick={() => set({ hasWebsite: !filters.hasWebsite })}>
          Has website
        </button>

        <span className="ml-auto font-mono text-xs tabular-nums text-ink/45">{shown} of {total}</span>
        {isFiltering(filters) && (
          <button type="button" onClick={() => onChange({ ...DEFAULT_LEAD_FILTERS, sort: filters.sort })}
            className="font-mono text-xs font-semibold text-lime hover:underline">
            Clear filters
          </button>
        )}
      </div>
    </div>
  );
}
