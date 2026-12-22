import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from backend.core.progress import derive_progress

HEADER = "RAPID LEADS\n\n🗺️  Maps → https://www.google.com/maps/search/cafes%20in%20Goa\n"
SCROLL = "\n📜 Scrolling results panel...\n  → 9 listings loaded...\n"
FOUND = "  ✅ Reached end of list\n\n🔗 9 unique listing URLs found\n"
HUNT_1 = "\n  [1/9] https://www.google.com/maps/place/A/data=!4m7...\n    ✅ A\n  [1/9]\n"
HUNT_2 = "\n  [2/9] https://www.google.com/maps/place/B/data=!4m7...\n"
DONE = "\n  [9/9]\n\n📋 9 leads extracted in 40s\n"


def _job(tmp_path, log, mode="rapid", status="running"):
    p = tmp_path / "job.log"
    p.write_text(log, encoding="utf-8")
    return {"mode": mode, "status": status, "log_path": str(p)}


def test_non_staged_modes_and_finished_jobs_have_no_progress(tmp_path):
    assert derive_progress(_job(tmp_path, HEADER, mode="search")) is None
    assert derive_progress(_job(tmp_path, HEADER, status="completed")) is None


def test_pending_is_queued():
    p = derive_progress({"mode": "rapid", "status": "pending"})
    assert p["stage"] == "queued"


def test_running_without_log_is_looking(tmp_path):
    p = derive_progress({"mode": "rapid", "status": "running", "log_path": str(tmp_path / "nope.log")})
    assert p["stage"] == "looking"


def test_stage_progression(tmp_path):
    stages = []
    log = ""
    for chunk in (HEADER, SCROLL, FOUND, HUNT_1, HUNT_2, DONE):
        log += chunk
        stages.append(derive_progress(_job(tmp_path, log)))
    assert [s["stage"] for s in stages] == [
        "searching", "searching", "found", "hunting", "hunting", "wrapping_up",
    ]
    assert "9 listings spotted" in stages[1]["message"]
    assert stages[2]["found"] == 9 and "Found 9 leads" in stages[2]["message"]
    assert stages[3]["collected"] == 1 and "1 of 9" in stages[3]["message"]
    pcts = [s["percent"] for s in stages]
    assert pcts == sorted(pcts) and pcts[-1] < 100


def test_found_count_not_requested_count_drives_progress(tmp_path):
    # User asked for 100 but Maps only returned 9: percent must reach wrap-up at 9/9.
    p = derive_progress(_job(tmp_path, HEADER + SCROLL + FOUND + HUNT_1.replace("1/9", "9/9") + "  [9/9]\n"))
    assert p["stage"] == "wrapping_up"


def test_singular_noun(tmp_path):
    log = HEADER + "\n🔗 1 unique listing URLs found\n"
    assert "Found 1 lead " in derive_progress(_job(tmp_path, log))["message"] + " "


from backend.core.progress import NO_RESULTS_MESSAGE, classify_empty_run


def test_empty_run_with_no_results_is_not_a_failure(tmp_path):
    p = tmp_path / "job.log"
    p.write_text("RAPID\n🗺️  Maps → https://www.google.com/maps/search/x\n  ⚠️  No listings found for this query.\n", encoding="utf-8")
    r = classify_empty_run(p)
    assert r.failed is False and r.message == NO_RESULTS_MESSAGE


def test_empty_run_with_scrape_error_is_a_failure(tmp_path):
    p = tmp_path / "job.log"
    p.write_text("  ❌ Maps scrape failed: Timeout 30000ms exceeded\n", encoding="utf-8")
    assert classify_empty_run(p).failed is True


def test_missing_log_is_treated_as_no_results(tmp_path):
    assert classify_empty_run(tmp_path / "nope.log").failed is False


from backend.core.progress import count_skipped


def test_skipped_counts_listing_and_phone_matches():
    text = "\n⏭️  4 already-extracted listings skipped\n    ⏭️  Skipped — phone already extracted earlier (X)\n"
    assert count_skipped(text) == 5 and count_skipped("nothing") == 0


def test_progress_mentions_skipped_leads(tmp_path):
    log = HEADER + SCROLL + "\n⏭️  4 already-extracted listings skipped\n\n🔗 5 unique listing URLs found\n"
    p = derive_progress(_job(tmp_path, log))
    assert p["stage"] == "found" and p["skipped"] == 4
    assert "Found 5 new leads" in p["message"] and "4 already extracted" in p["message"]


def test_empty_run_caused_only_by_skipping_says_so(tmp_path):
    p = tmp_path / "job.log"
    p.write_text("🗺️  Maps → https://www.google.com/maps/search/x\n⏭️  7 already-extracted listings skipped\n", encoding="utf-8")
    r = classify_empty_run(p)
    assert r.failed is False and "7 listings" in r.message and "Skip leads I've already extracted" in r.message
