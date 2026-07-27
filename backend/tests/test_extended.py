"""Extended backend tests for СтройКонтроль v2 (journals, planned/completed, disputes, materials, daily reports, seed, comments, attachments, floor plans, sanction)."""
import os
import io
import base64
import uuid
import pytest
import requests
from PIL import Image

BASE_URL = os.environ["EXPO_PUBLIC_BACKEND_URL"].rstrip("/")
API = f"{BASE_URL}/api"

TEST_EMAIL = "test@sk.ru"
TEST_PASSWORD = "test1234"


def _small_jpeg_b64() -> str:
    img = Image.new("RGB", (60, 60), (120, 120, 200))
    buf = io.BytesIO()
    img.save(buf, format="JPEG", quality=70)
    return "data:image/jpeg;base64," + base64.b64encode(buf.getvalue()).decode()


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
def project_id(headers):
    r = requests.post(f"{API}/projects", headers=headers, json={
        "name": "TEST_v2_" + uuid.uuid4().hex[:6], "address": "TEST addr"
    }, timeout=15)
    assert r.status_code == 200, r.text
    pid = r.json()["id"]
    yield pid
    requests.delete(f"{API}/projects/{pid}", headers=headers, timeout=15)


@pytest.fixture(scope="module")
def defect_id(headers, project_id):
    r = requests.post(f"{API}/defects", headers=headers, json={
        "project_id": project_id, "title": "TEST_defect_v2",
        "description": "desc", "priority": "high",
        "deadline": "2030-01-01T00:00:00Z",
    }, timeout=15)
    assert r.status_code == 200
    return r.json()["id"]


# ---- Seed demo idempotency ----
class TestSeedDemo:
    def test_seed_creates_or_returns_existing(self, headers):
        r1 = requests.post(f"{API}/seed/demo", headers=headers, timeout=60)
        assert r1.status_code == 200, r1.text
        projects1 = r1.json()["projects"]
        names = {p["name"] for p in projects1}
        assert {"Птица", "СкайСоулРезорт", "Сантерра"}.issubset(names)

        # Second call must be idempotent — all already=True
        r2 = requests.post(f"{API}/seed/demo", headers=headers, timeout=30)
        assert r2.status_code == 200
        projects2 = r2.json()["projects"]
        assert len(projects2) == 3
        assert all(p.get("already") is True for p in projects2), projects2

    def test_seed_projects_have_related_data(self, headers):
        # Verify one of the demo projects has all seeded data
        rl = requests.get(f"{API}/projects", headers=headers, timeout=15)
        assert rl.status_code == 200
        demo = next((p for p in rl.json() if p["name"] == "Птица"), None)
        assert demo is not None
        pid = demo["id"]
        # GET project → counters
        rp = requests.get(f"{API}/projects/{pid}", headers=headers, timeout=15)
        assert rp.status_code == 200
        proj = rp.json()
        for k in ("planned_count", "completed_count", "disputes_count", "materials_count", "overdue_count"):
            assert k in proj, f"missing counter {k}"
        assert proj["planned_count"] >= 5
        assert proj["completed_count"] >= 2
        assert proj["disputes_count"] >= 1
        assert proj["materials_count"] >= 3

        # Journals: 3 types
        rj = requests.get(f"{API}/journals", headers=headers, params={"project_id": pid}, timeout=15)
        assert rj.status_code == 200 and len(rj.json()) >= 3
        # Daily reports
        rd = requests.get(f"{API}/daily-reports", headers=headers, params={"project_id": pid}, timeout=15)
        assert rd.status_code == 200 and len(rd.json()) >= 1
        assert rd.json()[0]["people_count"] > 0
        assert len(rd.json()[0]["equipment"]) >= 1


# ---- Defect comments ----
class TestComments:
    def test_add_comment_and_read_back(self, headers, defect_id):
        r = requests.post(f"{API}/defects/{defect_id}/comments", headers=headers,
                          json={"text": "TEST_comment_text"}, timeout=10)
        assert r.status_code == 200, r.text
        c = r.json()
        assert c["text"] == "TEST_comment_text"
        assert c["author_name"]

        rg = requests.get(f"{API}/defects/{defect_id}", headers=headers, timeout=10)
        assert rg.status_code == 200
        comments = rg.json()["comments"]
        assert any(x["id"] == c["id"] and x["text"] == "TEST_comment_text" for x in comments)

    def test_comment_on_missing_defect(self, headers):
        r = requests.post(f"{API}/defects/nonexistent-id/comments", headers=headers,
                          json={"text": "x"}, timeout=10)
        assert r.status_code == 404


# ---- Defect sanction & history ----
class TestSanction:
    def test_patch_sanction_appends_history(self, headers, defect_id):
        r = requests.patch(f"{API}/defects/{defect_id}", headers=headers,
                           json={"sanction": "TEST_штраф 10 000 руб."}, timeout=10)
        assert r.status_code == 200
        d = r.json()
        assert d["sanction"] == "TEST_штраф 10 000 руб."
        actions = [h.get("action") for h in d["history"]]
        assert "sanction_updated" in actions


# ---- Defect attachments ----
class TestAttachments:
    def test_add_and_delete_attachment(self, headers, defect_id):
        b64 = base64.b64encode(b"%PDF-1.4 fake pdf bytes").decode()
        r = requests.post(f"{API}/defects/{defect_id}/attachments", headers=headers,
                          json={"name": "TEST_file.pdf", "mime": "application/pdf", "base64": b64}, timeout=10)
        assert r.status_code == 200, r.text
        att = r.json()
        assert att["name"] == "TEST_file.pdf"
        aid = att["id"]

        # GET defect → attachments contains it
        rg = requests.get(f"{API}/defects/{defect_id}", headers=headers, timeout=10)
        assert any(a["id"] == aid for a in rg.json().get("attachments", []))

        # LIST defects excludes attachments (heavy)
        rl = requests.get(f"{API}/defects", headers=headers, timeout=10)
        for x in rl.json():
            assert "attachments" not in x

        # DELETE attachment
        rd = requests.delete(f"{API}/defects/{defect_id}/attachments/{aid}", headers=headers, timeout=10)
        assert rd.status_code == 200
        rg2 = requests.get(f"{API}/defects/{defect_id}", headers=headers, timeout=10)
        assert not any(a["id"] == aid for a in rg2.json().get("attachments", []))


# ---- Floor plans + markers ----
class TestFloorPlans:
    def test_add_plan_add_marker_delete(self, headers, project_id):
        r = requests.post(f"{API}/projects/{project_id}/floor-plans", headers=headers,
                          json={"name": "TEST_Plan 1", "image_base64": _small_jpeg_b64()}, timeout=15)
        assert r.status_code == 200, r.text
        fp = r.json()
        assert fp["name"] == "TEST_Plan 1"
        assert fp["markers"] == []
        fpid = fp["id"]

        # add marker
        rm = requests.post(f"{API}/projects/{project_id}/floor-plans/{fpid}/markers",
                           headers=headers, json={"x": 0.25, "y": 0.75, "note": "TEST_marker"}, timeout=10)
        assert rm.status_code == 200
        marker = rm.json()
        assert 0 <= marker["x"] <= 1 and 0 <= marker["y"] <= 1

        # verify persistence via GET project
        rp = requests.get(f"{API}/projects/{project_id}", headers=headers, timeout=10)
        plans = rp.json()["floor_plans"]
        p = next(x for x in plans if x["id"] == fpid)
        assert any(m["id"] == marker["id"] for m in p["markers"])

        # delete marker
        rd = requests.delete(f"{API}/projects/{project_id}/floor-plans/{fpid}/markers/{marker['id']}",
                             headers=headers, timeout=10)
        assert rd.status_code == 200
        rp2 = requests.get(f"{API}/projects/{project_id}", headers=headers, timeout=10)
        p2 = next(x for x in rp2.json()["floor_plans"] if x["id"] == fpid)
        assert not any(m["id"] == marker["id"] for m in p2["markers"])

        # delete floor plan
        requests.delete(f"{API}/projects/{project_id}/floor-plans/{fpid}", headers=headers, timeout=10)


# ---- Journals ----
class TestJournals:
    def test_create_and_filter_by_type(self, headers, project_id):
        created_ids = []
        for jt in ["general", "author_supervision", "construction_control"]:
            r = requests.post(f"{API}/journals", headers=headers, json={
                "project_id": project_id, "journal_type": jt,
                "title": f"TEST_{jt}", "body": "TEST body"
            }, timeout=10)
            assert r.status_code == 200, r.text
            assert r.json()["journal_type"] == jt
            created_ids.append(r.json()["id"])

        # filter by type
        for jt in ["general", "author_supervision", "construction_control"]:
            rl = requests.get(f"{API}/journals", headers=headers,
                              params={"project_id": project_id, "journal_type": jt}, timeout=10)
            assert rl.status_code == 200
            items = rl.json()
            assert all(x["journal_type"] == jt for x in items)
            assert any(x["title"] == f"TEST_{jt}" for x in items)

        # cleanup
        for jid in created_ids:
            requests.delete(f"{API}/journals/{jid}", headers=headers, timeout=5)

    def test_invalid_journal_type(self, headers, project_id):
        r = requests.post(f"{API}/journals", headers=headers, json={
            "project_id": project_id, "journal_type": "bogus", "title": "x", "body": "y"
        }, timeout=10)
        assert r.status_code == 400


# ---- Planned works ----
class TestPlannedWorks:
    def test_create_all_periods_and_patch(self, headers, project_id):
        ids = []
        for period in ["week", "month", "year"]:
            r = requests.post(f"{API}/planned-works", headers=headers, json={
                "project_id": project_id, "title": f"TEST_plan_{period}",
                "period": period, "start_date": "2030-01-01T00:00:00Z",
                "end_date": "2030-01-08T00:00:00Z"
            }, timeout=10)
            assert r.status_code == 200, r.text
            j = r.json()
            assert j["status"] == "planned" and j["period"] == period
            ids.append(j["id"])

        # PATCH status
        r = requests.patch(f"{API}/planned-works/{ids[0]}", headers=headers,
                           json={"status": "in_progress"}, timeout=10)
        assert r.status_code == 200
        assert r.json()["status"] == "in_progress"

        # LIST filter by period
        rl = requests.get(f"{API}/planned-works", headers=headers,
                          params={"project_id": project_id, "period": "year"}, timeout=10)
        assert rl.status_code == 200
        assert all(x["period"] == "year" for x in rl.json())

        for pid in ids:
            requests.delete(f"{API}/planned-works/{pid}", headers=headers, timeout=5)

    def test_invalid_period(self, headers, project_id):
        r = requests.post(f"{API}/planned-works", headers=headers, json={
            "project_id": project_id, "title": "x", "period": "bogus",
            "start_date": "2030-01-01", "end_date": "2030-01-02"
        }, timeout=10)
        assert r.status_code == 400


# ---- Completed works ----
class TestCompletedWorks:
    def test_crud(self, headers, project_id):
        r = requests.post(f"{API}/completed-works", headers=headers, json={
            "project_id": project_id, "title": "TEST_completed", "volume": "5 м³"
        }, timeout=10)
        assert r.status_code == 200
        cwid = r.json()["id"]
        assert r.json()["date"]

        rl = requests.get(f"{API}/completed-works", headers=headers,
                          params={"project_id": project_id}, timeout=10)
        assert any(x["id"] == cwid for x in rl.json())

        rd = requests.delete(f"{API}/completed-works/{cwid}", headers=headers, timeout=10)
        assert rd.status_code == 200


# ---- Disputes ----
class TestDisputes:
    def test_create_and_resolve(self, headers, project_id):
        r = requests.post(f"{API}/disputes", headers=headers, json={
            "project_id": project_id, "title": "TEST_dispute",
            "description": "Некое разногласие"
        }, timeout=10)
        assert r.status_code == 200
        d = r.json()
        assert d["status"] == "open"
        did = d["id"]

        # PATCH resolution
        rp = requests.patch(f"{API}/disputes/{did}", headers=headers,
                            json={"status": "resolved", "resolution": "TEST_resolved"}, timeout=10)
        assert rp.status_code == 200
        assert rp.json()["status"] == "resolved"
        assert rp.json()["resolution"] == "TEST_resolved"

        # invalid status
        rb = requests.patch(f"{API}/disputes/{did}", headers=headers,
                            json={"status": "bogus"}, timeout=10)
        assert rb.status_code == 400

        requests.delete(f"{API}/disputes/{did}", headers=headers, timeout=5)


# ---- Materials ----
class TestMaterials:
    def test_create_and_status_change(self, headers, project_id):
        r = requests.post(f"{API}/materials", headers=headers, json={
            "project_id": project_id, "name": "TEST_material",
            "quantity": 10.0, "unit": "т"
        }, timeout=10)
        assert r.status_code == 200
        m = r.json()
        assert m["status"] == "expected"
        mid = m["id"]

        rp = requests.patch(f"{API}/materials/{mid}", headers=headers,
                            json={"status": "delivered"}, timeout=10)
        assert rp.status_code == 200
        assert rp.json()["status"] == "delivered"

        rb = requests.patch(f"{API}/materials/{mid}", headers=headers,
                            json={"status": "bogus"}, timeout=10)
        assert rb.status_code == 400

        requests.delete(f"{API}/materials/{mid}", headers=headers, timeout=5)


# ---- Daily reports ----
class TestDailyReports:
    def test_create_and_list(self, headers, project_id):
        r = requests.post(f"{API}/daily-reports", headers=headers, json={
            "project_id": project_id,
            "people_count": 15,
            "equipment": [{"name": "Кран", "count": 2}, {"name": "Экскаватор", "count": 1}],
            "weather": "Ясно"
        }, timeout=10)
        assert r.status_code == 200
        rep = r.json()
        assert rep["people_count"] == 15
        assert len(rep["equipment"]) == 2
        rid = rep["id"]

        rl = requests.get(f"{API}/daily-reports", headers=headers,
                          params={"project_id": project_id}, timeout=10)
        assert any(x["id"] == rid for x in rl.json())

        requests.delete(f"{API}/daily-reports/{rid}", headers=headers, timeout=5)


# ---- Meta ----
class TestMeta:
    def test_meta_lists(self, headers):
        r = requests.get(f"{API}/meta/roles", headers=headers, timeout=10)
        assert r.status_code == 200
        m = r.json()
        assert "journal_types" in m and len(m["journal_types"]) == 3
        assert "plan_periods" in m and set(m["plan_periods"]) == {"week", "month", "year"}
        assert "dispute_statuses" in m and "material_statuses" in m
