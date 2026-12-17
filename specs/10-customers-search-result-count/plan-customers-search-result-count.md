---
title: 'Show how many customers match the search'
type: feature
ticket: '10'
created: '2026-12-17'
status: ready-for-dev
baseline_revision: '2ad8e91db234c1005539f57c7797e6caf979ea33'
route: full
route_source: pinned
risk: low
review: ''
review_source: ''
lenses_ran: []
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
- [ ] `src/views/customers.js` -- add a `#cu-count` element (classes `mono dim`) directly under the search input, outside `#cu-list`; in `list()` set its `textContent` to `${num(rows.length)} customer` or `customers` -- one place covers all triggers and the periodic refresh
- [ ] `tests/smoke/customers-count.spec.js` -- add `@smoke #10` tests for IO-1 to IO-5, stopping the sim with `PE.setPlaying(false)` and comparing with the in-list match line -- proves the acceptance criteria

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

## Verification

**Commands:**
- `npm run lint` -- expected: exits 0
- `npm test` -- expected: all unit tests pass, snapshot unchanged
- `npm run build && npm run build:preview && npx playwright test --trace off --grep "#10"` -- expected: new count tests pass
- `npm run build && npm run build:preview && npx playwright test --trace off --grep "@smoke view customers "` -- expected: existing customers smoke tests pass
