"""v4 backend tests:
- Only 3 real projects (Птица, СкайСоулРезорт, Сантерра), no TEST_*
- meta.plan_periods has 'day' first
- planned-works accepts period=day
- disputes/materials/journals/daily/completed accept new media/attachments fields
- seed/demo idempotent
"""
import os
import uuid
import pytest
import requests

BASE_URL = os.environ["EXPO_PUBLIC_BACKEND_URL"].rstrip("/")
API = f"{BASE_URL}/api"

TEST_EMAIL = "test@sk.ru"
TEST_PASSWORD = "test1234"


@pytest.fixture(scope="module")
def headers():
    r = requests.post(f"{API}/auth/login", json={"email": TEST_EMAIL, "password": TEST_PASSWORD}, timeout=20)
    if r.status_code != 200:
        r = requests.post(f"{API}/auth/register", json={
            "email": TEST_EMAIL, "password": TEST_PASSWORD,
            "full_name": "Тест Тестов", "role": "construction_control", "company": "ООО Тест"
        }, timeout=20)
    assert r.status_code == 200, r.text
    return {"Authorization": f"Bearer {r.json()['token']}"}


@pytest.fixture(scope="module")
def seeded(headers):
    r = requests.post(f"{API}/seed/demo", headers=headers, timeout=60)
    assert r.status_code == 200, r.text
    return r.json()["projects"]


@pytest.fixture(scope="module")
def project_id(headers, seeded):
    rl = requests.get(f"{API}/projects", headers=headers, timeout=15).json()
    for p in rl:
        if p["name"] == "Птица":
            return p["id"]
    return seeded[0]["id"]


# ---- Only 3 real projects ----
class TestProjectsListOnlyReal:
    def test_only_three_real_projects(self, headers, seeded):
        r = requests.get(f"{API}/projects", headers=headers, timeout=15)
        assert r.status_code == 200
        projects = r.json()
        names = [p["name"] for p in projects]
        # No TEST_* leftovers
        test_prefixed = [n for n in names if n.startswith("TEST_")]
        assert not test_prefixed, f"Found TEST_ projects leftover: {test_prefixed}"
        # Exactly the 3 real ones present (list may have exactly 3)
        real = {"Птица", "СкайСоулРезорт", "Сантерра"}
        assert real.issubset(set(names)), f"Missing real projects: {real - set(names)}"
        # The list should be *only* the 3 real ones per spec
        assert len(projects) == 3, f"Expected 3 projects, got {len(projects)}: {names}"

    def test_no_project_941ba0_leftover(self, headers):
        r = requests.get(f"{API}/projects", headers=headers, timeout=15).json()
        for p in r:
            assert "941ba0" not in p["name"], f"TEST_Project_941ba0 leftover: {p}"


# ---- meta.plan_periods includes 'day' first ----
class TestMetaPlanPeriods:
    def test_day_first(self, headers):
        r = requests.get(f"{API}/meta/roles", headers=headers, timeout=10)
        assert r.status_code == 200
        m = r.json()
        assert "plan_periods" in m
        pp = m["plan_periods"]
        assert pp[0] == "day", f"plan_periods first item should be 'day', got: {pp}"
        assert set(pp) >= {"day", "week", "month", "year"}


# ---- Planned works accepts period=day ----
class TestPlannedDay:
    def test_create_day_period(self, headers, project_id):
        payload = {
            "project_id": project_id,
            "title": "TEST_day_" + uuid.uuid4().hex[:6],
            "description": "TEST",
            "period": "day",
            "start_date": "2026-01-15T00:00:00+00:00",
            "end_date": "2026-01-15T23:59:59+00:00",
        }
        r = requests.post(f"{API}/planned-works", headers=headers, json=payload, timeout=10)
        assert r.status_code == 200, r.text
        pw = r.json()
        assert pw["period"] == "day"
        # cleanup
        requests.delete(f"{API}/planned-works/{pw['id']}", headers=headers, timeout=5)


# ---- Disputes: beneficiary_decision, photos, videos ----
class TestDisputes:
    def test_create_and_update_dispute_media(self, headers, project_id):
        payload = {
            "project_id": project_id,
            "title": "TEST_dispute_" + uuid.uuid4().hex[:6],
            "description": "TEST",
            "parties": "TEST_A vs B",
            "amount": "100",
            "beneficiary_decision": "TEST решение бенефициара",
            "photos": ["data:image/png;base64,AAA"],
            "videos": ["data:video/mp4;base64,BBB"],
        }
        r = requests.post(f"{API}/disputes", headers=headers, json=payload, timeout=10)
        assert r.status_code == 200, r.text
        d = r.json()
        assert d["beneficiary_decision"] == payload["beneficiary_decision"]
        assert d["photos"] == payload["photos"]
        assert d["videos"] == payload["videos"]

        # PATCH — replace media arrays and beneficiary_decision (removal test)
        upd = {"beneficiary_decision": "TEST_updated", "photos": [], "videos": []}
        r2 = requests.patch(f"{API}/disputes/{d['id']}", headers=headers, json=upd, timeout=10)
        assert r2.status_code == 200, r2.text
        d2 = r2.json()
        assert d2["beneficiary_decision"] == "TEST_updated"
        assert d2["photos"] == []
        assert d2["videos"] == []

        # cleanup
        requests.delete(f"{API}/disputes/{d['id']}", headers=headers, timeout=5)


# ---- Materials: responsible_client, attachments ----
class TestMaterials:
    def test_create_and_update_material_attachments(self, headers, project_id):
        payload = {
            "project_id": project_id,
            "name": "TEST_material_" + uuid.uuid4().hex[:6],
            "quantity": 10,
            "unit": "шт",
            "supplier": "TEST_Supplier",
            "responsible_client": "Иванов И.И.",
            "attachments": [
                {"name": "passport.pdf", "mime": "application/pdf", "base64": "AAA"},
                {"name": "photo.jpg", "mime": "image/jpeg", "base64": "BBB"},
            ],
        }
        r = requests.post(f"{API}/materials", headers=headers, json=payload, timeout=10)
        assert r.status_code == 200, r.text
        m = r.json()
        assert m["responsible_client"] == "Иванов И.И."
        assert len(m["attachments"]) == 2

        # PATCH — remove one attachment
        upd = {"attachments": [payload["attachments"][0]]}
        r2 = requests.patch(f"{API}/materials/{m['id']}", headers=headers, json=upd, timeout=10)
        assert r2.status_code == 200
        m2 = r2.json()
        assert len(m2["attachments"]) == 1

        # cleanup
        requests.delete(f"{API}/materials/{m['id']}", headers=headers, timeout=5)


# ---- Journals: photos, videos, scan_photos ----
class TestJournals:
    def test_create_journal_with_media(self, headers, project_id):
        payload = {
            "project_id": project_id,
            "journal_type": "general",
            "title": "TEST_journal_" + uuid.uuid4().hex[:6],
            "body": "TEST body",
            "photos": ["data:image/png;base64,PH"],
            "videos": ["data:video/mp4;base64,VD"],
            "scan_photos": ["data:image/jpeg;base64,SC"],
        }
        r = requests.post(f"{API}/journals", headers=headers, json=payload, timeout=10)
        assert r.status_code == 200, r.text
        j = r.json()
        assert j["photos"] == payload["photos"]
        assert j["videos"] == payload["videos"]
        assert j["scan_photos"] == payload["scan_photos"]

        # GET verify persisted
        rl = requests.get(f"{API}/journals", headers=headers, params={"project_id": project_id}, timeout=10).json()
        found = [x for x in rl if x["id"] == j["id"]]
        assert found and found[0]["scan_photos"] == payload["scan_photos"]

        # cleanup
        requests.delete(f"{API}/journals/{j['id']}", headers=headers, timeout=5)


# ---- Daily reports: photos, videos, crew_photos ----
class TestDailyReportMedia:
    def test_create_daily_report_with_media(self, headers, project_id):
        payload = {
            "project_id": project_id,
            "people_count": 3,
            "workers_by_category": [{"category": "monolith", "count": 3}],
            "equipment": [],
            "weather": "TEST",
            "notes": "TEST",
            "photos": ["data:image/png;base64,P1"],
            "videos": ["data:video/mp4;base64,V1"],
            "crew_photos": ["data:image/png;base64,C1", "data:image/png;base64,C2"],
        }
        r = requests.post(f"{API}/daily-reports", headers=headers, json=payload, timeout=10)
        assert r.status_code == 200, r.text
        rep = r.json()
        assert rep["photos"] == payload["photos"]
        assert rep["videos"] == payload["videos"]
        assert rep["crew_photos"] == payload["crew_photos"]

        # GET verify
        rl = requests.get(f"{API}/daily-reports", headers=headers, params={"project_id": project_id}, timeout=10).json()
        found = [x for x in rl if x["id"] == rep["id"]]
        assert found and found[0]["crew_photos"] == payload["crew_photos"]

        requests.delete(f"{API}/daily-reports/{rep['id']}", headers=headers, timeout=5)


# ---- Completed works: photos + videos ----
class TestCompletedMedia:
    def test_create_completed_with_photos_and_videos(self, headers, project_id):
        payload = {
            "project_id": project_id,
            "title": "TEST_completed_" + uuid.uuid4().hex[:6],
            "description": "TEST",
            "volume": "5 м³",
            "photos": ["data:image/png;base64,CP"],
            "videos": ["data:video/mp4;base64,CV"],
        }
        r = requests.post(f"{API}/completed-works", headers=headers, json=payload, timeout=10)
        assert r.status_code == 200, r.text
        cw = r.json()
        assert cw["photos"] == payload["photos"]
        assert cw["videos"] == payload["videos"]

        rl = requests.get(f"{API}/completed-works", headers=headers, params={"project_id": project_id}, timeout=10).json()
        found = [x for x in rl if x["id"] == cw["id"]]
        assert found and found[0]["videos"] == payload["videos"]

        requests.delete(f"{API}/completed-works/{cw['id']}", headers=headers, timeout=5)


# ---- Seed idempotent ----
class TestSeedIdempotent:
    def test_seed_idempotent(self, headers):
        r = requests.post(f"{API}/seed/demo", headers=headers, timeout=30)
        assert r.status_code == 200
        projects = r.json()["projects"]
        assert len(projects) == 3
        assert all(p.get("already") is True for p in projects), projects
        # Total projects still 3
        pl = requests.get(f"{API}/projects", headers=headers, timeout=15).json()
        assert len(pl) == 3
