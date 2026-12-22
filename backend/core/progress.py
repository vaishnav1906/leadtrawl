"""
Stage-based progress for a running job.

The pipeline prints a few well-known lines while it runs. We read the job log
and turn them into a human-friendly stage so the UI can show an honest status
bar even when fewer leads exist than the user asked for:

    queued -> looking -> searching -> found -> hunting -> wrapping_up

"found" is the number of listing URLs Google Maps actually returned (capped at
the requested lead count). That number, not the requested count, is the real
target for the extraction phase.
"""

import re
from pathlib import Path
from typing import Optional

# Modes whose pipeline emits the log lines parsed below.
STAGED_MODES = {"rapid"}

_FOUND_RE = re.compile(r"(\d+) unique listing URLs found")
_LOADED_RE = re.compile(r"(\d+) listings loaded")
_CURRENT_RE = re.compile(r"^\s*\[(\d+)/(\d+)\]\s+https?://", re.M)
_COLLECTED_RE = re.compile(r"^\s*\[(\d+)/\d+\]\s*$", re.M)
_SKIPPED_LISTINGS_RE = re.compile(r"(\d+) already-extracted listings skipped")
_SKIPPED_PHONE_MARK = "Skipped — phone already extracted"


def count_skipped(text: str) -> int:
    """Leads skipped because earlier jobs already extracted them (listing + phone matches)."""
    return sum(int(n) for n in _SKIPPED_LISTINGS_RE.findall(text)) + text.count(_SKIPPED_PHONE_MARK)


def _last_int(pattern: re.Pattern, text: str, group: int = 1) -> Optional[int]:
    matches = pattern.findall(text)
    if not matches:
        return None
    last = matches[-1]
    value = last[group - 1] if isinstance(last, tuple) else last
    return int(value)


def derive_progress(job: dict) -> Optional[dict]:
    """Return a progress dict for an active staged job, else None."""
    if job.get("mode") not in STAGED_MODES:
        return None
    status = job.get("status")
    if status == "pending":
        return {"stage": "queued", "message": "Waiting in the queue", "percent": 0,
                "found": None, "collected": 0}
    if status != "running":
        return None

    text = ""
    log_path = job.get("log_path")
    if log_path and Path(log_path).exists():
        try:
            text = Path(log_path).read_text(encoding="utf-8", errors="replace")
        except OSError:
            text = ""

    found = _last_int(_FOUND_RE, text)
    loaded = _last_int(_LOADED_RE, text)
    collected = _last_int(_COLLECTED_RE, text) or 0
    started_extracting = bool(_CURRENT_RE.search(text)) or collected > 0
    extraction_done = (
        "Reached target" in text
        or "leads extracted in" in text
        or (found is not None and found > 0 and collected >= found)
    )

    if "google.com/maps" not in text:
        return {"stage": "looking", "message": "Looking for your input", "percent": 5,
                "found": None, "collected": 0}

    if found is None:
        msg = "Searching Google Maps"
        if loaded:
            msg += f" — {loaded} listings spotted so far"
        return {"stage": "searching", "message": msg, "percent": 15,
                "found": None, "collected": 0}

    noun = "lead" if found == 1 else "leads"
    skipped = count_skipped(text)
    skip_note = f" ({skipped} already extracted, skipped)" if skipped else ""

    if extraction_done:
        return {"stage": "wrapping_up",
                "message": "Almost there — will be done in a few seconds",
                "percent": 95, "found": found, "collected": collected}

    if not started_extracting:
        return {"stage": "found", "message": f"Found {found} new {noun}{skip_note}" if skipped
                else f"Found {found} {noun} for your search",
                "percent": 35, "found": found, "collected": 0, "skipped": skipped}

    pct = 40 + round(50 * min(collected, found) / found) if found else 40
    return {"stage": "hunting",
            "message": f"Hunting those leads — {collected} of {found} collected",
            "percent": min(pct, 90), "found": found, "collected": collected, "skipped": skipped}


# ─────────────────────────────────────────────────────────
#  Empty runs
# ─────────────────────────────────────────────────────────

from dataclasses import dataclass


@dataclass(frozen=True)
class EmptyRun:
    failed: bool      # True -> the scrape itself broke; False -> the search just had no results
    message: str


_BROKEN_MARKERS = (
    "Maps scrape failed",
    "Maps failed:",
    "Results panel not found",
    "Traceback (most recent call last)",
)
NO_RESULTS_MESSAGE = "No leads found for this search. Try a broader area or a different keyword."


def classify_empty_run(log_path) -> EmptyRun:
    """Decide whether a zero-lead run is a genuine 'no results' or a scrape failure."""
    text = ""
    try:
        text = Path(log_path).read_text(encoding="utf-8", errors="replace")
    except OSError:
        pass
    for marker in _BROKEN_MARKERS:
        if marker in text:
            return EmptyRun(True, "Google Maps scrape failed, so no leads were collected. Check the log, then try again.")
    skipped = count_skipped(text)
    if skipped:
        return EmptyRun(False, f"No new leads: {skipped} listing{'s' if skipped != 1 else ''} "
                               "already extracted by earlier jobs were skipped. Untick "
                               "\"Skip leads I've already extracted\" to collect them again.")
    return EmptyRun(False, NO_RESULTS_MESSAGE)
