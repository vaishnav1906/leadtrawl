"""
Which columns a user may choose / rename for an export.

Only columns the scraper really produces can be chosen, never invented ones.
"""

from app.exporters.rapid_columns import RAPID_COLUMNS


def catalog() -> list[dict]:
    """Ordered [{key, label}] of the columns an export can contain."""
    return [{"key": k, "label": label} for k, label in RAPID_COLUMNS]
