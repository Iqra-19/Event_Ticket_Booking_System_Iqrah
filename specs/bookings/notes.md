# Story 5 — Bookings notes

## T001 — Schema and isolated test fixtures

- The configured Neon test endpoint is distinct from development after normalizing pooled hostnames. A read-only connection through `TEST_DATABASE_URL` confirmed both prerequisite relations, `users` and `events`.
- From `api/`, `npm.cmd test -- test/bookings-schema.integration.test.ts` initially hit sandbox network denial (`EACCES`). The read-only network retry reached the intended Red assertion because the bookings relation was absent. Red commit `5e5f14f` contains only the focused schema test.
- Prepared `003_create_bookings.sql` and booking fixture support locally. The fixture removes bookings for its own event codes before delegating event, account, and pool cleanup to the existing fixtures.
- API type checking and all six local health, database-config, and auth fixture tests passed.
- With separate requester authorization, applied `003_create_bookings.sql` in one transaction using only `TEST_DATABASE_URL`. Rechecked endpoint separation and prerequisite relations, then verified the eight columns, two restrictive foreign keys, four check constraints, and both query indexes before committing.
- `npm.cmd test -- -t T001` passed all five selected tests. The bookings schema check also verified the UUID, booking timestamp, and confirmed-status defaults. A live fixture probe removed its own synthetic booking, event, and account, preserved the separately owned rows, and verified the pool closed. It then removed the separately owned probe rows.
- Green commit `1717b08` contains the migration and fixture support. The exact Green API snapshot passed type checking and all 92 tests across 17 files using the isolated Neon test branch.

## T002 — Confirm a booking with BOOK-01

- Red commit `a6b1dbf` records the focused BOOK-01 failure. The signed-in request returned `404` while the test expected `201`.
- Green commit `b96c4ce` adds the authenticated booking route. A transaction locks the event, snapshots the ticket price in exact paise, decrements availability, and inserts the confirmed booking before responding.
- `npm.cmd test -- test/bookings-create.integration.test.ts -t T002` passed on the isolated Neon test branch. It verified the booking response, persisted booking, and three remaining seats. Type checking and all 93 API tests across 18 files passed on the exact Green snapshot.
- The route protects inventory against unavailable events. The specific event lookup, insufficient-seat, quantity-validation, and started-event responses are tracked in T003 and T005.

## T003 — Check booking quantity, availability, and event lookup

- Coverage commit `347178f` verified exact availability, the exact maximum total, and malformed event IDs on the first run.
- Quantity-field Red `94a69e6` showed a missing `fields.tickets`; Green `259ed8b` verified all nine invalid quantity variants and unchanged data.
- Insufficient-seats Red `3ab2a57` showed `500` instead of `409`; Green `3903340` verified too few seats, sold-out inventory, and a quantity above PostgreSQL's integer range.
- Missing-event Red `95177cf` showed `500` instead of `404`; Green `80da9a3` returned `EVENT_NOT_FOUND` without writes.
- The exact Green snapshot passed API type checking and all 99 API tests across 19 files on the isolated Neon test branch.

## T004 — Require authentication for booking

- Coverage commit `6fc8a09` passed on the first run. The existing authentication middleware returns `401 UNAUTHENTICATED` for missing and invalid tokens before evaluating valid or malformed booking input. No booking or inventory data changed.
- The exact coverage snapshot passed API type checking and all 100 tests across 19 files on the isolated Neon test branch.

## T005 — Enforce the booking start boundary

- Red `f8e8c76` captured `500` instead of `409` at event start and after a real PostgreSQL row-lock wait. Green `ad72892` returns `EVENT_STARTED` from the post-lock clock check.
- Verified booking one millisecond before the start, rejection at and after the start, precedence over insufficient seats, and unchanged data when a waiting request reaches the boundary.
- The exact Green snapshot passed API type checking and all 102 tests across 19 files on the isolated Neon test branch.

## T006 — Verify booking concurrency and rollback

- First-run coverage `5746fd6` confirmed that two authenticated requests racing for the last seat produce exactly one `201`, one `409 INSUFFICIENT_SEATS`, one confirmed booking for the winner, and zero seats.
- To exercise rollback, held the fixture event lock until the authenticated request waited, then removed its synthetic account before releasing the lock. The booking insert failed its actual foreign-key check. The route returned a sanitized `500`, no booking persisted, and a subsequent query confirmed all five seats remained. The check used no schema changes.
- The exact coverage snapshot passed API type checking and all 104 tests across 19 files on the isolated Neon test branch.

## T007 — Protect events with booking history

- Red `d3bdc28` captured `500` for deletion with either confirmed or cancelled history. Green `846622b` locks the event before checking for bookings and returns `409 EVENT_HAS_BOOKINGS` without deleting history.
- First-run race coverage `0d82e5b` verified both lock orders. A booking that wins preserves the event and returns a delete conflict. A deletion that wins removes only the unbooked event and leaves the booking request with `404`.
- The existing event deletion tests passed, including `204` for an unreferenced event, `404` for an absent event, malformed input, and authorization. The exact snapshot passed API type checking and all 108 API tests across 19 files on isolated Neon.

## T008 — Keep capacity available for restoration

- Red `13108e2` observed `200` for two over-limit seat additions. Green `14afb21` locks the event and then sums only confirmed reservations in a fresh statement before evaluating capacity.
- Verified that additions at the limit succeed, cancelled bookings do not reserve capacity, requests above the limit return the existing `400 VALIDATION_ERROR`, and waiting additions see bookings committed by the previous lock owner. The existing unbooked-event and concurrent add-seat outcomes also passed.
- The exact Green API snapshot passed type checking and all 110 tests across 19 files on isolated Neon.

## T009 — Complete the booking browser success flow

- Red `1c0d562` captured the missing Book action. Green `f64b1a3` adds the event-card booking control and posts the selected quantity with the current Bearer token.
- The focused React test verified that selecting two from five seats sends `{ "tickets": 2 }`, displays the returned booking total even when it differs from the displayed price, and updates the card to three available seats.
- The exact Green snapshot passed type checking, all 72 web tests across four files, and the production web build.

## T010 — Guard booking controls and refresh stale inventory

- Time guard `b2d67c4` / `d76c148`, exact quantity and estimate `c3c6bb2` / `c855254`, and pending guard `719bcb1` / `1d035cb` recorded Red and Green separately. Verified sold-out and past events, the exact browser start boundary, invalid quantities, the displayed price estimate, and duplicate submission prevention through a catalog remount.
- Seat conflict recovery `061c173` / `1f76d08`, stale catalog rejection `05f36ce` / `324bc18`, and hidden-card confirmation `dac877f` / `e1daaf8` recorded separate Red and Green. Verified the API error and same-filter refresh, rejection of superseded responses, and confirmation even when the filter hides the event.
- First-run coverage `9b769d5` verified `401` handling for the current and a superseded booking session. The exact final web snapshot passed type checking, all 80 tests across four files, and the production build.

## T011 — Read the signed-in customer history

- Fixture refactor `4545bb2` reused the existing isolated builders across test suites. Type checking and all 18 booking and input tests passed.
- Red `0f5d284` observed `404` for the missing history route. Green `7e77f59` added the authenticated endpoint and verified account-only results, joined event details, newest-first order, and an ascending ID tie-break.
- First-run coverage `0cfcae2` verified empty history and privacy for missing and invalid tokens. The exact API snapshot passed type checking and all 113 tests across 20 files on isolated Neon.

## T012 — Preserve history across event changes

- First-run coverage `c372d94` booked two tickets at ₹500 each, edited the event name, venue, start, and price through the admin route, and verified history showed the new event details with the original ₹500 unit and ₹1,000 total.
- The test also retained a cancelled booking for a started event. The exact API snapshot passed type checking and all 114 tests across 20 files on isolated Neon.

## T013 — Render and protect My Bookings

- FR-022 Red `dda0a7a` observed no booking history on direct navigation. Green `bf2db5b` renders the protected history page, current event details, the stored INR total, and the status.
- Dashboard link Red `1e58b39` and Green `21ab0db` established navigation from the signed-in dashboard. The link was verified against the tracked dashboard and added to the moved local file without staging the unrelated move.
- First-run coverage `73904f7` verified signed-out direct navigation, loading, empty, API error and current versus stale `401` behavior. The exact final web snapshot passed type checking, all 87 tests across five files, and the production build.

## T014 — Cancel an owned booking and restore seats

- Red `99020e7` observed `404` instead of `200` for the bodyless cancellation. Green `2e47721` locks the event before the booking and updates status and inventory atomically.
- Verified an owned two-ticket booking stays in history as cancelled, retains its financial snapshot, and restores availability from three to five. The exact API snapshot passed type checking and all 115 tests across 21 files on isolated Neon. Eligibility error contracts are covered by T015.

## T015 — Validate cancellation access and eligibility

- First-run coverage `0b51879` verified missing and invalid authentication and malformed booking IDs without changes.
- Missing booking `6e3387f` / `003efbe`, owner-only cancellation `4e0d4c1` / `26abab0`, and already-cancelled precedence `974f5ff` / `b7d1dce` each recorded a separate Red and Green. Verified the expected codes and unchanged inventory and booking status.
- Start boundary `a9da850` / `38bf0bd` recorded a separate Red and Green for the edited start time and the time observed after a real row-lock wait. The exact final API snapshot passed type checking and all 121 tests across 21 files on isolated Neon.

## T016 — Verify one restoration and cancellation rollback

- First-run coverage `5155578` verified that simultaneous cancellations return one `200` and one `409 BOOKING_ALREADY_CANCELLED`, leaving one cancelled booking and restoring seats once.
- A synthetic event at PostgreSQL's integer maximum forced the restoration update to fail after the status write. The route returned a sanitized `500`, the booking stayed confirmed, and the pool could query the unchanged seat count. No schema changes were needed.
- Both lock orders for a cancellation racing an over-capacity seat addition returned the expected outcomes and kept the combined capacity within its bound. The exact API snapshot passed type checking and all 125 tests across 21 files on isolated Neon.

## T017 — Complete cancellation in My Bookings

- Success `ffbaedd` / `0e0260b`, time-bound eligibility `ecef738` / `4a301da`, and rejection feedback `028889c` / `1592287` each recorded a separate Red and Green. Verified a bodyless cancellation, the retained Cancelled row, action removal at event start, and API errors that leave the last known state visible until a fresh request.
- First-run coverage `9e204d6` verified current and stale cancellation `401` handling. The exact final web snapshot passed type checking, all 92 tests across five files, and the production build.

## T018 — Verify the complete Story 5 customer flow

- Verified revision `eb4be3b` on 2026-12-12. The API typecheck and all 125 Vitest tests across 21 files passed using `TEST_DATABASE_URL` only. The web typecheck, all 92 tests across five files, and the production build passed on the same tracked snapshot.
- A real headless Chrome browser signed in as a synthetic customer against loopback Vite and Express using the isolated Neon test branch. Booking two tickets at ₹500 each reduced the displayed availability from five to three. My Bookings displayed the two-ticket confirmed booking and its stored ₹1,000 total.
- Cancellation kept the history row visible as Cancelled and removed its Cancel action. Browsing events again showed five seats available. A database check confirmed five seats and one cancelled booking with the original 100,000 paise total. The synthetic booking, event, and account were removed and the browser profile and local servers were closed.
- The T006 last-seat test also passed in the final suite. Two authenticated requests raced for one seat. The event row lock serialized the availability checks, so one returned `201`, one returned `409 INSUFFICIENT_SEATS`, and only the winning booking persisted with zero seats remaining. [Last-seat integration test](../../api/test/bookings-input.integration.test.ts)
- All 18 tasks are verified. The task list links the requirements and their verification evidence for review. [Story 5 tasks](tasks.md)

## Closeout follow-up — Explicit transaction isolation

- Red `52b9fcc` reproduced plain `BEGIN` in both the booking transaction and the shared helper. Green `97463d3` explicitly starts both at `READ COMMITTED`, covering booking, cancellation, event deletion, and seat additions. Event edits continue to acquire the event row lock through their single update. History remains a single read.
- All 22 selected checks passed, including both transaction assertions, waiting for event locks, concurrent booking and cancellation, event deletion and seat-addition races, and rollback of both booking mutations. Eight unrelated cases were excluded by the focused selector.
- The exact Green API snapshot passed type checking and all 127 tests across 22 files, including the tests excluded from the focused run. Live regression checks used only the isolated Neon test database. Story 5 remains in review pending development smoke verification and formal sign-off.

## Development migration 003 preflight

- A read-only transaction confirmed that the configured development database matched `DATABASE_URL` and its Neon endpoint was distinct from the normalized `TEST_DATABASE_URL` endpoint.
- Verified the prerequisite `users` and `events` tables, expected columns and indexes, and UUID primary keys. The configured role has schema creation and foreign-key reference privileges. The `bookings` table is absent.
- The requester subsequently authorized migration 003 on development only. See the rollout evidence below.

## Development migration and browser smoke verification

- On 2026-12-12, rechecked that the normalized Neon endpoints were distinct, the connection matched the development configuration, and the prerequisite tables, UUID primary keys, and indexes were present. Confirmed that `public.bookings` was absent and that the migration matched the reviewed SQL in `1717b08`.
- Applied `003_create_bookings.sql` to development in one transaction. Before committing, verified the eight required columns, defaults, primary key, four check constraints, restrictive user and event foreign keys, both lookup indexes, and an empty bookings table. The existing user and event relations were preserved. The migration performed no writes to existing rows.
- A real headless Chrome walkthrough used the exact tracked `0f3f7a8` snapshot with loopback Express and Vite connected only to development. A disposable customer booked two of five seats at ₹500 each. The catalog showed three seats, the database showed exactly one confirmed booking and three seats, and My Bookings showed the stored ₹1,000 total.
- Cancellation retained the same row as Cancelled, kept the ₹1,000 total, and removed its Cancel action. The catalog and database showed five restored seats and the persisted booking remained cancelled. Cleanup removed only the generated booking, event, and customer and verified their absence by exact IDs before committing cleanup.
- The isolated integration suite remains the evidence for concurrent requests and rollback. Development verification passed.

## Final review and formal sign-off

- The spec reviewer approved the technical review of `origin/main` revision `d8926ac`. All 40 acceptance criteria passed review, all 18 tasks have supporting evidence, and no blocking findings remain. The review confirmed the verified development migration and smoke test, explicit `READ COMMITTED` isolation, and transactional seat and booking consistency.
- The frontend reviewer passed the change with one nonblocking observation. The plan describes merging the returned booking fields after cancellation. The UI merges the returned status and preserves the existing booking details because the API changes only status. FR-036 is satisfied.
- The requester formally approved Story 5 in the Story 5 conversation on 2026-12-12 based on the implementation, verification evidence, and technical reviews. Story 5 is complete.
