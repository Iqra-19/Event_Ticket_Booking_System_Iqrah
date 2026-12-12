---
feature: bookings
status: approved
owner: ~
created: 2026-12-12
approved-by: requester
approved-date: 2026-12-12
---

# Story 5 — Bookings technical plan

[Approved spec](spec.md) · [Task planning workflow](../../docs/ai-engineering-workflow.md#3-tasks)

The requester approved this plan in the Story 5 conversation on 2026-12-12.

## Architecture and sequencing

Use the existing lazy database and JWT providers in `api/src/app.ts`. Keep the booking action on the authenticated events router and mount a bookings router at `/api/bookings` for history and cancellation. Put shared booking mutation and serialization logic under `api/src/bookings/`. Use strict Yup validation and the existing error envelope. In React, add the Book action to the existing Events page and add a protected `/bookings` page with a My Bookings link from the dashboard. Reuse the token-specific unauthorized callback and current event price and local date format conventions.

1. Confirm the existing isolated Neon test branch and schema setup. After task approval, start behavior work with BOOK-01 (FR-001) only. With prerequisites applied to the test branch, submit a signed-in request for two of five seats and assert `201`, the stored booking for that account and event, and three remaining seats. Observe and commit the focused Red before adding production booking behavior. Implement the minimum path for Green, rerun the focused check and relevant suite, and commit separately.
2. Complete booking API validation, time eligibility, atomicity, and concurrency coverage. Complete the booking browser flow starting with FR-014. Include booking-aware admin add-seats and deletion safeguards before exposure to real users. Each behavior gets its own verified milestone under the [Story 3 and later workflow](../../docs/ai-engineering-workflow.md#story-3-and-later-milestones).
3. Deliver the history API and then the My Bookings page. Use owned fixtures in each booking status to exercise history before the cancellation endpoint is implemented. Begin the browser slice with FR-022.
4. Deliver cancellation API behavior and then integrate the Cancel action in My Bookings, beginning browser work with FR-036. Complete package checks and the browser walkthrough.

## Data and API contracts

Add an additive migration alongside `001_create_users.sql` and `002_create_events.sql`. Create a bookings table with generated UUID, required user and event UUID foreign keys, positive PostgreSQL integer ticket count, nonnegative integer unit price in paise, nonnegative bigint total in paise, server-assigned booking timestamp, and a check for confirmed or cancelled status. Use restrictive foreign keys to preserve history. Index by user and descending booking time for history, and by event for history references and confirmed ticket aggregation. No event or user data needs backfill. Without bookings for an event, delete and add-seats retain their existing behavior.

The maximum supported integer unit price and ticket count can produce a total larger than JavaScript's safe integer range. Compute the total using JavaScript `BigInt` or widened SQL integer arithmetic before multiplication. Read PostgreSQL bigint as text and serialize paise to a two-decimal INR string using integer arithmetic. The HTTP boundary uses strings for money, number for ticket count and available seats, and UTC ISO timestamps. Avoid global `pg` type-parser changes that would affect other callers. Validate tickets as a strict JSON number, integer and at least one. Compare quantity against the locked row's availability before binding it to PostgreSQL's integer column. This lets a positive whole quantity above the storage range fail as insufficient availability.

| Method and path | Contract |
| --- | --- |
| `POST /api/events/:id/book` | Validate event UUID and `{ tickets }`. Return `201 { booking, availableSeats }`. The booking contains `id`, `userId`, `eventId`, `tickets`, `unitPrice`, `totalPrice`, `bookedAt`, and `status`. Use `400 VALIDATION_ERROR` with a tickets field error for invalid quantity, `404 EVENT_NOT_FOUND` for an absent event, and `409 EVENT_STARTED` or `409 INSUFFICIENT_SEATS` after reading the locked event. Check event start before seat availability. The verified account, route event, and locked price determine persisted values. |
| `GET /api/bookings/me` | Return `200 { bookings }` using the verified account only, with an empty array when applicable. Join events for `eventName`, `venue`, and `startsAt`. Order by `bookedAt` descending with ID as a deterministic tie-breaker. Return stored prices and both statuses, including for past events. |
| `POST /api/bookings/:id/cancel` | Accept booking UUID without requiring a body. Return `200 { booking, availableSeats }` with inventory restored from the stored ticket count. Use `400 VALIDATION_ERROR` for an invalid ID, `404 BOOKING_NOT_FOUND` for an absent booking, `403 FORBIDDEN` for a different owner in either role, and `409 BOOKING_ALREADY_CANCELLED` or `409 EVENT_STARTED` for an ineligible owned booking. Check ownership first, then cancelled status, then event start. |
| `DELETE /api/events/:id` | Keep the existing admin guard, errors, and `204` for successful deletion. Use `409 EVENT_HAS_BOOKINGS` if any status of booking references the event. |
| `POST /api/events/:id/add-seats` | Keep admin authorization, request shape, and response. Reject an addition when available seats plus outstanding confirmed ticket quantity plus the added seats exceed the existing integer limit. Use the existing `400 VALIDATION_ERROR` response. |

Each booking endpoint uses the existing `401` response before route-specific validation. Unexpected database errors use the existing sanitized internal-error pattern. Keep the existing event list, search, create, and edit contracts.

## Transactions and concurrency

Use one checked-out `pg` client per transaction with PostgreSQL READ COMMITTED. Start the transaction before locking, commit before sending success, roll back on failure, and always release the client. Acquire the event row lock before taking any booking row lock or writing booking data. The injectable mutation clock defaults to the current time and is sampled after the needed locks are held, so an action delayed until the start boundary closes on time.

- **Book.** Use `SELECT … FOR UPDATE` by event ID. Check the latest start and availability, decrement the count and insert the confirmed booking using the price from the same locked row. Compute the total and capture the server timestamp within the operation.
- **Cancel.** Read the booking's immutable event reference and owner without taking a row lock. After the owner check, lock that event, then re-read and lock the booking and check current status and eligibility. Update status and restore the stored ticket quantity in the same transaction.
- **Add seats.** Lock the event first, then use a separate statement to sum confirmed ticket counts. At READ COMMITTED the second statement sees commits that occurred while waiting for the event lock. Evaluate the proposed combined seat count with widened arithmetic before issuing the update. Booking and cancellation preserve the sum of available seats and confirmed quantities, while additions increase it only within the existing bound.
- **Delete.** Lock the event and check for any booking in a subsequent statement before deleting. Keep the restrictive event foreign key as a database backstop. A booking waiting behind a committed deletion observes an absent event. A delete waiting behind a confirmed booking rejects the request. Existing event edits acquire the same row lock through their update, so the booking and cancellation decisions use the price and time read after earlier edits commit.

## React integration

Use a per-event quantity control with integer validation against displayed availability. Display the estimate from exact paise and switch to the returned booking total on confirmation. Disable repeat submission while pending. Update the successful card using returned availability and reload the current list or search when inventory is stale. Preserve applied filters. Ensure a response to a superseded list request can neither overwrite a successful mutation nor reintroduce a stale availability count.

My Bookings loads with the active token and shows loading, empty, error, or history states. Display each event's current descriptive fields and the saved total, quantity, timestamp, and human-readable status. On successful cancellation, keep the row and merge the returned status and booking fields while preserving joined event fields. On an error, show it alongside the last server-confirmed row until refreshed. Apply the existing current-token `401` flow to reads and writes. Use a scoped timer for the next visible start boundary and check the current instant again before sending an action. A new catalog visit fetches current inventory.

## Requirement mapping

| Requirement | Component, contract, or integration |
| --- | --- |
| FR-001 | Book handler, paired decrement and insert, persisted success response and BOOK-01 test. |
| FR-002 | Book transaction exact-availability success case. |
| FR-003 | Strict Yup tickets field and unchanged row checks. |
| FR-004 | Availability check against the locked event and insufficient-seats response. |
| FR-005 | Booking clock check after lock and boundary tests. |
| FR-006 | Existing JWT middleware on both routers and route authentication checks. |
| FR-007 | Event UUID validator on booking action. |
| FR-008 | Missing locked event row and event not-found response. |
| FR-009 | Serialized event mutation and live parallel last-seat requests. |
| FR-010 | Transaction rollback after a controlled insert failure. |
| FR-011 | Events card availability guard and start timer. |
| FR-012 | Quantity input bounds and price estimate. |
| FR-013 | Pending submission guard on the booking control. |
| FR-014 | Booking request payload, confirmation amount, and catalog availability update. |
| FR-015 | Insufficient-seats error display and active catalog refresh. |
| FR-016 | User-filtered history query, event join, contract, and ordering. |
| FR-017 | Stored total selection and event price edit regression. |
| FR-018 | History query across all statuses and event start times. |
| FR-019 | History envelope with empty array. |
| FR-020 | History event join with saved amount fields. |
| FR-021 | Dashboard link and protected App route. |
| FR-022 | My Bookings row rendering and display formats. |
| FR-023 | My Bookings pending state. |
| FR-024 | My Bookings empty state. |
| FR-025 | My Bookings API error state. |
| FR-026 | Token-specific unauthorized callback for all booking flows. |
| FR-027 | Cancellation transaction, saved quantity restoration, and history update. |
| FR-028 | Booking UUID validator on cancel action. |
| FR-029 | Cancellation booking lookup and not-found response. |
| FR-030 | Ownership check for customer and admin callers. |
| FR-031 | Cancellation clock compared to current locked event start. |
| FR-032 | Locked cancellation status check and conflict response. |
| FR-033 | Serialized status transition and live parallel cancellation requests. |
| FR-034 | Transaction rollback after controlled restoration failure. |
| FR-035 | My Bookings eligibility predicate and start timer. |
| FR-036 | Cancel request and persisted status merged into the visible row. |
| FR-037 | Cancellation error state that retains the last confirmed row. |
| FR-038 | Booking-aware admin deletion check and restrictive event foreign key. |
| FR-039 | Admin delete success for unreferenced events. |
| FR-040 | Locked admin inventory addition and combined seat-limit validation. |

## Constitution Check

- [x] Reuse Express, Yup, PostgreSQL via `pg`, React Router, Vitest, Supertest, and React Testing Library. Existing packages and environment variable names suffice.
- [x] Preserve existing auth, health, catalog, and admin contracts. The two intentional event write changes protect booking history and guarantee cancellation capacity.
- [x] Map all 40 requirements to named components, contracts, or integrations.
- [x] Verify JWT identity before access, derive booking ownership from the authenticated account, and keep admin inventory and delete guards.
- [x] Store the minimum booking history in PostgreSQL with durable constraints. Limit fixture cleanup to owned rows and keep secrets in ignored environment files.

## Architecture decision records

### ADR-1 — Exact snapshots

**Problem** — Event edits can change current prices, and a valid booking total can exceed JavaScript's safe integer range.

**Options considered** — Calculate history from current event price, persist floating-point currency, or persist exact unit price and total in integer paise.

**Chosen and reasoning** — Store exact unit price and widened total in paise, and serialize as Story 4 decimal strings. This retains original amounts while accommodating both supported input ranges.

### ADR-2 — Event-first transaction locking

**Problem** — Booking, cancellation, capacity additions, and deletion can all race on the same event.

**Options considered** — In-process mutexes, independent conditional updates with retries, or event-first database transactions.

**Chosen and reasoning** — Serialize on the event row with a common lock order and keep mutations on one client. This applies across API instances, coordinates all event writes, and preserves both booking and seat state on rollback. History reads remain normal snapshot reads.

### ADR-3 — Keep historical references

**Problem** — Customers need booking history and current event descriptions after booking or cancellation.

**Options considered** — Cascade event deletion, copy all event descriptions into the booking, or retain referenced events with restrictive foreign keys.

**Chosen and reasoning** — Retain referenced events, join current descriptions, and use the stored financial snapshots. This preserves history and lets event edits appear consistently in cancellation eligibility and My Bookings.

### ADR-4 — Track restoration capacity at the event row

**Problem** — The availability field has a fixed maximum. Adding seats can leave too little room to restore confirmed bookings.

**Options considered** — Widen the public seat-count contract, maintain a derived reservation counter, or aggregate confirmed bookings under the event lock.

**Chosen and reasoning** — Sum confirmed quantities after acquiring the event lock and reject over-limit additions. The existing seat-count API range remains valid, and there is a single source of truth for reserved quantity.

## Rollout, recovery, and verification

Apply the additive migration first on the isolated test branch after the requester authorizes database changes. The existing `TEST_DATABASE_URL` in the ignored API environment file must point to that branch, with migrations 001 and 002 already present. Use test-only fixture IDs and delete owned booking rows before event and user fixtures. Close all test pools. The schema and API roll out before the web, and all event-write servers must run the booking-aware safeguards before any environment accepts bookings. Avoid mixed old and new event writers once bookings exist. Document separately authorized rollout steps with verification for the target environment.

If a web rollback is needed, retain the booking-aware API and data. If an API rollback is needed after bookings exist, pause new bookings and preserve the booking-aware inventory and deletion guards while fixing forward. Keep the booking history and schema for reconciliation. Restoring a pre-bookings API while booking rows exist would permit incompatible inventory changes. A separately approved schema reversal is only viable before bookings have been accepted and after verifying the empty table and dependent application version.

| Risk | Verification |
| --- | --- |
| Exact total exceeds safe JS integer range | Use a large supported price and quantity against the serializer/persistence boundary and verify exact paise arithmetic and INR output. |
| Overselling or repeat seat restoration | Exercise concurrent requests on separate connections against the Neon test branch. Assert one winner, the expected conflict code, and persisted status and seat counts. |
| Admin writes race with booking history or capacity checks | Verify an add-seats request and a booking or cancellation on the same event preserve restoration capacity. Verify concurrent booking and deletion leave either an intact confirmed booking or a deleted unbooked event. |
| A write fails midway | Cause a controlled second-write failure in an isolated fixture. Verify both database values retain their pre-request state and the pool remains usable. |
| Event starts while the page is open or a write waits | Use a fixed/mutable injected clock for exact and past boundaries and a controlled lock wait. Use React fake timers for action visibility and then submit with the elapsed time. |
| Stale browser results or session | Mock delayed list results, inventory conflicts, and current versus stale `401` responses. Verify no newer state is overwritten. |

Run API Vitest/Supertest and web React Testing Library checks, package typechecks, and the web build. Use only `TEST_DATABASE_URL` for live integration coverage. Complete the real browser walkthrough with a disposable upcoming event: book two of five seats, see three remain, open My Bookings and check the stored total, cancel, verify the retained Cancelled row, and return to the catalog to see five seats. Record the parallel last-seat result with the walkthrough evidence.
