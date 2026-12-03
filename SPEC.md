# AdaptiveSIS — Project Specification (SPEC.md)
**Course:** AI 418 · Human-Computer Interaction (Dr. Othman Soufan, UPM)  
**Team:** Synergy (Group 1) — Abdullah Omar Alserri (4211780, Leader), Raed Al-Emsbahi (4110914)  
**Target Persona:** Sarah Al-Harbi (Junior AI student, high stress during registration rush, bilingual Arabic/English)

---

## 1. Core System Requirements (Carried from M2 R1–R9)
1. **Login & Transcript Import (Screen S1):** Bilingual Arabic/English login page supporting UPM SIS credentials or direct PDF/CSV official transcript upload (`pdfjs-dist` parser) with dark/light theme toggle.
2. **Course Catalog & Visual Weekly Timetable (Screen S2):** Interactive course catalog across all 9 UPM majors synchronized with a Sunday–Thursday weekly calendar grid; live hover ghost preview shows section placement and real-time time-overlap detection.
3. **Coupled Sections & Error Recovery (Screen S3):** Automatic coupling of lecture sections with mandatory paired labs/tutorials; closed/full sections or schedule conflicts trigger clear error notices with instant alternative section choices without purging the student's cart.
4. **Digital Department Chair Override Petition (Screen S4 ★):** Asynchronous override petition modal enabling students blocked by capacity or prerequisite holds to submit formal justification to the department chair without physical campus visits.
5. **Registration Confirmation & Summary Receipt (Screen S5):** Explicit schedule verification and confirmation modal displaying enrolled CRNs, total credits, academic standing policy compliance, and printable/exportable confirmation receipt.
6. **Arabic RTL Localization & WCAG 2.2 AA Accessibility (Screen S4-AR & Global):** Full RTL layout mirroring, explicit button names/ARIA labels for NVDA screen readers, dual-coded status indicators (icon + text + color), and >= 4.5:1 contrast across light and dark themes.

---

## 2. Two Intelligent Layers Specification
- **Layer 1 — Adaptive Interface & Academic Engine (`eligibility.ts`, `creditPolicy.ts`, Plan insights panel `AiAdvisorDrawer.tsx`):**
  - Automatically unlocks/locks courses based on parsed transcript prerequisites/co-requisites, enforces major-term offering rules, restricts maximum registration load to 11 credits when CGPA < 2.0 (Academic Probation), and suggests optimal remaining courses.
  - Plan insights shows priority courses and estimated term offerings without a separate chat; its questions are answered by Zaid (Layer 2), so there is one assistant and one set of numbers.
- **Layer 2 — Conversational & Voice Assistant "Zaid" (`AiCharacterStudio.tsx`, `voiceAgentEngine.ts`, `agentLlmGateway.ts`):**
  - Bilingual (Arabic `ar-SA` & English `en-US`) conversational and Web Speech API voice assistant powered by Gemini (`gemini-2.5-flash` / fallback deterministic tools) capable of multi-turn What-If GPA simulation, degree auditing, priority courses, term offerings, schedule-fit and credit-limit questions, failed-course impact, grounded faculty directory lookups, and hands-free UI actions.
  - All numbers come from the same rules the interface uses (`utils/studyPlan` `getGraduationProgress`, `utils/creditPolicy`, `utils/conflictDetector`, `utils/prerequisites`); questions are recognized from the whole sentence (`services/assistantIntent.ts`) before command keywords.
  - Safety/Repair Behavior: Displays explicit uncertainty warnings (`UNVERIFIED` office locations, clarification prompts for ambiguous inputs) and requires user confirmation before modifying enrolled schedules.


## Ziyad, the voice and avatar assistant

Ziyad is the portal's single assistant (it replaced Zaid, the advisor drawer's chat and the old avatar studio).

- **Avatar:** a human 3D model (`main_project/public/ziyad/ziyad.glb`, made with Avaturn) with blinking, eye movement, moods and lip-sync driven by the audio. If the file is missing or the avatar is switched off, a glowing orb is shown instead.
- **Voice or text, 14 languages:** Arabic, English, Urdu, Indonesian, Turkish, Bengali, Persian, French, Japanese (including romaji), Korean, Spanish, Russian, Chinese and Hindi. The language is detected automatically or chosen from the menu. Arabic and English run natively; other languages are translated through Groq and back.
- **Services:** Groq `openai/gpt-oss-120b` (falls back to `openai/gpt-oss-20b`) for answers and translation, Groq Whisper for speech-to-text, and voices from Fish Audio (first), Azure Speech, Microsoft Edge neural voices or the browser, in that order.
- **Using it:** click the floating orb or press Alt+V. The minus button minimises it without stopping a conversation, so you can keep talking while you browse. The repeat button turns on hands-free mode. Esc stops it speaking.
- **Config:** see `.env.example` (GROQ_*, FISH_*, ZIYAD_FISH_VOICE_ID, AZURE_SPEECH_*). `.env` is git-ignored.
