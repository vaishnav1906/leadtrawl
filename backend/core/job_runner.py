"""
Job runner: wraps the existing pipeline CLI as a managed subprocess.

Each job runs `python main.py "<query>"` from the project root with
LEADTRAWL_OUTPUT_DIR and LEADTRAWL_HEADLESS injected as env vars.

Concurrency is capped at MAX_CONCURRENT_JOBS (default 1) because Playwright is
heavyweight. Additional jobs queue up as 'pending' and are picked up in order.

On server restart, job_manager.recover_stale_jobs() marks any orphaned 'running'
jobs as 'failed' automatically.
"""

import asyncio
import json
import logging
import os
import re
import sys
from pathlib import Path
from typing import Optional

from .job_manager import (
    get_job,
    mark_running,
    mark_completed,
    mark_failed,
    update_progress,
)
from .progress import classify_empty_run
from .seen import SEEN_DB
from .storage import get_output_dir, get_log_path, count_output_rows

logger = logging.getLogger(__name__)

PIPELINE_ROOT = Path(__file__).parent.parent.parent  # project root (contains main.py)

_MAX_CONCURRENT = int(os.getenv("MAX_CONCURRENT_JOBS", "1"))
_semaphore: Optional[asyncio.Semaphore] = None

# Active subprocess handles keyed by job_id for cancellation support
_running: dict[str, asyncio.subprocess.Process] = {}

# Regex to extract [current/total] progress from pipeline stdout
_PROGRESS_RE = re.compile(r"\[(\d+)/(\d+)\]")


def _get_semaphore() -> asyncio.Semaphore:
    """Lazy-create semaphore inside the running event loop."""
    global _semaphore
    if _semaphore is None:
        _semaphore = asyncio.Semaphore(_MAX_CONCURRENT)
    return _semaphore


async def run_job(
    job_id: str,
    search_query: str,
    max_leads: int = 50,
    export_columns: Optional[list[str]] = None,
    export_renames: Optional[dict[str, str]] = None,
    skip_seen: bool = False,
) -> None:
    """
    Background coroutine: waits for a semaphore slot, then runs the pipeline
    subprocess and streams its output to a per-job log file.
    """
    output_dir = get_output_dir(job_id)
    log_path = get_log_path(job_id)

    sem = _get_semaphore()
    async with sem:
        # If job was cancelled while waiting in the queue, skip execution entirely
        current = await get_job(job_id)
        if current and current.get("status") == "failed":
            logger.info("Job %s was cancelled before it could start — skipping", job_id)
            return

        await mark_running(job_id, str(output_dir), str(log_path))

        args = [sys.executable, str(PIPELINE_ROOT / "main.py"), search_query]

        env = {
            **os.environ,
            "LEADTRAWL_OUTPUT_DIR": str(output_dir),
            "LEADTRAWL_HEADLESS": "true",
            "LEADTRAWL_MAX_LEADS": str(max_leads),
            "LEADTRAWL_JOB_ID": job_id,
            # The pipeline records every lead it collects here; "skip" decides whether it also
            # reads the history back to avoid repeats.
            "LEADTRAWL_SEEN_DB": str(SEEN_DB),
            "LEADTRAWL_SKIP_SEEN": "1" if skip_seen else "0",
            "PYTHONDONTWRITEBYTECODE": "1",
            # Force line-buffered stdout so log lines stream immediately instead of
            # accumulating in Python's 8 KB write buffer.
            "PYTHONUNBUFFERED": "1",
            # Pipeline logs contain emoji; without UTF-8 the subprocess crashes on
            # Windows (cp1252 stdout) with UnicodeEncodeError.
            "PYTHONUTF8": "1",
            "PYTHONIOENCODING": "utf-8",
        }
        if export_columns:
            env["LEADTRAWL_EXPORT_COLUMNS"] = json.dumps(export_columns)
        else:
            env.pop("LEADTRAWL_EXPORT_COLUMNS", None)
        if export_renames:
            env["LEADTRAWL_EXPORT_RENAMES"] = json.dumps(export_renames)
        else:
            env.pop("LEADTRAWL_EXPORT_RENAMES", None)

        try:
            proc = await asyncio.create_subprocess_exec(
                *args,
                env=env,
                cwd=str(PIPELINE_ROOT),
                stdout=asyncio.subprocess.PIPE,
                stderr=asyncio.subprocess.STDOUT,
            )
            _running[job_id] = proc

            total_rows = 0
            processed_rows = 0

            with open(log_path, "w", encoding="utf-8") as log_f:
                async for raw_line in proc.stdout:
                    line = raw_line.decode("utf-8", errors="replace").rstrip()
                    log_f.write(line + "\n")
                    log_f.flush()

                    m = _PROGRESS_RE.search(line)
                    if m:
                        processed_rows = int(m.group(1))
                        total_rows = int(m.group(2))
                        await update_progress(job_id, processed_rows, total_rows)

            await proc.wait()

            if proc.returncode == 0:
                total_out = count_output_rows(job_id)
                if total_out == 0:
                    # The pipeline exits 0 even when it found nothing. Tell a scrape that
                    # broke apart from a search that simply had no results.
                    reason = classify_empty_run(log_path)
                    if reason.failed:
                        await mark_failed(job_id, reason.message)
                        logger.warning("Job %s produced no leads: %s", job_id, reason.message)
                        return
                    await mark_completed(job_id, 0, 0, 0, 0, processed_rows, note=reason.message)
                    logger.info("Job %s completed with no leads", job_id)
                    return
                await mark_completed(
                    job_id,
                    verified=total_out,
                    review=0,
                    uncertain=0,
                    rejected=0,
                    processed_rows=processed_rows,
                )
                logger.info("Job %s completed successfully", job_id)
            else:
                # Negative exit code means killed by signal (e.g. SIGTERM=-15 on cancel)
                current = await get_job(job_id)
                if current and current.get("status") == "failed":
                    # Already marked failed by the cancel endpoint — don't overwrite message
                    logger.info("Job %s terminated after cancel", job_id)
                else:
                    await mark_failed(
                        job_id, f"Pipeline exited with code {proc.returncode}"
                    )
                    logger.warning("Job %s failed: exit code %s", job_id, proc.returncode)

        except asyncio.CancelledError:
            proc = _running.get(job_id)
            if proc:
                proc.terminate()
            await mark_failed(job_id, "Job cancelled by user")
            raise
        except Exception as exc:
            logger.exception("Job %s raised an unexpected error", job_id)
            await mark_failed(job_id, str(exc))
        finally:
            _running.pop(job_id, None)


async def cancel_job(job_id: str) -> bool:
    """Send SIGTERM to the running subprocess. Returns True if process was found."""
    proc = _running.get(job_id)
    if proc is None:
        return False
    try:
        proc.terminate()
    except ProcessLookupError:
        pass
    return True
