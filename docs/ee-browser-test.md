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

EE 203's plan lists EE 201 as a co-requisite, while the loaded SIS requirement is evaluated as an EE 201 prerequisite. It stays blocked for this student; the test does not silently replace the SIS condition with the plan's condition. University confirmation is needed to reconcile this difference. EE 202 is not offered in the loaded account-scoped snapshot and stays unavailable.

This test validates these synthetic EE records and the observed browser flow. It does not establish compatibility with the unprovided transcript involved in the earlier user report, refresh live seats, or submit any university registration.

Final verification: **36 unit tests and all 20 browser tests passed**, with the final browser suite run on its own. Production build and lint passed; the existing bundle-size advisory remains. The generated PDF was rendered and visually inspected, and the actual saved schedule was inspected in desktop/mobile browser screenshots.
