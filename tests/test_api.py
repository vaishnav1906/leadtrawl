import sys
from pathlib import Path

import pytest

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from fastapi.testclient import TestClient


@pytest.fixture()
def client(tmp_path, monkeypatch):
    from backend.core import job_manager, storage, seen
    from backend.api import jobs as jobs_api
    from backend import main

    monkeypatch.delenv("LEADTRAWL_ACCESS_KEY", raising=False)
    monkeypatch.setattr(job_manager, "DB_PATH", tmp_path / "jobs.db")
    monkeypatch.setattr(storage, "BASE_DIR", tmp_path)
    monkeypatch.setattr(storage, "OUTPUTS_DIR", tmp_path / "outputs")
    monkeypatch.setattr(seen, "SEEN_DB", tmp_path / "seen_leads.db")

    started = []

    async def fake_run_job(**kwargs):  # never spawn the real pipeline in tests
        started.append(kwargs)

    monkeypatch.setattr(jobs_api, "run_job", fake_run_job)
    with TestClient(main.app) as c:
        c.started = started
        yield c


def _start(client, **extra):
    body = {"search_query": "cafes in Mumbai", "max_leads": 5, **extra}
    return client.post("/api/jobs/start", json=body)


# ── Any query works ───────────────────────────────────────────────────────────

@pytest.mark.parametrize("query", ["cafes in Mumbai", "tourist spots in Goa", "plumbers near Berlin Mitte", "ev charging stations 94103"])
def test_any_search_is_accepted(client, query):
    r = _start(client, search_query=query)
    assert r.status_code == 200
    assert r.json()["search_query"] == query
    assert client.started[-1]["search_query"] == query


def test_empty_query_rejected(client):
    assert _start(client, search_query="").status_code == 422
    assert _start(client, search_query="   ").status_code == 400


def test_no_other_modes_exist(client):
    assert _start(client, mode="corporate").status_code == 422
    assert _start(client, mode="intelligence").status_code == 422


# ── Column choice ─────────────────────────────────────────────────────────────

def test_export_columns_endpoint(client):
    data = client.get("/api/export-columns").json()["columns"]
    keys = [c["key"] for c in data]
    assert keys[0] == "name" and "phone" in keys and "latitude" in keys
    assert "doctor_name" not in keys and "clinic_name" not in keys
    assert all(c["label"] for c in data)


def test_default_job_is_not_custom(client):
    job = _start(client).json()
    assert job["custom_columns"] is False and job["export_columns"] is None
    assert client.started[-1]["export_columns"] is None


def test_exclude_gps_marks_job_custom_and_passes_columns(client):
    r = _start(client, column_mode="exclude", columns=["latitude", "longitude"])
    assert r.status_code == 200
    job = r.json()
    assert job["custom_columns"] is True
    assert "latitude" not in job["export_columns"]
    assert client.started[-1]["export_columns"] == job["export_columns"]
    assert client.get(f"/api/jobs/{job['id']}").json()["custom_columns"] is True


def test_unknown_column_rejected(client):
    assert _start(client, column_mode="include", columns=["name", "shoe_size"]).status_code == 400


def test_rename_only_job_is_custom(client):
    job = _start(client, column_names={"phone": "Mobile"}).json()
    assert job["custom_columns"] is True
    assert job["export_renames"] == {"phone": "Mobile"}


def test_include_and_rename_together(client):
    job = _start(client, column_mode="include", columns=["name", "phone"], column_names={"phone": "Mobile"}).json()
    assert job["export_columns"] == ["name", "phone"]
    assert job["export_renames"] == {"phone": "Mobile"}


def test_bad_renames_rejected(client):
    assert _start(client, column_names={"nope": "X"}).status_code == 400


# ── "Skip already-extracted" memory ───────────────────────────────────────────

def test_seen_leads_endpoints_and_flag(client, tmp_path):
    from app.utils import seen_leads as sl
    from backend.core import seen

    assert client.get("/api/seen-leads").json() == {"count": 0}
    # one lead = one place key (its phone key is stored too, for de-duplication)
    sl.record(seen.SEEN_DB, ["place:0xa:0xb", "phone:9820977772", "place:0xc:0xd"], "j1")
    assert client.get("/api/seen-leads").json() == {"count": 2}

    assert _start(client).status_code == 200
    assert client.started[-1]["skip_seen"] is True
    assert _start(client, skip_seen=False).status_code == 200
    assert client.started[-1]["skip_seen"] is False

    assert client.delete("/api/seen-leads").json() == {"cleared": 2}
    assert client.get("/api/seen-leads").json() == {"count": 0}


# ── Access key ────────────────────────────────────────────────────────────────

def test_open_when_no_key_configured(client):
    assert client.get("/api/jobs").status_code == 200
    assert client.get("/api/auth/status").json() == {"required": False, "valid": True}


def test_key_required_when_configured(client, monkeypatch):
    monkeypatch.setenv("LEADTRAWL_ACCESS_KEY", "s3cret-passphrase")
    assert client.get("/api/jobs").status_code == 401
    assert client.get("/api/jobs", headers={"X-Access-Key": "wrong"}).status_code == 401
    assert client.get("/api/jobs", headers={"X-Access-Key": "s3cret-passphrase"}).status_code == 200
    # plain links (ZIP download) can't send headers, so a query parameter works too
    assert client.get("/api/jobs?key=s3cret-passphrase").status_code == 200
    assert _start(client).status_code == 401


def test_health_and_auth_probe_stay_open(client, monkeypatch):
    monkeypatch.setenv("LEADTRAWL_ACCESS_KEY", "s3cret-passphrase")
    assert client.get("/api/health").status_code == 200
    probe = client.get("/api/auth/status").json()
    assert probe == {"required": True, "valid": False}
    good = client.get("/api/auth/status", headers={"X-Access-Key": "s3cret-passphrase"}).json()
    assert good == {"required": True, "valid": True}


def test_preflight_requests_are_not_blocked(client, monkeypatch):
    monkeypatch.setenv("LEADTRAWL_ACCESS_KEY", "s3cret-passphrase")
    r = client.options(
        "/api/jobs",
        headers={"Origin": "http://localhost:3000", "Access-Control-Request-Method": "GET",
                 "Access-Control-Request-Headers": "x-access-key"},
    )
    assert r.status_code == 200
