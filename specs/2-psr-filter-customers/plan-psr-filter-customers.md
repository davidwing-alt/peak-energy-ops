---
title: 'Filter the Customers list to PSR customers'
type: feature
ticket: '2'
created: '2026-12-14'
status: ready-for-dev
baseline_revision: '89322c0e6914e0938b041dab2632adbcfcc50d2b'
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
  - tests/smoke/fixtures.js
warnings: []
deferred: []
---

<intent-contract>

## Intent

**Problem:** Operators handling outages and billing exceptions must scroll the whole Customers list to spot customers on the Priority Services Register (PSR). The existing "PSR" chip is single-select, so it cannot combine with other chips and is not a clear "PSR only" control.

**Approach:** Add a separate boolean `cf.psr` and a "PSR only" toggle beside the search input, off by default. `match()` ANDs it with search and the chips, and the existing "N match" count follows the filtered rows.

## Boundaries & Constraints

**Always:** Keep the toggle outside `#cu-list` and `#cu-f`. Persist its state in `cf` and render it from `cf` in `mount()`. Use `aria-pressed` and existing `.fchips` styles. Use UK English copy. With the toggle off, the list is identical to today's.

**Never:** Do not remove or change the existing "PSR" chip or the `switch` in `match()`. Do not touch the dead `flex` code, `src/vendor/`, `baseline/`, `package.json` or other views. Do not hard-code counts in tests.

## I/O & Edge-Case Matrix

| ID | Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----|----------|--------------|---------------------------|----------------|
| IO-1 | Default load | Open `#customers` | Toggle shown unpressed; list as today | No error expected |
| IO-2 | Toggle on | Click "PSR only" | Only accounts with `psr.length > 0` listed; count equals that number | No error expected |
| IO-3 | Toggle on plus search | Toggle on, then type a query | Rows satisfy both; count is the intersection | Zero rows shows "0 match" |
| IO-4 | Toggle off | Click again | Full list and original count restored | No error expected |
| IO-5 | Navigate away and back | Toggle on, switch view, return | Toggle still pressed and list still filtered | No error expected |

</intent-contract>

## Code Map

- `src/views/customers.js` -- `cf` state, `match()`, `PE.views.customers.mount()` markup and handlers
- `tests/smoke/customers.spec.js` -- new `@smoke` test for the toggle
- `tests/smoke/fixtures.js` -- `openView` and the error-failing page fixture (read only)

## Tasks & Acceptance

**Execution:**
- [ ] `src/views/customers.js` -- add `psr: false` to `cf`; add `if (cf.psr && !a.psr.length) return false;` after the search check in `match()`; render a `<div class="fchips" id="cu-psr">` holding a "PSR only" button (`aria-pressed` from `cf.psr`) beside `#cu-q`; its handler flips `cf.psr`, updates `aria-pressed` and calls `this.list(true)` -- delivers the filter without disturbing the chip row
- [ ] `tests/smoke/customers.spec.js` -- `@smoke` test using `openView(page, "customers")`: read the all-customers count from `#cu-list`, toggle on and assert the count equals `PE.sim.accts` PSR accounts that pass the default chip, every listed row is PSR, search narrows further, toggle off restores the original count -- covers IO-1 to IO-5

**Acceptance Criteria:**
- AC-1: WHEN the Customers view first opens, the system shall show a "PSR only" toggle with `aria-pressed="false"` and the same list and count as before.
- AC-2: WHEN the user turns "PSR only" on, the system shall list only customers with at least one PSR need and show the count of those customers.
- AC-3: WHEN "PSR only" is on and the user types a search, the system shall list only customers matching both and show that count.
- AC-4: WHEN the user turns "PSR only" off, the system shall list every customer again with the original count.
- AC-5: WHEN the user leaves the Customers view and returns, the system shall keep the toggle's state and the filtered list.

## Implementation Notes

## Plan Change Log

## Review Triage Log

## Verification

**Commands:**
- `npm run lint` -- expected: exits 0
- `npm test` -- expected: all unit tests pass, simulation snapshot unchanged
- `npm run test:smoke` -- expected: all smoke tests pass, including the new PSR toggle test and `@smoke view customers`
