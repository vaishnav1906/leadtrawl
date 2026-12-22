import sys
import zipfile
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from backend.core import storage


def _make_job(tmp_path, monkeypatch, rows=3, files=("latest_rapid_leads.csv", "latest_rapid_leads.xlsx")):
    monkeypatch.setattr(storage, "OUTPUTS_DIR", tmp_path)
    latest = tmp_path / "job1" / "RAPID_LEADS" / "latest"
    latest.mkdir(parents=True)
    for name in files:
        if name.endswith(".csv"):
            body = "name,phone\n" + "".join(f"Cafe {i},+91 98{i:08d}\n" for i in range(rows))
            (latest / name).write_text(body, encoding="utf-8-sig")
        else:
            (latest / name).write_bytes(b"PK-not-a-real-xlsx")
    return "job1"


def test_has_output_and_row_count(tmp_path, monkeypatch):
    job = _make_job(tmp_path, monkeypatch, rows=4)
    assert storage.has_output(job) is True
    assert storage.count_output_rows(job) == 4


def test_count_ignores_newlines_inside_quoted_fields(tmp_path, monkeypatch):
    monkeypatch.setattr(storage, "OUTPUTS_DIR", tmp_path)
    latest = tmp_path / "j" / "RAPID_LEADS" / "latest"
    latest.mkdir(parents=True)
    (latest / "latest_rapid_leads.csv").write_text('name,address\n"Cafe A","Line 1\nLine 2"\n"Cafe B","x"\n', encoding="utf-8")
    assert storage.count_output_rows("j") == 2


def test_no_output_when_job_dir_missing(tmp_path, monkeypatch):
    monkeypatch.setattr(storage, "OUTPUTS_DIR", tmp_path)
    assert storage.has_output("nope") is False
    assert storage.count_output_rows("nope") == 0
    assert storage.create_zip("nope") is None


def test_zip_contains_csv_and_xlsx_at_top_level(tmp_path, monkeypatch):
    job = _make_job(tmp_path, monkeypatch)
    zp = storage.create_zip(job)
    assert zp and zp.exists()
    with zipfile.ZipFile(zp) as zf:
        assert sorted(zf.namelist()) == ["latest_rapid_leads.csv", "latest_rapid_leads.xlsx"]


def test_cleanup_removes_job_folder(tmp_path, monkeypatch):
    job = _make_job(tmp_path, monkeypatch)
    storage.cleanup_job_files(job)
    assert not (tmp_path / job).exists()
