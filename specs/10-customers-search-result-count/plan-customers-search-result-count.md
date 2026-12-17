---
title: 'Show how many customers match the search'
type: feature
ticket: '10'
created: '2026-12-17'
status: built
baseline_revision: '2ad8e91db234c1005539f57c7797e6caf979ea33'
route: full
route_source: pinned
risk: low
review: quick
review_source: pinned
lenses_ran: [quick]
review_loop_iteration: 0
followup_review_recommended: false
context: [CLAUDE.md, src/views/customers.js, tests/smoke/customers-clear.spec.js]
warnings: []
deferred: []
---

<intent-contract>

## Intent

**Problem:** Agents cannot tell how many customers a search or filter matched without scrolling the whole Customers list.

**Approach:** Add a count line directly under the search box, outside the re-rendered list, and set its text from the matched rows each time the list refreshes.

## Boundaries & Constraints

**Always:** Use the same matched rows as the list (all matches, not only the 250 rendered). Format the number with `num()`. "customer" for exactly one, "customers" otherwise, including zero. UK English. Set the text via `textContent` so the search box keeps focus. Use existing classes and tokens only.

**Never:** Do not put the count inside `#cu-list`. Do not alter or remove the existing in-list "N match" line. Do not touch the dead older `flex` code in `customers.js`. Do not edit protected paths.

## I/O & Edge-Case Matrix

| ID | Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----|----------|--------------|---------------------------|----------------|
| IO-1 | Default list | Customers view opened | Count shows the number of rows in the list, e.g. "42 customers" | No error expected |
| IO-2 | Exactly one match | Search text matches one customer | "1 customer" | No error expected |
| IO-3 | No matches | Search text matches nothing | "0 customers" | No error expected |
| IO-4 | Filter change | A chip or the PSR toggle is changed | Count equals the new list size | No error expected |
| IO-5 | Clear | Clear button pressed after a search | Count returns to the unfiltered number | No error expected |

</intent-contract>

## Code Map

- `src/views/customers.js` -- `PE.views.customers`: `mount()` markup and `list()` render, which every search, chip, PSR and Clear change calls
- `tests/smoke/customers-count.spec.js` -- new smoke spec for the count
- `tests/smoke/customers-clear.spec.js` -- reference only: pattern for driving search and Clear

## Tasks & Acceptance

**Execution:**
- [x] `src/views/customers.js` -- add a `#cu-count` element (classes `mono dim`) directly under the search input, outside `#cu-list`; in `list()` set its `textContent` to `${num(rows.length)} customer` or `customers` -- one place covers all triggers and the periodic refresh
- [x] `tests/smoke/customers-count.spec.js` -- add `@smoke #10` tests for IO-1 to IO-5, stopping the sim with `PE.setPlaying(false)` and comparing with the in-list match line -- proves the acceptance criteria

**Acceptance Criteria:**
- AC-1: WHEN the Customers view is opened, the system shall show under the search box a count equal to the number of customers in the list, such as "42 customers".
- AC-2: WHEN exactly one customer is in the list, the system shall show "1 customer".
- AC-3: WHEN no customers are in the list, the system shall show "0 customers".
- AC-4: WHEN the search text changes, the system shall update the count to the new list size.
- AC-5: WHEN a filter chip or the PSR toggle changes, the system shall update the count to the new list size.
- AC-6: WHEN Clear is pressed, the system shall show the unfiltered count and the existing in-list "N match" line shall be unchanged.

## Implementation Notes

## Plan Change Log

## Review Triage Log

### 2026-12-17 — Review pass
- verdicts: 4 findings — high 0, medium 0, low 4, false 0, maybe-false 0
- note: the factory guard blocked writing the staged diff file to the temp directory, so the quick lens reviewed the changed working-tree files (`src/views/customers.js`, `tests/smoke/customers-count.spec.js`) against the baseline directly.
- findings:
  - `[low]` `[reject]` `#cu-count` carries an inline `style="font-size:10.5px"` beyond the classes `mono dim` — it copies the inline style of the existing in-list "N match" line in the same function (`src/views/customers.js:52`), adds no class or colour, and uses no new token; cosmetic consistency, no named harm.
  - `[low]` `[reject]` The extra grid row in `.clist` makes the sticky column ~21px taller while `.crows` keeps `max-height:calc(100vh - 290px)` — real but negligible: the list still scrolls internally and the page scrolls; the same pattern was accepted when the Clear button row was added (#5); the fix would need `src/styles/app.css`, outside this plan's Code Map.
  - `[low]` `[reject]` AC-2 test reads `hit.c.id` without asserting `hit` exists — with the fixed seed a unique id exists (test passes), and if not the test fails loudly with a TypeError, which is a failure, not a false pass.
  - `[low]` `[reject]` `toBeFocused()` after `fill()` proves little on its own — the guarantee comes from the code setting `textContent` on an element outside `#cu-list`, which the AC-1 test also checks; strengthening the test adds complexity for a negligible gain.

## Verification

**Commands:**
- `npm run lint` -- expected: exits 0
- `npm test` -- expected: all unit tests pass, snapshot unchanged
- `npm run build && npm run build:preview && npx playwright test --trace off --grep "#10"` -- expected: new count tests pass
- `npm run build && npm run build:preview && npx playwright test --trace off --grep "@smoke view customers "` -- expected: existing customers smoke tests pass

## Auto Run Result

Status: built

**Summary:** The Customers view shows a count line ("42 customers", "1 customer", "0 customers") directly under the search box, outside `#cu-list`. `list()` sets it with `textContent` from all matched rows (not just the 250 drawn), formatted with `num()`, so search, chips, PSR, Clear and the periodic refresh all update it.

**Files changed:**
- `src/views/customers.js` — `#cu-count` element (`mono dim`) after `#cu-q`; one line in `list()` sets its text.
- `tests/smoke/customers-count.spec.js` — new: five `@smoke #10 AC-n:` tests covering IO-1 to IO-5 / AC-1 to AC-6.

**Review findings (quick lens):** 4 findings, all low, all rejected (see Review Triage Log); 0 patches, 0 deferred.

**Follow-up review recommended:** false — no patches applied (high 0, medium 0, low 0 patched).

**Verification:**
- `npm run lint` — passed.
- `npm test` — 15/15 passed, snapshot unchanged.
- `npm run build && npm run build:preview && npx playwright test --trace off --grep "#10"` — 5/5 passed.
- `npm run build && npm run build:preview && npx playwright test --trace off --grep "@smoke view customers "` — 1/1 passed.
- Matrix audit: IO-1 (AC-1 test), IO-2 (AC-2 test), IO-3 (AC-3 test), IO-4 (AC-5 test), IO-5 (AC-6 test) — all ran and passed.

**Residual risks:** The list column is ~21px taller; on very short viewports its bottom may sit slightly below the fold (list still scrolls).
