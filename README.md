# HCI_sis - Smart SIS Course Registration Portal 🎓

An interactive, human-centered Student Information System (SIS) course registration portal and schedule builder built for **Prince Mugrin University (UPM)** (AI 418 · Human-Computer Interaction, team Synergy). See [SPEC.md](SPEC.md) for the requirements.

> This is a planning prototype. It does not submit official registrations to the university SIS, and schedules and petitions are saved in the browser.

---

## 📁 Project Directory Structure

```text
HCI_sis/
├── main_project/          # 💻 The web app: React 19 + TypeScript + Vite + Tailwind CSS 4
│   ├── src/
│   │   ├── App.tsx        #    Main state: catalog, schedule, registration checks
│   │   ├── components/    #    Screens and dialogs (catalog, calendar, study plan, Zaid assistant, ...)
│   │   ├── services/      #    Auth, transcripts, schedule storage, Zaid agent, voice, petitions
│   │   ├── server/        #    /api handlers shared by the dev server and the Vercel function
│   │   ├── utils/         #    Conflicts, prerequisites, credit policy, transcript parsing, ...
│   │   └── data/          #    Course sections (json/), study plans (studyPlans/), demo accounts, directory data
│   ├── scripts/           #    build-vercel-output.mjs, verifyLlmIntegration.cjs
│   └── tests/             #    Unit tests (node:test) and browser tests (tests/browser, Playwright)
├── server/sis_backend.py  # 🐍 Optional FastAPI bridge to the university SIS for non-demo accounts
├── scripts/               # ⚙️ Study-plan download/catalog scripts and the SIS scraper (scripts/scraper)
├── docs/                  # 📚 Audits, test notes, policies and the official study-plan sources
├── examples/              # 🧪 Fake transcripts (CSV/PDF) for testing the transcript reader
├── SPEC.md                # 📋 Project specification
└── vercel.json            # ☁️ Vercel build settings
```

The scraper writes course sections into `main_project/src/data/json/` (one file per subject), which is the only copy of the section data.

---

## 🌟 Key Features

- **Major study plans**: All nine majors from the university plans, with both AI worksheet versions, semester requirements, credits, prerequisites, co-requisites, elective slots, and co-op routes. Plan courses link to existing offered sections; courses without current sections stay visible without made-up registration data. See [curriculum sources and integration notes](docs/study-plans.md).
- **Registration checks**: prerequisites (an "A or B" prerequisite is met by either course), already-passed courses, closed sections, time conflicts, credit limit (18, or 11 when the GPA is below 2.0) and major-term offering rules.
- **Lecture + lab/tutorial coupling** for every department: when a course numbers its lectures and labs/tutorials one-to-one (L01 ↔ LB01/T01) they are added and dropped together; otherwise the student picks the lab, and the schedule cannot be confirmed until each course has its lab/tutorial.
- **Real-time calendar** with hover preview, conflict highlighting and calendar (.ics) export.
- **Transcript import** from a text PDF or CSV.
- **Zaid assistant** (Arabic/English, text and voice), the one assistant in the portal: degree progress, GPA what-ifs, priority courses, term offerings, schedule fit, credit limit, failed-course impact, prerequisites, faculty lookups and hands-free add/drop with confirmation. Uses Gemini/Groq when an API key is set, otherwise built-in rules. Its answers use the same calculations as the rest of the app. `tests/zaidConversations.test.mjs` runs the real assistant against a bank of English and Arabic questions.
- **Plan insights** panel: priority courses and estimated term offerings for the student's selected plan (formerly the AI Academic Advisor; its chat was merged into Zaid).
- **Override petition** (Screen S4): saved in the browser with a reference number and prepared as an email for the student to send to the department chair.

---

## 🚀 Getting Started

### 1. Web application

```bash
cd main_project
npm install
npm run dev          # http://localhost:5000
npm test             # unit tests
npm run test:e2e     # browser tests (Edge on Windows; set SIS_BROWSER_CHANNEL=chrome to use Chrome)
npm run build        # type-check and production build
npm run lint
```

**Signing in**

| Account | Student ID | Password |
|---|---|---|
| Tariq Al-Mansoor (EE) | 4310001 | `Demo@2026` |
| Sarah Al-Harbi (AI) | 441019283 | `Demo@2026` |
| Sara Al-Otaibi (SE) | 442005511 | `Demo@2026` |
| Faisal Al-Harbi (FC) | 443007890 | `Demo@2026` |

These are synthetic demo accounts. Any other student can upload their own transcript (PDF/CSV) on the sign-in page and then sign in with the student ID on it; that creates a local profile in this browser only.

### 2. API and AI keys (optional)

The app's `/api` endpoints (sign-in, Zaid language-model gateway, text-to-speech) live in `main_project/src/server/apiHandlers.ts`. The dev server serves them, and production builds package them as a Vercel function.

Copy `.env.example` to `.env` (in the repository root, `server/` or `main_project/`) and set any of:

- `GEMINI_API_KEY` / `GROQ_API_KEY`: turn on the live language model for Zaid (without them Zaid uses built-in rules).
- `SIS_BACKEND_URL`: address of `server/sis_backend.py` (e.g. `http://127.0.0.1:8000`) to try non-demo accounts against the university SIS. Start it with `pip install fastapi uvicorn requests && python server/sis_backend.py`.

On Vercel, set the same variables in the project settings.

### 3. Deploying to Vercel

`npm run build` runs `scripts/build-vercel-output.mjs`, which on Vercel writes `.vercel/output` in the [Build Output API](https://vercel.com/docs/build-output-api/v3) format: the static site plus one function that serves `/api/*`. Run `npm run build:vercel` to produce the same output locally.

### 4. SIS scraper

```bash
cd scripts/scraper
pip install -r requirements.txt
playwright install chromium
cp .env.example .env
python scrape_sis.py            # or: python scrape_sis.py --gen-ed
python parse_data.py            # writes main_project/src/data/json/*.json
```

---

## 🛠️ Tech Stack

- **Frontend**: React 19, TypeScript, Vite 8, Tailwind CSS 4, Lucide React, pdf.js
- **API**: Node handlers (`src/server/`) run by the Vite dev server and a Vercel function; optional FastAPI bridge (`server/`)
- **AI**: Gemini (`gemini-2.5-flash`) with Groq fallback, plus deterministic tools
- **Scraper & data pipeline**: Python 3.12, Playwright
- **Tests**: node:test unit tests, Playwright browser tests


## Ziyad, the voice and avatar assistant

Ziyad is the portal's single assistant (it replaced Zaid, the advisor drawer's chat and the old avatar studio).

- **Avatar:** a human 3D model (`main_project/public/ziyad/ziyad.glb`, made with Avaturn) with blinking, eye movement, moods and lip-sync driven by the audio. If the file is missing or the avatar is switched off, a glowing orb is shown instead.
- **Voice or text, 14 languages:** Arabic, English, Urdu, Indonesian, Turkish, Bengali, Persian, French, Japanese (including romaji), Korean, Spanish, Russian, Chinese and Hindi. The language is detected automatically or chosen from the menu. Arabic and English run natively; other languages are translated through Groq and back.
- **Services:** Groq `openai/gpt-oss-120b` (falls back to `openai/gpt-oss-20b`) for answers and translation, Groq Whisper for speech-to-text, and voices from Fish Audio (first), Azure Speech, Microsoft Edge neural voices or the browser, in that order.
- **Using it:** click the floating orb or press Alt+V. The minus button minimises it without stopping a conversation, so you can keep talking while you browse. The repeat button turns on hands-free mode. Esc stops it speaking.
- **Config:** see `.env.example` (GROQ_*, FISH_*, ZIYAD_FISH_VOICE_ID, AZURE_SPEECH_*). `.env` is git-ignored.
