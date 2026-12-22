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

  const chip = (active: boolean) =>
    `text-xs px-2.5 py-1 rounded-full border font-medium transition-colors ${
      active
        ? "bg-slate-800 text-white border-slate-800"
        : "bg-white text-slate-500 border-slate-200 hover:bg-slate-50"
    }`;

  return (
    <div className="bg-white border border-slate-200 rounded-xl p-3 mb-3 space-y-2.5">
      <div className="flex flex-wrap items-center gap-2">
        <input
          type="search"
          value={filters.query}
          onChange={e => set({ query: e.target.value })}
          placeholder="Search name, category, area, phone…"
          aria-label="Search leads"
          className="flex-1 min-w-[180px] text-sm border border-slate-200 rounded-lg px-3 py-1.5 focus:outline-none focus:ring-2 focus:ring-orange-400"
        />
        <select
          value={filters.sort}
          onChange={e => set({ sort: e.target.value as SortKey })}
          aria-label="Sort leads"
          className="text-sm border border-slate-200 rounded-lg px-2 py-1.5 bg-white focus:outline-none focus:ring-2 focus:ring-orange-400"
        >
          {(Object.keys(SORT_LABELS) as SortKey[]).map(k => (
            <option key={k} value={k}>Sort: {SORT_LABELS[k]}</option>
          ))}
        </select>
      </div>

      <div className="flex flex-wrap items-center gap-1.5">
        {RATINGS.map(r => (
          <button key={r} type="button" aria-pressed={filters.minRating === r}
            onClick={() => set({ minRating: filters.minRating === r ? 0 : r })}
            className={chip(filters.minRating === r)}>
            ★ {r}+
          </button>
        ))}
        <span className="mx-1 h-4 w-px bg-slate-200" aria-hidden />
        <button type="button" aria-pressed={filters.hasPhone}
          onClick={() => set({ hasPhone: !filters.hasPhone })} className={chip(filters.hasPhone)}>
          Has phone
        </button>
        <button type="button" aria-pressed={filters.hasWebsite}
          onClick={() => set({ hasWebsite: !filters.hasWebsite })} className={chip(filters.hasWebsite)}>
          Has website
        </button>

        <span className="ml-auto text-xs text-slate-400 tabular-nums">{shown} of {total}</span>
        {isFiltering(filters) && (
          <button type="button" onClick={() => onChange({ ...DEFAULT_LEAD_FILTERS, sort: filters.sort })}
            className="text-xs text-orange-600 hover:underline">
            Clear filters
          </button>
        )}
      </div>
    </div>
  );
}
