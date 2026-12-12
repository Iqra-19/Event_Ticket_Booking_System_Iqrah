---
feature: events
status: approved
owner: ~
created: 2026-12-11
approved-by: requester
approved-date: 2026-12-11
---

# Story 4 — Manage, browse, and search events

## Context and scope

Admins need to maintain event details and seat availability so customers can choose from an accurate catalog. Signed-in customers need to browse upcoming events and narrow the list by name, venue, category, date, or price. The story covers the event API, persisted event data, and the signed-in React events screen.

## Dependencies and constraints

- Reuse Story 3 sign-in, JWT authentication, and admin authorization. Use the existing API authentication and admin middleware and the existing browser session.
- Use Express and TypeScript with Yup validation, Neon PostgreSQL via `pg`, and a versioned SQL migration.
- Use React, TypeScript, Tailwind, React Router, and browser `fetch`. Reuse one Formik and Yup form for admin create and edit.
- Use Vitest and Supertest against the Neon test branch via `TEST_DATABASE_URL` for database-backed API tests. Use Vitest and React Testing Library with mocked API responses for frontend tests.
- The brief proposes ISO 8601 timestamps with an offset and timezone-aware storage. Use a fixed clock in tests of upcoming events.

## Functional requirements

### FR-001 — Create an event

Brief coverage EV-01.

**Given** an admin is signed in\
**When** they submit valid details to `POST /api/events`\
**Then** the API returns `201` and saves the event with a unique ID, unique event code, name, venue, category, start date and time, ticket price, and initial available seats.

### FR-002 — Reject invalid creation details

Brief coverage EV-02.

**Given** an admin is signed in\
**When** they submit a create request with a missing required field, invalid start timestamp, negative price, or negative or fractional seat count\
**Then** the API returns `400` with a clear error and creates no event.

### FR-003 — Reject invalid edits

Brief coverage EV-02.

**Given** an admin is signed in and the event exists\
**When** they submit an edit with a missing required field, invalid start timestamp, or negative price\
**Then** the API returns `400` with a clear error and leaves persisted data unchanged.

### FR-004 — Reject duplicate event codes

Brief coverage EV-03.

**Given** another event owns a code\
**When** an admin creates or edits an event using that code\
**Then** the API returns `409` and leaves persisted data unchanged.

### FR-005 — List upcoming events

Brief coverage EV-04.

**Given** a user is signed in and the catalog contains past, current, and future start times\
**When** they call `GET /api/events`\
**Then** the list contains only events starting strictly after the current time, in ascending start-time order, including sold-out upcoming events.

### FR-006 — Filter upcoming events

Brief coverage EV-05.

**Given** a user is signed in\
**When** they call `GET /api/events/search` with one or more filters\
**Then** the list contains only upcoming events that match every supplied filter. Name and venue use case-insensitive partial matches, category uses an exact match, and supplied date and price bounds are inclusive.

### FR-007 — Return an empty search result

Brief coverage EV-05.

**Given** a user is signed in and no upcoming event matches their filters\
**When** they submit the search\
**Then** the API returns `200` with an empty list.

### FR-008 — Reject invalid search ranges

Brief coverage EV-05.

**Given** a user is signed in\
**When** they search with an invalid date or price bound, or a lower bound greater than its upper bound\
**Then** the API returns `400` with a clear error.

### FR-009 — Edit an event

Brief coverage EV-06, EV-03.

**Given** an admin is signed in and an event exists\
**When** they submit valid changes to `PUT /api/events/:id`, including when they keep the event’s existing code\
**Then** the API returns `200` with the updated details, saves the changes, and preserves available seats.

### FR-010 — Delete an event

Brief coverage EV-07.

**Given** an admin is signed in and an event without bookings exists\
**When** they call `DELETE /api/events/:id`\
**Then** the API returns `204` and the event is removed from the catalog and subsequent list and search results.

### FR-011 — Add seats

Brief coverage EV-08.

**Given** an admin is signed in and an event has 20 available seats\
**When** they send `{"seats":50}` to `POST /api/events/:id/add-seats`\
**Then** the event has 70 available seats after the request succeeds.

### FR-012 — Reject invalid seat additions

Brief coverage EV-08.

**Given** an admin is signed in and an event exists\
**When** they omit the seat quantity or submit zero, a negative number, or a fractional number\
**Then** the API returns `400` and preserves availability.

### FR-013 — Require sign-in

Brief coverage EV-09.

**Given** a caller has no valid session\
**When** they call any Story 4 event endpoint\
**Then** the API returns `401` and leaves event data unchanged.

### FR-014 — Restrict writes to admins

Brief coverage EV-09.

**Given** a customer is signed in\
**When** they attempt to create, edit, delete, or add seats\
**Then** the API returns `403` and leaves event data unchanged.

### FR-015 — Handle missing events

Brief coverage EV-10.

**Given** an admin is signed in\
**When** they submit an otherwise valid edit, delete, or seat addition for a well-formed event ID that does not exist\
**Then** the API returns `404` and leaves event data unchanged.

### FR-016 — Display upcoming events

Brief coverage EV-11.

**Given** a user is signed in\
**When** they open the events screen and the list loads successfully\
**Then** the screen displays the upcoming events with code, name, venue, category, start date and time, price, and availability.

### FR-017 — Apply filters in the browser

Brief coverage EV-11.

**Given** a user is on the events screen\
**When** they apply filters\
**Then** the displayed list reflects the search results for those filters.

### FR-018 — Clear filters in the browser

Brief coverage EV-11.

**Given** a user has applied filters on the events screen\
**When** they clear the filters\
**Then** the screen returns to the unfiltered upcoming list.

### FR-019 — Show list and search states

Brief coverage EV-11.

**Given** a user opens the events screen or changes filters\
**When** the list or search request is pending, succeeds with no results, or fails\
**Then** the screen shows a clear loading, empty, or error state corresponding to the outcome.

### FR-020 — Manage events in the browser

Brief coverage EV-12.

**Given** an admin is signed in on the events screen\
**When** they choose create, edit, delete, or add seats\
**Then** they can submit the selected action. Create and edit share a form, initial seats are editable on creation, and availability increases through the separate add-seats action.

### FR-021 — Refresh visible results after a write

Brief coverage EV-12.

**Given** an admin submits a management action from the events screen\
**When** the action succeeds\
**Then** the list reflects the saved state and the active filters.

### FR-022 — Show failed writes

Brief coverage EV-12.

**Given** an admin submits a management action from the events screen\
**When** the action fails\
**Then** the screen shows a clear error and does not present the change as saved.

### FR-023 — Hide admin controls from customers

Brief coverage EV-12.

**Given** a customer is signed in\
**When** they open the events screen\
**Then** create, edit, delete, and add-seats controls are absent.

## Add event page and creation validation

The requester approved these amendments on 2026-12-12. They extend FR-002 and FR-020 through FR-023.

- **FR-024 — Open a dedicated creation page.** Given a signed-in admin on the catalog, when they select **Add event**, then the app opens the shared Formik and Yup form at `/events/new`. Cancel returns to the catalog. A successful save returns to the catalog, reloads the applied filters, and confirms creation.
- **FR-025 — Protect the creation page.** Given a visitor opens `/events/new` directly, when the app resolves their session and current role, then only admins can use the form. Signed-out visitors go to sign-in. Signed-in customers see the screen defined in FR-028.
- **FR-026 — Validate event creation.** Given an admin enters creation details, when they select a start time or submit the form, then the picker prevents past selections and Yup rejects start times at or before the current instant. Required text is trimmed, with maxima of 50 characters for the code, 150 for the name, 200 for the venue, and 80 for the category. Price must be nonnegative INR with at most two decimal places. Initial seats must be a nonnegative whole number. Both numbers must fit their existing storage limits. Invalid fields display errors and prevent submission.
- **FR-027 — Enforce creation validation at the API.** Given an admin submits to `POST /api/events`, when the payload violates the creation rules, including incorrect JSON types, then the API returns `400 VALIDATION_ERROR` and creates no event. Event details and the existing decimal price are strings, and initial seats use a JSON number.

## Admin access and minute-only start times

The requester approved this amendment in this conversation. FR-028 defines the customer screen for FR-025. FR-030 specifies the picker precision for FR-026.

### FR-028 — Show an access-denied screen on admin pages

**Given** a signed-in customer opens an admin-only event page, including `/events/new`\
**When** the app confirms their current role\
**Then** it displays an **Access denied** screen with the message **Admin access is required.** and a link back to the event catalog. The admin form is unavailable.

Signed-out users go to sign-in. The catalog and search remain available to signed-in customers.

### FR-029 — Surface forbidden admin API actions

**Given** a signed-in customer calls an admin-only event API, or a user's role changes after they open an admin screen\
**When** they request event creation, editing, deletion, or a seat addition\
**Then** the API returns `403 FORBIDDEN` with **Admin access is required.** and makes no change. If the web app receives that response from an admin action, it displays the access-denied screen and keeps the user's session active.

### FR-030 — Pick upcoming event starts to the minute

**Given** an admin opens Add event\
**When** they choose or submit a start time\
**Then** the local picker offers hours and minutes, disables past dates and times, and allows the first minute strictly after the current instant. If the selected minute has passed while the form is open, Yup rejects it on submit. The form sends an offset timestamp at minute precision. Existing timestamps remain supported by the API and the edit form.

## Non-goals

- Ticket booking, cancellation, and My Bookings are Story 5.
- Booking history retention and deletion rules for events with bookings belong to Story 5.
- Public access to the event catalog is outside this story.

## Recorded decisions

- Story 4 uses INR with up to two decimal places. The plan specifies the exact API representation.
- The admin browser screen manages upcoming events. Management of past events in the browser is outside Story 4.
- Trim leading and trailing whitespace from event codes and compare codes case-insensitively for uniqueness. Categories are free text and use exact-match filtering.
- Use the browser's local timezone for event display, date entry, and calendar-date filters. Send ISO 8601 timestamps with explicit offsets.
- Approval reference is the requester's approval and follow-up instruction to start planning in this conversation. The four proposed defaults above are the interpretation used for the handoff.

## Open decisions

| Decision | Affected requirements | Owner | Due |
| --- | --- | --- | --- |
| Specify filter parameter names, the success response for adding seats, and the response for malformed event IDs. | FR-006–008, FR-011, FR-015 | Architect | Plan approval |
