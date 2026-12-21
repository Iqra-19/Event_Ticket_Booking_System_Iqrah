---
feature: ticket-booking-limit
status: approved
owner: ~
created: 2026-12-21
approved-by: requester
approved-date: 2026-12-21
---

# Five tickets per customer per event

The requester approved the [specification](spec.md) and this plan in the feature conversation on 2026-12-21. This plan follows the [engineering workflow](../../docs/ai-engineering-workflow.md) and the [bookings plan](../bookings/plan.md). The referenced plan template and phase-gate checklist were unavailable, so their separate checks remain unverified.

## Booking flow and contracts

1. Keep authentication and Yup validation in `api/src/events/router.ts`. For `POST /api/events/:id/book`, use the verified account ID, validated event ID and positive integer ticket quantity. Preserve existing responses for malformed input, missing events and started events.
2. In `api/src/bookings/book.ts`, keep the existing READ COMMITTED transaction and event row lock. After the start-time check, reject requests above `MAX_TICKETS_PER_USER_PER_EVENT = 5` immediately. For smaller requests and exactly five, query the same transaction client in a separate statement after acquiring the lock.

   ```sql
   SELECT COALESCE(SUM(tickets), 0) AS booked
   FROM bookings
   WHERE user_id = $1 AND event_id = $2;
   ```

3. Compare the returned total and requested quantity using BigInt to handle PostgreSQL's bigint sum. Reject when the sum exceeds five. Otherwise run the existing seat check, price calculation, seat update, insert and commit. Keep the current 201 response with booking and availableSeats.
4. Throw `BookingError(409, 'TICKET_LIMIT_EXCEEDED', message)` before writes. The existing catch rolls back and the router returns `{ error: { code, message } }`. Proposed message is “You can book up to 5 tickets per event, including previous bookings.” When both limits fail, report the ticket limit first. Within the allowance, keep `INSUFFICIENT_SEATS`.
5. Verify `web/src/components/EventBooking.tsx` renders the server message, keeps the form usable and leaves the receipt and inventory unchanged. Its existing error path appears sufficient. Change it only if a focused test exposes a gap.

## Architecture decisions

### ADR-001 — Serialize purchases using the existing event lock

At READ COMMITTED the separate aggregate statement sees purchases committed while this request waited for the lock. Combining the sum with the locking statement could read an earlier snapshot. Every purchase path must acquire the same event lock before counting. A separate counter would require synchronization and backfill. The aggregate adds a query while the lock is held, so investigate query latency under contention before considering an index change.

### ADR-002 — Count historical purchases

The approved query counts every successful purchase, including rows later marked cancelled. This gives no allowance back on cancellation. Filtering to confirmed rows would restore allowance. Keep cancellation code and historical data unchanged. Customers already at or above five retain their purchases and cannot buy more for that event.

### ADR-003 — Use the existing conflict response

Use one 409 business error for both single and cumulative excess. A Yup maximum would produce a different error for six tickets and could not enforce purchase history. A browser-only check could miss purchases in another session.

## Requirement mapping and TDD order

Use `api/test/bookings-create.integration.test.ts` with the existing booking fixtures for cycles 1–7 and `web/test/Events.test.tsx` for cycle 8. Each assertion scenario gets its own test cycle.

| Cycle | Requirements | Component and evidence |
| --- | --- | --- |
| 1 | FR-003, FR-011 | Exercise the router and bookTickets with six tickets and ample seats. Verify 409, code and explanation. Extract the constant during refactoring. |
| 2 | FR-002, FR-001 | Verify five and one separately on fresh events. Check 201, stored tickets and remaining seats. |
| 3 | FR-005, FR-013, FR-006 | Exercise the aggregate with 3 + 3, separate purchases of 1 and 2 followed by 3, and 5 + 1. Expect limit errors. |
| 4 | FR-004, FR-014 | At three tickets, request two. Verify a total of five with sufficient seats and the existing seat error with one seat left. |
| 5 | FR-007, FR-008 | Change only the event, then only the account in independent cases. Verify the second allowance permits five. |
| 6 | FR-010 | Compare persisted booking rows and seats before and after rejection. Include prior successful purchases and verify no partial fulfillment. |
| 7 | FR-009 | Start with three purchased and at least four available. Hold the event lock on a fixture connection, launch two requests for two on independent connections, then release after both are waiting. Expect one 201 and one limit conflict in either order, one new row, five held and two seats deducted. Bound waits and release the fixture lock in finally. |
| 8 | FR-012 | Mock the 409 in the event form after an otherwise valid submission. Assert the exact visible explanation, no receipt and unchanged availability. |

## Verification and delivery

After plan and task approval, confirm the isolated test database and existing schema before running integration tests. Use only owned fixtures. Follow the [milestone workflow](../../docs/ai-engineering-workflow.md#story-3-and-later-milestones) for one approved task at a time.

- Run one focused test first. Commit Red only for the expected assertion failure. Record an immediate pass as coverage. Fix setup failures before proceeding.
- Implement the minimum behavior, rerun the focused test and relevant suite, then commit Green. Push verified pairs together. Verify and commit actual refactors separately. Record evidence and gaps in feature notes.
- From api run `npm test -- test/bookings-create.integration.test.ts -t "<case>"`. From web run `npm test -- test/Events.test.tsx -t "<case>"`. Use the actual test name. Run `npm test` and `npm run typecheck` in each package and `npm run build` in web for closeout. Check existing high-quantity fixtures for conflicts while retaining their original validation and pricing coverage.

## Rollout and recovery

No schema, dependency, configuration or data migration is planned. After separate deployment authorization, update all API instances together because older writers can bypass the cap. Existing clients already consume the error envelope. Smoke-test a purchase up to five and a rejected sixth ticket on an isolated event. Rolling back the API removes enforcement and retains all committed bookings. Recheck availability and history after rollback.

## Constitution Check

- [x] Reuse Express, Yup, pg, React and the existing test tools.
- [x] Preserve successful booking contracts and unrelated routes.
- [x] Map all 14 requirements to observable checks.
- [x] Derive ownership from authenticated identity and bind query parameters.
- [x] Reuse stored purchases, isolate fixture cleanup and keep credentials outside tracked files.
