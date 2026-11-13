# Curriculum verification and imports

Updated October 4, 2026. Degree programs are listed in `main_project/src/data/majorPrograms.ts`; course subjects are listed separately in `departments.ts`. A subject in SIS is not evidence of a standalone degree.

| Program / subject | Study-plan status | Verified semester data |
| --- | --- | --- |
| Architectural Engineering (AE) | All eight semesters from `AE New Study Plan.pdf`, 134 required credits | 18 AE courses, 24 sections |
| International Hospitality Management (IHM) | Existing uploaded `IHM Study Plan 1.xlsx` is populated | HOSP: 8 courses / 15 sections; HMGT: 18 courses / 22 sections |
| Accounting (ACCT) | Official plan file still required; import schema ready | 7 courses / 8 sections |
| Management (MGT) | Official plan file still required; import schema ready | 10 courses / 10 sections |
| Computer Science (CS) | Official plan file still required; program selectable without substituting another major's plan | CS semester offerings available |

Counts describe the October 2 SIS snapshot and its boys-campus account scope. The curriculum remains independent of semester availability. IHM/HOSP/HMGT and other differing prefixes are not automatically declared equivalent.

## Architecture finding

The legacy catalog exposed both ARE and AE. The source plan and current SIS snapshot use AE. The catalog now has one Architectural Engineering entry, AE, and courses open their actual matching sections. Eighteen AE course offerings are loaded, of which thirteen match concrete AE requirements in the supplied plan. Other curriculum courses remain visible in the semester plan with no sections; they are not fabricated or silently matched to older ARE codes. Elective `AE 4XX` slots require advisor-approved concrete courses.

## Removed options

IS was a legacy subject entry and dataset, not an imported official degree plan. Its catalog option and both legacy datasets were removed. MIS remains a distinct SIS course subject, not an IS degree.

There was no ME degree plan in the supplied plans. ME is removed from degree options. Its real ME 201 courses remain accessible as an engineering subject explicitly labeled shared mechanical courses; existing curriculum requirements can still refer to them. ENGG is consistently labeled General Engineering.

## Importing Accounting or Management

Supply the official PDF, Excel, or advisor-approved plan containing all semesters, course titles/codes, credits, pre-requisites, co-requisites, electives, and program total. An offerings list alone cannot establish graduation requirements.

Normalize it to the existing `StudyPlan` shape, validated against `docs/schemas/study-plan.schema.json`, and add a source-backed JSON file to `main_project/src/data/studyPlans/`. Use `majorCode: "ACCT"` or `"MGT"` and a unique stable ID. `periods` contains levels 1–8 in advisor semester order; additional training periods can use `level: null`. Each course needs a unique requirement ID. Keep pre-requisites and co-requisites distinct; preserve unresolved rules in notes rather than guessing. Check source credit totals, optional `counted: false` requirements, and any co-op replacements.

The eager JSON loader automatically imports the file. The major registry automatically replaces its awaiting-import entry with the populated plan, and existing subject data links by exact normalized course code. No blank curriculum or fabricated seed courses are registered. Run unit/browser tests and build before publishing the import.
