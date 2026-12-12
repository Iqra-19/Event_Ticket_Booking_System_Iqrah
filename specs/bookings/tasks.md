---
feature: bookings
status: approved
owner: ~
approved-by: requester
approved-date: 2026-12-12
---

# Story 5 — Bookings tasks

[Approved spec](spec.md) · [Approved plan](plan.md) · [Implementation workflow](../../docs/ai-engineering-workflow.md#4-implement)

The requester approved this task list in the Story 5 conversation on 2026-12-12.

## Milestone workflow

- Work one approved T-ID at a time. T001 is setup. T002 begins behavior with the focused BOOK-01 case and its own Red/Green pair. Deliver the book, history, and cancellation flows in that order, with API and React work in each slice. Keep the booking path out of real-user environments until the inventory and deletion safeguards are running on every event writer.
- Include the T-ID in test names so the focused npm command selects the intended cases. Within grouped tasks, run independent behaviors in separate cycles. Observe the expected assertion failure and commit **Red** before production behavior, then rerun the focused check and relevant package suite and commit **Green** separately. Record first-run passes as added coverage. Resolve setup failures before recording Red. Verify actual refactors in separate commits.
- Story 5 reuses the ignored API configuration and requires no new environment variables. Confirm the existing `TEST_DATABASE_URL` points to the isolated Neon test branch without sharing its value. Obtain separate authorization before applying migrations or rolling out to other environments. Integration tests use only `TEST_DATABASE_URL`. Continue independent work within approved scope while waiting for setup.
- Use isolated fixtures and avoid database-wide failure hooks. If a rollback check uses a temporary database object, scope it to the test fixture, clean it up reliably, and obtain authorization for any schema change. Use React Testing Library with mocked responses for web tests.
- Follow the [Story 3 and later milestone workflow](../../docs/ai-engineering-workflow.md#story-3-and-later-milestones). Record checks and outcomes in feature notes, use the specified Codex co-author trailer, push each verified Red/Green pair and applicable approved milestones to `origin/main`, and report the T-ID or scope, checks, commit IDs, push result, and any requester action.

## Tasks

### Prerequisites

#### T001 — Prepare the bookings schema and isolated fixtures

**Depends on:** None

**Satisfies:** [FR-001](spec.md#fr-001--confirm-a-booking-book-01)

**Verify:** Confirm the requester-authorized Neon test branch is distinct from development, uses the ignored TEST_DATABASE_URL, and already has migrations 001 and 002. Prepare the additive migration and, with separate authorization, apply it only to that branch. Verify UUID generation, restrictive account and event foreign keys, constraints for ticket count, paise amounts and status, and both query indexes. Verify fixtures create unique data, remove owned bookings before events and accounts, and close pools. Run npm test and npm run typecheck from api/ and expect both to pass.

- [x] Verified the test migration, schema, fixture cleanup, and API checks. [T001 evidence](notes.md#t001--schema-and-isolated-test-fixtures)

### 5.1 Book tickets

#### T002 — Confirm a booking with BOOK-01

**Depends on:** T001

**Satisfies:** [FR-001](spec.md#fr-001--confirm-a-booking-book-01)

**Verify:** From `api/`, run `npm test -- -t T002`. With a signed-in customer and five upcoming seats at ₹500 each, POST two tickets and expect 201 with the authenticated account, matching event, confirmed status, server timestamp, two tickets, unitPrice "500.00", totalPrice "1000.00", and three seats. Read both persisted rows and verify they agree. Commit the observed assertion Red before production behavior.

- [x] Verified the confirmation response, persisted booking and inventory, and API regression suite. [T002 evidence](notes.md#t002--confirm-a-booking-with-book-01)

#### T003 — Check booking quantity, availability, and event lookup

**Depends on:** T002

**Satisfies:** [FR-001](spec.md#fr-001--confirm-a-booking-book-01), [FR-002](spec.md#fr-002--book-all-remaining-seats-book-02), [FR-003](spec.md#fr-003--reject-invalid-ticket-quantities-book-03), [FR-004](spec.md#fr-004--reject-requests-above-availability-book-04), [FR-007](spec.md#fr-007--validate-the-booking-event-id-book-06), [FR-008](spec.md#fr-008--handle-an-absent-booking-event-book-06)

**Verify:** From `api/`, run `npm test -- -t T003`. Verify booking exactly the remaining seats and reaching zero. At the supported maximum of 2,147,483,647 tickets at "21474836.47" each, assert the stored paise and API total are exact and the API returns "46116860141324206.09". Parameterize invalid quantities across omitted, null, string, zero, negative, fractional, boolean, object, and array values. Check insufficient availability for one remaining seat, a sold-out event, and a positive whole request above PostgreSQL's integer range. Verify the malformed UUID and absent event cases. Assert each specified status and code, the tickets field error for invalid quantity, and unchanged persisted state for failures.

- [x] Verified quantity errors, available seats, exact maximum pricing, and event lookup. [T003 evidence](notes.md#t003--check-booking-quantity-availability-and-event-lookup)

#### T004 — Require authentication for booking

**Depends on:** T003

**Satisfies:** [FR-006](spec.md#fr-006--require-authentication-book-06-hist-05)

**Verify:** From `api/`, run `npm test -- -t T004`. Send missing and invalid JWTs with otherwise valid requests and with malformed input. Expect the existing 401 envelope before route validation and unchanged booking and inventory data.

- [x] Verified booking authentication precedes route validation and preserves data. [T004 evidence](notes.md#t004--require-authentication-for-booking)

#### T005 — Enforce the booking start boundary

**Depends on:** T004

**Satisfies:** [FR-005](spec.md#fr-005--close-booking-at-the-event-start-book-05)

**Verify:** From `api/`, run `npm test -- -t T005`. Use a fixed clock just before, exactly at, and after the booking start. Hold the event lock using a separate client, queue a booking request, move the clock to the start, then release the lock and expect 409 EVENT_STARTED. Verify the started case takes precedence over insufficient seats and makes no data changes.

- [x] Verified the exact start boundary, error precedence, and eligibility after a row-lock wait. [T005 evidence](notes.md#t005--enforce-the-booking-start-boundary)

#### T006 — Verify booking concurrency and rollback

**Depends on:** T005

**Satisfies:** [FR-009](spec.md#fr-009--prevent-overselling-book-07), [FR-010](spec.md#fr-010--roll-back-a-failed-booking-book-08)

**Verify:** From `api/`, run `npm test -- -t T006`. Race two authenticated customers for the final seat using separate connections. Expect exactly one 201, one 409 INSUFFICIENT_SEATS, one persisted booking, and zero seats. In a separate case, induce a fixture-scoped insert failure after decrement. Assert sanitized error, no booking, original availability, and a working subsequent query.

- [x] Verified one winner for the last seat and atomic rollback after an actual insert failure. [T006 evidence](notes.md#t006--verify-booking-concurrency-and-rollback)

#### T007 — Protect events with booking history

**Depends on:** T006

**Satisfies:** [FR-038](spec.md#fr-038--protect-events-with-booking-history), [FR-039](spec.md#fr-039--preserve-deletion-for-events-without-bookings)

**Verify:** From `api/`, run `npm test -- -t T007`. Verify an admin gets 409 EVENT_HAS_BOOKINGS for events with confirmed and cancelled bookings, and unchanged 204 and 404 for unreferenced and absent events. Race booking and deletion on a fixture event. Expect either a referenced event with a confirmed booking and failed delete, or a deleted unbooked event and failed booking. Recheck the existing admin and validation behavior.

- [x] Verified booking-history protection, both lock orders, and existing deletion outcomes. [T007 evidence](notes.md#t007--protect-events-with-booking-history)

#### T008 — Keep capacity available for restoration

**Depends on:** T007

**Satisfies:** [FR-040](spec.md#fr-040--preserve-room-to-restore-confirmed-seats)

**Verify:** From `api/`, run `npm test -- -t T008`. With confirmed and cancelled fixtures, verify only confirmed quantities count against capacity. Verify additions at the limit succeed, an addition one over returns the existing 400 VALIDATION_ERROR without changing inventory, and unbooked events retain the existing behavior. Queue add-seats behind an in-flight booking while it holds the event lock, then verify the addition uses the committed reservation count and the capacity invariant holds.

- [x] Verified restoration capacity, existing add-seat behavior, and committed bookings behind the event lock. [T008 evidence](notes.md#t008--keep-capacity-available-for-restoration)

#### T009 — Complete the booking browser success flow

**Depends on:** T008

**Satisfies:** [FR-014](spec.md#fr-014--confirm-booking-in-react)

**Verify:** From `web/`, run `npm test -- -t T009`. Start frontend work with FR-014. Mock five available seats, select two, and verify the authorized POST body is { "tickets": 2 }. Return three seats and an API total different from the estimate. Verify the card shows three and the confirmation uses the returned amount.

- [x] Verified the authorized booking request, confirmation total, and updated card availability. [T009 evidence](notes.md#t009--complete-the-booking-browser-success-flow)

#### T010 — Guard booking controls and refresh stale inventory

**Depends on:** T009

**Satisfies:** [FR-011](spec.md#fr-011--show-the-book-action), [FR-012](spec.md#fr-012--choose-and-price-a-quantity), [FR-013](spec.md#fr-013--prevent-repeat-booking-submission), [FR-015](spec.md#fr-015--recover-from-stale-availability), [FR-026](spec.md#fr-026--handle-expired-browser-sessions)

**Verify:** From `web/`, run `npm test -- -t T010`. Use fake timers for an event crossing its start after rendering. Verify sold-out and started cards disable Book, quantity bounds prevent invalid submission, the estimate uses displayed price, and a pending request cannot be repeated. Mock insufficient availability during a filtered search and verify the error and same-filter refresh. Complete a superseded list request after a mutation and verify it cannot overwrite the new availability. Verify current-token and stale-token 401 handling.

- [x] Verified booking guardrails, exact estimates, filtered recovery, stale responses, and current-session handling. [T010 evidence](notes.md#t010--guard-booking-controls-and-refresh-stale-inventory)

### 5.2 View My Bookings

#### T011 — Read the signed-in customer history

**Depends on:** T010

**Satisfies:** [FR-006](spec.md#fr-006--require-authentication-book-06-hist-05), [FR-016](spec.md#fr-016--return-the-callers-bookings-hist-01), [FR-019](spec.md#fr-019--return-empty-history-hist-04)

**Verify:** From `api/`, run `npm test -- -t T011`. Use owned and unowned bookings with distinct timestamps and a tie. Verify the full joined response, descending booking timestamp with deterministic ID tie-break, account isolation and 200 with an empty bookings array. Expect the existing 401 for missing and invalid authentication, with no booking data returned.

- [x] Verified account isolation, joined details, order, empty history, and authentication. [T011 evidence](notes.md#t011--read-the-signed-in-customer-history)

#### T012 — Preserve history across event changes

**Depends on:** T011

**Satisfies:** [FR-017](spec.md#fr-017--preserve-the-purchase-total-hist-02), [FR-018](spec.md#fr-018--include-both-booking-statuses-hist-03), [FR-020](spec.md#fr-020--display-current-event-details-in-history)

**Verify:** From `api/`, run `npm test -- -t T012`. Seed confirmed and cancelled history including a started event without invoking cancellation. Edit event name, venue, start time, and ticket price. Verify both statuses and started events remain in history, event details resolve to current values, and unit and total prices remain the original amounts.

- [x] Verified current event details, saved prices, and both statuses including a started event. [T012 evidence](notes.md#t012--preserve-history-across-event-changes)

#### T013 — Render and protect My Bookings

**Depends on:** T012

**Satisfies:** [FR-021](spec.md#fr-021--navigate-to-protected-booking-history), [FR-022](spec.md#fr-022--display-booking-history-in-react), [FR-023](spec.md#fr-023--show-history-loading), [FR-024](spec.md#fr-024--show-empty-history-in-react), [FR-025](spec.md#fr-025--show-a-history-error), [FR-026](spec.md#fr-026--handle-expired-browser-sessions)

**Verify:** From `web/`, run `npm test -- -t T013`. Start with FR-022. Mock an authorized history response and check all displayed fields plus the Confirmed label and stored INR total. In separate cases check the signed-in dashboard link and protected direct navigation, pending, empty, and non-401 error states, and current versus stale 401 behavior.

- [x] Verified My Bookings details, protected navigation, history states, and current-session handling. [T013 evidence](notes.md#t013--render-and-protect-my-bookings)

### 5.3 Cancel a booking

#### T014 — Cancel an owned booking and restore seats

**Depends on:** T013

**Satisfies:** [FR-027](spec.md#fr-027--cancel-and-restore-seats-cancel-01)

**Verify:** From `api/`, run `npm test -- -t T014`. Cancel an owned confirmed two-ticket booking from an upcoming event with three available seats. Send no request body. Verify 200 with five seats and cancelled status, then read inventory and history to confirm both values persisted and the history row remains visible.

- [x] Verified bodyless cancellation, restored availability, and retained cancelled history. [T014 evidence](notes.md#t014--cancel-an-owned-booking-and-restore-seats)

#### T015 — Validate cancellation access and eligibility

**Depends on:** T014

**Satisfies:** [FR-006](spec.md#fr-006--require-authentication-book-06-hist-05), [FR-028](spec.md#fr-028--validate-the-cancellation-id), [FR-029](spec.md#fr-029--handle-an-absent-booking), [FR-030](spec.md#fr-030--enforce-booking-ownership-cancel-02), [FR-031](spec.md#fr-031--close-cancellation-at-the-event-start-cancel-03), [FR-032](spec.md#fr-032--reject-repeat-cancellation-cancel-04)

**Verify:** From `api/`, run `npm test -- -t T015`. Cover missing and invalid JWT, malformed UUID, missing booking, and a different owner in both customer and admin roles. Check cancelled status precedes the time check for an owned booking. Use a fixed clock and a controlled lock wait to check exact-start and past rejection, including after the event time was edited. Verify the expected status/code and no changes to booking or inventory on each failure.

- [x] Verified cancellation authentication, lookup, ownership, status precedence, and the start boundary. [T015 evidence](notes.md#t015--validate-cancellation-access-and-eligibility)

#### T016 — Verify one restoration and cancellation rollback

**Depends on:** T015

**Satisfies:** [FR-033](spec.md#fr-033--restore-seats-once-under-concurrency-cancel-05), [FR-034](spec.md#fr-034--roll-back-a-failed-cancellation-cancel-06), [FR-040](spec.md#fr-040--preserve-room-to-restore-confirmed-seats)

**Verify:** From `api/`, run `npm test -- -t T016`. Send concurrent cancellations on separate connections and expect one 200, one 409 BOOKING_ALREADY_CANCELLED, one cancelled row and one seat restoration. Induce a fixture-scoped restoration failure after the status write and verify sanitized error, unchanged status and availability, and a usable pool. Race cancellation with add-seats near the limit and verify the combined capacity never goes over the bound.

- [x] Verified one restoration, transactional rollback, and both capacity race orders. [T016 evidence](notes.md#t016--verify-one-restoration-and-cancellation-rollback)

#### T017 — Complete cancellation in My Bookings

**Depends on:** T016

**Satisfies:** [FR-035](spec.md#fr-035--show-cancel-only-on-eligible-bookings), [FR-036](spec.md#fr-036--show-successful-cancellation-in-react), [FR-037](spec.md#fr-037--show-rejected-cancellation-in-react), [FR-026](spec.md#fr-026--handle-expired-browser-sessions)

**Verify:** From `web/`, run `npm test -- -t T017`. Start with FR-036. Click Cancel, verify the authorized POST targets the correct ID without a request body, and check the row retains its event details, shows Cancelled, and loses Cancel. Use fake timers to check only future confirmed rows can be cancelled, including crossing the start while displayed. Verify non-401 rejection retains the previous server-confirmed row and current versus stale 401 behavior.

- [x] Verified browser cancellation, eligibility boundaries, rejected requests, and current-session handling. [T017 evidence](notes.md#t017--complete-cancellation-in-my-bookings)

### Closeout

#### T018 — Verify the complete Story 5 customer flow

**Depends on:** T017

**Satisfies:** [FR-001](spec.md#fr-001--confirm-a-booking-book-01), [FR-014](spec.md#fr-014--confirm-booking-in-react), [FR-022](spec.md#fr-022--display-booking-history-in-react), [FR-027](spec.md#fr-027--cancel-and-restore-seats-cancel-01), [FR-036](spec.md#fr-036--show-successful-cancellation-in-react)

**Verify:** Run npm test and npm run typecheck from api/ and web/, and npm run build from web/. Against the authorized isolated environment with the booking-aware API and schema, sign in to the real browser and book two seats on a disposable 5-seat event. See three seats, open My Bookings and verify the original total, cancel, check the retained Cancelled row, and return to the catalog to see five seats again. Record the walkthrough, test results, and the T006 last-seat evidence in feature notes.

- [x] Verified the full API and web suites, production build, live Chrome walkthrough, and last-seat race evidence. [T018 evidence](notes.md#t018--verify-the-complete-story-5-customer-flow)

## Dependency graph

```text
T001 → T002 → T003 → T004 → T005 → T006 → T007 → T008 → T009 → T010
T010 → T011 → T012 → T013 → T014 → T015 → T016 → T017 → T018
```
