# Electrical Engineering website test — November 13, 2026

Tested the actual local website through Microsoft Edge/Playwright with synthetic CSV and ReportLab PDF uploads. The tests use file selection and visible interface controls, not just direct calls to the parser. No real student data or SIS account session was used.

## Input and results

Both test files explicitly identify Electrical Engineering, synthetic student ID 999555333, and GPA 3.20. Expected results: 11 attempts; seven passed (23 academic credits, with a zero-credit preparatory course), one failed, one withdrawn, and two in progress.

Both formats selected EE even when AI was previously selected. They loaded the EE plan and preserved the exact course codes and outcomes. MATH 101 and PHYS 102 appeared completed; the withdrawn ENGL 101 was not completed; failed EE 201 and in-progress EE 231 were not falsely marked passed.

## Actual issue found and corrected

EE 201 and EE 231 initially appeared blocked despite satisfied prerequisites. Their SIS prerequisite strings include labeled course records such as `MATH102 : Calculus II (100030)`, sometimes on multiple lines. The eligibility evaluator previously did not recognize those records.

The fix accepts only complete labeled records with catalog IDs and treats a complete list as requiring every listed course. Additional free text, approval conditions, minimum-grade prose, and unsupported syntax still require review. It does not drop such conditions or change the snapshot.

After the fix, EE 201 and EE 231 appeared eligible. Selected lecture/tutorial CRNs 1704, 1705, 1706, and 1707, confirmed the schedule locally, and reloaded it successfully. Academic credits totaled six, not twelve. Saving after just the first lecture was disabled until its required tutorial was added. A negative test changed PHYS 102 to failed: EE 201 stayed blocked and its sections could not be selected.

The visual check also exposed a filtered-plan footer bug: searching for EE 201 displayed its three credits as the semester total, although the original semester contains seventeen credits. The footer now retains the full source semester total during searches, matching the semester header. Browser tests assert this behavior for both file formats.

## Remaining source boundaries

The initial EE 203 issue was traced to the collector: it put unclassified SIS enrollment text in a field named `prerequisites`. The original photographed EE plan explicitly puts EE 201 in the Co- column for EE 203, and EE 231 in the Co- column for EE 233. The loaded SIS text names these same courses without preserving a pre/co classification. It is not evidence of an explicitly contradictory SIS prerequisite.

The corrected model marks those source records as `unclassified-enrollment`. Only complete plain course lists that agree with the derived source text can be classified using an applicable official plan. Matching co-requisites accept passed or concurrently planned courses; other course requirements still require prior passing. Explicitly marked SIS prerequisites and free-text/grade conditions retain their stricter checks. The original snapshot and source-plan rows are not rewritten.

Both EE uploads now support EE 201 + its tutorial + EE 203 lab, and EE 231 + its tutorial + EE 233 lab: six sections totaling eight credits. Saving/reloading is tested, and removing the parent lecture/tutorial leaves the dependent lab blocked and final saving disabled. Catalog and save validation keep the actual student's academic plan even when another major is browsed. EE 202 is not offered in the loaded account-scoped snapshot and stays unavailable.

This test validates these synthetic EE records and the observed browser flow. It does not establish compatibility with the unprovided transcript involved in the earlier user report, refresh live seats, or submit any university registration.

Final verification: **36 unit tests and all 20 browser tests passed**, with the final browser suite run on its own. Production build and lint passed; the existing bundle-size advisory remains. The generated PDF was rendered and visually inspected, and the actual saved schedule was inspected in desktop/mobile browser screenshots.

Co-requisite follow-up verification: **38 unit tests and all 20 browser tests passed**, plus production build, lint, and collector syntax checks. Both CSV and PDF tests save the six-section/eight-credit EE schedule and reload it. They then remove EE 201's lecture/tutorial, confirm EE 203 is blocked again, and confirm saving is disabled. The CSV test also browses the SE plan before adding the EE lab to verify that academic rules still follow the actual EE student program.
