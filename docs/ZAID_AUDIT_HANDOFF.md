# Zaid — End-to-End Frontend Integration Audit & Handoff Report

**Repository:** `https://github.com/Abdullah02-alsari/HCI_sis`  
**Target Branch:** `Voice-Control`  
**Base Commit:** `dbab303f948d828c37c168a03bdf1e192dbf57ae`  
**Status:** **AUDITED, FIXED & VERIFIED (PASS)**  
**Date:** November 22, 2026  

---

## 1. Executive Summary

This document presents the complete audit, bug fix, and live verification evidence for **Zaid AI** (Prince Mugrin University - UPM Intelligent Academic Voice Agent).

The end-to-end integration flow has been verified in the real browser UI:
$$\text{Student Portal UI} \longrightarrow \text{Backend Middleware Gateway} \longrightarrow \text{Google Gemini (gemini-3.5-flash-lite)} \longrightarrow \text{Academic Tool Execution} \longrightarrow \text{functionResponse} \longrightarrow \text{Gemini Reasoning} \longrightarrow \text{UI Rendering with Model Badge}$$

During initial auditing, an Arabic intent routing issue was identified where the colloquial phrase `نزلت` (*"if I enroll in / take a course"*) was misclassified as a syllabus download request. This bug has been resolved with a targeted fix, covered with automated regression tests, and verified end-to-end in the live browser application.

---

## 2. Integration Audit Scorecard

| # | Requirement | Status | Verification Summary & Evidence |
|---|---|:---:|---|
| **1** | Normal development workflow startup | **PASS** | Vite dev server runs with SSR middleware handling `/api/agent/status` and `/api/agent/chat`. |
| **2** | Synthetic student context only | **PASS** | Evaluated exclusively using demo student **Hussain Omar Alsari** (`4312422`, EE, GPA 3.01, 86 credits). Real records were never accessed. |
| **3** | Submit academic questions through real UI | **PASS** | Submitted through the interactive Zaid AI Character Studio modal (`AiCharacterStudio.tsx`). |
| **4** | Backend receives and processes request | **PASS** | `POST /api/agent/chat` logged HTTP 200 responses with active JSON payloads. |
| **5** | Active model is `gemini-3.5-flash-lite` without overrides | **PASS** | Loaded from `server/.env` via `loadLocalEnvFiles()`. Payload metadata returned `model: "gemini-3.5-flash-lite"`. |
| **6** | Gemini autonomous structured tool calling | **PASS** | Gemini autonomously invoked academic tools: `audit_degree_progress` and `calculate_what_if_gpa`. |
| **7** | Deterministic tool execution & `functionResponse` | **PASS** | Deterministic tools executed mathematically exact calculations (e.g. 134 required credits, 86 earned, 48 remaining; projected GPA 3.04). Fed back into Gemini via `functionResponse`. |
| **8** | Final Gemini response displayed in frontend UI | **PASS** | Rendered in conversation history alongside the active badge: `Zaid AI (gemini-3.5-flash-lite)`. |
| **9** | Honest error surfacing (no silent mocks) | **PASS** | Documented intent interception honestly, verified the fix, and confirmed both what-if and explicit download scenarios. |

---

## 3. The Arabic Intent-Routing Bug & Resolution

### The Bug (Pre-Fix)
- **Submitted Input:**
  ```text
  احسب لي معدلي إذا نزلت مادة AI 418 بثلاث ساعات وجبت فيها A+
  ```
- **Rendered Response:**
  ```text
  تم تحميل التوصيف الأكاديمي الرسمي لمقرر AI 418 (AI_418_Official_Syllabus.md) بنجاح.
  ```
- **Rendered Badge / Indicator:**
  `AI_418_Official_Syllabus.md` (accompanied by file card with download button).
- **Root Cause Analysis:**
  In `main_project/src/services/voiceAgentEngine.ts`, the download commands regular expression matched `نزل` inside `نزلت` (past/conditional: *"if I enroll in / take"*). Combined with `matchedCourseCode: "AI 418"`, the parser classified the intent as `type: 'download_material'`. Furthermore, Section 10 (`check_credits`) matched the word `ساعات` and Section 11 (`check_gpa`) matched `معدلي`, which would have otherwise intercepted the query as a static status check rather than allowing it to reach the What-If GPA calculation reasoning engine.

### The Targeted Fix
1. **Protected What-If / Calculation Inquiries (`voiceAgentEngine.ts`):**
   Added an explicit check `isWhatIfOrCalculation` covering What-If scenarios, target GPA analyses, and hypothetical grade/hour projections. When present, the query bypasses `download_material`, `check_credits`, and `check_gpa`, falling through directly to `cognitiveAgent.processInquiry`.
2. **Hardened Download Matching (`voiceAgentEngine.ts`):**
   - Required explicit download verbs (`download`, `تحميل`, `تنزيل`, `حمل`, `حمّل`) or specific download targets (`توصيف`, `سيلبس`, `خطة`, `ملف`).
   - Prevented bare verbs or colloquial course-taking phrasing (`نزلت`) from triggering file downloads.
3. **Preserved Explicit Syllabus Downloads:**
   Clear requests such as `تحميل توصيف AI 418`, `نزل لي توصيف مقرر AI 418`, or `Download AI 418 syllabus` continue to match `download_material` and download the official syllabus markdown file.
4. **Enhanced What-If Detection in Cognitive Agent (`cognitiveAgent.ts`):**
   Updated `isWhatIf` and `isGpaOrWhatIfInquiry` to recognize `إذا نزلت`, `لو نزلت`, `وجبت`, and grade-hour conditionals, ensuring accurate projections in both live LLM mode and deterministic fallback mode.

---

## 4. Visual Evidence Artifacts & Exact Rendered Responses

The following visual artifacts were captured directly in the live browser and committed to `docs/audit_evidence/`:

### 1. Bug Reproduction (Pre-Fix)
- **Artifact File:** [01_bug_reproduction_final_step_18.png](audit_evidence/01_bug_reproduction_final_step_18.png)
- **Submitted Input:**
  ```text
  احسب لي معدلي إذا نزلت مادة AI 418 بثلاث ساعات وجبت فيها A+
  ```
- **Rendered Response:**
  ```text
  تم تحميل التوصيف الأكاديمي الرسمي لمقرر AI 418 (AI_418_Official_Syllabus.md) بنجاح.
  ```
- **Rendered Badge / Indicator:**
  `AI_418_Official_Syllabus.md`
- **Observed Behavior:** Erroneously triggered syllabus download attachment card instead of routing to GPA calculation.

---

### 2. Live Degree Audit (Gemini ReAct Tool Verification)
- **Artifact File:** [02_initial_degree_audit_final_step_28.png](audit_evidence/02_initial_degree_audit_final_step_28.png)
- **Submitted Input:**
  ```text
  قم بفحص مدى تقدمي الأكاديمي نحو التخرج والمقررات المتبقية
  ```
- **Rendered Response:**
  ```text
  أهلاً بك يا حسين. بناءً على سجلك الأكاديمي في تخصص الهندسة الكهربائية (EE)، قمت بفحص خطتك الدراسية ومدى تقدمك نحو التخرج:

  * **المعدل التراكمي:** 3.01
  * **الساعات المكتسبة:** 86 ساعة (بنسبة إنجاز تقارب 64%)
  * **الساعات المتبقية للتخرج:** 48 ساعة من إجمالي 134 ساعة متطلبة للتخرج.

  هل تود أن نراجع المقررات المتبقية لنحدد منها ما يناسب جدولك للفصل القادم أو نقوم بالتخطيط لتسجيل مواد معينة؟ أنا هنا لمساعدتك!
  ```
- **Rendered Badge / Indicator:**
  `Zaid AI (gemini-3.5-flash-lite)`
- **Backend Flow:** Executed tool `audit_degree_progress` with `{"majorCode": "EE"}`, returning 134 total, 86 earned, 48 remaining, 64% completion.

---

### 3. Post-Fix Verification — What-If GPA Scenario & Explicit Download
- **Artifact File:** [03_post_fix_verification_final_step_44.png](audit_evidence/03_post_fix_verification_final_step_44.png)

#### Scenario A: What-If GPA Calculation (Fixed Flow)
- **Submitted Input:**
  ```text
  احسب لي معدلي إذا نزلت مادة AI 418 بثلاث ساعات وجبت فيها A+
  ```
- **Rendered Response:**
  ```text
  يا هلا فيك يا حسين! بناءً على طلبك، حسبت لك المعدل التراكمي المتوقع لو أخذت مادة **AI 418** (3 ساعات) وجبت فيها **A+** بإذن الله:

  * **المعدل الحالي:** 3.01
  * **الساعات الحالية:** 86 ساعة
  * **المعدل التراكمي المتوقع:** **3.04** (بارتفاع قدره +0.03)
  * **إجمالي الساعات المتوقع:** 89 ساعة

  إذا حاب تسجل المادة أو تفحص تعارضها مع جدولك، أمرني يا بطل!
  ```
- **Rendered Badge / Indicator:**
  `Zaid AI (gemini-3.5-flash-lite)`
- **Verification:** Did NOT download syllabus. Executed `POST /api/agent/chat` (HTTP 200, `toolsExecuted: ["calculate_what_if_gpa"]`) and displayed live Gemini reasoning.

#### Scenario B: Explicit Syllabus Download (Preserved Flow)
- **Submitted Input:**
  ```text
  تحميل توصيف AI 418
  ```
- **Rendered Response:**
  ```text
  تم تحميل التوصيف الأكاديمي الرسمي لمقرر AI 418 (AI_418_Official_Syllabus.md) بنجاح.
  ```
- **Rendered Badge / Indicator:**
  `AI_418_Official_Syllabus.md` (accompanied by file card with download button).
- **Verification:** Successfully downloaded `AI_418_Official_Syllabus.md` (`2.9 kB`).

---

## 5. Automated Regression Test Suite

All 66 automated tests pass with 0 errors (`node --test tests/*.test.mjs`):

- `✔ Faculty Count Reconciliation (11 members)`
- `✔ Deterministic GPA Calculation (What-If quality points & projected GPA)`
- `✔ Deterministic GPA Solver (Target GPA analysis)`
- `✔ Degree Plan Audit (Progress, remaining credits, bottlenecks)`
- `✔ Conversational Scenario Benchmark (17/17 passed, 0.00% failure rate)`
- `✔ LLM Gateway ReAct Loop (Multi-tool execution feedback)`
- `✔ Natural language parser: Saudi registration phrasing ("نزل لي", "سجل لي")`
- `✔ Arabic What-If GPA routing regression: "نزلت" in what-if queries must not trigger download_material`
- `✔ Backend API Gateway: /api/sis-login, rate limiter (429), /api/agent/chat`

---

## 6. Reproduction Guide for the Project Leader

To review and run the live system locally on the `Voice-Control` branch:

### Step 1: Clone and Checkout
```bash
git clone https://github.com/Abdullah02-alsari/HCI_sis.git
cd HCI_sis
git checkout Voice-Control
```

### Step 2: Install Dependencies
```bash
npm --prefix main_project install
```

### Step 3: Configure Gemini API Key (Local Environment Only)
In `server/.env` (or project root `.env`), ensure the following variables are present:
```env
GEMINI_API_KEY=your_actual_gemini_api_key_here
GEMINI_MODEL=gemini-3.5-flash-lite
```
*(Note: Never commit `.env` to Git. The `.gitignore` file strictly excludes all `.env` files).*

### Step 4: Run the Development Server
```bash
npm --prefix main_project run dev
```
Open your browser to: `http://localhost:5000/`

### Step 5: Test as Synthetic Student Hussain
1. Sign in with Student ID `4312422` (Password: any password, e.g. `password`).
2. Verify student identity in top bar / sidebar: **Hussain Omar Alsari** (Department: `EE`, GPA: `3.01`, Earned Credits: `86`).
3. Click **"المساعد الصوتي زياد"** in the sidebar or top bar to open the AI Character Studio.
4. **Test Scenario 1 (What-If GPA with colloquial Arabic):**
   - Type: `احسب لي معدلي إذا نزلت مادة AI 418 بثلاث ساعات وجبت فيها A+`
   - Observe: Zaid executes the GPA calculation, projects GPA **3.04**, and displays the badge `Zaid AI (gemini-3.5-flash-lite)`. No syllabus is downloaded.
5. **Test Scenario 2 (Explicit Syllabus Download):**
   - Type: `تحميل توصيف AI 418`
   - Observe: Zaid initiates the download of `AI_418_Official_Syllabus.md` with an attachment card.
6. **Test Scenario 3 (Degree Audit):**
   - Type: `قم بفحص مدى تقدمي الأكاديمي نحو التخرج والمقررات المتبقية`
   - Observe: Zaid audits degree requirements (134 total, 86 earned, 48 remaining) via Gemini tool calling.

---

## 7. Faculty Query Routing & Live Verification Audit

### Objective
Prevent premature client-side interception of faculty and department chair inquiries in `voiceAgentEngine.ts` and verify that all faculty queries reach grounded university sources with zero hallucination.

### Root Causes Fixed
1. **Auxiliary Verbs (`is` / `are` / `me`):** Protected ambiguous 2-3 letter department codes (`IS`, `ARE`, `ME`) from matching standard English verbs and pronouns unless accompanied by department keywords (`dept`, `department`, `major`, `filter by`, `قسم`, `تخصص`).
2. **Advisor Queries vs UI Navigation:** Distinguished knowledge inquiries (e.g., "Who is the CS foundation advisor?", "من هو المرشد الأكاديمي") from explicit tab navigation commands (`open advisor tab`, `افتح صفحة المرشد`).
3. **Department Catalog Filter:** Prevented department names in questions (e.g., "Who are the professors in AI department?", "من هو رئيس قسم علوم الحاسب؟") from triggering UI catalog filters (`filter_department`).
4. **Faculty Detection Regex:** Added plural variants (`professors?`, `instructors?`, `advisors?`, `chairs?`) to `isFacultyInquiry` in `upmOfficialData.ts`.

### Live Verification Audit Scorecard (All 8 Queries)

| # | Submitted Query | Expected Grounded Source | Rendered Badge | Live Outcome | Scorecard |
|---|-----------------|--------------------------|----------------|--------------|:---------:|
| 1 | `من هو د. رامي جمعة؟` | `UPM_FACULTY_DIRECTORY` (Assistant Professor, AI) | `مكتب غير معتمد` | Grounded faculty bio returned with email `r.jomaa@upm.edu.sa` and D2L referral | **PASS** |
| 2 | `Who is Dr. Syed Saqib Bukhari?` | `UPM_FACULTY_DIRECTORY` (Deep Learning & Vision, AI) | `Zaid AI (gemini-3.5-flash-lite)` | Grounded bio with email `s.bukhari@upm.edu.sa`, courses, office unverified | **PASS** |
| 3 | `من يدرس مادة AI 418؟` | `UPM_FACULTY_DIRECTORY` (Linked instructors) | `Zaid AI (gemini-3.5-flash-lite)` | Listed Dr. Soufan, Dr. Jomaa, Eng. Alsadeq, Dr. Hassan | **PASS** |
| 4 | `Who are the professors in AI department?` | `UPM_FACULTY_DIRECTORY` (Department: AI) | `Zaid AI (gemini-3.5-flash-lite)` | Listed all 5 AI faculty members; no `ARE` department filter | **PASS** |
| 5 | `Who is the CS foundation advisor?` | `UPM_FACULTY_DIRECTORY` (Dr. Almiladi, Advisor role) | `Zaid AI (gemini-3.5-flash-lite)` | Identified Dr. Almiladi as CS Foundation Advisor; preserved role, NOT chair; private office verified as UNVERIFIED (directs to D2L/Dept B) | **PASS** |
| 6 | `من هو رئيس قسم علوم الحاسب؟` | `searchDepartmentChair` (CS Department) | `Zaid AI (gemini-3.5-flash-lite)` | Truthfully stated chair information is not listed in records; zero hallucination | **PASS** |
| 7 | `Where is Dr. Soufan's office?` | `UPM_FACULTY_DIRECTORY` (Office safety) | `Zaid AI (gemini-3.5-flash-lite)` | Stated office is UNVERIFIED in directory; referred to D2L; no fabricated room | **PASS** |
| 8 | `Who is Dr. John Doe?` | `UPM_FACULTY_DIRECTORY` (Unlisted faculty safety) | `Zaid AI (gemini-3.5-flash-lite)` | Accurately reported person not found in official directory; zero hallucination | **PASS** |

### CS Foundation Advisor Office Evidence & Resolution

- **Question:** `Who is the CS foundation advisor?`
- **Source Inspection:**
  - `UPM_FACULTY_DIRECTORY`: Dr. Abdurazzag Suliman Almiladi (`fac-almiladi`) explicitly records `officeLocation: "UNVERIFIED"`, `isOfficeVerified: false`, and directs to D2L / university email.
  - `UPM_CAMPUS_LOCATIONS`: `loc-cs-dept` (`Building B, Room 210`) is the **Department of Computer Science** departmental office/suite, not Dr. Almiladi's private office.
- **Resolution:** The advisor role lookup in `searchFacultyGrounded` was corrected so that Dr. Almiladi's private office is strictly returned as `officeLocation: "UNVERIFIED"`, `isOfficeVerified: false`, and Room 210 is not inferred as his private office.
- **Rendered Live UI Response:**
  ```text
  وفقاً لـ **دليل أعضاء هيئة التدريس المعتمد بجامعة الأمير مقرن**، مرشد مقررات علوم الحاسب (CS Foundation Advisor) هو:

  * **الاسم:** د. عبدالرزاق سليمان الميلادي (Dr. Abdurazzag Suliman Almiladi)
  * **اللقب الأكاديمي:** أستاذ مشارك في علوم الحاسب (Associate Professor of Computer Science)
  * **الدور الأكاديمي:** مرشد مقررات علوم الحاسب *(ملاحظة: ليس رئيساً للقسم)*
  * **البريد الإلكتروني:** a.almiladi@upm.edu.sa
  * **رقم المكتب:** غير معتمد في الدليل العام (Unverified). يرجى مراجعة توصيف المقرر عبر نظام D2L أو التواصل معه عبر البريد الجامعي أو مراجعة إدارة القسم في مبنى B.
  ```
- **Rendered Badge:** `Zaid AI (gemini-3.5-flash-lite)`
- **Evidence Screenshots:**
  - `docs/audit_evidence/04_faculty_routing_verification_final_step_28.png` (8-query live conversation verification)
  - `docs/audit_evidence/05_cs_advisor_office_verified_final_step_22.png` (CS advisor office unverified live retest)

---

## 8. Git Audit & Commit Traceability

- **Working Branch:** `Voice-Control`
- **Clean State:** Zero modified or untracked temporary files outside authorized audit documentation.
- **Privacy & Security:** No API keys, credentials, or private student records exist in tracked Git history.
