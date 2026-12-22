---
feature: maximum-ticket-booking-limit
status: approved
owner: ~
created: 2026-12-22
approved-by: requester
approved-date: 2026-12-22
---

# Maximum ticket booking limit — TDD tasks

[Spec](spec.md) · [Plan](plan.md) · 60-minute target including 5 minutes for setup. Confirm the existing migrated, isolated TEST_DATABASE_URL before API runs. Full suite duration depends on the environment.

After approval, take one T-ID at a time. Run focused coverage first, confirm the expected failure and commit Red. Make the smallest change, rerun focused and relevant regression checks, then commit Green separately. Record first-run passes as coverage. Refactor only while green and recheck. Follow the [milestone workflow](../../docs/ai-engineering-workflow.md) for evidence and pushes.

T001–T005 share the new `api/test/bookings-limit.integration.test.ts` and target `api/src/bookings/book.ts` (bookTickets). Only change production behavior when coverage shows a gap.

- [x] **T001 — Single purchase boundary and atomic rejection (12 min)**
  Depends on: none. Satisfies: FR-001, FR-004, FR-007 · AC-01, AC-02.
  Start with six requested against ample seats. Verify 409, exact code/message and unchanged rows and seats. Confirm five succeeds. Update `api/test/bookings-input.integration.test.ts` for maximum price and historical serialization as planned.
  Verify: from `api/`, `npm test -- bookings-limit.integration.test.ts bookings-input.integration.test.ts`. Only valid purchases change inventory and prices stay exact.

- [x] **T002 — Cumulative purchases (10 min)**
  Depends on: T001. Satisfies: FR-002, FR-004 · AC-03, AC-04, AC-05, AC-06.
  Add the locked sum and use one final limit comparison.
  Verify: from `api/`, `npm test -- bookings-limit.integration.test.ts`. Three plus two succeeds. All excess requests leave the database unchanged.

- [x] **T003 — Account and event isolation (5 min)**
  Depends on: T002. Satisfies: FR-003 · AC-07, AC-08.
  Exercise distinct accounts, events and admin purchases through `api/src/events/router.ts`.
  Verify: from `api/`, `npm test -- bookings-limit.integration.test.ts`. Independent allowances succeed and admins share the same cap.

- [x] **T004 — Cancellation and legacy holdings (6 min)**
  Depends on: T002. Satisfies: FR-005 · AC-09, AC-10.
  Exercise `api/src/bookings/cancel.ts` and mixed statuses. Preserve historical rows.
  Verify: from `api/`, `npm test -- bookings-limit.integration.test.ts bookings-cancel.integration.test.ts`. Only confirmed quantities consume allowance.

- [x] **T005 — Concurrent purchases (9 min)**
  Depends on: T002. Satisfies: FR-004, FR-006 · AC-11, AC-12.
  Coordinate overlapping requests using `api/test/support/booking-fixtures.ts`. Check final totals without assuming which request wins.
  Verify: from `api/`, `npm test -- bookings-limit.integration.test.ts booking-transaction.test.ts`. Three plus three yields one success and two plus three yields two.

- [x] **T006 — Customer feedback (6 min)**
  Depends on: T001. Satisfies: FR-008 · AC-15.
  Extend `web/test/Events.test.tsx` for the API rejection. Review `web/src/components/EventBooking.tsx` and edit only if required.
  Verify: from `web/`, `npm test -- Events.test.tsx`. Alert appears, receipt stays absent and quantity remains editable.

- [x] **T007 — Validation precedence and regression (7 min)**
  Depends on: T001–T006. Satisfies: FR-007 · AC-13, AC-14.
  Check `api/test/bookings-input.integration.test.ts` against `api/src/events/router.ts` and `api/src/bookings/book.ts`. Cover any missing precedence cases before changes.
  Verify: from `api/`, `npm test -- bookings-input.integration.test.ts`, then `npm test` and `npm run typecheck`. From `web/`, `npm test`, `npm run typecheck` and `npm run build`. Existing validation wins and all checks pass.

- [x] **T008 — Block excess requests before submission**
  Depends on: T006. Satisfies: FR-009 · AC-16.
  Verify: from web/ run `npm test`, `npm run typecheck` and `npm run build`. From api/ run `npm test -- bookings-limit.integration.test.ts`. Verify 4 + 2 and 1 + 5 are blocked and correction is possible.
