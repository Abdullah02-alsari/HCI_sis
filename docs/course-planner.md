# Transcript-aware course planner

The `raed` project now includes local transcript upload, course eligibility, live SIS offering snapshots, and interactive weekly planning. The uploaded nine-major study plans and both AI versions remain the curriculum sources.

## Student flow

1. Enter a local student ID and select a major on the sign-in page. University credentials are not requested.
2. Upload once on the sign-in page: PDF with selectable text, CSV, TSV, or text. Files are parsed locally; raw files are not sent to a server or stored. Scanned PDFs need a text export or CSV conversion.
3. Successful parsing immediately processes results, with no confirmation screen. Open the planner to see the updated plan. There is no upload control inside the portal; sign out to replace or correct your transcript. Unknown grades remain unknown; numeric scores are not assumed to be passing. Standard letter grades A through D and P/S/CR map to passed. Failed, withdrawn, incomplete, and in-progress attempts do not satisfy prerequisites. An optional expandable results table lets students correct grades/credits immediately. An invalid replacement deactivates the previous import for the current sign-in; it cannot silently reuse old course results.
4. Browse the advisor semester layout: paired semesters with code, title, credits, Pre-req, Co-req and semester totals. Green means passed; red means locked, unavailable, or needing academic clarification; white means eligible. Status text explains the reason.
5. Open course sections. Compatible sections appear first; an optional filter shows only eligible sections that fit. All closed/full sections remain accessible with the filter off. Hover or keyboard-focus previews the weekly calendar.
6. Select lecture and required lab/tutorial. Academic credits count once per course. Schedule saving checks components and eligibility; exports use source dates and Riyadh times.

See [curriculum import findings](curriculum-imports.md) for Architecture, Hospitality, Accounting, Management, and the import schema.
This is a planning tool, not a university registration endpoint. Confirmation saves locally and never enrolls, drops, or modifies classes in SIS. Seat availability is a dated snapshot and can change.

## Prerequisite behavior

The evaluator recognizes explicit course codes, AND/comma requirements, OR alternatives, parentheses, and explicit completed-credit thresholds. It checks both applicable study-plan rules and published SIS requirements. Co-requisites may be passed already or present in the current planned schedule.

Unrecognized free-text requirements, approval conditions, unreadable source text, minimum-grade prose, and unresolved course identities require academic confirmation. They are not silently treated as satisfied. Course codes are normalized for spacing and case, without assuming equivalence between different codes.

Repeated passed attempts satisfy a course once and do not double-count completed credits. A failed earlier attempt does not erase a later pass. A completed course stays green even if it has no current offering.

The original dataset's CE 201/CE 203 and other code warnings can be resolved at runtime only when a fresh SIS course title exactly agrees with the source requirement. Original curriculum JSON remains unchanged. Live SIS credits are retained instead of being overwritten by plan credits; plan totals still show the source totals separately.

## Read-only SIS collection

The supported collector is `scripts/scraper/collect_live_sis.cjs`. It discovers every subject from the actual SIS dropdown, selects term 2621 (Fall 2026–2027), clears both open-only filters, verifies extracted row counts against the displayed SIS totals, and visits each class detail screen. It records all account-visible classes, including closed/full sections, with actual seat counts, credits, instructors, dates, meeting patterns, campus, required components, enrollment requirements, descriptions, and notes.

Unknown fields are left unknown; class numbers, seat counts, rooms, or instructors are never invented. Search failures and truncated counts stop publication of the snapshot. Completed subjects can be resumed. The manifest records search scope and counts.

SIS applies the authenticated account's campus permissions. In this collection, Class Search fixes the boys' campus. The collector does not bypass that restriction. A zero-result subject means no sections visible under this account's scope, not proof that the course is unavailable at every campus.

To refresh on Windows, close any previously launched debugging session, then start a dedicated Edge profile outside the repository:

```powershell
Start-Process 'C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe' -ArgumentList '--remote-debugging-port=9223', '--user-data-dir="D:\HCI Project\.sis-browser"', 'https://sis.upm.edu.sa/psp/ps/?cmd=login&languageCd=ENG&'
```

Sign in yourself, then from the repository root run:

```sh
node scripts/scraper/collect_live_sis.cjs 2621
```

The collector resumes existing verified subjects. For a fresh refresh, move the previous `data_Schedule/live/2621` snapshot to a separate backup directory before collecting. The app switches to the new snapshot only when `manifest.complete` is true, and then excludes the legacy section datasets entirely. Rebuild for production after refreshing. A different semester requires updating the loader and semester metadata as well as the collector argument.

Do not commit the dedicated browser profile, cookies, transcript files, or university credentials. The collected files contain public-to-account class information only. The old Python/console scrapers are legacy utilities and are not the supported refresh path because their heuristics can invent missing values.

## Checks

The October 2, 2026 snapshot covers 31 searched subjects, 220 courses, and 532 account-visible sections. It includes 206 closed classes and 200 classes with zero available seats; these are overlapping counts. Forty-nine sections have multiple meeting patterns, all retained in conflict checking, previews, the schedule, and exports. INTD returned no results under this account's campus scope.

Component credits were checked again where SIS listed a zero-credit component first. Genuine zero-credit activities such as HOSP 110 remain zero. Course credit totals use the published academic units, not the first tutorial's zero units.

Run `npm test`, `npm run test:e2e`, `npm run build`, and `npm run lint` in `main_project`. Tests cover transcript parsing and automatic application, actual PDF worker extraction, prerequisite logic, unavailable sections, required components, schedule conflicts across all meeting patterns, profile isolation, source curriculum preservation, mobile width, and local saving failures.

Final validation on October 2, 2026: all 21 unit tests and all 10 browser tests passed; the production build and lint passed. Desktop and mobile layouts were visually reviewed. The build reports a bundle-size advisory; PDF parsing is loaded on demand. These checks verify the implemented behavior and collected snapshot, not future seat availability or every possible transcript format.

October 4 refactor validation: 22 unit tests and 11 browser tests passed, including the single-upload workflow, automatic PDF/CSV processing, immediate corrections, preserved results after invalid uploads, degree/subject separation, architecture links, and pending business plans. Build and lint passed. The final compact controls were additionally checked with three relevant browser tests and another build/lint run. Desktop and mobile previews were reviewed; no page-width overflow was detected at 390 pixels.

No transcript from an actual student was supplied in this task. Parsing is verified with text/PDF fixtures; students must review their own university export before applying its results. Eligibility does not replace institutional decisions about cohort rules, approved electives, transfer credits, holds, or permissions.

Catalog follow-up: the dropdown and shortcuts now use the same explicit Engineering, Computing & IT, Business & Management, Hospitality, Sciences & Preparatory Studies, and Languages & General Education groups. Every loaded subject appears once in both controls. Empty legacy prefixes such as PCOM are not shown when the current data uses PCS. BSA and IHM program filters list exact study-plan course codes across their contributing subjects. Existing saved transcripts can be reused by the same student ID at sign-in; removing one deletes its saved entries. No transcript upload appears after sign-in.

The sign-in/catalog follow-up passed all 22 unit tests and all 12 browser tests. Final transcript persistence and catalog selection changes passed additional focused browser checks; the production build and lint passed without lint warnings. Desktop and mobile previews were checked with a synthetic transcript.

November 12 update: registration selection, loaded schedules, and final saving now use a shared canonical validator. GPA below 2 is limited to 11 hours; missing GPA blocks selection rather than assuming eligibility. See [registration validation and source boundaries](registration-validation.md). The October 2 snapshot is not refreshed by this update, and legacy offering fallback is disabled.

Co-requisite correction: the collector now records unclassified SIS enrollment requirements as such instead of claiming every course reference is a prior-passing requirement. Complete matching course lists use the applicable source plan to distinguish pre/co requisites. Explicit source prerequisites and unrecognized additional conditions are not weakened. Academic validation follows the student's actual program, independently of browsing another major's plan.

November 13 update: own-major courses now follow their official plan's first/second/summer semester placement. Foreign-prefix courses in a student's plan remain shared, as requested. The student's chosen plan version and co-op route remain unchanged while browsing other majors. See [term policy and validation](major-term-policy.md). All 42 unit tests, 25 browser tests, production build and lint passed.
