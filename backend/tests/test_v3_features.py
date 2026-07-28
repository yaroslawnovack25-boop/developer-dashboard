"""Tests for v3 changes: SkyGroup demo projects, worker_categories, GPR module, dashboard, workers_by_category in daily reports, gpr_count/journals_count in project detail."""
import os
import base64
import uuid
import pytest
import requests

BASE_URL = os.environ["EXPO_PUBLIC_BACKEND_URL"].rstrip("/")
API = f"{BASE_URL}/api"

TEST_EMAIL = "test@sk.ru"
TEST_PASSWORD = "test1234"

WORKER_CATEGORIES_EXPECTED = {
    "monolith", "masonry", "finishing", "electrical", "plumbing",
    "roofing", "welding", "general_labor", "engineers", "painting",
}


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


# ---- Meta: worker_categories ----
class TestMetaWorkerCategories:
    def test_meta_has_worker_categories(self, headers):
        r = requests.get(f"{API}/meta/roles", headers=headers, timeout=10)
        assert r.status_code == 200, r.text
        m = r.json()
        assert "worker_categories" in m, "worker_categories missing from /meta/roles"
        cats = set(m["worker_categories"])
        assert len(m["worker_categories"]) == 10, f"expected 10 categories, got {len(m['worker_categories'])}"
        assert cats == WORKER_CATEGORIES_EXPECTED, f"mismatch: {cats ^ WORKER_CATEGORIES_EXPECTED}"


# ---- Seed demo: 3 real projects with correct addresses ----
class TestSeedRealProjects:
    def test_three_real_projects_created(self, headers, seeded):
        names = {p["name"] for p in seeded}
        assert names == {"Птица", "СкайСоулРезорт", "Сантерра"}, f"got: {names}"

    def test_addresses_match_crimea(self, headers, seeded):
        rl = requests.get(f"{API}/projects", headers=headers, timeout=15)
        assert rl.status_code == 200
        by_name = {p["name"]: p for p in rl.json() if p["name"] in {"Птица", "СкайСоулРезорт", "Сантерра"}}
        assert "Саки" in by_name["Птица"]["address"] and "Морская" in by_name["Птица"]["address"]
        assert "Коктебель" in by_name["СкайСоулРезорт"]["address"] and "Арматлукская" in by_name["СкайСоулРезорт"]["address"]
        assert "Судак" in by_name["Сантерра"]["address"] and ("Весёл" in by_name["Сантерра"]["address"] or "Веселов" in by_name["Сантерра"]["address"])

    def test_seed_idempotent(self, headers):
        r = requests.post(f"{API}/seed/demo", headers=headers, timeout=30)
        assert r.status_code == 200
        projects = r.json()["projects"]
        assert len(projects) == 3
        assert all(p.get("already") is True for p in projects), projects


# ---- Project detail includes gpr_count and journals_count ----
class TestProjectDetailCounters:
    def test_project_detail_has_gpr_and_journals_counts(self, headers, seeded):
        pid = seeded[0]["id"]
        r = requests.get(f"{API}/projects/{pid}", headers=headers, timeout=15)
        assert r.status_code == 200
        d = r.json()
        assert "gpr_count" in d and isinstance(d["gpr_count"], int)
        assert "journals_count" in d and isinstance(d["journals_count"], int)
        assert d["journals_count"] >= 3  # seeded with 3


# ---- GPR endpoints ----
class TestGPR:
    def test_gpr_full_crud(self, headers, seeded):
        pid = seeded[0]["id"]
        b64 = base64.b64encode(b"%PDF-1.4 fake gpr pdf").decode()
        # Create
        r = requests.post(f"{API}/gpr", headers=headers, json={
            "project_id": pid,
            "name": "TEST_GPR_" + uuid.uuid4().hex[:6],
            "file_base64": b64,
            "mime": "application/pdf",
            "description": "TEST description",
        }, timeout=15)
        assert r.status_code == 200, r.text
        created = r.json()
        gid = created["id"]
        # POST response should be light (per code returns limited fields)
        assert "file_base64" not in created, "POST response must not include file_base64"
        assert created["name"].startswith("TEST_GPR_")

        # List — no file_base64
        rl = requests.get(f"{API}/gpr", headers=headers, params={"project_id": pid}, timeout=10)
        assert rl.status_code == 200
        items = rl.json()
        assert any(x["id"] == gid for x in items), "created GPR not in list"
        for x in items:
            assert "file_base64" not in x, f"list must not include file_base64: {list(x.keys())}"

        # GET one — full doc with file_base64
        rg = requests.get(f"{API}/gpr/{gid}", headers=headers, timeout=10)
        assert rg.status_code == 200
        full = rg.json()
        assert full["file_base64"] == b64
        assert full["mime"] == "application/pdf"

        # gpr_count on project increased
        rp = requests.get(f"{API}/projects/{pid}", headers=headers, timeout=10)
        assert rp.json()["gpr_count"] >= 1

        # DELETE
        rd = requests.delete(f"{API}/gpr/{gid}", headers=headers, timeout=10)
        assert rd.status_code == 200
        # verify deleted
        rg2 = requests.get(f"{API}/gpr/{gid}", headers=headers, timeout=10)
        assert rg2.status_code == 404


# ---- Daily reports with workers_by_category ----
class TestDailyReportsWorkers:
    def test_seeded_daily_report_has_workers_by_category(self, headers, seeded):
        pid = seeded[0]["id"]
        r = requests.get(f"{API}/daily-reports", headers=headers, params={"project_id": pid}, timeout=10)
        assert r.status_code == 200
        reports = r.json()
        assert len(reports) >= 1
        latest = reports[0]
        assert "workers_by_category" in latest
        wbc = latest["workers_by_category"]
        assert isinstance(wbc, list)
        assert len(wbc) == 7, f"expected 7 seeded categories, got {len(wbc)}"
        for entry in wbc:
            assert "category" in entry and "count" in entry
            assert entry["category"] in WORKER_CATEGORIES_EXPECTED

    def test_create_daily_report_with_workers_by_category(self, headers, seeded):
        pid = seeded[0]["id"]
        payload = {
            "project_id": pid,
            "people_count": 25,
            "workers_by_category": [
                {"category": "monolith", "count": 10},
                {"category": "electrical", "count": 5},
                {"category": "painting", "count": 10},
            ],
            "equipment": [{"name": "TEST_Кран", "count": 1}],
            "weather": "TEST_weather",
            "notes": "TEST_notes",
        }
        r = requests.post(f"{API}/daily-reports", headers=headers, json=payload, timeout=10)
        assert r.status_code == 200, r.text
        rep = r.json()
        assert rep["people_count"] == 25
        assert len(rep["workers_by_category"]) == 3
        cats = {w["category"] for w in rep["workers_by_category"]}
        assert cats == {"monolith", "electrical", "painting"}
        # cleanup
        requests.delete(f"{API}/daily-reports/{rep['id']}", headers=headers, timeout=5)


# ---- Dashboard aggregate ----
class TestDashboard:
    def test_dashboard_shape(self, headers, seeded):
        r = requests.get(f"{API}/dashboard", headers=headers, timeout=20)
        assert r.status_code == 200, r.text
        d = r.json()
        required = [
            "projects_count", "total_defects", "by_status", "by_priority", "overdue",
            "planned_total", "completed_total", "disputes_open",
            "materials_expected", "materials_delivered",
            "gpr_total", "journals_total",
            "people_today", "equipment_today", "projects",
        ]
        for k in required:
            assert k in d, f"missing key {k}"
        # types
        assert isinstance(d["by_status"], dict) and {"open", "in_progress", "review", "closed"}.issubset(d["by_status"].keys())
        assert isinstance(d["by_priority"], dict) and {"low", "medium", "high", "critical"}.issubset(d["by_priority"].keys())
        assert isinstance(d["projects"], list)
        assert d["projects_count"] >= 3
        # Per-project rows shape
        assert d["projects"], "projects[] empty"
        proj = d["projects"][0]
        for k in ("id", "name", "address", "defects", "open_defects", "overdue", "planned"):
            assert k in proj, f"per-project missing {k}"

    def test_dashboard_people_today_sums_seeded(self, headers, seeded):
        r = requests.get(f"{API}/dashboard", headers=headers, timeout=20)
        assert r.status_code == 200
        d = r.json()
        # Each seeded project's daily report has people_count=47 → 3*47=141 minimum
        assert d["people_today"] >= 141, f"people_today={d['people_today']}"
        # 4 equipment per project * 3 = 12+ (2+1+1+1=5 each = 15)
        assert d["equipment_today"] >= 15, f"equipment_today={d['equipment_today']}"
