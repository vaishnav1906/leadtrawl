"""
Leadtrawl — entry point.

Search anything on Google Maps and get contact-ready leads.

Usage:
  python main.py "cafes in Mumbai"
  python main.py "plumbers in Berlin" --max 30
"""

import os
import sys

# Load .env so settings are available whether the pipeline is invoked directly
# or as a backend subprocess.
try:
    from dotenv import load_dotenv as _load_dotenv
    _load_dotenv(os.path.join(os.path.dirname(os.path.abspath(__file__)), ".env"), override=True)
except ImportError:
    pass

# ── Path bootstrap ────────────────────────────────────────
# Adds every app sub-package to sys.path so flat imports inside app/ resolve.
_ROOT = os.path.dirname(os.path.abspath(__file__))
_APP = os.path.join(_ROOT, "app")

for _sub in ("models", "utils", "retrieval", "pipeline", "exporters"):
    sys.path.insert(0, os.path.join(_APP, _sub))

sys.path.insert(0, _APP)   # app-level imports
sys.path.insert(0, _ROOT)  # config/ package and root-level files

import argparse
import asyncio

from rapid_pipeline import run_rapid_pipeline


async def main() -> None:
    parser = argparse.ArgumentParser(
        prog="leadtrawl",
        description="Leadtrawl — search anything on Google Maps, get contact-ready leads",
    )
    parser.add_argument("query", help='What to look for, e.g. "cafes in Mumbai"')
    parser.add_argument("--max", type=int, default=None, metavar="N",
                        help="Stop after N leads (default: config MAX_LISTINGS)")
    args = parser.parse_args()

    # LEADTRAWL_MAX_LEADS is injected by the backend runner and wins over --max.
    env_max = os.getenv("LEADTRAWL_MAX_LEADS")
    max_leads = int(env_max) if env_max else args.max

    await run_rapid_pipeline(args.query, max_leads=max_leads)


if __name__ == "__main__":
    asyncio.run(main())
