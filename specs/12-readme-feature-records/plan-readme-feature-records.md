---
title: 'Explain where factory feature records live in the README'
type: chore
ticket: '12'
created: '2026-12-17'
status: ready-for-dev
baseline_revision: '707235e04acdaff5c718afa01d806b23f8b14dd9'
route: full
route_source: pinned
risk: low
review: ''
review_source: ''
lenses_ran: []
review_loop_iteration: 0
followup_review_recommended: false
context:
  - CLAUDE.md
  - README.md
  - specs/10-customers-search-result-count/plan-customers-search-result-count.md
warnings: []
deferred: []
---

<intent-contract>

## Intent

**Problem:** Someone reading the repo cannot tell what the `specs/` folders are or where a change's plan came from.

**Approach:** Add a short "Feature records" section to `README.md`, straight after "Notes". It describes what each `specs/<issue>-<slug>/` folder holds and links to one real example folder.

## Boundaries & Constraints

**Always:** UK English. Match README style: `##` heading, short bullets wrapped at about 110 columns, paths in backticks. Describe the records generically: the approved plan (`plan-<slug>.md`) and the factory's JSON records (`factory/*.json`). State that the PR links back to its issue. Link to a folder that exists on this branch: `specs/10-customers-search-result-count/`.

**Never:** Change any file other than `README.md` (apart from the factory's own records under `specs/`). Edit `CLAUDE.md`, `.factory/`, `.github/`, `baseline/` or `src/vendor/`. Invent file names or promise every folder holds every JSON file.

## I/O & Edge-Case Matrix

| ID | Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----|----------|--------------|---------------------------|----------------|
| IO-1 | Reader opens the README | Current `README.md` with "## Notes" as the last section | A "## Feature records" section follows "## Notes" and explains `specs/<issue>-<slug>/` | No error expected |
| IO-2 | Reader follows the example link | Link to `specs/10-customers-search-result-count/` | Resolves to an existing folder holding a plan and `factory/*.json` | If the folder were missing, the link would break, so the build must not rename it |
| IO-3 | Folders with partial records | Some `specs/` folders hold fewer JSON files | Wording says "records such as", not an exhaustive list | No error expected |

</intent-contract>

## Code Map

- `README.md` -- add the "## Feature records" section after "## Notes" (ends at line 43)
- `specs/10-customers-search-result-count/plan-customers-search-result-count.md` -- read-only; the example the new section links to

## Tasks & Acceptance

**Execution:**
- [ ] `README.md` -- add a "## Feature records" section after "## Notes": each factory-built feature leaves its approved plan and JSON records in `specs/<issue>-<slug>/`; the PR links back to its issue; a relative link to `specs/10-customers-search-result-count/` as an example -- answers the reader's question without touching code

**Acceptance Criteria:**
- AC-1: WHEN a reader opens `README.md`, the system shall show a "## Feature records" heading placed after the "## Notes" section.
- AC-2: WHEN a reader reads the new section, the system shall explain that `specs/<issue>-<slug>/` holds the feature's approved plan and the factory's JSON records, and that the PR links back to its issue.
- AC-3: WHEN a reader follows the example link in the section, the system shall resolve it to the existing folder `specs/10-customers-search-result-count/`.
- AC-4: WHEN the diff for this change is listed, the system shall show `README.md` as the only changed file outside the factory's own records under `specs/`.

## Implementation Notes

## Plan Change Log

## Review Triage Log

## Verification

**Commands:**
- `npm run lint` -- expected: exits 0 with no errors
- `npm run build` -- expected: exits 0 and writes `dist/index.html`

**Manual checks (if no CLI):**
- Open `README.md`: "## Feature records" comes after "## Notes", reads in UK English, and the example link points to a folder that exists.
- Run `git diff --stat` against the baseline: only `README.md` and files under `specs/` appear.
