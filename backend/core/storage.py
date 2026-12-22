"""
File storage manager.

Layout under backend/data/:
  outputs/{job_id}/                      — pipeline output dir (routed via LEADTRAWL_OUTPUT_DIR)
    RAPID_LEADS/latest/                  — the job's CSV + XLSX
    job.log                              — subprocess stdout
    results_<short_id>.zip               — generated on download request
"""

import csv
import shutil
import time
import zipfile
from pathlib import Path
from typing import Optional

BASE_DIR = Path(__file__).parent.parent / "data"
OUTPUTS_DIR = BASE_DIR / "outputs"

BUCKET = "RAPID_LEADS"


def init_storage() -> None:
    OUTPUTS_DIR.mkdir(parents=True, exist_ok=True)


# ── Path helpers ────────────────────────────────────────────

def get_output_dir(job_id: str) -> Path:
    path = OUTPUTS_DIR / job_id
    path.mkdir(parents=True, exist_ok=True)
    return path


def get_job_output_dir(job_id: str) -> Optional[Path]:
    """Return the output dir for a job if it exists, else None."""
    path = OUTPUTS_DIR / job_id
    return path if path.exists() else None


def get_log_path(job_id: str) -> Path:
    return get_output_dir(job_id) / "job.log"


def _latest(job_id: str) -> Path:
    return OUTPUTS_DIR / job_id / BUCKET / "latest"


# ── Output inspection ───────────────────────────────────────

def has_output(job_id: str) -> bool:
    latest = _latest(job_id)
    return latest.exists() and any(latest.iterdir())


def count_output_rows(job_id: str) -> int:
    """
    Count data rows in the job's CSV. Uses the csv module so multi-line quoted
    fields don't inflate the count.
    """
    for csv_file in _latest(job_id).glob("*.csv"):
        try:
            with open(csv_file, encoding="utf-8-sig", errors="replace", newline="") as f:
                reader = csv.reader(f)
                next(reader, None)  # skip header
                return sum(1 for _ in reader)
        except OSError:
            pass
    return 0


# ── ZIP generation ──────────────────────────────────────────

def create_zip(job_id: str) -> Optional[Path]:
    """Bundle a job's CSV + XLSX into one ZIP. Returns the path, or None when there is nothing."""
    latest = _latest(job_id)
    zip_path = OUTPUTS_DIR / job_id / f"results_{job_id[:8]}.zip"
    files = sorted(f for f in latest.iterdir() if f.is_file()) if latest.exists() else []
    if not files:
        zip_path.unlink(missing_ok=True)
        return None
    with zipfile.ZipFile(zip_path, "w", zipfile.ZIP_DEFLATED) as zf:
        for f in files:
            zf.write(f, f.name)
    return zip_path


# ── Log access ──────────────────────────────────────────────

def read_log_tail(log_path: str, lines: int = 100) -> list[str]:
    path = Path(log_path)
    if not path.exists():
        return []
    try:
        return path.read_text(encoding="utf-8", errors="replace").splitlines()[-lines:]
    except OSError:
        return []


# ── Cleanup ─────────────────────────────────────────────────

def cleanup_job_files(job_id: str) -> None:
    """Remove a job's output folder."""
    shutil.rmtree(OUTPUTS_DIR / job_id, ignore_errors=True)


def cleanup_old_jobs(max_age_days: int = 7) -> int:
    """Delete output dirs for jobs older than max_age_days. Returns count."""
    cutoff = time.time() - (max_age_days * 86_400)
    removed = 0
    if OUTPUTS_DIR.exists():
        for job_dir in OUTPUTS_DIR.iterdir():
            if job_dir.is_dir() and job_dir.stat().st_mtime < cutoff:
                shutil.rmtree(job_dir, ignore_errors=True)
                removed += 1
    return removed
