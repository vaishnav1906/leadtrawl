"""
rapid_columns.py — column selection for exports (include / exclude / rename).

Holds the fixed column set plus the selection logic the exporter and the API share.

Single source of truth shared by:
  * export_manager.save_rapid_exports  (writes the CSV / XLSX)
  * backend API                        (validates the request, serves the list to the UI)

Deliberately dependency-free so both the pipeline (flat imports) and the backend
(`app.exporters.rapid_columns`) can import it.

Users can pick which of these columns to export and rename the headers; they
cannot invent new columns, because every column must come from the scraper.
"""

from typing import Optional, Sequence

# (key, label) in canonical export order. Keys are the exact CSV/XLSX headers.
RAPID_COLUMNS: list[tuple[str, str]] = [
    ("name",          "Name"),
    ("phone",         "Phone"),
    ("address",       "Address"),
    ("category",      "Category"),
    ("rating",        "Rating"),
    ("reviews",       "Reviews"),
    ("website",       "Website"),
    ("maps_url",      "Google Maps URL"),
    ("latitude",      "GPS latitude"),
    ("longitude",     "GPS longitude"),
    ("extracted_at",  "Extracted at"),
]

RAPID_COLUMN_KEYS: list[str] = [k for k, _ in RAPID_COLUMNS]

COLUMN_MODES = ("all", "include", "exclude")


def resolve_columns(
    mode: str,
    selected: Optional[Sequence[str]],
    catalog: Optional[Sequence[str]] = None,
) -> Optional[list[str]]:
    """
    Turn a (mode, selected) request into the ordered list of columns to export.

    `catalog` is the ordered list of columns that may be chosen (default: the rapid set).
    Returns None when the result is the full standard set (nothing customised),
    so callers can treat "all columns" and "everything ticked" identically.
    Raises ValueError for unknown modes/columns or when nothing would be left.
    """
    keys = list(catalog) if catalog is not None else RAPID_COLUMN_KEYS
    if mode not in COLUMN_MODES:
        raise ValueError(f"Unknown column mode '{mode}'. Use one of {list(COLUMN_MODES)}")
    if mode == "all":
        return None

    chosen = list(dict.fromkeys(selected or []))
    unknown = [c for c in chosen if c not in keys]
    if unknown:
        raise ValueError(
            f"Unknown column(s): {', '.join(unknown)}. Custom columns are not supported."
        )

    if mode == "include":
        result = [k for k in keys if k in chosen]
    else:  # exclude
        result = [k for k in keys if k not in chosen]

    if not result:
        raise ValueError("At least one column must remain in the export.")
    return None if result == keys else result


def parse_env_columns(raw: Optional[str]) -> Optional[list[str]]:
    """Parse LEADTRAWL_EXPORT_COLUMNS (a JSON list of column names). None when unset/invalid."""
    import json
    if not raw:
        return None
    try:
        data = json.loads(raw)
    except ValueError:
        return None
    if not isinstance(data, list):
        return None
    result = [c for c in data if isinstance(c, str) and c]
    return result or None


# ─────────────────────────────────────────────────────────
#  Renaming headers
# ─────────────────────────────────────────────────────────

MAX_HEADER_LEN = 60
_FORMULA_PREFIXES = ("=", "+", "-", "@")


def validate_renames(
    renames: Optional[dict],
    exported: Optional[Sequence[str]] = None,
    catalog: Optional[Sequence[str]] = None,
) -> dict[str, str]:
    """
    Validate user-chosen header names and return {column_key: new_header}.

    * only known columns can be renamed (renames for columns that aren't exported are dropped)
    * entries equal to the default header are dropped (not a customisation)
    * headers must be 1..60 chars, single-line, and not start with = + - @ (spreadsheet formulas)
    * final headers in the file must be unique
    Raises ValueError on the first problem.
    """
    if not renames:
        return {}
    all_keys = list(catalog) if catalog is not None else RAPID_COLUMN_KEYS
    export_keys = list(exported) if exported else list(all_keys)

    unknown = [k for k in renames if k not in all_keys]
    if unknown:
        raise ValueError(f"Unknown column(s) to rename: {', '.join(unknown)}")

    clean: dict[str, str] = {}
    for key in export_keys:
        if key not in renames:
            continue
        header = str(renames[key] if renames[key] is not None else "").strip()
        if not header or header == key:
            continue
        if len(header) > MAX_HEADER_LEN:
            raise ValueError(f"Column name for '{key}' is too long (max {MAX_HEADER_LEN} characters)")
        if any(ord(ch) < 32 for ch in header):
            raise ValueError(f"Column name for '{key}' can't contain line breaks or control characters")
        if header.startswith(_FORMULA_PREFIXES):
            raise ValueError(f"Column name for '{key}' can't start with = + - or @")
        clean[key] = header

    final = [clean.get(k, k) for k in export_keys]
    lowered = [h.lower() for h in final]
    dupes = sorted({h for h in final if lowered.count(h.lower()) > 1})
    if dupes:
        raise ValueError(f"Column names must be unique (duplicate: {', '.join(dupes)})")
    return clean


def parse_env_renames(raw: Optional[str]) -> dict[str, str]:
    """Parse the JSON LEADTRAWL_EXPORT_RENAMES value; ignores anything invalid."""
    import json
    if not raw:
        return {}
    try:
        data = json.loads(raw)
    except ValueError:
        return {}
    if not isinstance(data, dict):
        return {}
    return {k: v.strip() for k, v in data.items() if isinstance(k, str) and isinstance(v, str) and v.strip()}


# ─────────────────────────────────────────────────────────
#  Applying a choice to a table (used by every exporter)
# ─────────────────────────────────────────────────────────

def apply_env_selection(columns: Sequence[str]) -> tuple[list[str], dict[str, str]]:
    """
    Apply the job's LEADTRAWL_EXPORT_COLUMNS / LEADTRAWL_EXPORT_RENAMES to a table's columns.

    Returns (kept_columns_in_original_order, {column: new_header}).
    Different output files carry different columns (e.g. a Rejected file has fewer than a
    Verified one), so columns a file doesn't have are ignored; if nothing chosen exists in
    this file it is left untouched rather than written empty.
    """
    import os
    cols = list(columns)
    selected = parse_env_columns(os.getenv("LEADTRAWL_EXPORT_COLUMNS"))
    if selected:
        wanted = set(selected)
        kept = [c for c in cols if c in wanted]
        cols = kept or cols
    renames = {k: v for k, v in parse_env_renames(os.getenv("LEADTRAWL_EXPORT_RENAMES")).items() if k in cols}
    return cols, renames
