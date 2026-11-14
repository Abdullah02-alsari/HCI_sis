# Transcript reader correction — November 13, 2026

The earlier reader assumed PDF content arrived in row order and primarily recognized credits before grades. Those assumptions are insufficient for real transcript tables. Earlier tests used synthetic layouts; they did not establish that an arbitrary university transcript would parse correctly.

## Corrected behavior

- PDF text is grouped by its actual baseline and ordered by horizontal position. Adjacent character fragments remain joined; larger gaps preserve column boundaries. Table headers identify grade and credit columns even when grades precede credits or the PDF stream writes an entire column at a time.
- CSV/TSV imports respect quoted fields and support separate subject/course-number columns. Repeated tables and two explicitly headed tables on the same row retain their individual column layouts.
- Only a course code at the start of a supported row or in its explicit course-code column becomes a course attempt. A prerequisite note containing a code is not another completed course. Unsupported results remain unknown, and imports with no readable grades fail with an explanation.
- Failed replacements cannot leave an older transcript active behind the new filename. Import-in-progress blocks opening the planner. Changing student ID cancels results from the previous upload component.
- A major is read only from an explicit Major/Program field, never inferred from CS/AI/shared course prefixes. Supported explicit majors populate the selector; a contradictory selection blocks entry. Unsupported/conflicting majors are not replaced with AI or an arbitrary plan.
- Computer Science is selectable as its own program. No official CS study plan was supplied, so its curriculum view says it is awaiting import and offers the existing catalog. It does not display the AE/AI/SE plan as if it were CS. Invalid plan IDs also cannot fall back to another program.
- Cached imports made before reader version 2 do not restore a planning session or satisfy prerequisites. The original file must be uploaded again. Raw transcript files were never stored in the browser, so an original file cannot be reprocessed automatically.

## Verified and unverified formats

Verification passed **35 unit tests and 17 browser tests**, plus production build and lint. Regression fixtures include PDF text written column by column, grade-first headers, separate subject/number columns, quoted titles, side-by-side tables, adjacent glyph fragments, explicit SE/CS majors, mismatched major selection, failed replacement, and old cached imports.

The transcript involved in the user's reported failure was **not supplied** for this correction. These tests verify the covered formats and failure handling, not that specific document. A redacted original file or representative exported rows are needed to reproduce and validate its exact layout. Scanned/image-only PDFs still require a text-based export or structured CSV; unsupported layouts should be reported rather than guessed.

Use `examples/fake-transcript-grade-first.csv` to exercise the new column order and explicit SE program. It is synthetic and contains no real student record.
