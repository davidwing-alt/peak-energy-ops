---
title: 'Add a Clear button to the Customers search'
type: feature
ticket: '5'
created: '2026-12-14'
status: ready-for-dev
baseline_revision: '150b8f925976e398ab278c4d071b8c70e20c7154'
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
  - src/views/customers.js
warnings: []
deferred: []
---

<intent-contract>

## Intent

**Problem:** After searching the Customers list, operators have to select and delete the search text by hand to see everyone again.

**Approach:** Add a "Clear" button next to the search box. Clicking it empties the search, re-runs the filter and shows the full list for the current chips.

## Boundaries & Constraints

**Always:** Keep the existing chips and the PSR only toggle as they are. Clearing resets only the search text. UK English copy.

**Never:** Do not touch other views, `src/vendor/`, `baseline/` or `package.json`.

## I/O & Edge-Case Matrix

| ID | Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----|----------|--------------|---------------------------|----------------|
| IO-1 | Clear after a search | Type a postcode, click Clear | Box empty; list and count as with no search | No error expected |
| IO-2 | Clear with no search | Click Clear on an empty box | Nothing changes | No error expected |

</intent-contract>

## Code Map

- `src/views/customers.js` -- search box markup and handlers in `mount()`
- `tests/smoke/customers-clear.spec.js` -- new smoke test

## Tasks & Acceptance

**Execution:**
- [x] `src/views/customers.js` -- add a Clear button beside `#cu-q` that clears the search and refreshes the list
- [x] `tests/smoke/customers-clear.spec.js` -- smoke test for the button

**Acceptance Criteria:**
- AC-1: WHEN the operator clicks Clear after searching, the system shall empty the search box and list every customer that passes the current chips, with the matching count.
- AC-2: WHEN the operator clicks Clear with an empty search box, the system shall leave the list and count unchanged.

## Implementation Notes

- 2026-12-15: Fix pass — the Clear handler now resets `cf.q` and calls `this.list(true)` (before, it only emptied the input, so the list stayed filtered); it does nothing when the search is already empty.

## Plan Change Log

## Review Triage Log

## Verification

**Commands:**
- `npm run lint` -- expected: exits 0
- `npm test` -- expected: all unit tests pass
- `npm run test:smoke` -- expected: all smoke tests pass
