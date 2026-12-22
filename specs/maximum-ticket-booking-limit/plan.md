---
feature: maximum-ticket-booking-limit
status: approved
owner: ~
created: 2026-12-22
approved-by: requester
approved-date: 2026-12-22
---

# Maximum ticket booking limit — technical plan

See the [spec](spec.md) and [task order](tasks.md).

## Current flow

[Event router](../../api/src/events/router.ts) validates the event ID and positive integer quantity for POST /api/events/:id/book. It passes the signed-in account ID to [bookTickets](../../api/src/bookings/book.ts). The function opens a READ COMMITTED transaction, locks the event row, checks existence, start time and seats, calculates the price in paise, updates inventory, inserts the booking and commits. Failures roll back. The router maps BookingError to HTTP and returns 201 on success.

## Changes and reuse

| Requirements | Location and approach |
| --- | --- |
| FR-001, FR-002, FR-003 | Modify bookTickets. Define a local module constant of five. After seat validation, use the transaction client to sum confirmed tickets for the authenticated user ID and event ID. Reuse the add-seats aggregate pattern in the event router. Default an empty sum to zero and convert PostgreSQL's text aggregate explicitly before arithmetic. |
| FR-004, FR-007 | Throw the specified BookingError before pricing or writes. Keep the router, input schema and success payload unchanged. A schema maximum would change error precedence. |
| FR-005, FR-006 | [Cancellation](../../api/src/bookings/cancel.ts) locks the same event before changing status. Run the aggregate as a separate statement after obtaining that lock so a waiting purchase sees the latest committed changes. An earlier read risks stale totals. No cancellation edit expected. |
| FR-008 | [EventBooking](../../web/src/components/EventBooking.tsx) already displays server messages in an alert. Verify that path and change it only if needed. Keep the seat-based stepper and derive the FR-009 allowance from all confirmed bookings matching eventId in useBookingHistory. Keep API enforcement for stale or missing history. |

[Existing schema](../../api/migrations/003_create_bookings.sql) supports all filters. Leave historical records intact. No migration, new endpoint, dependency or configuration change. The extra query runs under the event lock. Measure contention before considering another index. Reverting the check stops enforcement without data conversion.

## Verification and compatibility

- Create `api/test/bookings-limit.integration.test.ts` using Vitest, Supertest, createApp and [booking fixtures](../../api/test/support/booking-fixtures.ts). Reuse bookingFixtures, createAccount, createEvent and waitForBlockedTransaction. Verify status, body, persisted rows and seat counts. Use ample seats and independent requests so inventory alone cannot explain a rejection. Seed legacy holdings directly in the isolated fixture database.
- Update [booking input coverage](../../api/test/bookings-input.integration.test.ts). The old maximum-integer quantity success is incompatible. Keep the maximum unit price with five tickets, verify exact stored paise and formatted total, and check large historical totals through serializeBooking. Keep oversized requests with too few seats returning INSUFFICIENT_SEATS.
- Extend [Events coverage](../../web/test/Events.test.tsx) with existing mocked API and Testing Library helpers. The large-quantity estimate remains valid because the UI still allows entry up to seat availability.
