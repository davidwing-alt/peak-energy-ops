---
title: 'Filter the Customers list to PSR customers'
type: feature
ticket: '2'
created: '2026-12-14'
status: built
baseline_revision: '89322c0e6914e0938b041dab2632adbcfcc50d2b'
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
- [x] `src/views/customers.js` -- add `psr: false` to `cf`; add `if (cf.psr && !a.psr.length) return false;` after the search check in `match()`; render a `<div class="fchips" id="cu-psr">` holding a "PSR only" button (`aria-pressed` from `cf.psr`) beside `#cu-q`; its handler flips `cf.psr`, updates `aria-pressed` and calls `this.list(true)` -- delivers the filter without disturbing the chip row
- [x] `tests/smoke/customers.spec.js` -- `@smoke` test using `openView(page, "customers")`: read the all-customers count from `#cu-list`, toggle on and assert the count equals `PE.sim.accts` PSR accounts that pass the default chip, every listed row is PSR, search narrows further, toggle off restores the original count -- covers IO-1 to IO-5

**Acceptance Criteria:**
- AC-1: WHEN the Customers view first opens, the system shall show a "PSR only" toggle with `aria-pressed="false"` and the same list and count as before.
- AC-2: WHEN the user turns "PSR only" on, the system shall list only customers with at least one PSR need and show the count of those customers.
- AC-3: WHEN "PSR only" is on and the user types a search, the system shall list only customers matching both and show that count.
- AC-4: WHEN the user turns "PSR only" off, the system shall list every customer again with the original count.
- AC-5: WHEN the user leaves the Customers view and returns, the system shall keep the toggle's state and the filtered list.

## Implementation Notes

- Implemented on the full route by a context-free subagent. Files touched: `src/views/customers.js` and a new `tests/smoke/customers.spec.js`.
- The "PSR only" toggle sits in its own `.fchips` group (`#cu-psr`) between `#cu-q` and `#cu-f`. Because `.clist` is a CSS grid, it renders on its own row under the search box rather than on the same line. Changing that would need `src/styles/app.css`, which is outside the Code Map.
- The `match()` check runs after the search check and before the chip `switch`, so the toggle ANDs with both.
- The test computes its expected counts from `PE.sim.accts` in the page and pauses the clock. No counts are hard-coded.
- `baseline_revision` (`89322c0…`) is not in this shallow clone. The review diff was therefore taken against HEAD (`01820928f50602789dee2e3c8bbcbb2c9ff37f50`), which adds only this spec on top of the baseline.
- The factory guard blocks temp files outside the repo, so the reviewer read the diff with `git diff HEAD` plus the new test file instead of a staged diff file.

## Plan Change Log

## Review Triage Log

### 2026-12-14 — Review pass
- verdicts: 4 findings — high 0, medium 1, low 2, false 0, maybe-false 1
- findings:
  - `[medium]` `[patch]` The first count in the smoke test can be stale. `#cu-list` is re-rendered by `update()` only when `hh % 4 === 0`, but `expectedAll` is computed from the live sim, so a tick before the pause makes IO-1 and IO-4 flaky. — Fix: the test now calls `PE.views.customers.list(true)` right after `PE.setPlaying(false)` and before reading `all`.
  - `[maybe-false]` `[reject]` The extra `#cu-psr` row in the sticky `.clist` grid (`src/styles/app.css:189,194`) adds about 38 px above `.crows`, whose `max-height:calc(100vh - 290px)` was sized without it. The bottom of the list may run past the viewport on desktop. — Settling it needs measuring the rendered column against viewport height on desktop. If true it is only `low`: the list stays scrollable through `#main`, and the fix would need `app.css`, which is outside the Code Map. Rejected with this note.
  - `[low]` `[patch]` The zero-rows "0 match" outcome in IO-3 was not exercised. — Fix: with the toggle on, the test searches for a term that matches nothing and asserts "0 match" with no rows.
  - `[low]` `[patch]` IO-5 navigated with `PE.setView` in `page.evaluate` instead of the rail the user clicks. — Fix: the test now clicks `#rail [data-v="mission"]` and then `#rail [data-v="customers"]`.

## Auto Run Result

Status: built

- **Summary:** The Customers view has a "PSR only" toggle. It is held in `cf.psr`, combines with search and the chips in `match()`, and keeps its state when you navigate away and back.
- **Files changed:**
  - `src/views/customers.js`: adds the `cf.psr` state, the `match()` check, and the `#cu-psr` toggle markup and handler.
  - `tests/smoke/customers.spec.js` (new): one `@smoke` test covering IO-1 to IO-5.
- **Review (quick):**
  - 3 patches applied, all in the test: 1 medium (stale first count) and 2 low (zero-rows case, rail navigation).
  - 0 deferred.
  - 1 rejected: the CSS height of `.crows` with the extra row is maybe-false, and only low if true. The fix would be in `app.css`, which is outside the Code Map.
- **Follow-up review recommended:** false. Patched counts are high 0, medium 1 and low 2.
- **Verification after the patches:**
  - `npm run lint`: ok.
  - `npm test`: 15 passed, snapshot unchanged.
  - `npm run test:smoke`: 22 passed.
- **Residual risks:**
  - The toggle sits on its own row under the search box rather than beside it on the same line.
  - The baseline revision is missing from the shallow clone, so the review diffed against HEAD.
  - The factory guard does not allow committing, so nothing was committed; the workflow commits.

## Verification

**Commands:**
- `npm run lint` -- expected: exits 0
- `npm test` -- expected: all unit tests pass, simulation snapshot unchanged
- `npm run test:smoke` -- expected: all smoke tests pass, including the new PSR toggle test and `@smoke view customers`
