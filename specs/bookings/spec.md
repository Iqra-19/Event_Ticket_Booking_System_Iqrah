---
feature: bookings
status: approved
owner: ~
created: 2026-12-12
approved-by: requester
approved-date: 2026-12-12
---

# Story 5 — Book tickets, view bookings, and cancel tickets

The requester approved this spec in the Story 5 conversation on 2026-12-12.

## Context and scope

Signed-in customers need to reserve tickets from the upcoming event catalog, see what they booked and paid, and release their seats if they cancel before the event starts. The API and React app deliver three working flows in order.

| Slice | Customer outcome |
| --- | --- |
| 5.1 Book tickets | Choose a quantity, reserve seats, and see confirmation and the reduced availability. |
| 5.2 View My Bookings | See your own confirmed and cancelled bookings, with the originally booked total. |
| 5.3 Cancel a booking | Cancel an eligible booking, keep it in history, and release its seats once. |

## Dependencies and shared contracts

- Reuse [Story 3](../auth/spec.md) Bearer JWT authentication, protected navigation, and current-session `401` handling. Reuse [Story 4](../events/spec.md) event IDs, catalog and search results, current prices, available seats, and admin add-seats behavior.
- Use Express, Yup, PostgreSQL via `pg`, and React. Bookings and cancellations each commit their inventory and booking changes together in one transaction on one checked-out client. The plan will specify a consistent locking order across booking, cancellation, and competing event writes.
- A booking has a system-generated unique ID, account and event references, positive whole ticket quantity, stored total, server-generated booking timestamp, and status `confirmed` or `cancelled`. The verified account supplies the user ID, and the booking route supplies the event ID. The server controls identity, pricing, timestamps, and status.
- Use Story 4's INR representation with exact integer paise in storage and decimal strings at the API boundary. Calculate the stored `totalPrice` from the event's current price and the requested quantity using exact arithmetic across the full supported price and quantity ranges. Snapshot `unitPrice` and include it in booking responses. History displays the stored total.
- Booking and cancellation are open only while the event's current start time is strictly later than the current time. Use a fixed clock to verify both the exact start and subsequent instants.
- Use the HTTP outcomes below and the existing `{ error: { code, message, fields? } }` envelope. Booking and cancellation success responses include the persisted booking and updated `availableSeats`.

## Functional requirements

### 5.1 Book tickets

#### FR-001 — Confirm a booking (BOOK-01)

**Given** a signed-in customer requests two tickets for an upcoming event with five seats at ₹500 each\
**When** they send `{ "tickets": 2 }` to `POST /api/events/:id/book`\
**Then** the API returns `201` with a confirmed booking for that account and event, a server booking timestamp, two tickets, a ₹1,000 stored total, and three available seats. Both changes are persisted.

#### FR-002 — Book all remaining seats (BOOK-02)

**Given** an upcoming event has two seats\
**When** a signed-in customer books two tickets\
**Then** the API returns `201` and availability becomes zero.

#### FR-003 — Reject invalid ticket quantities (BOOK-03)

**Given** a customer is signed in and the event is upcoming\
**When** they request a missing, null, string, zero, negative, or fractional ticket quantity\
**Then** the API returns `400 VALIDATION_ERROR` with a tickets field error. The booking and inventory data stay unchanged.

#### FR-004 — Reject requests above availability (BOOK-04)

**Given** an upcoming event has one available seat or is sold out\
**When** a signed-in customer requests two tickets\
**Then** the API returns `409 INSUFFICIENT_SEATS` and makes no booking or inventory change.

#### FR-005 — Close booking at the event start (BOOK-05)

**Given** an event is at or past its start time\
**When** a signed-in customer requests a valid quantity\
**Then** the API returns `409 EVENT_STARTED` and makes no booking or inventory change.

#### FR-006 — Require authentication (BOOK-06, HIST-05)

**Given** a request has no valid Bearer JWT\
**When** it calls the book, history, or cancel endpoint\
**Then** the API returns `401` without returning booking data or changing any data.

#### FR-007 — Validate the booking event ID (BOOK-06)

**Given** a customer is signed in\
**When** they send a booking request with an event ID that is not a UUID\
**Then** the API returns `400 VALIDATION_ERROR` and makes no booking or inventory change.

#### FR-008 — Handle an absent booking event (BOOK-06)

**Given** a customer is signed in\
**When** they send a valid booking request for a well-formed UUID without a matching event\
**Then** the API returns `404 EVENT_NOT_FOUND` and creates no booking.

#### FR-009 — Prevent overselling (BOOK-07)

**Given** one seat remains for an upcoming event\
**When** two customers concurrently request that last seat\
**Then** one request returns `201`, the other returns `409 INSUFFICIENT_SEATS`, exactly one booking exists, and availability is zero.

#### FR-010 — Roll back a failed booking (BOOK-08)

**Given** availability has been decremented in the booking transaction\
**When** saving the booking fails\
**Then** the API reports a failure, availability returns to its previous count, and no booking is saved.

#### FR-011 — Show the Book action

**Given** a signed-in customer is viewing the upcoming catalog, including search results\
**When** an event card is displayed or reaches its start time while the page is open\
**Then** the card offers **Book** and disables it if the event is sold out or has reached its start time.

#### FR-012 — Choose and price a quantity

**Given** a customer opens an eligible event's booking control\
**When** they enter a ticket quantity\
**Then** the control permits submission only for a whole number from one up to the displayed availability and estimates the total using the displayed price.

#### FR-013 — Prevent repeat booking submission

**Given** a customer has submitted a booking\
**When** the API request is pending\
**Then** the submission control is disabled and repeat interactions send no additional request.

#### FR-014 — Confirm booking in React

**Given** an event card shows five seats and the customer chooses two tickets\
**When** they submit the booking and the API succeeds\
**Then** React sends `{ "tickets": 2 }`, confirms the booking using the API's total, and updates the card to the API's three available seats.

#### FR-015 — Recover from stale availability

**Given** a customer selected seats that another customer has since reserved\
**When** the booking API returns `INSUFFICIENT_SEATS`\
**Then** React displays the API error and refreshes event availability.

### 5.2 View My Bookings

#### FR-016 — Return the caller's bookings (HIST-01)

**Given** the signed-in customer and another account both have bookings\
**When** the customer calls `GET /api/bookings/me`\
**Then** the API returns `200` with only the verified account's bookings, ordered newest first by booking timestamp. Each item includes booking ID, event ID, event name, venue, start time, quantity, stored total, booking timestamp, and status.

#### FR-017 — Preserve the purchase total (HIST-02)

**Given** a customer booked two tickets at ₹500 each\
**When** an admin changes the event's current price to ₹700 and the customer requests history\
**Then** the stored booking total is still ₹1,000.

#### FR-018 — Include both booking statuses (HIST-03)

**Given** a customer has confirmed and cancelled bookings\
**When** they request history\
**Then** the list includes both statuses and retains bookings for events that have since started.

#### FR-019 — Return empty history (HIST-04)

**Given** the signed-in customer has no bookings\
**When** they request history\
**Then** the API returns `200` with an empty list.

#### FR-020 — Display current event details in history

**Given** a booking exists and an admin edits the event's name, venue, or start time\
**When** the customer next requests history\
**Then** the booking shows the event's current descriptive details and the saved booking prices.

#### FR-021 — Navigate to protected booking history

**Given** a visitor uses the app navigation or opens the My Bookings page directly\
**When** the app resolves their session\
**Then** signed-in users have a **My Bookings** link and can open the page. Signed-out visitors go to sign-in.

#### FR-022 — Display booking history in React

**Given** the signed-in customer opens My Bookings\
**When** the history API returns a booking\
**Then** React displays the event name, venue, start time, quantity, stored total, booking date, and a human-readable status such as **Confirmed** or **Cancelled**.

#### FR-023 — Show history loading

**Given** the customer has opened My Bookings\
**When** the request is pending\
**Then** React displays a loading state.

#### FR-024 — Show empty history in React

**Given** the customer has opened My Bookings\
**When** the API returns an empty list\
**Then** React displays an empty-history state.

#### FR-025 — Show a history error

**Given** the customer has opened My Bookings\
**When** the request fails with an error other than `401`\
**Then** React displays an error state.

#### FR-026 — Handle expired browser sessions

**Given** a customer is using the booking flows in a signed-in session\
**When** one of the protected requests returns `401` for the current session\
**Then** React applies Story 3's session clearing and sign-in redirect.

### 5.3 Cancel a booking

#### FR-027 — Cancel and restore seats (CANCEL-01)

**Given** a customer owns a confirmed two-ticket booking and the upcoming event has three seats left\
**When** they send a bodyless `POST /api/bookings/:id/cancel`\
**Then** the API returns `200` with the persisted `cancelled` booking and five available seats. The saved ticket quantity supplies the number of seats restored, and the booking remains in history.

#### FR-028 — Validate the cancellation ID

**Given** a customer is signed in\
**When** they call the cancellation endpoint with a malformed booking ID\
**Then** the API returns `400 VALIDATION_ERROR` and makes no change.

#### FR-029 — Handle an absent booking

**Given** a customer is signed in\
**When** they call the cancellation endpoint with a well-formed ID without a matching booking\
**Then** the API returns `404 BOOKING_NOT_FOUND` and makes no change.

#### FR-030 — Enforce booking ownership (CANCEL-02)

**Given** the caller is signed in as a customer or admin and another account owns the booking\
**When** the caller requests cancellation\
**Then** the API returns `403 FORBIDDEN` and preserves booking status and availability.

#### FR-031 — Close cancellation at the event start (CANCEL-03)

**Given** a customer owns a confirmed booking and the event's current start time, including any admin edit, is now or earlier\
**When** the customer requests cancellation\
**Then** the API returns `409 EVENT_STARTED` and preserves booking status and availability.

#### FR-032 — Reject repeat cancellation (CANCEL-04)

**Given** a customer owns an already-cancelled booking for an upcoming event\
**When** they request cancellation again\
**Then** the API returns `409 BOOKING_ALREADY_CANCELLED` and restores no extra seats.

#### FR-033 — Restore seats once under concurrency (CANCEL-05)

**Given** a customer owns a confirmed booking for an event that remains upcoming\
**When** they send two cancellation requests concurrently\
**Then** one returns `200`, the other returns `409 BOOKING_ALREADY_CANCELLED`, and the saved ticket quantity is restored exactly once.

#### FR-034 — Roll back a failed cancellation (CANCEL-06)

**Given** the booking status has changed within a cancellation transaction\
**When** restoring availability fails\
**Then** the API reports failure and both booking status and availability retain their prior values.

#### FR-035 — Show Cancel only on eligible bookings

**Given** My Bookings includes confirmed and cancelled bookings with future, current, and past event starts\
**When** React renders the rows or an event reaches its start while the page is open\
**Then** only confirmed bookings with future starts offer **Cancel**.

#### FR-036 — Show successful cancellation in React

**Given** My Bookings shows a confirmed booking for an upcoming event\
**When** the customer selects **Cancel** and the API succeeds\
**Then** React sends the request for that booking ID, keeps the row visible as **Cancelled**, and removes its Cancel action.

#### FR-037 — Show rejected cancellation in React

**Given** the customer requested cancellation from My Bookings\
**When** the API rejects it with an error other than `401`\
**Then** React shows the error and keeps the last server-confirmed state until refreshed with server data.

### Event catalog and booking history

#### FR-038 — Protect events with booking history

**Given** an admin is signed in and an event has at least one confirmed or cancelled booking\
**When** the admin calls `DELETE /api/events/:id`\
**Then** the API returns `409 EVENT_HAS_BOOKINGS` and preserves the event and its booking history.

#### FR-039 — Preserve deletion for events without bookings

**Given** an admin is signed in and an event has no bookings\
**When** the admin calls `DELETE /api/events/:id`\
**Then** the API returns `204` and removes the event as in Story 4.

#### FR-040 — Preserve room to restore confirmed seats

**Given** an admin is signed in and an event has outstanding confirmed bookings\
**When** adding seats would make the available count plus the confirmed ticket quantity exceed Story 4's supported seat-count limit\
**Then** the API uses the existing add-seats limit response, `400 VALIDATION_ERROR`, and leaves availability unchanged. Additions at or below the limit follow Story 4's existing behavior.

## Non-goals

- Payment collection, refunds, and payment-provider integration.
- Assigned seating, partial cancellation, or changing an existing booking's quantity.
- Viewing or cancelling another customer's bookings through the customer flow.

## Verification and handoff

- Follow the [Story 3 and later milestone workflow](../../docs/ai-engineering-workflow.md#story-3-and-later-milestones). After spec, plan, and task approval, start implementation with only BOOK-01 (FR-001), booking two of five seats. Observe and commit the expected Red before implementation, verify and commit Green separately, and push the verified pair as the workflow specifies.
- Use Vitest and Supertest for API integration tests against the Neon test branch through `TEST_DATABASE_URL` only. Verify last-seat competition, duplicate concurrent cancellation, and both rollback paths against the database. Parameterize invalid ticket quantities and use fixed clocks for the start-time boundaries.
- Use React Testing Library with mocked API responses. Start each frontend slice with the corresponding success flow in FR-014, FR-022, and FR-036.
- Before closeout, run a real browser walkthrough against the API. Book two tickets from a five-seat event and see three seats remain. Open My Bookings and confirm the saved booking and total. Cancel it, verify its retained **Cancelled** row, then return to the event catalog and verify five seats are available. Include the concurrent last-seat evidence so the requester can demonstrate why only one request succeeds.

## Decision record

The requester approved the draft defaults. FR-040 applies the existing Story 4 add-seats limit response to the booking-aware seat limit.
