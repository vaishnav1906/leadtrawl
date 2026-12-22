"""
Persistent job store backed by SQLite via aiosqlite.

Each job record tracks mode, status, inputs, outputs, and progress counters.
The DB lives at backend/data/jobs.db and survives server restarts.
"""

import json
import uuid
from datetime import datetime, timezone
from pathlib import Path
from typing import Optional

import aiosqlite

DB_PATH = Path(__file__).parent.parent / "data" / "jobs.db"


async def init_db() -> None:
    DB_PATH.parent.mkdir(parents=True, exist_ok=True)
    async with aiosqlite.connect(DB_PATH) as db:
        await db.execute("""
            CREATE TABLE IF NOT EXISTS jobs (
                id                  TEXT PRIMARY KEY,
                mode                TEXT NOT NULL,
                status              TEXT NOT NULL DEFAULT 'pending',
                search_query        TEXT,
                dataset_filename    TEXT,
                dataset_upload_path TEXT,
                output_dir          TEXT,
                log_path            TEXT,
                created_at          TEXT NOT NULL,
                started_at          TEXT,
                completed_at        TEXT,
                error_message       TEXT,
                total_rows          INTEGER,
                processed_rows      INTEGER DEFAULT 0,
                verified_count      INTEGER DEFAULT 0,
                review_count        INTEGER DEFAULT 0,
                uncertain_count     INTEGER DEFAULT 0,
                rejected_count      INTEGER DEFAULT 0,
                max_leads           INTEGER DEFAULT 50,
                export_columns      TEXT,
                export_renames      TEXT
            )
        """)
        # Live migration: add max_leads to existing databases that predate this column
        try:
            await db.execute("ALTER TABLE jobs ADD COLUMN max_leads INTEGER DEFAULT 50")
        except Exception:
            pass  # column already exists — safe to ignore
        # Live migration: per-job export column selection (JSON list; NULL = standard columns)
        try:
            await db.execute("ALTER TABLE jobs ADD COLUMN export_columns TEXT")
        except Exception:
            pass
        try:
            await db.execute("ALTER TABLE jobs ADD COLUMN export_renames TEXT")
        except Exception:
            pass
        await db.commit()


def has_custom_columns_sync(job_id: str) -> bool:
    """Blocking check used by sync (non-async) endpoints: did this job use custom export columns?"""
    import sqlite3
    try:
        with sqlite3.connect(DB_PATH) as db:
            row = db.execute("SELECT export_columns, export_renames FROM jobs WHERE id = ?", (job_id,)).fetchone()
    except sqlite3.Error:
        return False
    return bool(row and (row[0] or row[1]))


def _now() -> str:
    return datetime.now(timezone.utc).isoformat()


async def create_job(
    mode: str,
    search_query: Optional[str] = None,
    dataset_filename: Optional[str] = None,
    dataset_upload_path: Optional[str] = None,
    max_leads: int = 50,
    export_columns: Optional[list[str]] = None,
    export_renames: Optional[dict[str, str]] = None,
) -> dict:
    job_id = str(uuid.uuid4())
    async with aiosqlite.connect(DB_PATH) as db:
        await db.execute(
            """
            INSERT INTO jobs (id, mode, status, search_query, dataset_filename,
                              dataset_upload_path, created_at, max_leads, export_columns, export_renames)
            VALUES (?, ?, 'pending', ?, ?, ?, ?, ?, ?, ?)
            """,
            (job_id, mode, search_query, dataset_filename, dataset_upload_path, _now(), max_leads,
             json.dumps(export_columns) if export_columns else None,
             json.dumps(export_renames) if export_renames else None),
        )
        await db.commit()
    return await get_job(job_id)


async def get_job(job_id: str) -> Optional[dict]:
    async with aiosqlite.connect(DB_PATH) as db:
        db.row_factory = aiosqlite.Row
        async with db.execute("SELECT * FROM jobs WHERE id = ?", (job_id,)) as cur:
            row = await cur.fetchone()
            return dict(row) if row else None


async def list_jobs(limit: int = 50) -> list[dict]:
    async with aiosqlite.connect(DB_PATH) as db:
        db.row_factory = aiosqlite.Row
        async with db.execute(
            "SELECT * FROM jobs ORDER BY created_at DESC LIMIT ?", (limit,)
        ) as cur:
            return [dict(r) for r in await cur.fetchall()]


async def _update(job_id: str, **fields) -> None:
    if not fields:
        return
    set_clause = ", ".join(f"{k} = ?" for k in fields)
    values = list(fields.values()) + [job_id]
    async with aiosqlite.connect(DB_PATH) as db:
        await db.execute(f"UPDATE jobs SET {set_clause} WHERE id = ?", values)
        await db.commit()


async def mark_running(job_id: str, output_dir: str, log_path: str) -> None:
    await _update(job_id, status="running", started_at=_now(),
                  output_dir=output_dir, log_path=log_path)


async def update_progress(job_id: str, processed_rows: int, total_rows: int) -> None:
    await _update(job_id, processed_rows=processed_rows, total_rows=total_rows)


async def mark_completed(job_id: str, verified: int, review: int,
                         uncertain: int, rejected: int, processed_rows: int,
                         note: Optional[str] = None) -> None:
    """`note` is a human-readable remark on a *successful* run (e.g. "No leads found")."""
    await _update(
        job_id,
        status="completed",
        completed_at=_now(),
        verified_count=verified,
        review_count=review,
        uncertain_count=uncertain,
        rejected_count=rejected,
        processed_rows=processed_rows,
        error_message=note,
    )


async def mark_failed(job_id: str, error: str) -> None:
    await _update(job_id, status="failed", completed_at=_now(),
                  error_message=error[:500])


async def recover_stale_jobs() -> int:
    """Mark any jobs still 'running' at startup as failed (server restart killed them)."""
    async with aiosqlite.connect(DB_PATH) as db:
        cursor = await db.execute(
            "SELECT id FROM jobs WHERE status = 'running'"
        )
        stale = [row[0] for row in await cursor.fetchall()]
        for job_id in stale:
            await db.execute(
                "UPDATE jobs SET status = 'failed', error_message = ? WHERE id = ?",
                ("Server restarted while job was running", job_id),
            )
        await db.commit()
    return len(stale)


async def delete_job(job_id: str) -> None:
    async with aiosqlite.connect(DB_PATH) as db:
        await db.execute("DELETE FROM jobs WHERE id = ?", (job_id,))
        await db.commit()
