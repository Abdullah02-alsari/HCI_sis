# Transcript-aware course planner

The `raed` project now includes local transcript upload, course eligibility, live SIS offering snapshots, and interactive weekly planning. The uploaded nine-major study plans and both AI versions remain the curriculum sources.

## Student flow

1. Enter a local student ID and select a major. University credentials are not requested by the planner.
2. Upload a PDF with selectable text, CSV, TSV, or text transcript. Files are parsed locally; raw files are not sent to a server or stored. Scanned PDFs need a text export or CSV conversion.
3. Review the extracted course codes, credit values, and results. Unknown grades remain unknown; numerical scores are not assumed to be passing. Standard letter grades A through D, P/S/CR initially map to passed, subject to the student's review. Failed, withdrawn, incomplete, and in-progress attempts do not satisfy prerequisites.
4. Confirm the extracted results. The browser stores the reviewed entries per student ID. Remove them through the transcript panel.
5. Browse the selected study plan. Green means successfully completed; red means requirements are missing, a rule needs review, or no usable section is loaded. White means eligible for planning. Status text explains the reason independently of color.
6. Open a course's sections. Compatible sections appear first; an optional filter shows only eligible sections that fit. All closed/full sections remain accessible when the filter is off. Hover or keyboard-focus a section to preview it in the weekly calendar.
7. Select the lecture and any required lab/tutorial. Math section coupling remains explicit. Academic credits count once per course. Confirmation checks required components and eligibility; calendar exports use actual meeting dates and Riyadh times.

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

Run `npm test`, `npm run test:e2e`, `npm run build`, and `npm run lint` in `main_project`. Tests cover transcript parsing and review, actual PDF worker extraction, prerequisite logic, unavailable sections, required components, schedule conflicts across all meeting patterns, profile isolation, source curriculum preservation, mobile width, and local saving failures.

Final validation on October 2, 2026: all 21 unit tests and all 10 browser tests passed; the production build and lint passed. Desktop and mobile layouts were visually reviewed. The build reports a bundle-size advisory; PDF parsing is loaded on demand. These checks verify the implemented behavior and collected snapshot, not future seat availability or every possible transcript format.

No transcript from an actual student was supplied in this task. Parsing is verified with text/PDF fixtures; students must review their own university export before applying its results. Eligibility does not replace institutional decisions about cohort rules, approved electives, transfer credits, holds, or permissions.
