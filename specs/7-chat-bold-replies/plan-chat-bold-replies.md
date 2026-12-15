---
title: 'Show bold text in customer agent replies'
type: feature
ticket: '7'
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

**Problem:** The customer agent sometimes marks key figures with `**double asterisks**`, which show as literal asterisks in the chat.

**Approach:** In the "Talk to the agent" chat, render `**text**` in agent replies as bold. Customer messages stay plain text.

## Boundaries & Constraints

**Always:** Only agent replies get formatting. UK English copy.

**Never:** Do not touch other views, `src/vendor/`, `baseline/` or `package.json`. No markdown library.

## I/O & Edge-Case Matrix

| ID | Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----|----------|--------------|---------------------------|----------------|
| IO-1 | Bold in a reply | Agent reply `Your **balance** is fine` | "balance" shown in bold, no asterisks | No error expected |
| IO-2 | Customer message | Customer types `**hi**` | Shown as typed | No error expected |

</intent-contract>

## Code Map

- `src/views/customers.js` -- `chat()` message rendering in `draw()`
- `tests/smoke/customers-chat-bold.spec.js` -- new smoke test

## Tasks & Acceptance

**Execution:**
- [x] `src/views/customers.js` -- render `**text**` as bold in agent messages in `draw()`
- [x] `tests/smoke/customers-chat-bold.spec.js` -- smoke test for bold replies

**Acceptance Criteria:**
- AC-1: WHEN an agent reply contains text wrapped in double asterisks, the system shall show that text in bold without the asterisks.
- AC-2: WHEN the customer's own message contains double asterisks, the system shall show the message exactly as typed.

## Implementation Notes

- 2026-12-15: Fix pass — agent replies are now escaped with `esc()` before `**text**` is turned into `<b>`, so other HTML in a reply shows as text (fixes the failing AC-1 injection test).

## Plan Change Log

## Review Triage Log

## Verification

**Commands:**
- `npm run lint` -- expected: exits 0
- `npm test` -- expected: all unit tests pass
- `npm run test:smoke` -- expected: all smoke tests pass
