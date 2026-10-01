# Curriculum integration verification

Verified locally on October 1, 2026, before publication. The reviewed changes are published on the `raed` branch at the user's request; `main` is unchanged.

## Completed checks

| Check | Result |
| --- | --- |
| Original PDF and Excel course-cell comparison | 361 semester rows passed: code, title, credits, prerequisite, co-requisite |
| Original photo review | Electrical Engineering and Cyber Security plans reviewed; unreadable EE 326 field explicitly marked |
| Supplementary source review | Required/optional summer training, architectural amendments, business early exit and certifications retained |
| Major coverage | Nine majors, ten plan versions, eight levels per plan |
| Stated program totals | All seven majors with stated totals reconcile; both AI versions reconcile |
| Unit and integration tests | 13 passed |
| Browser tests in Microsoft Edge | 7 passed; no JavaScript page errors |
| TypeScript and production build | Passed |
| Lint | Passed without warnings |
| Git whitespace checks | Passed |
| Dependency installation audit | 0 reported vulnerabilities |

The build reports an informational warning for a JavaScript chunk slightly over 500 kB (about 121 kB compressed). This is not a compilation failure; no claim of a formal performance benchmark is made.

## Bugs fixed during the deeper audit

- A department quick-jump retained the previous plan-course filter and incorrectly showed no matching courses.
- Clearing a demo schedule removed its storage record, causing the default schedule to reappear on reload. Empty schedules are now saved explicitly, and the redundant demo fallback was removed.
- Demo presets referenced CRNs absent from the current catalog. The presets now use actual existing sections.
- A second lecture for the same course could be selected at another time. Duplicate section types are rejected, including duplicates introduced through a paired tutorial.
- Closed or waitlisted sections and closed paired tutorials could bypass availability checks. The shared registration check now rejects them.
- Time parsing accepted invalid hours, minutes, and trailing text. Valid time boundaries are checked explicitly.
- Browser-storage failures could be reported as successful saving. Saves now reject failures; enrollment reports failed persistence, and confirmation cannot succeed if saving fails.
- Confirmation claimed a live university SIS submission and used a hardcoded student reference. It now describes local saving and uses the actual student's ID.
- Several reused course codes had unrelated subjects in the study plan and offering data. Those plan-to-section matches are blocked instead of assigning the wrong section or credit value.
- The EE 326 photo did not establish the complete second prerequisite code. Inferred digits were removed.
- Exported department constants in a React component produced lint warnings; they are now in the shared data module.

## University confirmation still needed

1. **AI Normal:** Does AI 418 represent Deep Learning or HCI? The source uses it for both. The disputed Deep Learning match is blocked. AI 438 is Selected Topics in AI in Normal and Selected Topics in Data Science in V2/current offerings; that Normal match is also blocked.
2. **Course identity:** Confirm equivalences or correct the offering data for CE 201 (Statics versus Strength of Materials), CE 203 (Computer Graphics versus Surveying and Geomatics), EE 203 (Electric Circuits I Lab versus Digital Logic Design), and MATH 111 (Mathematics for Business versus Applied Calculus I).
3. **Architectural Engineering:** Where should the two unplaced amended electives go, and do they replace existing requirements or increase the 134-credit total? AE 312 is also referenced but absent from the semester list.
4. **Hospitality:** How many of the elective options at levels 5 and 7 are required for the uploaded workbook's cohort? The current 115 is only the listed required rows, excluding those options. The public university page states 127 but differs from the workbook; see the cross-check below.
5. **Electrical Engineering:** Does the public page's EE 326 prerequisite apply to the supplied Fall 2024 plan? The supplied image does not show the second code clearly, and the public plan has other differences.
6. **Other unresolved source references:** AI Normal's `**` prerequisite and self-referencing AI 382 co-requisite, SE's unscheduled CS 332 prerequisite, FC 282/FC 382, and Business Analytics' unscheduled ACCT 101, BSA 223, and MGT 350 need academic confirmation. These are preserved as source text.

## Public university cross-check

Checked October 1, 2026. Public pages provide useful corroboration, but they do not establish that a different published version applies to the uploaded cohort.

- The [Electrical Engineering department](https://upm.edu.sa/node/27) lists 136 credits and EE 326 prerequisites EE 231 and EE 321. Its microprocessor laboratory is EE 364, while the supplied plan uses EE 328. The uploaded prerequisite remains explicitly unreadable rather than silently borrowing from a different version.
- The [Hospitality department](https://upm.edu.sa/en/department-of-business-management) states 127 credits. It uses different course codes, placements, and some credit values, including HMGT 231 at 2 credits rather than the workbook's 1. Its elective listings do not explicitly state a selection quota. This cannot justify assigning a quota to the uploaded workbook.
- The [AI department](https://upm.edu.sa/node/32) distinguishes AI 417 Deep Learning from AI 418 HCI. It supports blocking the workbook's disputed AI 418 Deep Learning match, but does not justify deleting the original alternative without confirmation of the workbook version.
- The [university program-credit table](https://upm.edu.sa/en/tution-fees) also lists EE at 136 and Hospitality at 127. This corroborates the published totals, without resolving differences in the uploaded requirements.

## Verification boundary

This is the repository's local frontend prototype. Authentication and schedules use browser storage. There is no university authentication integration, completed-course transcript, authoritative course equivalence registry, live offering feed, or SIS registration backend. The added curricula do not invent those capabilities or enforce eligibility without the necessary records. Course sections without published offering data cannot be selected.

The checks substantiate the implemented local behavior and the readable source transcription. They cannot establish official university approval or resolve contradictory source facts. Those require the university's confirmed information.
