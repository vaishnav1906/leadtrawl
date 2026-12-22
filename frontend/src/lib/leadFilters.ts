import type { Lead } from "@/lib/api";

export type SortKey = "original" | "rating" | "reviews" | "name";

export interface LeadFilters {
  query: string;
  minRating: number;       // 0 = any
  hasPhone: boolean;
  hasWebsite: boolean;
  sort: SortKey;
}

export const DEFAULT_LEAD_FILTERS: LeadFilters = {
  query: "",
  minRating: 0,
  hasPhone: false,
  hasWebsite: false,
  sort: "original",
};

export const SORT_LABELS: Record<SortKey, string> = {
  original: "Search order",
  rating: "Rating (high → low)",
  reviews: "Most reviews",
  name: "Name (A → Z)",
};

const num = (v: unknown): number => {
  const n = parseFloat(String(v ?? "").replace(/,/g, ""));
  return Number.isFinite(n) ? n : 0;
};

const str = (v: unknown): string => String(v ?? "");

/** Text the search box matches against. */
function haystack(lead: Lead): string {
  return [lead.name, lead.category, lead.address, lead.phone, lead.website]
    .map(str).join(" ").toLowerCase();
}

export function isFiltering(f: LeadFilters): boolean {
  return f.query.trim() !== "" || f.minRating > 0 || f.hasPhone || f.hasWebsite;
}

export function filterLeads(leads: Lead[], f: LeadFilters): Lead[] {
  const q = f.query.trim().toLowerCase();
  const out = leads.filter(l => {
    if (q && !haystack(l).includes(q)) return false;
    if (f.minRating > 0 && num(l.rating) < f.minRating) return false;
    if (f.hasPhone && !str(l.phone).trim()) return false;
    if (f.hasWebsite && !str(l.website).trim()) return false;
    return true;
  });

  const by: Record<SortKey, (a: Lead, b: Lead) => number> = {
    original: () => 0,
    rating:   (a, b) => num(b.rating) - num(a.rating),
    reviews:  (a, b) => num(b.reviews) - num(a.reviews),
    name:     (a, b) => str(a.name).localeCompare(str(b.name)),
  };
  // Stable sort: ties keep the original (search) order.
  return out
    .map((lead, i) => ({ lead, i }))
    .sort((a, b) => by[f.sort](a.lead, b.lead) || a.i - b.i)
    .map(x => x.lead);
}
