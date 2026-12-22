"""
export_manager.py — writes a job's leads to CSV and XLSX.

Output structure
────────────────
output/RAPID_LEADS/
    csv/      timestamped history   (rapid_<query>_<ts>.csv)
    xlsx/     timestamped history   (rapid_<query>_<ts>.xlsx)
    latest/   always overwritten    (latest_rapid_leads.csv / .xlsx)

Each format is written in its own try/except, so one failure never blocks another,
and failures print the exact reason.
"""

import os as _os
import re
import time
from pathlib import Path

import pandas as pd

# Honour LEADTRAWL_OUTPUT_DIR when set by the backend subprocess runner so that
# each job writes to its own isolated directory instead of the shared ./output.
OUTPUT_ROOT = Path(_os.getenv("LEADTRAWL_OUTPUT_DIR", "./output"))

_BUCKET_ROOTS: dict[str, Path] = {"RAPID_LEADS": OUTPUT_ROOT / "RAPID_LEADS"}


def _ensure_dirs() -> None:
    """Create the output folders if they do not already exist."""
    for root in _BUCKET_ROOTS.values():
        try:
            for sub in ("csv", "xlsx", "latest"):
                (root / sub).mkdir(parents=True, exist_ok=True)
        except OSError as exc:
            print(f"    ⚠️  Cannot create output dir {root}: {exc}")


def _ts() -> str:
    return time.strftime("%Y%m%d_%H%M%S")


def _safe_name(s: str) -> str:
    return re.sub(r"[^\w-]", "_", s.strip())[:40].lower()


# ─────────────────────────────────────────────────────────────────────────────
#  Core write helper
# ─────────────────────────────────────────────────────────────────────────────

def save_exports(
    df: pd.DataFrame,
    category: str,
    base_filename: str,
) -> dict[str, Path]:
    """
    Write df to the correct sub-folders for category (e.g. "VERIFIED").

    Saves:
      • <category>/csv/<base_filename>.csv        (timestamped history)
      • <category>/xlsx/<base_filename>.xlsx      (timestamped history)
      • <category>/latest/latest_<lower>.csv      (always overwritten)
      • <category>/latest/latest_<lower>.xlsx     (always overwritten)

    Returns a dict of format → Path for every file successfully written.
    Prints the exact failure reason for any format that could not be saved.
    """
    if df.empty:
        return {}

    # Per-job column choice (include / exclude / rename). No-op unless the job set one.
    try:
        from rapid_columns import apply_env_selection
    except ImportError:  # imported as a package
        from app.exporters.rapid_columns import apply_env_selection  # type: ignore
    kept, renames = apply_env_selection(list(df.columns))
    if len(kept) != len(df.columns) or renames:
        df = df[kept].rename(columns=renames)
        print(f"  Custom export columns ({category}): {', '.join(map(str, df.columns))}")

    _ensure_dirs()

    root  = _BUCKET_ROOTS[category]
    lower = category.lower()
    saved: dict[str, Path] = {}

    # ── Timestamped CSV ────────────────────────────────────
    csv_hist = root / "csv" / f"{base_filename}.csv"
    try:
        df.to_csv(csv_hist, index=False, encoding="utf-8-sig")
        saved["csv"] = csv_hist
    except Exception as exc:
        print(f"    ⚠️  [{category}] CSV write failed: {exc}")

    # ── Timestamped XLSX ───────────────────────────────────
    xlsx_hist = root / "xlsx" / f"{base_filename}.xlsx"
    try:
        _write_styled_xlsx(df, xlsx_hist, sheet_name=category.title())
        saved["xlsx"] = xlsx_hist
    except Exception as exc:
        print(f"    ⚠️  [{category}] Styled XLSX failed: {exc}")
        try:
            df.to_excel(str(xlsx_hist), index=False)
            saved["xlsx"] = xlsx_hist
        except Exception as exc2:
            print(f"    ⚠️  [{category}] Fallback XLSX also failed: {exc2}")

    # ── Latest CSV (always overwrite) ─────────────────────
    csv_latest = root / "latest" / f"latest_{lower}.csv"
    try:
        df.to_csv(csv_latest, index=False, encoding="utf-8-sig")
        saved["csv_latest"] = csv_latest
    except Exception as exc:
        print(f"    ⚠️  [{category}] Latest CSV failed: {exc}")

    # ── Latest XLSX (always overwrite) ────────────────────
    xlsx_latest = root / "latest" / f"latest_{lower}.xlsx"
    try:
        _write_styled_xlsx(df, xlsx_latest, sheet_name=category.title())
        saved["xlsx_latest"] = xlsx_latest
    except Exception as exc:
        print(f"    ⚠️  [{category}] Latest styled XLSX failed: {exc}")
        try:
            df.to_excel(str(xlsx_latest), index=False)
            saved["xlsx_latest"] = xlsx_latest
        except Exception as exc2:
            print(f"    ⚠️  [{category}] Latest fallback XLSX failed: {exc2}")

    return saved


def _write_styled_xlsx(df: pd.DataFrame, path: Path, sheet_name: str = "Results") -> None:
    """Write an XLSX with a dark-blue styled header row and auto-fitted columns."""
    from openpyxl.styles import Font, PatternFill, Alignment

    with pd.ExcelWriter(str(path), engine="openpyxl") as writer:
        df.to_excel(writer, index=False, sheet_name=sheet_name)
        ws = writer.sheets[sheet_name]

        header_fill = PatternFill(start_color="1F4E79", end_color="1F4E79", fill_type="solid")
        for cell in ws[1]:
            cell.font      = Font(bold=True, color="FFFFFF", size=10)
            cell.fill      = header_fill
            cell.alignment = Alignment(horizontal="center", vertical="center")

        for col in ws.columns:
            max_len = max(
                (len(str(c.value or "")) for c in col if c.value is not None),
                default=10,
            )
            ws.column_dimensions[col[0].column_letter].width = min(max_len + 2, 55)


def save_rapid_exports(
    listings: list,          # list[MapsListing] — imported lazily to avoid circular
    query: str,
) -> dict[str, Path]:
    """
    Export Rapid Leads (MapsListing objects) to RAPID_LEADS/csv|xlsx|latest.

    Returns dict of format → Path for every file written.
    Column order is optimised for quick outreach workflows:
    phone and address are placed immediately after name.
    """
    import time as _time
    from dataclasses import asdict

    _ensure_dirs()

    if not listings:
        print("⚠️  No rapid leads to save.")
        return {}

    records = []
    extracted_at = _time.strftime("%Y-%m-%dT%H:%M:%S")
    for listing in listings:
        d = asdict(listing) if hasattr(listing, "__dataclass_fields__") else vars(listing)
        records.append({
            "name":          d.get("name", ""),
            "phone":         d.get("phone", ""),
            "address":       d.get("address", ""),
            "category":      d.get("category", ""),
            "rating":        d.get("rating", ""),
            "reviews":       d.get("reviews", ""),
            "website":       d.get("website", ""),
            "maps_url":      d.get("maps_url", ""),
            "latitude":      d.get("latitude", ""),
            "longitude":     d.get("longitude", ""),
            "extracted_at":  extracted_at,
        })

    df = pd.DataFrame(records)

    safe = _safe_name(query)
    ts   = _ts()
    stem = f"rapid_{safe}_{ts}"

    saved = save_exports(df, "RAPID_LEADS", stem)

    print(f"\n{'═'*64}")
    print(f"  LEADTRAWL EXPORT  —  {len(listings)} leads")
    print(f"{'═'*64}")
    if saved.get("csv_latest"):
        print(f"  Latest CSV  → {saved['csv_latest']}")
    if saved.get("xlsx_latest"):
        print(f"  Latest XLSX → {saved['xlsx_latest']}")
    print(f"{'─'*64}\n")

    return saved
