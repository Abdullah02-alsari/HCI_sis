# Major-course term availability

This implements the student's requested planning rule, separately from SIS class status. The current snapshot is Fall 2026–2027. A source section can remain marked open/full/closed accurately while a major-course term rule makes it ineligible for this student.

## Which courses are restricted

Only the actual student's own program prefixes are restricted: EE for an EE student, AI for AI, FC for FC, SE for SE, and similarly AE, CE, INTD, and BSA. International Hospitality Management uses HOSP/HMGT course prefixes.

The user explicitly confirmed that foreign-prefix courses in a student's plan count as shared subjects: SE 262 taken by an AI student is exempt from this season restriction, even though it is a second-semester major course for an SE student. MATH, CS, ENGL and other shared subjects continue to depend on real section availability, prerequisites, conflicts, and credit limits. A CS student's own CS courses need an official CS plan before their semester can be established.

Browsing a different degree plan does not change the student's program or its academic rules. The student's selected plan version and co-op route are retained separately from the displayed plan; returning to their major restores those choices. The catalog, study-plan statuses and final-save validator use the same eligibility function and actual student major.

## Deriving the allowed term

- Levels 1/3/5/7 are first semester (Fall); levels 2/4/6/8 are second semester (Spring), using the actual selected plan version and route. Explicit semester labels must agree with that placement.
- Summer periods are recognized before checking level parity. A summer course tagged level 4 or 6 is not mistakenly treated as a Spring course.
- Co-op placement follows the chosen co-op route; it is not appended as an extra arbitrary requirement.
- Unknown amendments, unspecified concrete electives, missing official plans, conflicting period labels and unknown current terms require review. The planner does not infer availability from the last digit of a course code or assign a season to every `4XX` option.
- Courses explicitly placed in more than one semester are available in those listed semesters. An uncertain placement is not silently ignored.
- The current term comes from the offering snapshot's label, not the computer's month or a user-controlled saved-schedule field. Ambiguous labels do not default to Fall.

## Enforcement and display

Passed courses stay completed/green in every term. Unpassed own-major courses outside their allowed term are red and explain both the allowed term and current term. The plan still displays all requirements and the catalog retains the source sections for inspection.

Canonical course records carry the snapshot's term. Selection, saved-schedule reload and final confirmation re-evaluate the term rule, so a cached CRN cannot bypass it. Shared-course exemptions do not override closed/full classes, prerequisites, required components, GPA limits, or conflicts.

Only the existing Fall section snapshot is available in the app. The policy supports Spring/Summer and is tested independently for them; it does not fabricate Spring/Summer sections or offer a selector that reuses Fall classes under another semester's name. A new source snapshot is required to register a different actual term.

## Validation

November 13, 2026: all 42 unit tests and all 25 browser tests passed, including semester checks across all nine supplied majors, both AI versions, summer/co-op placement, shared-course exemptions, blocked selection/saving/reloaded schedules, preserved plan version/route while browsing, and existing synthetic EE PDF/CSV workflows. Production build and lint passed. The existing bundle-size advisory remains; these checks do not refresh SIS seat counts or guarantee every university transcript layout.
