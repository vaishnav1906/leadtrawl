"""
exporter.py — thin entry point the pipeline calls to save its leads.
"""

from pathlib import Path


def save_rapid(listings: list, query: str) -> dict[str, Path]:
    """Write the leads to RAPID_LEADS/ (CSV + XLSX, history + latest)."""
    from export_manager import save_rapid_exports
    return save_rapid_exports(listings, query)
