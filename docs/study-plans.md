# University study plans

The uploaded curricula live in `main_project/src/data/studyPlans/`, separate from the existing semester offerings in `src/data/json/`. Each plan records its source filename, worksheet where applicable, version, semesters, prerequisite and co-requisite text, and credit totals. Every requirement has its own ID, including repeated elective placeholders.

| Major | Source | Listed required credits | Source program total |
| --- | --- | ---: | ---: |
| Artificial Intelligence, Normal | AI_study_plan_updated_8_2025_V3.xlsx, Normal | 132 | 132 |
| Artificial Intelligence, V2 | AI_study_plan_updated_8_2025_V3.xlsx, Normal V2_Coop_L8 | 132 | 132 |
| Software Engineering | BS-SE Study-Plan ABET-September-2024.pdf | 132 | 132 |
| Cyber Security & Forensic Computing | WhatsApp Image 2026-09-30 at 12.23.43 PM.jpeg | 132 | 132 |
| Architectural Engineering | AE New Study Plan.pdf | 134 | 134 |
| Civil Engineering | New Civil Eng. Study Plan- Fall 2025 (1).pdf | 137 | 137 |
| Electrical Engineering | WhatsApp Image 2026-09-30 at 12.23.59 PM.jpeg | 136 | Not stated |
| Interior Design Engineering | INTD PLAN.pdf | 136 | 136 |
| Business Analytics | Program Structure- Study Plan - Business Analytics.pdf | 122 | 122 |
| International Hospitality Management | IHM Study Plan 1.xlsx | 115, excluding elective options | Not stated |

Only majors with uploaded curricula appear in the study-plan selector. Existing departments and their scheduled sections remain accessible in the catalog. Students whose major has no supplied plan are asked to select an available major rather than being assigned another major's curriculum.

## Registration integration

- The initial plan follows the demo student's department; AI defaults to the explicitly labeled V2 worksheet. Both worksheets remain selectable.
- Plans include all courses across departments, including general education, mathematics, physics, and English.
- `View [code] sections` opens the existing catalog filtered to that exact course, preserving the calendar preview, conflict detection, math lecture/tutorial pairing, credit ceiling, and saved schedule flows.
- Missing curriculum courses are added to the catalog with an empty sections array. No CRNs, schedules, instructors, rooms, or seats are fabricated. These courses can be browsed but cannot be scheduled until real offering data is supplied.
- Required academic credits override offering dataset credits only when all supplied plan references agree. Existing section objects and course titles remain intact. This makes registration and rehydrated schedule totals consistent with the curricula, including AI 305 at 4 credits.
- Course-code identity conflicts are blocked from plan matching and credit overrides. Civil Engineering CE 201/CE 203, Electrical Engineering EE 203, Business Analytics MATH 111, and AI Normal AI 438 have different titles in the existing offering data. Their original offerings remain in the catalog, but the plan does not claim they satisfy the corresponding requirements.
- Elective placeholders remain separate requirement slots, not catalog courses. Alternatives count once. Optional training, unplaced amendments, early-exit internships, and IHM elective options are excluded from base required totals.
- Co-op replaces three elective slots with AI 493 (9 credits); it does not add 9 credits to the standard route. In Normal this replaces the two professional electives and GSOS at level 7, following the orange cell fills. In V2 this replaces the three electives at level 8, following the worksheet note. AI 394 remains as listed in both sheets.
- Prerequisite and co-requisite text is displayed from the source. It is not an eligibility validator: the project has no completed-course transcript, and the uploaded prerequisites include unresolved references. Current schedule membership is shown as registration status, not course completion.

## Source details retained for review

- AI Normal lists AI 417 / AI 418 for Deep Learning and AI 418 for Human Computer Interaction. The disputed Deep Learning use of AI 418 is retained as a source alternative but blocked from catalog matching to the HCI offering. The AI 381 prerequisite is `**`, AI 382 names itself as a co-requisite, and both level 7 professional elective rows are titled `Professional Elective I`.
- Architectural Engineering has two additional amended elective rows without semester placement or replacement instructions. They appear separately outside the 134-credit base plan. AE 312 is a prerequisite but is absent from the plan. AE and the existing ARE department are retained as distinct codes; no equivalence is assumed.
- Interior Design's year 2 semester 1 rows sum to 15 credits, while its printed subtotal says 16. The individual course rows reconcile to the stated 136-credit program total, including 3 credits for INTD 394.
- Software Engineering lists CS 332 as a prerequisite without scheduling it in the plan. Cyber Security lists FC 282 as a capstone prerequisite even though its earlier semester requirement is FC 382.
- Business Analytics includes prerequisite references to ACCT 101, BSA 223, and MGT 350 without including them as semester requirements. Its two certifications have no course code or credit value and are represented as milestones. BSA 390 belongs only to the high-diploma early-exit route.
- Hospitality lists eight elective options at levels 5 and 7 but provides no selection count or program total. They are preserved without assigning a fabricated selection quota. HOSP 110 is a genuine zero-credit field trip. GHAL XXX is the Foreign Language I placeholder; the later GHAL 103 prerequisite is preserved without inventing an equivalence.
- GIAS, ENGL, GHAL, ENGG, GEO, AE, and INTD source codes are retained. Existing ISLM, HAL, GE, and ARE offerings are not relabeled or automatically equated with them.
- The Electrical Engineering photo truncates the second prerequisite code for EE 326. Only the readable EE 231 and an explicit unreadable marker are recorded; no digits are inferred.

## Validation

Run `npm test`, `npm run test:e2e`, `npm run build`, and `npm run lint` from `main_project/`. The browser suite starts or reuses the local Vite server. On Windows it uses installed Microsoft Edge; elsewhere install Chromium with `npx playwright install chromium`. Set `SIS_BROWSER_CHANNEL` to choose another supported installed browser.

The 13 regression tests cover major coverage, eight-level structures, source totals, unique elective slots, AI alternatives and co-op, zero-credit preservation, missing offerings, section preservation, source identity conflicts, academic credits, paired conflicts, duplicate lectures, availability, time boundaries, valid demo presets, clearing persistence, and storage failures.

The 7 browser tests cover every requirement in all nine majors and both AI versions, co-op navigation, blocked identity matches, mobile width, quick-jump reset, paired add/drop, duplicate/closed section rejection, the 18-credit boundary, demo sign-in, account switching, saved schedules, confirmation, calendar download, and failed storage. The confirmation UI accurately identifies the current student and describes local browser saving.

For source-level verification, install `pdfplumber` and `openpyxl` in a separate Python environment and run:

```sh
python scripts/verify_study_plan_sources.py --sources /path/to/uploaded-plans
```

This verifier reads 361 source semester rows directly from the original PDFs and Excel files and compares codes, titles, credits, prerequisites, and co-requisites. It accepts documented spelling, case, spacing, and elective numbering cleanup. The two photographed plans and supplementary training/amendment lines require visual review. See [verification results and unresolved questions](verification.md).
