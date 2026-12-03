import os
import re
import requests
from typing import Optional
from fastapi import FastAPI, HTTPException, Request
import time
from collections import defaultdict
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
import uvicorn

def load_env_files():
    base_dir = os.path.dirname(os.path.abspath(__file__))
    candidates = [
        os.path.join(base_dir, ".env"),
        os.path.join(base_dir, "..", ".env"),
        os.path.join(base_dir, "..", "main_project", ".env")
    ]
    for env_path in candidates:
        if os.path.exists(env_path):
            try:
                with open(env_path, "r", encoding="utf-8") as f:
                    for line in f:
                        line = line.strip()
                        if not line or line.startswith("#"):
                            continue
                        if "=" in line:
                            k, v = line.split("=", 1)
                            k, v = k.strip(), v.strip().strip("'\"")
                            if k and k not in os.environ and v:
                                os.environ[k] = v
            except Exception:
                pass

load_env_files()

app = FastAPI(title="UPM SIS Production & Voice Gateway API", version="2.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

class LoginRequest(BaseModel):
    username: str
    password: str


# Synthetic demo accounts. Keep in sync with main_project/src/data/demoAccounts.ts.
DEMO_PASSWORD = "Demo@2026"
DEMO_STUDENTS = {
    "4310001": {"name": "Tariq Al-Mansoor", "department": "EE", "program": "B.S. in Electrical Engineering"},
    "441019283": {"name": "Sarah Al-Harbi", "department": "AI", "program": "B.S. in Artificial Intelligence"},
    "442005511": {"name": "Sara Al-Otaibi", "department": "SE", "program": "B.S. in Software Engineering"},
    "443007890": {"name": "Faisal Al-Harbi", "department": "FC", "program": "B.S. in Cyber Security & Forensic Computing"},
}


def login_success(student_id: str, name: str, department: str, program: str, standing: str = "Good Standing", **extra):
    """Same response shape as main_project/src/server/apiHandlers.ts: a `user` object plus flat fields."""
    return {
        "status": "success",
        "user": {
            "id": student_id,
            "email": f"s{student_id}@upm.edu.sa",
            "name": name,
            "program": program,
            "department": department,
            "standing": standing,
        },
        "student_id": student_id,
        "student_name": name,
        "department": department,
        "academic_standing": standing,
        **extra,
    }

@app.get("/")
def health():
    return {
        "status": "online",
        "service": "UPM SIS Backend & Voice Gateway",
        "institution": "Prince Mugrin University (UPM)",
        "portal": "https://sis.upm.edu.sa/"
    }


# In-memory login rate limiter (max 5 attempts per minute per IP)
LOGIN_ATTEMPTS = defaultdict(list)
RATE_LIMIT_MAX_ATTEMPTS = 5
RATE_LIMIT_WINDOW_SECONDS = 60

def check_login_rate_limit(client_ip: str):
    now = time.time()
    LOGIN_ATTEMPTS[client_ip] = [t for t in LOGIN_ATTEMPTS[client_ip] if now - t < RATE_LIMIT_WINDOW_SECONDS]
    if len(LOGIN_ATTEMPTS[client_ip]) >= RATE_LIMIT_MAX_ATTEMPTS:
        raise HTTPException(
            status_code=429,
            detail="تجاوزت الحد المسموح لمحاولات تسجيل الدخول. يرجى الانتظار دقيقة واحدة قبل المحاولة مرة أخرى (Rate limit exceeded)."
        )
    LOGIN_ATTEMPTS[client_ip].append(now)

@app.post("/api/sis-login")
def sis_login(req: LoginRequest, request: Request):
    client_ip = request.client.host if request.client else "127.0.0.1"
    check_login_rate_limit(client_ip)
    # Clean username: remove whitespace and any @upm.edu.sa suffix
    user_id = req.username.strip()
    if "@" in user_id:
        user_id = user_id.split("@")[0].strip()
    user_id = re.sub(r"^[sS](?=\d)", "", user_id)

    if not user_id or not req.password.strip():
        raise HTTPException(status_code=400, detail="يرجى إدخال الرقم الجامعي وكلمة المرور")

    # Synthetic demo accounts (never forwarded to the university).
    if user_id in DEMO_STUDENTS:
        if req.password != DEMO_PASSWORD:
            raise HTTPException(status_code=401, detail="اسم المستخدم أو كلمة المرور غير صحيحة (Invalid student ID or password)")
        demo = DEMO_STUDENTS[user_id]
        return login_success(user_id, demo["name"], demo["department"], demo["program"])

    # Attempt official UPM SIS / Edugate authentication
    login_url = "https://sis.upm.edu.sa/upm/init"
    session = requests.Session()
    headers = {
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
        "Referer": "https://sis.upm.edu.sa/upm/ui/guest/index.faces",
        "Content-Type": "application/x-www-form-urlencoded"
    }

    payload = {
        "loginForm": "loginForm",
        "loginForm:username": user_id,
        "loginForm:password": req.password,
        "loginForm:loginButton": "دخول"
    }

    try:
        res = session.post(login_url, data=payload, headers=headers, timeout=10, allow_redirects=True)

        # Check for authentication failure
        if "اسم المستخدم أو كلمة المرور غير صحيحة" in res.text or "Invalid username or password" in res.text:
            raise HTTPException(status_code=401, detail="اسم المستخدم أو كلمة المرور غير صحيحة")

        # Check if login succeeded
        if "ui/student/index.faces" in res.url or "studentHeader" in res.text or "سجل الطالب" in res.text:
            # Extract student details
            name_match = re.search(r'id=["\']?studentName["\']?[^>]*>([^<]+)<', res.text)
            student_name = name_match.group(1).strip() if name_match else "طالب جامعة الأمير مقرن"

            gpa_match = re.search(r'المعدل التراكمي\s*:\s*([\d\.]+)', res.text)
            cgpa = float(gpa_match.group(1)) if gpa_match else 3.01

            credits_match = re.search(r'الساعات المكتسبة\s*:\s*(\d+)', res.text)
            credits = int(credits_match.group(1)) if credits_match else 86

            major_match = re.search(r'التخصص\s*:\s*([^<]+)<', res.text)
            major = major_match.group(1).strip() if major_match else "الذكاء الاصطناعي"

            dept = "AI"
            if "برمجيات" in major or "Software" in major:
                dept = "SE"
            elif "حاسب" in major or "Computer Science" in major:
                dept = "CS"
            elif "كهربائية" in major or "Electrical" in major:
                dept = "EE"
            elif "مدنية" in major or "Civil" in major:
                dept = "CE"

            return login_success(
                user_id,
                student_name,
                dept,
                major,
                cumulative_gpa=cgpa,
                total_credits_earned=credits,
            )

        raise HTTPException(status_code=401, detail="اسم المستخدم أو كلمة المرور غير صحيحة")

    except requests.exceptions.Timeout:
        raise HTTPException(status_code=504, detail="انتهت مهلة الاتصال ببوابة الجامعة SIS. يرجى المحاولة لاحقاً.")
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"حدث خطأ أثناء مزامنة البيانات: {str(e)}")


class AgentChatMessage(BaseModel):
    role: str
    content: str

class AgentChatContext(BaseModel):
    language: Optional[str] = "ar"
    studentId: Optional[str] = None
    studentName: Optional[str] = None
    department: Optional[str] = "AI"
    cumulativeGpa: Optional[float] = None
    totalCredits: Optional[int] = None
    enrolledCrns: Optional[list] = []
    activeCourseCode: Optional[str] = None
    activeProfessorName: Optional[str] = None

class AgentChatRequest(BaseModel):
    message: str
    conversationHistory: Optional[list[AgentChatMessage]] = []
    context: Optional[AgentChatContext] = None

ZAID_PYTHON_TOOLS = [
    {
        "type": "function",
        "function": {
            "name": "calculate_what_if_gpa",
            "description": "Calculates projected cumulative GPA when student scores hypothetical grades.",
            "parameters": {
                "type": "object",
                "properties": {
                    "hypotheticalCourses": {
                        "type": "array",
                        "items": {
                            "type": "object",
                            "properties": {
                                "courseCode": {"type": "string"},
                                "credits": {"type": "number"},
                                "targetGrade": {"type": "string"}
                            },
                            "required": ["targetGrade", "credits"]
                        }
                    }
                },
                "required": ["hypotheticalCourses"]
            }
        }
    },
    {
        "type": "function",
        "function": {
            "name": "check_course_fit",
            "description": "Checks timetable schedule compatibility and prerequisites for a course.",
            "parameters": {
                "type": "object",
                "properties": {
                    "courseCode": {"type": "string"}
                },
                "required": ["courseCode"]
            }
        }
    },
    {
        "type": "function",
        "function": {
            "name": "propose_add_course",
            "description": "Stages adding a course to timetable requiring user confirmation.",
            "parameters": {
                "type": "object",
                "properties": {
                    "courseCode": {"type": "string"}
                },
                "required": ["courseCode"]
            }
        }
    }
]

@app.get("/api/agent/status")
def agent_status():
    load_env_files()
    gemini_key = os.environ.get("GEMINI_API_KEY", "").strip()
    groq_key = os.environ.get("GROQ_API_KEY", "").strip()
    gemini_model = os.environ.get("GEMINI_MODEL", "gemini-2.5-flash").strip()
    groq_model = os.environ.get("GROQ_MODEL", "llama-3.3-70b-versatile").strip()

    if gemini_key and groq_key:
        active_mode = "live-gemini"
        primary = "gemini"
        fallback = "groq"
    elif gemini_key:
        active_mode = "live-gemini"
        primary = "gemini"
        fallback = "none"
    elif groq_key:
        active_mode = "live-groq"
        primary = "groq"
        fallback = "none"
    else:
        active_mode = "deterministic-fallback"
        primary = "none"
        fallback = "none"

    return {
        "status": "online",
        "service": "Zaid AI Agent Gateway",
        "institution": "Prince Mugrin University (UPM)",
        "activeMode": active_mode,
        "primaryProvider": primary,
        "fallbackProvider": fallback,
        "geminiConfigured": bool(gemini_key),
        "groqConfigured": bool(groq_key),
        "geminiModel": gemini_model,
        "groqModel": groq_model
    }

@app.post("/api/agent/chat")
def agent_chat(req: AgentChatRequest):
    load_env_files()
    gemini_key = os.environ.get("GEMINI_API_KEY", "").strip()
    groq_key = os.environ.get("GROQ_API_KEY", "").strip()
    gemini_model = os.environ.get("GEMINI_MODEL", "gemini-2.5-flash").strip()
    groq_model = os.environ.get("GROQ_MODEL", "llama-3.3-70b-versatile").strip()

    if not (gemini_key or groq_key):
        return {
            "success": False,
            "code": "NO_API_KEY",
            "provider": "deterministic-fallback",
            "activeMode": "deterministic-fallback",
            "message": "No server-side LLM API key configured (set GEMINI_API_KEY or GROQ_API_KEY). Running in high-reliability deterministic mode."
        }

    # 1. Attempt Gemini if key is present
    if gemini_key:
        candidate_gemini_models = [gemini_model, "gemini-2.0-flash", "gemini-1.5-flash"]
        for g_model in candidate_gemini_models:
            try:
                url = f"https://generativelanguage.googleapis.com/v1beta/models/{g_model}:generateContent?key={gemini_key}"
                payload = {
                    "contents": [{"role": "user", "parts": [{"text": req.message}]}]
                }
                r = requests.post(url, json=payload, timeout=12)
                if r.status_code == 200:
                    data = r.json()
                    text = data.get("candidates", [{}])[0].get("content", {}).get("parts", [{}])[0].get("text", "")
                    return {
                        "success": True,
                        "provider": "gemini",
                        "model": g_model,
                        "activeMode": "live-gemini",
                        "text": text
                    }
                elif r.status_code == 404:
                    continue
            except Exception:
                pass

    # 2. Attempt Groq if key is present (or automatic fallback if Gemini failed)
    if groq_key:
        try:
            url = "https://api.groq.com/openai/v1/chat/completions"
            headers = {"Authorization": f"Bearer {groq_key}"}
            payload = {
                "model": groq_model,
                "messages": [{"role": "user", "content": req.message}],
                "tools": ZAID_PYTHON_TOOLS,
                "tool_choice": "auto"
            }
            r = requests.post(url, headers=headers, json=payload, timeout=12)
            if r.status_code == 200:
                data = r.json()
                choice = data.get("choices", [{}])[0].get("message", {})
                text = choice.get("content", "")
                tool_calls = choice.get("tool_calls", [])
                return {
                    "success": True,
                    "provider": "groq",
                    "model": groq_model,
                    "activeMode": "live-groq",
                    "fallbackFrom": "gemini" if gemini_key else None,
                    "text": text,
                    "toolCalls": tool_calls
                }
        except Exception:
            pass

    return {
        "success": False,
        "code": "API_ERROR",
        "provider": "deterministic-fallback",
        "activeMode": "provider-unavailable",
        "message": "LLM API request could not be completed. Falling back to deterministic mode."
    }

if __name__ == "__main__":
    uvicorn.run(app, host="127.0.0.1", port=8000, log_level="info")
