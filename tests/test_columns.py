import sys
from pathlib import Path

import pytest

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from app.exporters.rapid_columns import RAPID_COLUMN_KEYS, parse_env_columns, resolve_columns


def test_all_mode_means_standard_columns():
    assert resolve_columns("all", None) is None
    assert resolve_columns("all", ["phone"]) is None


def test_include_keeps_canonical_order():
    # requested out of order -> exported in the standard order
    assert resolve_columns("include", ["phone", "name"]) == ["name", "phone"]


def test_exclude_gps_columns():
    result = resolve_columns("exclude", ["latitude", "longitude"])
    assert "latitude" not in result and "longitude" not in result
    assert result == [k for k in RAPID_COLUMN_KEYS if k not in ("latitude", "longitude")]


def test_selecting_everything_is_not_custom():
    # include-all and exclude-nothing are the standard set => nothing is customised
    assert resolve_columns("include", RAPID_COLUMN_KEYS) is None
    assert resolve_columns("exclude", []) is None


def test_unknown_column_is_rejected():
    with pytest.raises(ValueError, match="Custom columns are not supported"):
        resolve_columns("include", ["phone", "my_custom_col"])


def test_cannot_end_up_with_no_columns():
    with pytest.raises(ValueError):
        resolve_columns("include", [])
    with pytest.raises(ValueError):
        resolve_columns("exclude", RAPID_COLUMN_KEYS)


def test_unknown_mode_rejected():
    with pytest.raises(ValueError):
        resolve_columns("rename", ["phone"])


def test_parse_env_columns():
    assert parse_env_columns(None) is None
    assert parse_env_columns("") is None
    assert parse_env_columns('["phone", "name"]') == ["phone", "name"]
    assert parse_env_columns('["Full, Name", "x"]') == ["Full, Name", "x"]   # commas are safe in JSON
    assert parse_env_columns("not json") is None and parse_env_columns("{}") is None


# ── renaming ────────────────────────────────────────────────────────────────

from app.exporters.rapid_columns import parse_env_renames, validate_renames


def test_rename_basic_and_drops_noops():
    out = validate_renames({"phone": "Mobile", "name": "name", "address": "  "})
    assert out == {"phone": "Mobile"}


def test_rename_only_applies_to_exported_columns():
    # latitude isn't exported, so its rename is dropped silently
    out = validate_renames({"phone": "Mobile", "latitude": "Lat"}, ["name", "phone"])
    assert out == {"phone": "Mobile"}


def test_rename_unknown_column_rejected():
    with pytest.raises(ValueError, match="Unknown column"):
        validate_renames({"not_a_column": "X"})


def test_rename_duplicates_rejected_case_insensitive():
    with pytest.raises(ValueError, match="unique"):
        validate_renames({"phone": "Contact", "address": "contact"})
    with pytest.raises(ValueError, match="unique"):
        validate_renames({"phone": "rating"})   # collides with the existing 'rating' header


def test_rename_blocks_formula_injection_and_bad_values():
    for bad in ("=SUM(A1)", "+1", "-1", "@cmd"):
        with pytest.raises(ValueError, match="can't start"):
            validate_renames({"phone": bad})
    with pytest.raises(ValueError, match="line breaks"):
        validate_renames({"phone": "a\nb"})
    with pytest.raises(ValueError, match="too long"):
        validate_renames({"phone": "x" * 61})


def test_rename_allows_unicode():
    assert validate_renames({"phone": "फोन नंबर"}) == {"phone": "फोन नंबर"}


def test_parse_env_renames():
    assert parse_env_renames(None) == {}
    assert parse_env_renames("not json") == {}
    assert parse_env_renames('{"phone": "Mobile", "address": ""}') == {"phone": "Mobile"}


# ── shared selection step used by every exporter ────────────────────────────

import json as _json

from app.exporters.rapid_columns import apply_env_selection


def test_apply_env_selection_is_a_noop_without_a_choice(monkeypatch):
    monkeypatch.delenv("LEADTRAWL_EXPORT_COLUMNS", raising=False)
    monkeypatch.delenv("LEADTRAWL_EXPORT_RENAMES", raising=False)
    assert apply_env_selection(["a", "b"]) == (["a", "b"], {})


def test_apply_env_selection_filters_and_renames(monkeypatch):
    monkeypatch.setenv("LEADTRAWL_EXPORT_COLUMNS", _json.dumps(["name", "phone", "Full, Name"]))
    monkeypatch.setenv("LEADTRAWL_EXPORT_RENAMES", _json.dumps({"phone": "Mobile", "gone": "x"}))
    kept, renames = apply_env_selection(["name", "phone", "address", "Full, Name"])
    assert kept == ["name", "phone", "Full, Name"]          # df order preserved, address dropped
    assert renames == {"phone": "Mobile"}                      # rename for an absent column ignored


def test_file_with_none_of_the_chosen_columns_is_left_alone(monkeypatch):
    # e.g. the Rejected file has fewer columns than the Verified one
    monkeypatch.setenv("LEADTRAWL_EXPORT_COLUMNS", _json.dumps(["maps_phone"]))
    assert apply_env_selection(["match_status", "rejection_reason"])[0] == ["match_status", "rejection_reason"]


def test_resolve_and_rename_work_against_a_custom_catalog():
    catalog = ["Full Name", "Venue", "match_status"]
    assert resolve_columns("exclude", ["Venue"], catalog) == ["Full Name", "match_status"]
    assert resolve_columns("exclude", [], catalog) is None
    with pytest.raises(ValueError, match="Unknown"):
        resolve_columns("include", ["phone"], catalog)          # a rapid column isn't in this catalog
    assert validate_renames({"Venue": "Place"}, ["Venue"], catalog) == {"Venue": "Place"}
