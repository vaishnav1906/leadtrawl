"""
Backend side of "skip leads I've already extracted".

The pipeline records every lead it collects (and, when asked, skips the ones it already
knows) — see app/utils/seen_leads.py. This module only exposes the history file and
its size to the API.
"""

from app.utils.seen_leads import clear, count_leads

from .storage import BASE_DIR

SEEN_DB = BASE_DIR / "seen_leads.db"


def seen_count() -> int:
    return count_leads(SEEN_DB)


def forget_all() -> int:
    return clear(SEEN_DB)
