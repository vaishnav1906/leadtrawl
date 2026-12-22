"""
rapid_pipeline.py — Rapid Leads mode: Google Maps scrape only.

What this mode does
───────────────────
Scrapes Google Maps for the given query and exports the raw listings
immediately. No website crawling, no AI, no cross-verification.

Output
──────
  output/RAPID_LEADS/latest/latest_rapid_leads.csv   ← always up to date
  output/RAPID_LEADS/latest/latest_rapid_leads.xlsx
  output/RAPID_LEADS/csv/rapid_<query>_<ts>.csv      ← timestamped history
  output/RAPID_LEADS/xlsx/rapid_<query>_<ts>.xlsx

Performance target
──────────────────
  1–2 s/lead  (Maps page load + extraction only)

CLI usage
─────────
  python main.py "cafes in Mumbai"
"""

import os
import time

from models import MapsListing
from scraper import MapsScraper
from exporter import save_rapid
from pipeline_config import RAPID_CONFIG, PipelineConfig

# Tighter inter-listing delay for rapid mode — still respectful, just leaner
_RAPID_DETAIL_DELAY = (1.0, 2.0)


async def run_rapid_pipeline(
    query: str,
    config: PipelineConfig = RAPID_CONFIG,
    max_leads: int | None = None,
) -> list[MapsListing]:
    """
    Full Rapid Leads pipeline.

    Accepts an optional PipelineConfig so callers can customise
    behaviour in the future.
    Currently only `maps_scrape` is active in RAPID_CONFIG.

    Returns the raw list of MapsListing objects.
    """
    from config import MAX_LISTINGS
    target = max_leads if max_leads is not None else MAX_LISTINGS

    print(f"\n{'=' * 64}")
    print(f"  LEADTRAWL -- Google Maps lead extraction")
    print(f"  Query  : {query}")
    print(f"  Target : {target} leads")
    print(f"{'=' * 64}\n")

    t0 = time.time()

    listings: list[MapsListing] = []
    try:
        async with MapsScraper(detail_delay=_RAPID_DETAIL_DELAY, max_leads=target, rapid_mode=True) as maps:
            listings = await maps.scrape(query)
    except Exception as e:
        print(f"  ❌ Maps scrape failed: {e}")
        return []

    if not listings:
        print("  ⚠️  No listings found for this query.")
        return []

    elapsed = time.time() - t0
    per_lead = elapsed / len(listings) if listings else 0

    print(f"\n{'─'*64}")
    print(f"  📋 {len(listings)} leads extracted in {elapsed:.0f}s  ({per_lead:.1f}s/lead)")
    print(f"{'─'*64}")

    _print_rapid_summary(listings)
    save_rapid(listings, query)
    _remember(listings)

    return listings


def _remember(listings: list[MapsListing]) -> None:
    """Record these leads so later jobs can skip them ("already extracted" memory)."""
    db = os.getenv("LEADTRAWL_SEEN_DB", "")
    if not db:
        return
    try:
        from seen_leads import keys_for, record
        keys = [k for l in listings for k in keys_for(l.maps_url, l.phone)]
        record(db, keys, os.getenv("LEADTRAWL_JOB_ID", "cli"))
    except Exception as e:  # never fail a finished run over bookkeeping
        print(f"  (could not update the already-extracted memory: {e})")


def _print_rapid_summary(listings: list[MapsListing]) -> None:
    """Print a compact table of extracted leads to the terminal."""
    print(f"\n  {'#':<4}  {'Name':<35}  {'Phone':<16}  {'Rating':<6}  {'Category'}")
    print(f"  {'-'*4}  {'-'*35}  {'-'*16}  {'-'*6}  {'-'*20}")
    for i, l in enumerate(listings, 1):
        name     = (l.name or "—")[:35]
        phone    = (l.phone or "—")[:16]
        rating   = (l.rating or "—")[:6]
        category = (l.category or "—")[:20]
        print(f"  {i:<4}  {name:<35}  {phone:<16}  {rating:<6}  {category}")
    print()
