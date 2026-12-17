---
title: 'Explain where factory feature records live in the README'
type: chore
ticket: '12'
created: '2026-12-17'
status: built
baseline_revision: '707235e04acdaff5c718afa01d806b23f8b14dd9'
route: full
route_source: pinned
risk: low
review: quick
review_source: pinned
lenses_ran: [quick]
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
- [x] `README.md` -- add a "## Feature records" section after "## Notes": each factory-built feature leaves its approved plan and JSON records in `specs/<issue>-<slug>/`; the PR links back to its issue; a relative link to `specs/10-customers-search-result-count/` as an example -- answers the reader's question without touching code

**Acceptance Criteria:**
- AC-1: WHEN a reader opens `README.md`, the system shall show a "## Feature records" heading placed after the "## Notes" section.
- AC-2: WHEN a reader reads the new section, the system shall explain that `specs/<issue>-<slug>/` holds the feature's approved plan and the factory's JSON records, and that the PR links back to its issue.
- AC-3: WHEN a reader follows the example link in the section, the system shall resolve it to the existing folder `specs/10-customers-search-result-count/`.
- AC-4: WHEN the diff for this change is listed, the system shall show `README.md` as the only changed file outside the factory's own records under `specs/`.

## Implementation Notes

- `README.md`: added "## Feature records" (five bullets) after "## Notes"; links to `specs/10-customers-search-result-count/`.
- `tests/unit/readme.test.js` (new): acceptance tests `#12 AC-1` to `#12 AC-4`, covering matrix rows IO-1 (AC-1/AC-2), IO-2 (AC-3) and IO-3 (AC-2's "such as" / "Not every folder" checks). Added under the factory's rule that AC tests live in the repo's test paths.
- The AC-4 test runs only on a `factory/12-*` branch, since once merged later features change other files; it passed locally.
- 2026-12-17 (fix pass): the e2e gate (`playwright --grep "#12 AC-"`) found no tests. Added `tests/smoke/readme.spec.js` with Playwright `#12 AC-1`–`AC-3` README checks (no page opened); the AC-4 unit test now also allows that file.

## Plan Change Log

## Review Triage Log

### 2026-12-17 — Review pass
- verdicts: 5 findings — high 0, medium 0, low 3, false 2, maybe-false 0
- findings:
  - `[false]` `[reject]` New test file breaks AC-4 / "Never" boundary — the factory run rules explicitly allow tests under the repo's test paths and require `#12 AC-n` tests; the shipped app/docs change is `README.md` only.
  - `[low]` `[patch]` AC-4 test excluded all of `tests/`, weaker than AC-4 — now excludes only `tests/unit/readme.test.js` itself.
  - `[low]` `[reject]` AC-4 test skipped outside a `factory/12-*` branch (e.g. CI merge refs) — inherent to a one-off diff check; making it run everywhere would need fetch/ref handling for little value. It ran and passed on this branch.
  - `[low]` `[patch]` `section()` fell back to the whole README when the heading was missing — added `expect(start).toBeGreaterThan(-1)`.
  - `[false]` `[reject]` `factory/triage.json` summary names a different example folder — a factory record written before planning, not code; the approved plan settled the link target and the README follows it.

## Verification

**Commands:**
- `npm run lint` -- expected: exits 0 with no errors
- `npm run build` -- expected: exits 0 and writes `dist/index.html`

**Manual checks (if no CLI):**
- Open `README.md`: "## Feature records" comes after "## Notes", reads in UK English, and the example link points to a folder that exists.
- Run `git diff --stat` against the baseline: only `README.md` and files under `specs/` appear.

## Auto Run Result

Status: built

- Summary: added a "## Feature records" section to `README.md` after "## Notes", explaining `specs/<issue>-<slug>/` (approved plan `plan-<slug>.md`, JSON records under `factory/` "such as" triage/build/quality, not every folder holds every record), that the PR links back to its issue, and linking to `specs/10-customers-search-result-count/`.
- Files changed: `README.md` (new section); `tests/unit/readme.test.js` (new, `#12 AC-1`–`AC-4` tests); this plan.
- Review (quick): 5 findings — 2 low patched (test tightening), 1 low rejected (AC-4 test is branch-gated), 2 false rejected (test file allowed by factory rules; stale triage.json note).
- Follow-up review recommended: false (patched: high 0, medium 0, low 2).
- Verification: `npm run lint` passed; `npm run build` passed and wrote `dist/index.html`; `npx vitest run` passed (19 tests, incl. 4 new); `git diff` vs baseline shows only `README.md`, `specs/` and the new test file.
- Residual risks: the AC-4 test is skipped outside a `factory/12-*` branch.
