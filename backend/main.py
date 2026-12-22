"""
Leadtrawl Backend — FastAPI application entry point.

Run locally:
  uvicorn backend.main:app --reload --port 8000

The lifespan handler:
  1. Initialises the SQLite job store
  2. Initialises the file storage directories
  3. Recovers any jobs that were 'running' when the server last crashed
  4. Runs a cleanup of output files older than 7 days on shutdown
"""

import logging
import os
from contextlib import asynccontextmanager
from pathlib import Path

from dotenv import load_dotenv

# Load .env from the project root before anything else reads environment variables,
# so the server process and every subprocess it spawns see the same settings.
load_dotenv(Path(__file__).parent.parent / ".env", override=True)

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from .api.jobs import router as jobs_router
from .core import access
from .core.job_manager import init_db, recover_stale_jobs
from .core.storage import cleanup_old_jobs, init_storage

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s  %(levelname)-8s  %(name)s — %(message)s",
)
logger = logging.getLogger("leadtrawl.backend")


@asynccontextmanager
async def lifespan(app: FastAPI):
    await init_db()
    init_storage()
    recovered = await recover_stale_jobs()
    if recovered:
        logger.warning("Recovered %d stale running jobs → marked as failed", recovered)
    if not access.required():
        logger.warning("LEADTRAWL_ACCESS_KEY is not set: the API is open. Set it before exposing this server.")
    logger.info("Leadtrawl backend ready")

    yield  # server is running

    retention_days = int(os.getenv("OUTPUT_RETENTION_DAYS", "7"))
    removed = cleanup_old_jobs(max_age_days=retention_days)
    logger.info("Shutdown cleanup: removed %d old job directories", removed)


app = FastAPI(
    title="Leadtrawl",
    description="Search anything on Google Maps and get contact-ready leads",
    version="1.0.0",
    lifespan=lifespan,
    docs_url="/api/docs",
    redoc_url="/api/redoc",
)

# CORS — configured via ALLOWED_ORIGINS
_raw_origins = os.getenv("ALLOWED_ORIGINS", "")
if not _raw_origins:
    if os.getenv("ENVIRONMENT", "").lower() in ("development", "dev", "local") or not os.getenv("ENVIRONMENT"):
        _raw_origins = "http://localhost:3000,http://localhost:3002,http://127.0.0.1:3000,http://127.0.0.1:3002"
        logger.warning(
            "ALLOWED_ORIGINS is not set. Defaulting to local dev origins (%s). "
            "In production, set it to a comma-separated list of allowed frontend origins.",
            _raw_origins,
        )
    else:
        raise RuntimeError(
            "ALLOWED_ORIGINS is not set. Set it to a comma-separated list of allowed "
            "frontend origins (e.g. https://app.example.com). Refusing to start with open CORS."
        )
_ALLOWED_ORIGINS = [o.strip() for o in _raw_origins.split(",") if o.strip()]

app.add_middleware(
    CORSMiddleware,
    allow_origins=_ALLOWED_ORIGINS,
    allow_credentials=True,
    allow_methods=["GET", "POST", "DELETE"],
    allow_headers=["Authorization", "Content-Type", "X-Access-Key"],
)


@app.middleware("http")
async def access_gate(request: Request, call_next):
    """Require the access key on /api when one is configured."""
    path = request.url.path
    if (
        request.method != "OPTIONS"
        and path.startswith("/api/")
        and path not in access.OPEN_PATHS
        and access.required()
    ):
        key = request.headers.get("x-access-key") or request.query_params.get("key")
        if not access.is_valid(key):
            return JSONResponse({"detail": "Access key required"}, status_code=401)
    return await call_next(request)


app.include_router(jobs_router, prefix="/api")


@app.get("/api/auth/status", tags=["infra"])
def auth_status(request: Request):
    """Tells the UI whether a key is needed and whether the one it holds is right."""
    key = request.headers.get("x-access-key") or request.query_params.get("key")
    return {"required": access.required(), "valid": access.is_valid(key)}


@app.get("/health", tags=["infra"])
@app.get("/api/health", tags=["infra"])
def health_check():
    return {"status": "ok", "service": "leadtrawl-backend"}
