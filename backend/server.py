from fastapi import FastAPI, APIRouter, HTTPException, Depends
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import logging
from pathlib import Path
from pydantic import BaseModel, Field, EmailStr
from typing import List, Optional, Any, Dict
import uuid
from datetime import datetime, timezone, timedelta
import bcrypt
import jwt as pyjwt

from emergentintegrations.llm.chat import LlmChat, UserMessage, ImageContent

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

logging.basicConfig(level=logging.INFO, format='%(asctime)s - %(name)s - %(levelname)s - %(message)s')
logger = logging.getLogger(__name__)

mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

JWT_SECRET = os.environ.get('JWT_SECRET', 'dev-secret')
JWT_ALG = 'HS256'
JWT_EXP_HOURS = 24 * 30
EMERGENT_LLM_KEY = os.environ.get('EMERGENT_LLM_KEY', '')

app = FastAPI(title="СтройКонтроль API")
api_router = APIRouter(prefix="/api")
security = HTTPBearer(auto_error=False)

ROLES = [
    "construction_control", "author_supervision", "client",
    "general_contractor", "subcontractor", "foreman", "project_manager",
]
DEFECT_STATUSES = ["open", "in_progress", "review", "closed"]
DEFECT_PRIORITIES = ["low", "medium", "high", "critical"]
JOURNAL_TYPES = ["general", "author_supervision", "construction_control"]
PLAN_PERIODS = ["week", "month", "year"]
DISPUTE_STATUSES = ["open", "in_negotiation", "resolved", "escalated"]
MATERIAL_STATUSES = ["expected", "delivered", "rejected", "partial"]

# ============= Models =============
class UserRegister(BaseModel):
    email: EmailStr; password: str; full_name: str; role: str
    company: Optional[str] = None

class UserLogin(BaseModel):
    email: EmailStr; password: str

class ProjectCreate(BaseModel):
    name: str; address: str
    description: Optional[str] = ""
    start_date: Optional[str] = None; end_date: Optional[str] = None
    cover_image: Optional[str] = None

class DefectCreate(BaseModel):
    project_id: str; title: str; description: str
    location: Optional[str] = ""
    priority: str = "medium"
    photos: List[str] = []
    assignee_id: Optional[str] = None
    fixation_date: Optional[str] = None
    deadline: Optional[str] = None
    sanction: Optional[str] = ""
    attachments: List[Dict[str, Any]] = []  # [{name, mime, base64}]

class DefectUpdate(BaseModel):
    status: Optional[str] = None
    priority: Optional[str] = None
    assignee_id: Optional[str] = None
    deadline: Optional[str] = None
    resolution_note: Optional[str] = None
    resolution_photos: Optional[List[str]] = None
    sanction: Optional[str] = None

class CommentCreate(BaseModel):
    text: str

class AttachmentCreate(BaseModel):
    name: str; mime: str; base64: str

class FloorPlanCreate(BaseModel):
    name: str
    image_base64: str

class MarkerCreate(BaseModel):
    x: float  # 0..1
    y: float  # 0..1
    defect_id: Optional[str] = None
    note: Optional[str] = ""

class JournalCreate(BaseModel):
    project_id: str
    journal_type: str  # general | author_supervision | construction_control
    title: str
    body: str
    photos: List[str] = []
    entry_date: Optional[str] = None

class PlannedWorkCreate(BaseModel):
    project_id: str
    title: str
    description: Optional[str] = ""
    period: str  # week | month | year
    start_date: str
    end_date: str

class CompletedWorkCreate(BaseModel):
    project_id: str
    title: str
    description: Optional[str] = ""
    volume: Optional[str] = ""
    date: Optional[str] = None
    photos: List[str] = []

class DisputeCreate(BaseModel):
    project_id: str
    title: str
    description: str
    parties: Optional[str] = ""
    amount: Optional[str] = ""

class DisputeUpdate(BaseModel):
    status: Optional[str] = None
    resolution: Optional[str] = None

class MaterialCreate(BaseModel):
    project_id: str
    name: str
    quantity: float
    unit: str = "шт"
    supplier: Optional[str] = ""
    expected_date: Optional[str] = None
    notes: Optional[str] = ""

class MaterialUpdate(BaseModel):
    status: Optional[str] = None
    actual_date: Optional[str] = None
    notes: Optional[str] = None

class DailyReportCreate(BaseModel):
    project_id: str
    date: Optional[str] = None
    people_count: int = 0
    equipment: List[Dict[str, Any]] = []  # [{name, count}]
    weather: Optional[str] = ""
    notes: Optional[str] = ""
    photos: List[str] = []

class AIAnalyzeRequest(BaseModel):
    photo_base64: str
    description: Optional[str] = ""

class AIReportRequest(BaseModel):
    project_id: str

# ============= Helpers =============
def now_iso() -> str: return datetime.now(timezone.utc).isoformat()
def hash_password(p: str) -> str: return bcrypt.hashpw(p.encode(), bcrypt.gensalt()).decode()
def verify_password(p: str, h: str) -> bool:
    try: return bcrypt.checkpw(p.encode(), h.encode())
    except Exception: return False

def create_token(uid: str) -> str:
    return pyjwt.encode({"sub": uid, "exp": datetime.now(timezone.utc) + timedelta(hours=JWT_EXP_HOURS)}, JWT_SECRET, algorithm=JWT_ALG)

async def get_current_user(creds: Optional[HTTPAuthorizationCredentials] = Depends(security)):
    if not creds: raise HTTPException(status_code=401, detail="Не авторизован")
    try:
        payload = pyjwt.decode(creds.credentials, JWT_SECRET, algorithms=[JWT_ALG])
        uid = payload.get("sub")
    except Exception:
        raise HTTPException(status_code=401, detail="Неверный токен")
    u = await db.users.find_one({"id": uid}, {"_id": 0})
    if not u: raise HTTPException(status_code=401, detail="Пользователь не найден")
    return u

def user_public(u: dict) -> dict:
    return {k: u[k] for k in ["id","email","full_name","role","created_at"]} | {"company": u.get("company","")}

def _strip_data_uri(b64: str) -> str:
    return b64.split(",", 1)[-1] if b64.startswith("data:") else b64

# ============= Routes =============
@api_router.get("/")
async def root(): return {"message": "СтройКонтроль API", "version": "2.0"}

@api_router.get("/meta/roles")
async def meta():
    return {
        "roles": ROLES, "statuses": DEFECT_STATUSES, "priorities": DEFECT_PRIORITIES,
        "journal_types": JOURNAL_TYPES, "plan_periods": PLAN_PERIODS,
        "dispute_statuses": DISPUTE_STATUSES, "material_statuses": MATERIAL_STATUSES,
    }

# ---- Auth ----
@api_router.post("/auth/register")
async def register(data: UserRegister):
    if data.role not in ROLES: raise HTTPException(400, "Некорректная роль")
    if await db.users.find_one({"email": data.email.lower()}):
        raise HTTPException(400, "Email уже зарегистрирован")
    uid = str(uuid.uuid4())
    doc = {"id": uid, "email": data.email.lower(), "password_hash": hash_password(data.password),
           "full_name": data.full_name, "role": data.role, "company": data.company or "",
           "created_at": now_iso()}
    await db.users.insert_one(doc)
    return {"token": create_token(uid), "user": user_public(doc)}

@api_router.post("/auth/login")
async def login(data: UserLogin):
    u = await db.users.find_one({"email": data.email.lower()})
    if not u or not verify_password(data.password, u["password_hash"]):
        raise HTTPException(401, "Неверный email или пароль")
    return {"token": create_token(u["id"]), "user": user_public(u)}

@api_router.get("/auth/me")
async def me(current=Depends(get_current_user)): return user_public(current)

@api_router.get("/users")
async def list_users(current=Depends(get_current_user)):
    return await db.users.find({}, {"_id": 0, "password_hash": 0}).to_list(500)

# ---- Projects ----
@api_router.post("/projects")
async def create_project(data: ProjectCreate, current=Depends(get_current_user)):
    doc = data.dict() | {"id": str(uuid.uuid4()), "owner_id": current["id"],
                          "team_ids": [current["id"]], "floor_plans": [], "created_at": now_iso()}
    await db.projects.insert_one(doc); doc.pop("_id", None)
    return doc

@api_router.get("/projects")
async def list_projects(current=Depends(get_current_user)):
    ps = await db.projects.find({}, {"_id": 0}).sort("created_at", -1).to_list(500)
    for p in ps:
        p["defects_count"] = await db.defects.count_documents({"project_id": p["id"]})
        p["open_defects_count"] = await db.defects.count_documents({"project_id": p["id"], "status": {"$in": ["open", "in_progress"]}})
    return ps

@api_router.get("/projects/{pid}")
async def get_project(pid: str, current=Depends(get_current_user)):
    p = await db.projects.find_one({"id": pid}, {"_id": 0})
    if not p: raise HTTPException(404, "Проект не найден")
    p["defects_count"] = await db.defects.count_documents({"project_id": pid})
    p["open_defects_count"] = await db.defects.count_documents({"project_id": pid, "status": {"$in": ["open", "in_progress"]}})
    p["overdue_count"] = await db.defects.count_documents({"project_id": pid, "status": {"$in": ["open", "in_progress"]}, "deadline": {"$lt": now_iso()}})
    p["planned_count"] = await db.planned_works.count_documents({"project_id": pid})
    p["completed_count"] = await db.completed_works.count_documents({"project_id": pid})
    p["disputes_count"] = await db.disputes.count_documents({"project_id": pid})
    p["materials_count"] = await db.materials.count_documents({"project_id": pid})
    return p

@api_router.delete("/projects/{pid}")
async def delete_project(pid: str, current=Depends(get_current_user)):
    await db.projects.delete_one({"id": pid})
    for c in ["defects", "documents", "journals", "planned_works", "completed_works", "disputes", "materials", "daily_reports"]:
        await db[c].delete_many({"project_id": pid})
    return {"ok": True}

# ---- Floor Plans ----
@api_router.post("/projects/{pid}/floor-plans")
async def add_floor_plan(pid: str, data: FloorPlanCreate, current=Depends(get_current_user)):
    fp = {"id": str(uuid.uuid4()), "name": data.name, "image_base64": data.image_base64,
          "markers": [], "created_at": now_iso()}
    await db.projects.update_one({"id": pid}, {"$push": {"floor_plans": fp}})
    return fp

@api_router.delete("/projects/{pid}/floor-plans/{fpid}")
async def del_floor_plan(pid: str, fpid: str, current=Depends(get_current_user)):
    await db.projects.update_one({"id": pid}, {"$pull": {"floor_plans": {"id": fpid}}})
    return {"ok": True}

@api_router.post("/projects/{pid}/floor-plans/{fpid}/markers")
async def add_marker(pid: str, fpid: str, data: MarkerCreate, current=Depends(get_current_user)):
    marker = {"id": str(uuid.uuid4()), "x": data.x, "y": data.y,
              "defect_id": data.defect_id, "note": data.note or "",
              "author_name": current["full_name"], "created_at": now_iso()}
    await db.projects.update_one(
        {"id": pid, "floor_plans.id": fpid},
        {"$push": {"floor_plans.$.markers": marker}}
    )
    return marker

@api_router.delete("/projects/{pid}/floor-plans/{fpid}/markers/{mid}")
async def del_marker(pid: str, fpid: str, mid: str, current=Depends(get_current_user)):
    await db.projects.update_one(
        {"id": pid, "floor_plans.id": fpid},
        {"$pull": {"floor_plans.$.markers": {"id": mid}}}
    )
    return {"ok": True}

# ---- Defects ----
@api_router.post("/defects")
async def create_defect(data: DefectCreate, current=Depends(get_current_user)):
    assignee_name = None
    if data.assignee_id:
        u = await db.users.find_one({"id": data.assignee_id}, {"_id": 0})
        if u: assignee_name = u["full_name"]
    doc = {
        "id": str(uuid.uuid4()), "project_id": data.project_id, "title": data.title,
        "description": data.description, "location": data.location or "", "status": "open",
        "priority": data.priority, "photos": data.photos or [], "attachments": data.attachments or [],
        "resolution_photos": [], "resolution_note": "", "sanction": data.sanction or "",
        "comments": [], "ai_analysis": "",
        "author_id": current["id"], "author_name": current["full_name"], "author_role": current["role"],
        "assignee_id": data.assignee_id, "assignee_name": assignee_name,
        "fixation_date": data.fixation_date or now_iso(), "deadline": data.deadline,
        "created_at": now_iso(), "updated_at": now_iso(),
        "history": [{"at": now_iso(), "by": current["full_name"], "action": "created", "status": "open"}],
    }
    await db.defects.insert_one(doc); doc.pop("_id", None)
    return doc

@api_router.get("/defects")
async def list_defects(project_id: Optional[str] = None, status_filter: Optional[str] = None,
                       priority: Optional[str] = None, assignee_id: Optional[str] = None,
                       current=Depends(get_current_user)):
    q: dict = {}
    if project_id: q["project_id"] = project_id
    if status_filter: q["status"] = status_filter
    if priority: q["priority"] = priority
    if assignee_id: q["assignee_id"] = assignee_id
    # Exclude heavy fields in list
    return await db.defects.find(q, {"_id": 0, "attachments": 0}).sort("created_at", -1).to_list(1000)

@api_router.get("/defects/{did}")
async def get_defect(did: str, current=Depends(get_current_user)):
    d = await db.defects.find_one({"id": did}, {"_id": 0})
    if not d: raise HTTPException(404, "Не найдено")
    return d

@api_router.patch("/defects/{did}")
async def update_defect(did: str, data: DefectUpdate, current=Depends(get_current_user)):
    d = await db.defects.find_one({"id": did}, {"_id": 0})
    if not d: raise HTTPException(404, "Не найдено")
    upd: dict = {"updated_at": now_iso()}
    hist = {"at": now_iso(), "by": current["full_name"]}
    if data.status is not None:
        if data.status not in DEFECT_STATUSES: raise HTTPException(400, "Некорректный статус")
        upd["status"] = data.status; hist["action"] = "status_changed"; hist["status"] = data.status
    if data.priority is not None:
        upd["priority"] = data.priority; hist.setdefault("action", "updated")
    if data.assignee_id is not None:
        u = await db.users.find_one({"id": data.assignee_id}, {"_id": 0}) if data.assignee_id else None
        upd["assignee_id"] = data.assignee_id; upd["assignee_name"] = u["full_name"] if u else None
        hist.setdefault("action", "assignee_changed")
    if data.deadline is not None: upd["deadline"] = data.deadline
    if data.resolution_note is not None: upd["resolution_note"] = data.resolution_note
    if data.resolution_photos is not None: upd["resolution_photos"] = data.resolution_photos
    if data.sanction is not None: upd["sanction"] = data.sanction; hist.setdefault("action", "sanction_updated")
    await db.defects.update_one({"id": did}, {"$set": upd, "$push": {"history": hist}})
    return await db.defects.find_one({"id": did}, {"_id": 0})

@api_router.delete("/defects/{did}")
async def del_defect(did: str, current=Depends(get_current_user)):
    await db.defects.delete_one({"id": did}); return {"ok": True}

@api_router.post("/defects/{did}/comments")
async def add_comment(did: str, data: CommentCreate, current=Depends(get_current_user)):
    c = {"id": str(uuid.uuid4()), "text": data.text, "author_id": current["id"],
         "author_name": current["full_name"], "author_role": current["role"], "created_at": now_iso()}
    r = await db.defects.update_one({"id": did}, {"$push": {"comments": c}, "$set": {"updated_at": now_iso()}})
    if r.matched_count == 0: raise HTTPException(404, "Не найдено")
    return c

@api_router.post("/defects/{did}/attachments")
async def add_attachment(did: str, data: AttachmentCreate, current=Depends(get_current_user)):
    a = {"id": str(uuid.uuid4()), "name": data.name, "mime": data.mime, "base64": data.base64,
         "uploaded_by": current["full_name"], "created_at": now_iso()}
    r = await db.defects.update_one({"id": did}, {"$push": {"attachments": a}})
    if r.matched_count == 0: raise HTTPException(404, "Не найдено")
    return {"id": a["id"], "name": a["name"], "mime": a["mime"]}

@api_router.delete("/defects/{did}/attachments/{aid}")
async def del_attachment(did: str, aid: str, current=Depends(get_current_user)):
    await db.defects.update_one({"id": did}, {"$pull": {"attachments": {"id": aid}}})
    return {"ok": True}

# ---- Journals ----
@api_router.post("/journals")
async def create_journal(data: JournalCreate, current=Depends(get_current_user)):
    if data.journal_type not in JOURNAL_TYPES: raise HTTPException(400, "Некорректный тип журнала")
    doc = data.dict() | {"id": str(uuid.uuid4()), "author_id": current["id"],
                          "author_name": current["full_name"], "author_role": current["role"],
                          "entry_date": data.entry_date or now_iso(), "created_at": now_iso()}
    await db.journals.insert_one(doc); doc.pop("_id", None)
    return doc

@api_router.get("/journals")
async def list_journals(project_id: Optional[str] = None, journal_type: Optional[str] = None,
                        current=Depends(get_current_user)):
    q: dict = {}
    if project_id: q["project_id"] = project_id
    if journal_type: q["journal_type"] = journal_type
    return await db.journals.find(q, {"_id": 0}).sort("created_at", -1).to_list(500)

@api_router.delete("/journals/{jid}")
async def del_journal(jid: str, current=Depends(get_current_user)):
    await db.journals.delete_one({"id": jid}); return {"ok": True}

# ---- Planned Works ----
@api_router.post("/planned-works")
async def create_planned(data: PlannedWorkCreate, current=Depends(get_current_user)):
    if data.period not in PLAN_PERIODS: raise HTTPException(400, "Некорректный период")
    doc = data.dict() | {"id": str(uuid.uuid4()), "status": "planned",
                          "author_name": current["full_name"], "author_id": current["id"],
                          "created_at": now_iso()}
    await db.planned_works.insert_one(doc); doc.pop("_id", None)
    return doc

@api_router.get("/planned-works")
async def list_planned(project_id: Optional[str] = None, period: Optional[str] = None,
                       current=Depends(get_current_user)):
    q: dict = {}
    if project_id: q["project_id"] = project_id
    if period: q["period"] = period
    return await db.planned_works.find(q, {"_id": 0}).sort("start_date", 1).to_list(500)

@api_router.patch("/planned-works/{pwid}")
async def update_planned(pwid: str, body: Dict[str, Any], current=Depends(get_current_user)):
    upd = {k: v for k, v in body.items() if k in ["status", "title", "description", "start_date", "end_date", "period"]}
    await db.planned_works.update_one({"id": pwid}, {"$set": upd})
    return await db.planned_works.find_one({"id": pwid}, {"_id": 0})

@api_router.delete("/planned-works/{pwid}")
async def del_planned(pwid: str, current=Depends(get_current_user)):
    await db.planned_works.delete_one({"id": pwid}); return {"ok": True}

# ---- Completed Works ----
@api_router.post("/completed-works")
async def create_completed(data: CompletedWorkCreate, current=Depends(get_current_user)):
    doc = data.dict() | {"id": str(uuid.uuid4()), "author_name": current["full_name"],
                          "author_id": current["id"], "author_role": current["role"],
                          "date": data.date or now_iso(), "created_at": now_iso()}
    await db.completed_works.insert_one(doc); doc.pop("_id", None)
    return doc

@api_router.get("/completed-works")
async def list_completed(project_id: Optional[str] = None, current=Depends(get_current_user)):
    q = {"project_id": project_id} if project_id else {}
    return await db.completed_works.find(q, {"_id": 0}).sort("date", -1).to_list(500)

@api_router.delete("/completed-works/{cwid}")
async def del_completed(cwid: str, current=Depends(get_current_user)):
    await db.completed_works.delete_one({"id": cwid}); return {"ok": True}

# ---- Disputes ----
@api_router.post("/disputes")
async def create_dispute(data: DisputeCreate, current=Depends(get_current_user)):
    doc = data.dict() | {"id": str(uuid.uuid4()), "status": "open", "resolution": "",
                          "author_name": current["full_name"], "author_id": current["id"],
                          "author_role": current["role"], "created_at": now_iso(),
                          "updated_at": now_iso()}
    await db.disputes.insert_one(doc); doc.pop("_id", None)
    return doc

@api_router.get("/disputes")
async def list_disputes(project_id: Optional[str] = None, current=Depends(get_current_user)):
    q = {"project_id": project_id} if project_id else {}
    return await db.disputes.find(q, {"_id": 0}).sort("created_at", -1).to_list(500)

@api_router.patch("/disputes/{did}")
async def upd_dispute(did: str, data: DisputeUpdate, current=Depends(get_current_user)):
    upd = {k: v for k, v in data.dict(exclude_none=True).items()} | {"updated_at": now_iso()}
    if "status" in upd and upd["status"] not in DISPUTE_STATUSES:
        raise HTTPException(400, "Некорректный статус")
    await db.disputes.update_one({"id": did}, {"$set": upd})
    return await db.disputes.find_one({"id": did}, {"_id": 0})

@api_router.delete("/disputes/{did}")
async def del_dispute(did: str, current=Depends(get_current_user)):
    await db.disputes.delete_one({"id": did}); return {"ok": True}

# ---- Materials ----
@api_router.post("/materials")
async def create_material(data: MaterialCreate, current=Depends(get_current_user)):
    doc = data.dict() | {"id": str(uuid.uuid4()), "status": "expected", "actual_date": None,
                          "author_name": current["full_name"], "author_id": current["id"],
                          "created_at": now_iso(), "updated_at": now_iso()}
    await db.materials.insert_one(doc); doc.pop("_id", None)
    return doc

@api_router.get("/materials")
async def list_materials(project_id: Optional[str] = None, current=Depends(get_current_user)):
    q = {"project_id": project_id} if project_id else {}
    return await db.materials.find(q, {"_id": 0}).sort("expected_date", 1).to_list(500)

@api_router.patch("/materials/{mid}")
async def upd_material(mid: str, data: MaterialUpdate, current=Depends(get_current_user)):
    upd = {k: v for k, v in data.dict(exclude_none=True).items()} | {"updated_at": now_iso()}
    if "status" in upd and upd["status"] not in MATERIAL_STATUSES:
        raise HTTPException(400, "Некорректный статус")
    await db.materials.update_one({"id": mid}, {"$set": upd})
    return await db.materials.find_one({"id": mid}, {"_id": 0})

@api_router.delete("/materials/{mid}")
async def del_material(mid: str, current=Depends(get_current_user)):
    await db.materials.delete_one({"id": mid}); return {"ok": True}

# ---- Daily Reports (Отчёт по стройке) ----
@api_router.post("/daily-reports")
async def create_daily(data: DailyReportCreate, current=Depends(get_current_user)):
    doc = data.dict() | {"id": str(uuid.uuid4()), "author_name": current["full_name"],
                          "author_id": current["id"], "author_role": current["role"],
                          "date": data.date or now_iso(), "created_at": now_iso()}
    await db.daily_reports.insert_one(doc); doc.pop("_id", None)
    return doc

@api_router.get("/daily-reports")
async def list_daily(project_id: Optional[str] = None, current=Depends(get_current_user)):
    q = {"project_id": project_id} if project_id else {}
    return await db.daily_reports.find(q, {"_id": 0}).sort("date", -1).to_list(500)

@api_router.delete("/daily-reports/{rid}")
async def del_daily(rid: str, current=Depends(get_current_user)):
    await db.daily_reports.delete_one({"id": rid}); return {"ok": True}

# ---- Stats ----
@api_router.get("/stats")
async def stats(project_id: Optional[str] = None, current=Depends(get_current_user)):
    q: dict = {}
    if project_id: q["project_id"] = project_id
    total = await db.defects.count_documents(q)
    by_status = {s: await db.defects.count_documents({**q, "status": s}) for s in DEFECT_STATUSES}
    by_priority = {p: await db.defects.count_documents({**q, "priority": p}) for p in DEFECT_PRIORITIES}
    overdue = await db.defects.count_documents({**q, "status": {"$in": ["open", "in_progress"]}, "deadline": {"$lt": now_iso()}})
    return {"total_defects": total, "by_status": by_status, "by_priority": by_priority,
            "overdue": overdue, "projects_count": await db.projects.count_documents({})}

# ---- AI ----
@api_router.post("/ai/analyze-defect")
async def ai_analyze(data: AIAnalyzeRequest, current=Depends(get_current_user)):
    if not EMERGENT_LLM_KEY: raise HTTPException(500, "LLM ключ не настроен")
    try:
        chat = LlmChat(api_key=EMERGENT_LLM_KEY, session_id=f"d-{uuid.uuid4()}",
            system_message=("Ты эксперт по строительному контролю. Анализируй фото дефектов на русском. "
                            "Формат: 1. Тип дефекта 2. Возможные причины 3. Рекомендации по устранению 4. Приоритет.")
        ).with_model("anthropic", "claude-sonnet-4-5-20250929")
        img = ImageContent(image_base64=_strip_data_uri(data.photo_base64))
        return {"analysis": await chat.send_message(UserMessage(text=data.description or "Проанализируй дефект.", file_contents=[img]))}
    except Exception as e:
        logger.exception("AI analyze"); raise HTTPException(500, f"Ошибка AI: {e}")

@api_router.post("/ai/generate-report")
async def ai_report(data: AIReportRequest, current=Depends(get_current_user)):
    if not EMERGENT_LLM_KEY: raise HTTPException(500, "LLM ключ не настроен")
    p = await db.projects.find_one({"id": data.project_id}, {"_id": 0})
    if not p: raise HTTPException(404, "Проект не найден")
    ds = await db.defects.find({"project_id": data.project_id}, {"_id": 0, "photos": 0, "resolution_photos": 0, "attachments": 0}).to_list(500)
    lines = [f"Проект: {p['name']}", f"Адрес: {p['address']}", f"Всего замечаний: {len(ds)}", ""]
    for d in ds[:80]:
        lines.append(f"- [{d['status'].upper()}] {d['title']} | приоритет: {d['priority']} | срок: {d.get('deadline') or 'не задан'}")
    try:
        chat = LlmChat(api_key=EMERGENT_LLM_KEY, session_id=f"r-{uuid.uuid4()}",
            system_message="Составь профессиональный отчёт по строительному объекту на русском: резюме, риски, рекомендации."
        ).with_model("anthropic", "claude-sonnet-4-5-20250929")
        return {"report": await chat.send_message(UserMessage(text="\n".join(lines)))}
    except Exception as e:
        logger.exception("AI report"); raise HTTPException(500, f"Ошибка AI: {e}")

# ---- Seed Demo ----
DEMO_PROJECTS = [
    {"name": "Птица", "address": "г. Сочи, ул. Виноградная, 45",
     "description": "Многофункциональный жилой комплекс премиум-класса с двумя башнями 24 этажа, подземным паркингом и благоустроенной территорией.",
     "cover_hint": "premium residential complex"},
    {"name": "СкайСоулРезорт", "address": "Красная Поляна, ул. Горная, 12",
     "description": "Отельный комплекс 5* с апартаментами, СПА-центром, конференц-залом и рестораном. 12 этажей, панорамное остекление.",
     "cover_hint": "mountain resort hotel"},
    {"name": "Сантерра", "address": "г. Краснодар, ул. Северная, 320",
     "description": "Жилой квартал бизнес-класса: 6 корпусов от 9 до 17 этажей, детский сад, паркинг, коммерческие помещения на первых этажах.",
     "cover_hint": "modern residential district"},
]

@api_router.post("/seed/demo")
async def seed_demo(current=Depends(get_current_user)):
    """Seed 3 demo projects if not already present."""
    created = []
    for demo in DEMO_PROJECTS:
        existing = await db.projects.find_one({"name": demo["name"]}, {"_id": 0})
        if existing:
            created.append({"id": existing["id"], "name": existing["name"], "already": True})
            continue
        pid = str(uuid.uuid4())
        proj = {"id": pid, "name": demo["name"], "address": demo["address"],
                "description": demo["description"], "start_date": None, "end_date": None,
                "cover_image": None, "owner_id": current["id"], "team_ids": [current["id"]],
                "floor_plans": [], "created_at": now_iso()}
        await db.projects.insert_one(proj)

        # Seed sample defects
        samples = [
            {"title": "Трещина в стяжке пола", "description": "Обнаружена усадочная трещина длиной 1.2м в помещении 305, требуется вскрытие и ремонт.",
             "location": "3 этаж, пом. 305", "priority": "high", "status": "open",
             "sanction": "При неустранении в срок — штраф 50 000 руб. по договору п. 5.3",
             "deadline_days": 5},
            {"title": "Отклонение стены от вертикали", "description": "Стена в осях А-Б отклонена на 15мм от вертикали. Превышение допуска СНиП.",
             "location": "5 этаж, ось А-Б", "priority": "critical", "status": "in_progress",
             "sanction": "Приостановка работ до устранения. Пени 0.5% от стоимости работ за каждый день просрочки.",
             "deadline_days": 3},
            {"title": "Нарушение геометрии оконного проёма", "description": "Оконный проём меньше проектного на 4см по высоте.",
             "location": "2 этаж, кв. 24", "priority": "medium", "status": "review",
             "sanction": "Переделка за счёт подрядчика.",
             "deadline_days": 7},
        ]
        for s in samples:
            did = str(uuid.uuid4())
            dl = (datetime.now(timezone.utc) + timedelta(days=s["deadline_days"])).isoformat()
            await db.defects.insert_one({
                "id": did, "project_id": pid, "title": s["title"], "description": s["description"],
                "location": s["location"], "status": s["status"], "priority": s["priority"],
                "photos": [], "attachments": [], "resolution_photos": [], "resolution_note": "",
                "sanction": s["sanction"], "comments": [], "ai_analysis": "",
                "author_id": current["id"], "author_name": current["full_name"], "author_role": current["role"],
                "assignee_id": None, "assignee_name": None,
                "fixation_date": now_iso(), "deadline": dl,
                "created_at": now_iso(), "updated_at": now_iso(),
                "history": [{"at": now_iso(), "by": current["full_name"], "action": "created", "status": s["status"]}],
            })

        # Seed planned works
        now = datetime.now(timezone.utc)
        planned_samples = [
            {"title": "Устройство монолитных перекрытий 6 этажа", "period": "week", "days_offset": 0, "duration": 5},
            {"title": "Монтаж кирпичной кладки 4-6 этажей", "period": "month", "days_offset": 3, "duration": 21},
            {"title": "Прокладка инженерных сетей ХВС/ГВС", "period": "week", "days_offset": 1, "duration": 4},
            {"title": "Отделочные работы 1-3 этажей", "period": "month", "days_offset": 10, "duration": 30},
            {"title": "Благоустройство территории", "period": "year", "days_offset": 90, "duration": 180},
        ]
        for pw in planned_samples:
            start = now + timedelta(days=pw["days_offset"])
            end = start + timedelta(days=pw["duration"])
            await db.planned_works.insert_one({
                "id": str(uuid.uuid4()), "project_id": pid, "title": pw["title"],
                "description": "", "period": pw["period"], "status": "planned",
                "start_date": start.isoformat(), "end_date": end.isoformat(),
                "author_name": current["full_name"], "author_id": current["id"],
                "created_at": now_iso(),
            })

        # Seed completed works
        for cw in [
            {"title": "Монтаж арматурного каркаса 5 этаж", "volume": "12 т",
             "description": "Выполнен монтаж арматурного каркаса перекрытия 5 этажа согласно проекту."},
            {"title": "Заливка колонн 4 этажа", "volume": "24 м³",
             "description": "Бетонирование колонн выполнено, класс бетона B25."},
        ]:
            await db.completed_works.insert_one({
                "id": str(uuid.uuid4()), "project_id": pid, "title": cw["title"],
                "description": cw["description"], "volume": cw["volume"], "photos": [],
                "author_name": current["full_name"], "author_id": current["id"], "author_role": current["role"],
                "date": now_iso(), "created_at": now_iso(),
            })

        # Seed journal entries
        for jt, jtitle, jbody in [
            ("general", "Общие работы 25.02", "Продолжаются монолитные работы на 6 этаже. На объекте 42 человека, 3 крана. Погода: -2°C, снег."),
            ("author_supervision", "Замечания по узлу А-3", "Требуется корректировка армирования балки Б-12 согласно доработанному проекту."),
            ("construction_control", "Проверка бетонных работ", "Проверены накладные, класс бетона соответствует. Взяты пробы для лабораторных испытаний."),
        ]:
            await db.journals.insert_one({
                "id": str(uuid.uuid4()), "project_id": pid, "journal_type": jt,
                "title": jtitle, "body": jbody, "photos": [],
                "author_id": current["id"], "author_name": current["full_name"], "author_role": current["role"],
                "entry_date": now_iso(), "created_at": now_iso(),
            })

        # Seed disputes
        await db.disputes.insert_one({
            "id": str(uuid.uuid4()), "project_id": pid,
            "title": "Разногласия по объёму земляных работ",
            "description": "Подрядчик заявляет объём 1240 м³, по обмерам заказчика — 1180 м³.",
            "parties": "Ген.подрядчик vs Заказчик", "amount": "180 000 руб.",
            "status": "in_negotiation", "resolution": "",
            "author_name": current["full_name"], "author_id": current["id"], "author_role": current["role"],
            "created_at": now_iso(), "updated_at": now_iso(),
        })

        # Seed materials
        for m in [
            {"name": "Бетон B25", "quantity": 120, "unit": "м³", "supplier": "БетонПлюс", "days": 2, "status": "expected"},
            {"name": "Арматура A500C d12", "quantity": 8, "unit": "т", "supplier": "МеталлСтрой", "days": -1, "status": "delivered"},
            {"name": "Кирпич полнотелый", "quantity": 15000, "unit": "шт", "supplier": "КирпичТорг", "days": 5, "status": "expected"},
        ]:
            exp = (now + timedelta(days=m["days"])).isoformat()
            await db.materials.insert_one({
                "id": str(uuid.uuid4()), "project_id": pid, "name": m["name"],
                "quantity": m["quantity"], "unit": m["unit"], "supplier": m["supplier"],
                "expected_date": exp, "actual_date": now_iso() if m["status"] == "delivered" else None,
                "status": m["status"], "notes": "",
                "author_name": current["full_name"], "author_id": current["id"],
                "created_at": now_iso(), "updated_at": now_iso(),
            })

        # Seed daily report
        await db.daily_reports.insert_one({
            "id": str(uuid.uuid4()), "project_id": pid, "date": now_iso(),
            "people_count": 42,
            "equipment": [{"name": "Башенный кран", "count": 2}, {"name": "Автокран", "count": 1}, {"name": "Экскаватор", "count": 1}],
            "weather": "-2°C, снег, ветер 5 м/с",
            "notes": "Работы ведутся согласно графику.",
            "photos": [],
            "author_name": current["full_name"], "author_id": current["id"], "author_role": current["role"],
            "created_at": now_iso(),
        })

        created.append({"id": pid, "name": demo["name"], "already": False})

    return {"projects": created}

# ============= App wiring =============
app.include_router(api_router)
app.add_middleware(CORSMiddleware, allow_credentials=True, allow_origins=["*"], allow_methods=["*"], allow_headers=["*"])

@app.on_event("shutdown")
async def shutdown_db(): client.close()
