"use client";

import type { Lead } from "@/lib/api";

interface Props {
  lead: Lead;
  index: number;
}

function Row({ icon, children }: { icon: string; children: React.ReactNode }) {
  return (
    <div className="flex items-start gap-2 text-xs text-slate-600 leading-snug">
      <span className="shrink-0 w-4 text-center text-slate-400" aria-hidden>{icon}</span>
      <span className="min-w-0 break-words">{children}</span>
    </div>
  );
}

/** One collected lead. Works for any kind of business, so it only uses generic fields. */
export default function LeadCard({ lead, index }: Props) {
  const rating = parseFloat(lead.rating ?? "");
  const hasRating = Number.isFinite(rating) && rating > 0;
  const phone = (lead.phone ?? "").trim();
  const website = (lead.website ?? "").trim();
  const maps = (lead.maps_url ?? "").trim();

  return (
    <article className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm hover:shadow-md transition-shadow flex flex-col gap-2.5">
      <header className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="text-[11px] text-slate-400 tabular-nums">#{index}</p>
          <h3 className="text-sm font-semibold text-slate-900 leading-snug break-words">{lead.name || "Unnamed place"}</h3>
        </div>
        {hasRating && (
          <span className="shrink-0 inline-flex items-center gap-1 text-xs font-semibold bg-amber-50 text-amber-700 border border-amber-100 rounded-full px-2 py-0.5">
            ★ {rating.toFixed(1)}
            {lead.reviews && <span className="font-normal text-amber-600/80">({lead.reviews})</span>}
          </span>
        )}
      </header>

      {lead.category && (
        <span className="self-start text-[11px] font-medium bg-orange-50 text-orange-700 border border-orange-100 rounded-full px-2 py-0.5">
          {lead.category}
        </span>
      )}

      <div className="space-y-1.5">
        {phone && (
          <Row icon="📞">
            <a href={`tel:${phone.replace(/[^\d+]/g, "")}`} className="text-slate-800 font-medium hover:underline">{phone}</a>
          </Row>
        )}
        {lead.address && <Row icon="📍">{lead.address}</Row>}
        {website && (
          <Row icon="🌐">
            <a href={website} target="_blank" rel="noopener noreferrer" className="text-blue-600 hover:underline break-all">
              {website.replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, "")}
            </a>
          </Row>
        )}
      </div>

      {maps && (
        <a href={maps} target="_blank" rel="noopener noreferrer"
           className="mt-auto pt-1 text-xs font-medium text-orange-600 hover:text-orange-700 hover:underline">
          Open in Google Maps →
        </a>
      )}
    </article>
  );
}
