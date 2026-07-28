"""Backend tests for СтройКонтроль (Construction Quality Control)."""
import os
import io
import base64
import uuid
import pytest
import requests
from PIL import Image

BASE_URL = os.environ.get("EXPO_PUBLIC_BACKEND_URL", "https://project-transparency-1.preview.emergentagent.com").rstrip("/")
API = f"{BASE_URL}/api"

TEST_EMAIL = "test@sk.ru"
TEST_PASSWORD = "test1234"

ROLES = [
    "construction_control", "author_supervision", "client",
    "general_contractor", "subcontractor", "foreman", "project_manager",
]


def _make_real_jpeg_b64() -> str:
    """Generate a JPEG with real visual content (gradient + shapes)."""
    img = Image.new("RGB", (200, 200))
    px = img.load()
    for y in range(200):
        for x in range(200):
            px[x, y] = ((x * 255) // 200, (y * 255) // 200, ((x + y) * 255) // 400)
    # draw a black rectangle to add edges
    for y in range(80, 130):
        for x in range(80, 160):
            px[x, y] = (10, 10, 10)
    buf = io.BytesIO()
    img.save(buf, format="JPEG", quality=85)
    return "data:image/jpeg;base64," + base64.b64encode(buf.getvalue()).decode()


@pytest.fixture(scope="session")
def token():
    r = requests.post(f"{API}/auth/login", json={"email": TEST_EMAIL, "password": TEST_PASSWORD}, timeout=20)
    if r.status_code != 200:
        # Register if not exists
        rr = requests.post(f"{API}/auth/register", json={
            "email": TEST_EMAIL, "password": TEST_PASSWORD,
            "full_name": "Тест Тестов", "role": "construction_control", "company": "ООО Тест"
        }, timeout=20)
        assert rr.status_code == 200, rr.text
        return rr.json()["token"]
    return r.json()["token"]


@pytest.fixture(scope="session")
def auth_headers(token):
    return {"Authorization": f"Bearer {token}"}


@pytest.fixture(scope="module")
def project_id_fixture(auth_headers):
    """Create a project for tests that need one (xdist-safe)."""
    r = requests.post(f"{API}/projects", headers=auth_headers, json={
        "name": "TEST_Fx_" + uuid.uuid4().hex[:6], "address": "TEST addr"
    }, timeout=15)
    assert r.status_code == 200, r.text
    pid = r.json()["id"]
    yield pid
    requests.delete(f"{API}/projects/{pid}", headers=auth_headers, timeout=15)


# ---- Auth ----
class TestAuth:
    def test_root(self):
        r = requests.get(f"{API}/", timeout=10)
        assert r.status_code == 200

    def test_login(self):
        r = requests.post(f"{API}/auth/login", json={"email": TEST_EMAIL, "password": TEST_PASSWORD}, timeout=20)
        assert r.status_code == 200
        data = r.json()
        assert "token" in data and "user" in data
        assert data["user"]["email"] == TEST_EMAIL
        assert data["user"]["role"] in ROLES

    def test_me(self, auth_headers):
        r = requests.get(f"{API}/auth/me", headers=auth_headers, timeout=10)
        assert r.status_code == 200
        assert r.json()["email"] == TEST_EMAIL

    def test_invalid_token(self):
        r = requests.get(f"{API}/auth/me", headers={"Authorization": "Bearer bad.token.here"}, timeout=10)
        assert r.status_code == 401

    def test_register_all_7_roles(self):
        # Test roles other than construction_control (already used by test user)
        for role in ROLES:
            email = f"TEST_{role}_{uuid.uuid4().hex[:6]}@sk.ru"
            r = requests.post(f"{API}/auth/register", json={
                "email": email, "password": "pass1234",
                "full_name": f"Test {role}", "role": role, "company": "TEST_Co"
            }, timeout=15)
            assert r.status_code == 200, f"Role {role}: {r.text}"
            assert r.json()["user"]["role"] == role

    def test_users_no_password_no_id(self, auth_headers):
        r = requests.get(f"{API}/users", headers=auth_headers, timeout=15)
        assert r.status_code == 200
        users = r.json()
        assert len(users) > 0
        for u in users:
            assert "password_hash" not in u
            assert "_id" not in u


# ---- Projects ----
class TestProjects:
    def test_create_and_list_project(self, auth_headers):
        payload = {
            "name": "TEST_Project_" + uuid.uuid4().hex[:6],
            "address": "TEST Address 1",
            "description": "TEST",
            "cover_image": _make_real_jpeg_b64(),
        }
        r = requests.post(f"{API}/projects", headers=auth_headers, json=payload, timeout=20)
        assert r.status_code == 200, r.text
        proj = r.json()
        assert proj["name"] == payload["name"]
        pytest.PROJECT_ID = proj["id"]

        # list
        rl = requests.get(f"{API}/projects", headers=auth_headers, timeout=15)
        assert rl.status_code == 200
        items = rl.json()
        found = [p for p in items if p["id"] == proj["id"]]
        assert found
        assert "defects_count" in found[0]
        assert "open_defects_count" in found[0]

    def test_get_project_with_overdue(self, auth_headers):
        pid = getattr(pytest, "PROJECT_ID", None)
        assert pid
        r = requests.get(f"{API}/projects/{pid}", headers=auth_headers, timeout=15)
        assert r.status_code == 200
        d = r.json()
        assert "overdue_count" in d and isinstance(d["overdue_count"], int)


# ---- Defects ----
class TestDefects:
    def test_create_defect(self, auth_headers, project_id_fixture):
        pid = project_id_fixture
        r = requests.post(f"{API}/defects", headers=auth_headers, json={
            "project_id": pid, "title": "TEST_Defect",
            "description": "Crack in wall", "location": "Level 1",
            "priority": "high", "deadline": "2030-01-01T00:00:00Z",
        }, timeout=15)
        assert r.status_code == 200, r.text
        d = r.json()
        assert d["status"] == "open"
        assert d["priority"] == "high"
        assert len(d["history"]) == 1
        pytest.DEFECT_ID = d["id"]

    def test_list_defects_filters(self, auth_headers, project_id_fixture):
        pid = project_id_fixture
        # Ensure at least one high/open defect exists in this project
        requests.post(f"{API}/defects", headers=auth_headers, json={
            "project_id": pid, "title": "TEST_D2", "description": "d",
            "priority": "high",
        }, timeout=15)
        r = requests.get(f"{API}/defects", headers=auth_headers,
                         params={"project_id": pid, "status_filter": "open", "priority": "high"}, timeout=15)
        assert r.status_code == 200
        items = r.json()
        assert len(items) >= 1
        assert all(x["project_id"] == pid and x["status"] == "open" and x["priority"] == "high" for x in items)

    def test_patch_defect_status(self, auth_headers, project_id_fixture):
        pid = project_id_fixture
        rc = requests.post(f"{API}/defects", headers=auth_headers, json={
            "project_id": pid, "title": "TEST_D3", "description": "d",
            "priority": "high",
        }, timeout=15)
        assert rc.status_code == 200
        did = rc.json()["id"]
        r = requests.patch(f"{API}/defects/{did}", headers=auth_headers, json={"status": "in_progress"}, timeout=15)
        assert r.status_code == 200
        d = r.json()
        assert d["status"] == "in_progress"
        assert len(d["history"]) >= 2
        assert d["history"][-1]["action"] == "status_changed"


# ---- Stats ----
class TestStats:
    def test_stats(self, auth_headers):
        r = requests.get(f"{API}/stats", headers=auth_headers, timeout=15)
        assert r.status_code == 200
        s = r.json()
        assert "total_defects" in s
        assert set(["open", "in_progress", "review", "closed"]).issubset(set(s["by_status"].keys()))
        assert set(["low", "medium", "high", "critical"]).issubset(set(s["by_priority"].keys()))
        assert "overdue" in s and "projects_count" in s


# ---- AI (now disabled — must return 410) ----
class TestAI:
    def test_ai_analyze_defect_disabled(self, auth_headers):
        r = requests.post(f"{API}/ai/analyze-defect", headers=auth_headers,
                          json={"photo_base64": _make_real_jpeg_b64(),
                                "description": "Проанализируй фото."}, timeout=30)
        assert r.status_code == 410, r.text

    def test_ai_generate_report_disabled(self, auth_headers):
        pid = getattr(pytest, "PROJECT_ID", None)
        r = requests.post(f"{API}/ai/generate-report", headers=auth_headers,
                          json={"project_id": pid}, timeout=30)
        assert r.status_code == 410, r.text
