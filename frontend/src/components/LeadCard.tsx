"use client";

import type { Lead } from "@/lib/api";

interface Props {
  lead: Lead;
  index: number;
}

function Row({ icon, children }: { icon: string; children: React.ReactNode }) {
  return (
    <div className="flex items-start gap-2.5 text-[13px] leading-snug text-ink/70">
      <span className="w-4 shrink-0 text-center text-ink/35" aria-hidden>{icon}</span>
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
    <article className="group panel flex flex-col gap-3 p-5 transition-all duration-300 hover:-translate-y-1 hover:border-lime/40 hover:shadow-[0_20px_60px_rgba(0,0,0,0.45),0_0_40px_rgba(182,255,59,0.12)]">
      <header className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="font-mono text-[11px] tabular-nums text-ink/35">#{String(index).padStart(2, "0")}</p>
          <h3 className="break-words font-display text-lg font-bold leading-snug tracking-tight">{lead.name || "Unnamed place"}</h3>
        </div>
        {hasRating && (
          <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-lime/30 bg-lime/10 px-2.5 py-1 font-mono text-xs font-semibold text-lime">
            ★ {rating.toFixed(1)}
            {lead.reviews && <span className="font-normal text-lime/60">({lead.reviews})</span>}
          </span>
        )}
      </header>

      {lead.category && (
        <span className="self-start rounded-full border border-white/10 bg-white/5 px-2.5 py-0.5 font-mono text-[10.5px] font-semibold uppercase tracking-[0.12em] text-ink/65">
          {lead.category}
        </span>
      )}

      <div className="space-y-2">
        {phone && (
          <Row icon="☎">
            <a href={`tel:${phone.replace(/[^\d+]/g, "")}`} className="font-mono font-semibold text-ink hover:text-lime">{phone}</a>
          </Row>
        )}
        {lead.address && <Row icon="⌖">{lead.address}</Row>}
        {website && (
          <Row icon="↗">
            <a href={website} target="_blank" rel="noopener noreferrer" className="break-all text-cyan hover:underline">
              {website.replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, "")}
            </a>
          </Row>
        )}
      </div>

      {maps && (
        <a href={maps} target="_blank" rel="noopener noreferrer"
           className="mt-auto pt-1 font-mono text-[11px] font-semibold uppercase tracking-[0.14em] text-lime/80 transition-colors hover:text-lime">
          Open in Google Maps →
        </a>
      )}
    </article>
  );
}
