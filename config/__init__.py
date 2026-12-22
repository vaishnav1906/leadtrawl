"""
config — central settings for the scraper.
Edit values here; every module imports from this file.
"""
from pathlib import Path
import os
from dotenv import load_dotenv

load_dotenv(override=True)

# ── Browser ───────────────────────────────────────────────
# PINHAWK_HEADLESS=true is set automatically by the backend for server runs
HEADLESS = os.getenv("PINHAWK_HEADLESS", "false").lower() == "true"
BROWSER_UA = (
    "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) "
    "AppleWebKit/537.36 (KHTML, like Gecko) "
    "Chrome/124.0.0.0 Safari/537.36"
)
# Browser locale / timezone presented to Google Maps. Override per deployment.
BROWSER_LOCALE = os.getenv("PINHAWK_LOCALE", "en-US")
BROWSER_TIMEZONE = os.getenv("PINHAWK_TIMEZONE", "Asia/Kolkata")

# ── Scraping caps ─────────────────────────────────────────
MAX_LISTINGS = int(os.getenv("PINHAWK_MAX_LEADS", "40"))  # cap injected per-job by the backend

# ── Delays (seconds) — keep scraping slow & respectful ───
MAPS_SCROLL_PAUSE = 2.0
MAPS_DETAIL_DELAY = (2.5, 4.5)

# ── Retry ─────────────────────────────────────────────────
MAX_RETRIES = 2
RETRY_WAIT = 5.0

# ── Output ────────────────────────────────────────────────
# PINHAWK_OUTPUT_DIR is injected by the backend to route outputs per job
OUTPUT_DIR = Path(os.getenv("PINHAWK_OUTPUT_DIR", "./output"))
OUTPUT_DIR.mkdir(parents=True, exist_ok=True)
