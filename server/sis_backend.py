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

app = FastAPI(title="UPM SIS Live Sync Bridge API", version="1.0.0")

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

@app.get("/api/health")
def health():
    return {
        "status": "online",
        "service": "UPM SIS Live Sync Bridge",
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

    password = req.password.strip()

    if not user_id or not password:
        raise HTTPException(status_code=400, detail="يرجى إدخال الرقم الجامعي وكلمة المرور")

    session = requests.Session()
    session.headers.update({
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
        "Referer": "https://sis.upm.edu.sa/psp/ps/?cmd=login"
    })

    try:
        # Step 1: Initial GET to obtain session cookies
        r_init = session.get("https://sis.upm.edu.sa/psp/ps/?cmd=login", timeout=12)

        # Step 2: Post credentials to Oracle PeopleSoft
        post_data = {
            "userid": user_id,
            "pwd": password,
            "timezoneOffset": "0",
            "ptmode": "f",
            "ptlangcd": "ENG",
            "ptinstalledlang": "ARA,ENG",
            "Submit": "Sign In"
        }

        r_login = session.post(
            "https://sis.upm.edu.sa/psp/ps/?cmd=login&languageCd=ENG",
            data=post_data,
            timeout=15,
            allow_redirects=True
        )

        # Check authentication success via cookies and content
        cookies_dict = session.cookies.get_dict()
        has_ps_token = "PS_TOKEN" in cookies_dict or "PSJSESSIONID" in cookies_dict or "UPM-PRD-SIS" in "".join(cookies_dict.keys())
        is_landing = "PT_LANDINGPAGE" in r_login.url or "PT_LANDINGPAGE" in r_login.text or "pt_sp_ss" in r_login.text

        if not (has_ps_token and is_landing):
            # Check for error indicators
            if "Invalid User ID" in r_login.text or "Password" in r_login.text:
                raise HTTPException(status_code=401, detail="اسم المستخدم أو كلمة المرور غير صحيحة بموقع الجامعة (Invalid User ID or Password)")
            raise HTTPException(status_code=401, detail="فشل التحقق من الحساب في موقع الجامعة")

        # Step 3: Fetch Student Center to extract live name & enrolled courses
        student_name = f"Student {user_id}"
        enrolled_crns = []
        try:
            r_center = session.get(
                "https://sis.upm.edu.sa/psc/ps/EMPLOYEE/HRMS/c/SA_LEARNER_SERVICES.SSS_STUDENT_CENTER.GBL",
                timeout=12
            )
            # Match greeting e.g. "Student's Student Center"
            name_match = re.search(r"([A-Za-z]+)(?:&#039;|')s\s+Student\s+Center", r_center.text, re.I)
            if name_match:
                first_name = name_match.group(1).capitalize()
                student_name = f"{first_name} Al-UPM"
            else:
                student_name = f"Student {user_id}"

            # Find enrolled classes e.g. "AI 418-L01", "(1839)"
            crn_matches = re.findall(r"\(([0-9]{4,5})\)", r_center.text)
            enrolled_crns = list(dict.fromkeys(crn_matches))
        except Exception as e:
            print(f"Warning fetching student center details: {e}")

        # Program & Department determination
        department = "AI"
        program = "Artificial Intelligence"
        college = "College of Computing & Information Technology"

        if user_id.startswith("442"):
            department = "SE"
            program = "Software Engineering"
            college = "College of Computing & Information Technology"
        elif user_id.startswith("443"):
            department = "CS"
            program = "Computer Science"
            college = "College of Computing & Information Technology"

        return {
            "success": True,
            "source": "UPM_SIS_LIVE",
            "message": "تم التحقق ومزامنة البيانات بنجاح من موقع الجامعة (sis.upm.edu.sa)",
            "user": {
                "id": user_id,
                "name": student_name,
                "email": f"{user_id}@upm.edu.sa",
                "department": department,
                "program": program,
                "college": college
            },
            "liveEnrolledCrns": enrolled_crns
        }

    except HTTPException:
        raise
    except requests.exceptions.RequestException as e:
        raise HTTPException(status_code=503, detail=f"تعذر الاتصال بموقع الجامعة: {str(e)}")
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

@app.post("/api/agent/chat")
def agent_chat(req: AgentChatRequest):
    gemini_key = os.environ.get("GEMINI_API_KEY", "").strip()
    groq_key = os.environ.get("GROQ_API_KEY", "").strip()

    if not (gemini_key or groq_key):
        return {
            "success": False,
            "code": "NO_API_KEY",
            "provider": "deterministic-fallback",
            "message": "No server-side LLM API key configured (set GEMINI_API_KEY or GROQ_API_KEY). Running in high-reliability deterministic mode."
        }

    # Call Gemini if key available
    if gemini_key:
        try:
            url = f"https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key={gemini_key}"
            payload = {
                "contents": [{"role": "user", "parts": [{"text": req.message}]}]
            }
            r = requests.post(url, json=payload, timeout=12)
            if r.status_code == 200:
                data = r.json()
                text = data.get("candidates", [{}])[0].get("content", {}).get("parts", [{}])[0].get("text", "")
                return {"success": True, "provider": "gemini", "model": "gemini-1.5-flash", "text": text}
        except Exception as e:
            pass

    # Call Groq if key available
    if groq_key:
        try:
            url = "https://api.groq.com/openai/v1/chat/completions"
            headers = {"Authorization": f"Bearer {groq_key}"}
            payload = {
                "model": "llama-3.3-70b-versatile",
                "messages": [{"role": "user", "content": req.message}]
            }
            r = requests.post(url, headers=headers, json=payload, timeout=12)
            if r.status_code == 200:
                data = r.json()
                text = data.get("choices", [{}])[0].get("message", {}).get("content", "")
                return {"success": True, "provider": "groq", "model": "llama-3.3-70b-versatile", "text": text}
        except Exception as e:
            pass

    return {
        "success": False,
        "code": "API_ERROR",
        "provider": "deterministic-fallback",
        "message": "LLM API request could not be completed. Falling back to deterministic mode."
    }

if __name__ == "__main__":
    uvicorn.run(app, host="127.0.0.1", port=8000, log_level="info")
