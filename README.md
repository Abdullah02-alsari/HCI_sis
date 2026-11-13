# UPM Course Planner

A responsive course planning system built with React 19, TypeScript, Vite, and Tailwind. It combines the uploaded UPM study plans with SIS course offerings and locally processed transcripts.

- Nine major study plans, ten versions, elective requirements, and AI co-op routes.
- A single PDF/CSV/TSV/text upload on the sign-in page, applied automatically with optional corrections.
- Green passed courses, red unavailable or blocked courses, and white eligible courses, with readable explanations.
- Own-major courses follow their first/second/summer semester in the selected study plan. Shared subjects are exempt from this season rule; section and academic checks still apply. See [term availability policy](docs/major-term-policy.md).
- Every account-visible current-term section, including closed/full classes, with actual seats, instructors, times, campus, and SIS requirements.
- Compatible sections first, optional conflict filtering, keyboard/hover calendar previews, paired math sections, and required lab/tutorial checks.
- Per-student local schedules, an 11-credit ceiling for GPA below 2 (18 otherwise), printable summaries, and calendar exports using SIS dates and Riyadh times.

This is an independent planner. Profiles, processed transcripts, and schedules stay in the browser. Local schedule confirmation does not submit registration to SIS; university authentication happens only in the separate university browser session.

## Run locally

```sh
cd main_project
npm ci
npm run dev
```

Open [localhost:5173](http://localhost:5173). Enter a student ID, select a major, and upload your transcript on the sign-in page before opening the portal. Your semester plan updates automatically. Demo profiles are available for browsing.

For a synthetic example, select the AI major and upload [fake-transcript.csv](examples/fake-transcript.csv). It contains two passed courses, one failed, one withdrawn, and one in progress. It is test data, not a real student transcript.

Use [fake-transcript-low-gpa.csv](examples/fake-transcript-low-gpa.csv) to test GPA 1.75 and the 11-hour limit. GPA must be read from the transcript or explicitly entered; missing GPA is never assumed to mean good standing. See [registration integration and data validation](docs/registration-validation.md).

The improved reader supports explicit transcript column headers and spatial PDF rows. Try [the grade-first SE example](examples/fake-transcript-grade-first.csv). **Re-upload your original transcript after updating**; imports from the old reader are not reused. See [reader corrections and format limitations](docs/transcript-reader.md).

Electrical Engineering browser-test examples: [CSV](examples/fake-transcript-ee.csv) and [PDF](examples/fake-transcript-ee.pdf), both synthetic. Use student ID **999555333**. They contain 11 attempts, 7 passed courses, GPA 3.20, and 23 completed credits. See [the EE browser test findings](docs/ee-browser-test.md).

## Verify

```sh
npm test
npm run test:e2e
npm run build
npm run lint
```

Browser tests use Microsoft Edge on Windows. On another platform, install the Playwright Chromium browser or configure `SIS_BROWSER_CHANNEL`.

## Refresh SIS data

Use the user-authenticated, read-only Node collector:

```sh
node scripts/scraper/collect_live_sis.cjs 2621
```

See [setup, transcript behavior, collection scope, and limitations](docs/course-planner.md) before refreshing. The frontend uses only a completed, count-verified snapshot. An invalid or incomplete snapshot disables section selection; legacy datasets are not a fallback.

See [study-plan sources](docs/study-plans.md) and the [original curriculum audit](docs/verification.md). Source ambiguities remain visible; university permissions, approvals, and unrecognized eligibility rules require confirmation.

See [curriculum verification and import requirements](docs/curriculum-imports.md) for Architecture, Hospitality, Accounting, Management, and the ready-to-use study-plan schema.

See the [November 13 system audit](docs/system-audit-2026-11-13.md) for corrected edge cases, production browser checks, source reconciliation and remaining data boundaries.
