"""
seen_leads.py — remembers which leads were already extracted, across jobs.

A lead is identified two ways:
  * its Google Maps place id        (checked BEFORE visiting the listing — saves time)
  * its phone number, normalised    (checked after extraction — catches the same business
                                     listed under a different Maps entry)

Stdlib-only so both the pipeline (flat import) and the backend
(`app.utils.seen_leads`) can use it. Everything lives in one small SQLite file.
"""

import re
import sqlite3
import time
from pathlib import Path
from typing import Iterable, Optional

_PLACE_RE = re.compile(r"!1s(0x[0-9a-f]+:0x[0-9a-f]+)", re.IGNORECASE)
_CHIJ_RE = re.compile(r"!19s(ChIJ[\w-]+)")


def place_key(maps_url: Optional[str]) -> str:
    """Stable key for a Google Maps listing URL, or '' when none can be found."""
    url = maps_url or ""
    m = _PLACE_RE.search(url)
    if m:
        return f"place:{m.group(1).lower()}"
    m = _CHIJ_RE.search(url)
    return f"place:{m.group(1)}" if m else ""


def phone_key(raw: Optional[str]) -> str:
    """
    Country-agnostic phone key: the last 10 digits, so "+91 98209 77772", "098209 77772"
    and "9820977772" (or a US "+1 415 555 0132" / "(415) 555-0132") collapse to one key.
    Returns '' when there are fewer than 10 digits.
    """
    digits = re.sub(r"\D", "", raw or "")
    return f"phone:{digits[-10:]}" if len(digits) >= 10 else ""


def keys_for(maps_url: Optional[str], phone: Optional[str]) -> list[str]:
    return [k for k in (place_key(maps_url), phone_key(phone)) if k]


def _connect(path) -> sqlite3.Connection:
    p = Path(path)
    p.parent.mkdir(parents=True, exist_ok=True)
    db = sqlite3.connect(p, timeout=10)
    db.execute(
        "CREATE TABLE IF NOT EXISTS seen (key TEXT PRIMARY KEY, first_job TEXT, first_seen TEXT)"
    )
    return db


def load_keys(path) -> set[str]:
    """All remembered keys ('' path or unreadable DB -> empty set)."""
    if not path:
        return set()
    try:
        with _connect(path) as db:
            return {row[0] for row in db.execute("SELECT key FROM seen")}
    except sqlite3.Error:
        return set()


def record(path, keys: Iterable[str], job_id: str) -> int:
    """Remember keys; returns how many were new."""
    keys = [k for k in dict.fromkeys(keys) if k]
    if not keys:
        return 0
    now = time.strftime("%Y-%m-%dT%H:%M:%S")
    with _connect(path) as db:
        before = db.total_changes
        db.executemany("INSERT OR IGNORE INTO seen (key, first_job, first_seen) VALUES (?, ?, ?)",
                       [(k, job_id, now) for k in keys])
        return db.total_changes - before


def count_leads(path) -> int:
    """Number of remembered leads (one place key per lead)."""
    try:
        with _connect(path) as db:
            return db.execute("SELECT COUNT(*) FROM seen WHERE key LIKE 'place:%'").fetchone()[0]
    except sqlite3.Error:
        return 0


def clear(path) -> int:
    """Forget everything; returns how many leads were forgotten."""
    n = count_leads(path)
    with _connect(path) as db:
        db.execute("DELETE FROM seen")
    return n
