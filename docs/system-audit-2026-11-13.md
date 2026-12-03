# System audit — November 13, 2026

> **Update, December 3, 2026.** Parts of this record no longer match the code:
> - There is no `npm run test:production` script and no production browser suite in `main_project/tests/browser`; use `npm run build` and `npm run test:e2e` (the browser suite starts its own dev server on port 5173; the normal dev server uses port 5000).
> - The loaded section data is `main_project/src/data/json/` (19 subject files, about 100 offered courses and 241 sections). The 220-course / 532-section manifest check described below is not in the current test suite.
> - Sign-in now requires the demo password (`Demo@2026`) for demo accounts, and other IDs need an uploaded transcript; `/api` works in production through a Vercel function. See the repository README.

Scope: the local web planner, transcript import, profiles, curriculum/source mapping, semester eligibility, prerequisites/co-requisites, GPA limits, section availability, conflicts, persistence, confirmation and calendar export. Synthetic transcripts were used throughout; no real student's transcript or university session was needed or added to Git.

## Corrections

- Single-course tables now identify grade and credit columns even when those columns precede the course code or separate subject/number fields. Previously a valid grade-first export could become unreadable or lose its credits. Existing side-by-side PDF table handling is retained.
- The student's actual plan version and standard/co-op route are saved per student, major and local/demo mode. They survive reload, sign-out/sign-in and browsing another major. Invalid saved preferences fall back to the student's own default plan. Failed browser storage is reported.
- Confirmation displays every meeting pattern, date range, room and instructor for a section, rather than only its first meeting. Local saving is labeled clearly; placeholder student identities and official-enrollment wording were removed from the confirmation receipt.
- The catalog marks a course red when all source sections are unavailable, even when academic prerequisites are satisfied. Passed courses stay green. Source class statuses remain intact.
- Demo sign-in handles blocked storage with a visible error instead of an unhandled rejected promise. PDF loading tasks are destroyed even when a malformed file fails to open; a later valid upload still works.
- Updated Vite from 8.3.0 to 8.3.8 and source-map-js from 1.2.1 to 1.2.2, including their necessary dependency-lock updates. The minimum Vite dependency is now `^8.3.8`. Registry audit after the update reports zero known vulnerabilities.
- Added a repeatable production browser suite that tests compiled assets and the actual PDF worker, alongside the development-server suite.

## Source verification

The existing verifier reconciled 361 directly extractable semester rows against the supplied originals: code, title, credits, prerequisite and co-requisite cells. The EE and FC photographs were also inspected against their plan records; unreadable text and source inconsistencies remain explicit review cases. No uncertain prerequisite was replaced with a guess.

The snapshot integrity tests check all 31 source subjects, 220 offered courses and 532 sections against the manifest. Tests also check all nine supplied majors, eight regular levels, both AI versions, co-op replacements and credit totals. This audit does not refresh the October 2, 2026 Fall snapshot.

## Reproduce

Final results: 44/44 unit tests, 31/31 development browser tests and 15/15 production browser tests passed. TypeScript/production build and lint passed; `npm audit` reported zero known vulnerabilities. Mobile width was checked at 390 pixels, including the confirmation dialog, and browser error capture covered the transcript and storage failure cases.

Run from `main_project`:

```sh
npm ci
npm test
npm run test:e2e
npm run test:production
npm run lint
npm audit
```

Browser tests use Microsoft Edge on Windows by default. `test:production` builds the app and serves compiled assets on localhost:4173; the normal browser suite uses localhost:5173. Production artifacts are isolated from development-test artifacts and ignored by Git.

## Remaining boundaries

- This is a local planner; it does not authenticate university accounts or submit official registrations. SIS seats/statuses can change after collection.
- Official CS, Accounting and Management plan files remain pending. The UI exposes that state instead of assigning another program's curriculum.
- Scanned image-only PDFs and unrecognized transcript layouts require a text PDF/CSV export. Ambiguous identity, grades, prerequisites, approvals and semester placement are not assumed to be valid.
- Source uncertainty such as the unreadable additional EE 326 prerequisite and the FC 491 reference to FC 282 requires university clarification. Original source records are preserved.
- The build retains its existing bundle-size advisory. Successful tests and a zero-vulnerability registry result do not prove that every possible input or future dependency vulnerability is covered.
