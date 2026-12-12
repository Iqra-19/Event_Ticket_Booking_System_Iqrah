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
