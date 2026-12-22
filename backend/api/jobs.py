"""
Job management endpoints.

POST   /api/jobs/start          — create and immediately queue a job
GET    /api/jobs                 — list all jobs (newest first)
GET    /api/jobs/{id}            — get job detail + optional log tail
GET    /api/jobs/{id}/logs       — live log lines (poll every 3s from frontend)
GET    /api/jobs/{id}/leads      — the collected leads, parsed (for the results view)
GET    /api/jobs/{id}/download   — download ZIP of results
POST   /api/jobs/{id}/cancel     — cancel a running or queued job
DELETE /api/jobs/{id}            — cancel + delete job and its files
GET    /api/export-columns       — columns an export can contain
GET/DELETE /api/seen-leads       — the "already extracted" memory
"""

import csv
import json

from fastapi import APIRouter, BackgroundTasks, HTTPException, Query
from fastapi.responses import FileResponse

from app.exporters.rapid_columns import resolve_columns, validate_renames

from ..core.columns import catalog
from ..core.job_manager import create_job, delete_job, get_job, list_jobs, mark_failed
from ..core.job_runner import cancel_job, run_job
from ..core.progress import derive_progress
from ..core.schemas import StartJobRequest
from ..core.seen import forget_all, seen_count
from ..core.storage import (
    BUCKET,
    cleanup_job_files,
    create_zip,
    get_job_output_dir,
    has_output,
    read_log_tail,
)

router = APIRouter()

# Fields that are internal server state and must never be sent to the frontend.
_INTERNAL_FIELDS = {"dataset_upload_path", "dataset_filename", "output_dir", "log_path"}


def _parse_json(raw):
    try:
        return json.loads(raw) if raw else None
    except ValueError:
        return None


def _enrich(job: dict, log_lines: int = 0) -> dict:
    """Build a clean, public-safe job dict with computed fields."""
    out = {k: v for k, v in job.items() if k not in _INTERNAL_FIELDS}
    out["has_output"] = has_output(job["id"])
    out["lead_count"] = out.get("verified_count", 0) or 0
    progress = derive_progress(job)
    if progress:
        out["progress"] = progress
    cols = _parse_json(out.pop("export_columns", None))
    names = _parse_json(out.pop("export_renames", None))
    out["export_columns"] = cols
    out["export_renames"] = names
    out["custom_columns"] = bool(cols) or bool(names)
    if log_lines > 0 and job.get("log_path"):
        out["log_tail"] = read_log_tail(job["log_path"], lines=log_lines)
    return out


@router.get("/seen-leads")
async def get_seen_leads():
    """How many leads earlier jobs extracted (used by "skip already-extracted")."""
    return {"count": seen_count()}


@router.delete("/seen-leads")
async def clear_seen_leads():
    """Forget the extraction history so previously extracted leads can be collected again."""
    return {"cleared": forget_all()}


@router.get("/export-columns")
async def list_export_columns():
    """Columns the user may choose / rename (fixed set, in export order)."""
    return {"columns": catalog()}


@router.post("/jobs/start")
async def start_job(req: StartJobRequest, background_tasks: BackgroundTasks):
    search_query = req.search_query.strip()
    if len(search_query) < 2:
        raise HTTPException(400, "Type what you want to search for, e.g. \"cafes in Mumbai\"")

    export_columns: list[str] | None = None
    export_renames: dict[str, str] = {}
    if req.column_mode != "all" or req.column_names:
        keys = [c["key"] for c in catalog()]
        try:
            export_columns = resolve_columns(req.column_mode, req.columns, keys)
            export_renames = validate_renames(req.column_names, export_columns, keys)
        except ValueError as exc:
            raise HTTPException(400, str(exc))

    job = await create_job(
        mode=req.mode.value,
        search_query=search_query,
        max_leads=req.max_leads,
        export_columns=export_columns,
        export_renames=export_renames or None,
    )

    background_tasks.add_task(
        run_job,
        job_id=job["id"],
        search_query=search_query,
        max_leads=req.max_leads,
        export_columns=export_columns,
        export_renames=export_renames or None,
        skip_seen=req.skip_seen,
    )
    return _enrich(job)


@router.get("/jobs")
async def list_all_jobs(limit: int = Query(50, le=200)):
    return [_enrich(j) for j in await list_jobs(limit)]


@router.get("/jobs/{job_id}")
async def get_job_detail(job_id: str, log_lines: int = Query(0, le=500)):
    job = await get_job(job_id)
    if not job:
        raise HTTPException(404, "Job not found")
    return _enrich(job, log_lines=log_lines)


@router.get("/jobs/{job_id}/logs")
async def get_job_logs(job_id: str, tail: int = Query(100, le=500)):
    job = await get_job(job_id)
    if not job:
        raise HTTPException(404, "Job not found")
    lines: list[str] = []
    if job.get("log_path"):
        lines = read_log_tail(job["log_path"], lines=tail)
    return {"lines": lines, "status": job["status"]}


@router.get("/jobs/{job_id}/download")
async def download_results(job_id: str):
    job = await get_job(job_id)
    if not job:
        raise HTTPException(404, "Job not found")
    if job["status"] != "completed":
        raise HTTPException(400, f"Job is '{job['status']}', not completed yet")
    zip_path = create_zip(job_id)
    if not zip_path:
        raise HTTPException(404, "No output files found for this job")
    return FileResponse(
        path=str(zip_path),
        media_type="application/zip",
        filename=f"leadtrawl_results_{job_id[:8]}.zip",
    )


@router.post("/jobs/{job_id}/cancel")
async def cancel_running_job(job_id: str):
    job = await get_job(job_id)
    if not job:
        raise HTTPException(404, "Job not found")
    if job["status"] not in ("pending", "running"):
        raise HTTPException(
            400, f"Job is '{job['status']}' — only pending or running jobs can be cancelled"
        )
    # Mark failed immediately so the runner bails if it hasn't started yet
    await mark_failed(job_id, "Cancelled by user")
    await cancel_job(job_id)
    return {"cancelled": True, "job_id": job_id}


@router.get("/jobs/{job_id}/leads")
async def get_job_leads(job_id: str, limit: int = Query(20, le=500)):
    """The job's leads, parsed from its CSV."""
    job = await get_job(job_id)
    if not job:
        raise HTTPException(404, "Job not found")
    if job["status"] != "completed":
        raise HTTPException(400, f"Job is '{job['status']}' — leads only available after completion")

    output_dir = get_job_output_dir(job_id)
    latest = output_dir / BUCKET / "latest" if output_dir else None
    csv_files = list(latest.glob("*.csv")) if latest and latest.exists() else []
    if not csv_files:
        raise HTTPException(404, "No lead file found — download the ZIP instead")
    try:
        with open(csv_files[0], encoding="utf-8-sig", newline="") as f:
            leads = list(csv.DictReader(f))
    except (OSError, csv.Error) as e:
        raise HTTPException(500, f"Failed to read the lead file: {e}")
    return {"leads": leads[:limit], "total": len(leads), "metadata": {"total": len(leads)}}


@router.delete("/jobs/{job_id}")
async def delete_job_endpoint(job_id: str):
    job = await get_job(job_id)
    if not job:
        raise HTTPException(404, "Job not found")
    if job["status"] in ("pending", "running"):
        await mark_failed(job_id, "Cancelled by user")
        await cancel_job(job_id)
    cleanup_job_files(job_id)
    await delete_job(job_id)
    return {"deleted": True, "job_id": job_id}
