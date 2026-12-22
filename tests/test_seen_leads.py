import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from app.utils import seen_leads as sl

URL = ("https://www.google.com/maps/place/Blue+Tokai+Coffee+Bandra/data=!4m7!3m6!1s0x3be7c9638e428cf3:"
       "0x1d47b534ab3c85b4!8m2!3d19.06!4d72.82!16s%2Fg%2F11fjqk1mpz!19sChIJ84xCjmPJ5zsRtIU8qzS1Rx0?authuser=0")


def test_place_key_is_stable_across_url_variants():
    a = sl.place_key(URL)
    b = sl.place_key(URL.replace("authuser=0", "hl=en&rclk=1"))
    assert a == b == "place:0x3be7c9638e428cf3:0x1d47b534ab3c85b4"
    assert sl.place_key("https://example.com") == "" and sl.place_key(None) == ""


def test_place_key_falls_back_to_chij_id():
    assert sl.place_key("https://x/place/A/data=!19sChIJabc-_9") == "place:ChIJabc-_9"


def test_phone_key_normalises_indian_formats():
    assert {sl.phone_key(p) for p in ("098209 77772", "+91 98209 77772", "9820977772", "91-98209-77772")} == {"phone:9820977772"}
    assert sl.phone_key("12345") == "" and sl.phone_key("") == "" and sl.phone_key(None) == ""


def test_record_load_count_clear(tmp_path):
    db = tmp_path / "seen.db"
    assert sl.load_keys(db) == set() and sl.load_keys("") == set()
    assert sl.record(db, sl.keys_for(URL, "098209 77772"), "job1") == 2
    assert sl.record(db, sl.keys_for(URL, "098209 77772"), "job2") == 0     # already known
    assert sl.load_keys(db) == {"place:0x3be7c9638e428cf3:0x1d47b534ab3c85b4", "phone:9820977772"}
    assert sl.count_leads(db) == 1
    assert sl.clear(db) == 1 and sl.load_keys(db) == set()
