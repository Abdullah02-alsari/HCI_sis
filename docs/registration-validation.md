# Registration and data validation — November 12, 2026

The interface now uses one canonical registration engine (`src/services/registrationService.ts`) for selecting sections, computing academic credits, checking loaded schedules, and validating final saves. This integrates project functions and data; it does not authenticate or register students in the university SIS.

## GPA policy requested for this project

- Cumulative GPA below 2: at most 11 academic credit hours, inclusive. An attempted excess displays: `معدلك أقل من 2: الحد الأعلى 11 ساعة. راجع القبول والتسجيل لطلب أكثر من ذلك.`
- GPA exactly 2 or above: the existing 18-hour planning ceiling applies.
- Missing, nonnumeric, or invalid GPA: no assumed good standing; selection and confirmation are blocked until a valid GPA is supplied at sign-in.
- Explicit cumulative-GPA metadata is parsed from transcripts. GPA is never calculated from a partial list of course grades. A missing/ambiguous GPA requires the student to enter the actual value; the interface labels that value as student-provided. GPA imported from explicit transcript metadata is displayed as read from the transcript.
- Lecture/lab/tutorial components count a course's academic credits once. The same policy applies in the header, on selection, after reload, and when confirming a saved schedule.

This implements the requested project rule. It is not a claim that every university academic regulation has been implemented.

## Student-data correctness

Students explicitly select their major. An explicit student ID extracted from a transcript must match the entered ID; conflicting student IDs block entry. Parsed results with unknown grades remain unknown. A letter appearing in an unstructured course title is not treated as a passing grade.

Profile switching opens only an existing local profile and preserves its selected program; it no longer invents an AI degree, university email, or good standing for arbitrary IDs. Demo profiles are explicitly marked as synthetic, and their schedules use separate storage keys. A student whose ID happens to match a demo ID does not inherit a demonstration schedule. Malformed cached transcript records are ignored safely.

The planner remains local to the browser. These checks do not verify a student's university identity or prevent a browser owner from modifying their own local data. No real transcripts, account cookies, or passwords are committed.

## Course-data correctness

Only the completed, count-verified SIS snapshot supplies selectable sections. The runtime verifies subject/course/section counts, unique course codes and CRNs, course-to-subject mapping, published credit values, and known class statuses. Invalid or incomplete snapshots fail closed; there is no automatic fallback to the old heuristic datasets. Missing credits/status are not invented as three credits/open.

Selection resolves the course and CRN against this catalog; UI-supplied credits, times, or titles are not authoritative. Final save rechecks eligibility, every meeting pattern, duplicate section types, required components, paired math sections, student ID consistency, and the current GPA ceiling. Obsolete saved CRNs require clearing the old schedule. Curriculum-only courses retain no fake class numbers or seats.

The snapshot is dated **October 2, 2026**, covering **31 searched subjects, 220 offered courses, and 532 sections**, within the authenticated account's boys-campus scope. It was audited, not refreshed from SIS on November 12. Published seats and availability can subsequently change. Missing Accounting/Management official plans and unresolved curriculum identities remain explicitly identified rather than guessed.

The source verifier rechecked **361 rows** against supplied PDF/Excel files (course code, title, credits, prerequisites and co-requisites). EE and FC photographed sources retain their previously documented visual-review requirements; automated PDF/Excel verification does not claim to verify those photographs.

## Testing

`npm test`, `npm run test:e2e`, `npm run build`, and `npm run lint` are the verification commands. Tests cover the inclusive 11-hour boundary, exact-2 GPA boundary, unknown GPA, canonical credits, duplicate and unknown CRNs, paired components, admission-message behavior, save/reload enforcement, wrong-student transcripts, actual saved-profile switching, and demo isolation.

Final verification on November 12: **28 unit tests and 14 browser tests passed**, production build passed, and lint completed without warnings. The build retains its existing bundle-size advisory. Desktop/sign-in and 390-pixel mobile views were visually checked with synthetic data; no page-width overflow was detected.

Synthetic upload examples are `examples/fake-transcript.csv` (GPA 3.00) and `examples/fake-transcript-low-gpa.csv` (GPA 1.75). Neither contains a real student's academic record.

Co-requisite provenance correction: SIS enrollment text collected without a pre/co classification is now marked `unclassified-enrollment`. An applicable source plan can classify matching complete course records as co-requisites. Explicitly typed prerequisites and unknown grade/approval conditions keep their checks. Catalog and save validation use the actual student's academic program even while another program's plan is browsed. See the updated [EE test findings](ee-browser-test.md).
