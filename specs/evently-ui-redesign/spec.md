---
feature: evently-ui-redesign
status: approved
owner: ~
created: 2026-12-13
approved-by: requester
approved-date: 2026-12-13
---

# Evently UI redesign

## Context and outcome

Evently is a reservation app for a desktop or mobile browser. Customers need to compare upcoming events, reserve a quantity of tickets and manage their reservations. Admins need to create and edit events, replenish availability and remove eligible events. Both use the app to complete tasks. Give both journeys the same priority in dashboard navigation, responsive layouts, error recovery and acceptance review.

The proposed layout puts the next decision beside the information it depends on. Customers see date, venue, price and availability beside **Book**. Admins see event identity, schedule and inventory beside the actions that change them. A shared Evently shell gives both roles a consistent account menu, navigation and feedback.

## Visual reference and screen hierarchy

The supplied four-panel Evently reference establishes the direction. Use a deep plum sidebar, a pale lavender workspace, white panels with fine lilac borders, and saturated violet for the selected destination and primary action. Use a compact sans-serif hierarchy with bold headings and aligned numerals for prices, seats and counts. Pair the Evently wordmark with the reference's violet ticket mark. Use text labels for availability and booking status, with green for **Confirmed** and red for **Cancelled** and **Sold out**. Keep the reference board's numbered panel headings, flow arrows and role labels outside the app.

The desktop sidebar anchors **Dashboard**, **Browse events** and **My Bookings** for customers. Verified admins get **Manage events** and **Add event**, and retain access to browsing and bookings. The account name, role and sign-out sit at the bottom. On narrow screens, use a compact header with the same labeled destinations and a clear current-page indicator.

| Surface | First view and primary action | Narrow layout |
| --- | --- | --- |
| Sign-in and registration | Extend the reference's visual language to a focused white form panel on a pale lavender canvas. Place the wordmark above the title, then labeled fields, the violet submit button, and the link to the other form. The reference mentions this flow without depicting its screens. | Keep the form single-column with labels, errors and submit in reading order. |
| Dashboard | Follow the customer panel with a personalized welcome band, four counts and a preview of the next three upcoming events with **View all events**. The four counts are upcoming events, all personal bookings, confirmed and cancelled. Give the admin dashboard a welcome band with **Manage events** and **Add event** as its first task links, followed by a preview of upcoming events with availability and a link to management. | Stack welcome and preview. Wrap the customer's counts into two columns when space permits and put the admin's task links before the preview. |
| Discover events | Follow the reference's filter panel, result count and desktop card grid. Each card starts with category artwork or a fallback and a category label. Below it, show event code, name, venue and local start. Keep price, availability and **Book** together within each card. | Use a single card column when space is tight and collapse filters behind a labeled control with an applied-filter summary. The grid can use two columns at intermediate widths. |
| Book tickets | Open a focused **Book tickets** panel from an event card. Lead with the selected event, venue, local start and price per ticket. Pair decrement and increment buttons with an editable quantity and current availability. Give the estimated total its own lavender row above **Confirm booking**. At wide widths, show a compact **My Bookings** preview alongside it. Dismissing the booking panel returns to the same filtered results. | Put the selected event, quantity, estimated total and confirm action in one reading sequence. Show the history link after the booking controls. |
| My Bookings | Follow the reference's compact reservation rows with event name and start, ticket quantity, original total, a labeled status chip and **Cancel booking** where eligible. The full page also shows venue and booking time. | Stack bookings as labeled records. Keep status and the cancellation action readable for long event names. |
| Manage events | Follow the reference's table with code, event name, date and time, INR price, seats and actions. Keep venue and category available in the record, and retain the existing filters. Show **Add event** above the catalog. At wide widths, show the add or edit form beside the table, with current event identity visible during edits. Row actions are **Edit**, **Add seats** and **Delete**, with explicit accessible names when displayed as icons. | Render events as labeled records and give the add or edit form its own view with a return to the same filtered list. Keep **Add event** ahead of the list and show the affected event by name during a write. |

### Adaptations to current data

- The image's Vadodara copy, landmark, sample accounts, events, counts and prices are illustrative. Use the signed-in user's profile and API event and booking data. Keep the greeting independent of location.
- Event records have no image field and booking history lacks event category and code. For catalog cards, use project-approved local category artwork with a neutral fallback for unfamiliar categories. For booking history, use a generic ticket mark so rows are complete using the history response alone. Images carry no essential information.
- The reference shows venue and category dropdowns. Keep text entry for venue and category so users can search existing data with the same rules, including partial venue matching and exact category matching. The event editor also supports free-text venue and category values.
- Use the existing earliest-start ordering and label it **Soonest first**. The reference's heart icons and additional sort controls are outside this redesign.

## Functional requirements

| ID | Requirement | Acceptance criterion |
| --- | --- | --- |
| FR-001 | Sign in | **Given** an existing customer or admin, **when** they submit valid credentials, **then** the app starts the existing session and opens the dashboard. Invalid fields show associated errors, incorrect credentials use the same generic error for both unknown email and wrong password, and a failed request leaves the form available for retry. Pending submission prevents repeat requests. |
| FR-002 | Register a customer | **Given** a visitor, **when** they submit name, email and password, **then** the existing validation applies, successful registration opens sign-in, and validation, duplicate-email and network errors appear on the form. Public registration creates customers. |
| FR-003 | Protect routes and manage session | **Given** a protected route, **when** a signed-out user opens it, the active session receives a protected `401`, or the user signs out, **then** the app returns to sign-in and clears the matching session where applicable. Refreshing in the same tab with a valid session keeps the current page. Existing routes and direct links remain usable. |
| FR-004 | Provide a role-aware dashboard | **Given** a signed-in user, **when** the app resolves their profile, **then** it shows their name and relevant destinations. **Manage events** is directly reachable for verified admins. During profile loading or failure, show the state and keep permitted navigation available. A failed profile fetch offers retry. |
| FR-005 | Browse the upcoming catalog | **Given** a signed-in visitor to `/events`, **when** the catalog loads, **then** upcoming events appear in earliest-start order with event name, category, venue, local start time, INR ticket price and availability. Sold-out results stay visible. Distinguish loading, an empty catalog and a load error with retry. |
| FR-006 | Apply and clear discovery filters | **Given** the catalog, **when** a user applies or clears filters, **then** the results use the existing search keys and matching rules or return to the full upcoming catalog, respectively. Show active filters, invalid ranges and a distinct no-matches state with **Clear filters**. The same filters are available at desktop and mobile widths. |
| FR-007 | Review ticket quantity and price | **Given** an upcoming event with available seats, **when** the user opens its booking control, **then** a whole quantity from one through displayed availability can be submitted, and the UI shows the unit price and estimated INR total. Other quantities show guidance and block submission. Sold-out and started events show why booking is unavailable. |
| FR-008 | Confirm a reservation | **Given** a valid quantity, **when** the user confirms, **then** only one booking request is in flight for the event. On success, show the API-confirmed total and seat count and a link to **My Bookings**. On stale inventory, show the conflict and refresh availability before another attempt. On an event-start or other rejection, show the error and keep the UI consistent with the server outcome. |
| FR-009 | Read My Bookings | **Given** a signed-in account, **when** it opens `/bookings`, **then** its confirmed and cancelled records, including started events, display newest first. Show current event name, venue and start time, ticket quantity, original stored INR total, booking time and status. Show distinct loading, empty and error states, with **Browse events** in the empty state and retry on load failure. |
| FR-010 | Cancel an eligible reservation | **Given** an owned, confirmed booking whose event starts in the future, **when** the user selects **Cancel booking**, **then** a confirmation names the event and quantity before the existing request is sent. A successful response marks the row **Cancelled** and retains it. A failed response shows a row-level error and preserves the displayed status. A pending cancellation prevents repeat submission. Cancel is unavailable for cancelled bookings and at or after the event start, including when that boundary passes during confirmation. |
| FR-011 | Open event management | **Given** a verified admin, **when** they select **Manage events**, **then** the admin view provides the upcoming list, its existing filters, **Add event** and accessible event-specific actions. Loading, empty, no-matches and load-error states provide feedback and relevant next actions. Existing event creation links continue to work. |
| FR-012 | Enforce event administration permissions | **Given** a signed-out visitor, customer or former admin, **when** they enter an admin surface or attempt an admin write, **then** signed-out users go to sign-in, customers see **Access denied** on admin surfaces, and a forbidden admin response displays that screen while preserving the signed-in session. Admin controls appear only after the current admin role is verified. |
| FR-013 | Create an event | **Given** an admin opens `/events/new`, **when** they submit fields that satisfy existing validation, **then** the app creates the event, returns to event management, refreshes the applied filters and confirms creation. The form includes code, name, venue, category, local start date and time, INR ticket price and initial seats. Creation uses the existing strictly future, minute-precision picker. Cancel returns without saving. Validation, duplicate-code and network errors retain editable values. |
| FR-014 | Edit event details | **Given** an admin opens an event for editing, **when** they save valid changes, **then** the existing update refreshes visible results in the applied filters and confirms the save. The form is prefilled and the edit preserves available seats and existing timestamp handling. Validation, duplicate-code, missing-event and request errors are shown in context. |
| FR-015 | Add seats | **Given** an admin opens **Add seats**, **when** they submit a positive whole number, **then** the UI shows the current availability and confirms the new count after API success. Invalid quantities, the existing seat limit including room to restore confirmed tickets, a missing event and request failures show actionable errors. |
| FR-016 | Delete an eligible event | **Given** an admin selects **Delete**, **when** they confirm the named event, **then** a successful response removes it from the results. An event with either confirmed or cancelled booking history stays listed and the UI explains the restriction. Missing-event and other failures show feedback without reporting a successful deletion. |
| FR-017 | Keep admin writes and results in context | **Given** a create, edit, add-seats or delete request, **when** it is pending or completes, **then** prevent repeat submissions, retain the applied filters and announce the outcome. If a successful write places the event outside the filters, confirm the write and make the filter context clear. |
| FR-018 | Support keyboard and assistive technology | **Given** a keyboard or screen-reader user, **when** they navigate, edit fields, open or dismiss a confirmation, or receive feedback, **then** reading and focus order follow the task, focus is visible and returns to a logical control, and names, labels, errors and statuses are announced. Status and availability use text as well as color. Target WCAG 2.2 AA and respect reduced-motion preferences. |
| FR-019 | Adapt across widths and data ranges | **Given** a narrow, medium or wide viewport, **when** either role navigates or completes a task, **then** controls and content reflow without page-level horizontal scrolling or overlap. Verify at 320, 768 and 1440 CSS pixels and with long supported names, large INR amounts, zero or large seat counts, and empty and populated lists. |
| FR-020 | Summarize customer activity | **Given** a customer opens the dashboard, **when** catalog and history responses arrive, **then** the upcoming count and event preview use the catalog, and each booking count uses personal history. Zero indicates a successful empty result. Loading or failed data shows its own state and leaves successful sections and navigation usable. |
| FR-021 | Start an admin task from the dashboard | **Given** an admin opens the dashboard, **when** the app verifies their role, **then** **Manage events** and **Add event** are available without first navigating to discovery. The upcoming preview uses the existing catalog and shows available seats. A failed catalog read leaves both task links available. |
| FR-022 | Preview reservation history during booking | **Given** a user opens an eligible event's booking panel, **when** the panel appears, **then** the latest three reservations are available in the wide layout and **My Bookings** is reachable at every width. History loading or failure leaves booking usable. A confirmed booking refreshes the preview and keeps the selected event context visible. |
| FR-023 | Render catalog cards without event artwork | **Given** an event's category has no matching artwork or its artwork fails to load, **when** the card is displayed, **then** the fallback keeps the same layout and the live event name, venue, start, price, availability and booking action remain usable. |

## Existing contracts and rules

| Area | Contracts governing the redesign |
| --- | --- |
| Authentication and session | `POST /api/auth/register`, `POST /api/auth/login`, `GET /api/auth/me`. Preserve request and response shapes, Bearer JWT, tab-scoped session, expiry and current-role checks. |
| Catalog and search | `GET /api/events`, `GET /api/events/search`. Search combines `name`, `venue`, `category`, `startsFrom`, `startsTo`, `minPrice` and `maxPrice`. Name and venue are case-insensitive partial matches, category is exact and bounds are inclusive. Preserve local date boundaries and ascending start-time order. |
| Bookings and history | `POST /api/events/:id/book` with `{ tickets }`, `GET /api/bookings/me` and bodyless `POST /api/bookings/:id/cancel`. The server controls price and inventory, prevents overselling and restores seats exactly once on a successful cancellation. Booking and cancellation close at the event's current start time. |
| Event administration | `POST /api/events`, `PUT /api/events/:id`, `POST /api/events/:id/add-seats` with `{ seats }` and `DELETE /api/events/:id`. Preserve validation, error envelope, price representation and deletion protection for events with booking history. |

Use the approved [authentication](../auth/spec.md), [events](../events/spec.md) and [bookings](../bookings/spec.md) specs for full constraints and error semantics.

## Non-goals

- Payments, refunds, assigned seats, waitlists and ticket delivery.
- Public event browsing, account recovery, account management and role provisioning.
- Admin analytics, management of other users' bookings and archival event discovery.
- Saved events, additional sort modes and event image uploads.
- API, booking-rule or database changes.

## Verification at implementation review

- Walk registration, sign-in, sign-out, expired session and valid-session refresh. Exercise a customer direct link to event management and a forbidden admin write.
- Give both roles the same review coverage at desktop and mobile widths. For the customer, apply filters, reserve tickets, recover from stale availability, inspect the confirmed total in My Bookings and cancel an eligible reservation. For the admin, create an event, edit it, add seats, delete an eligible event and handle a booking-history deletion conflict.
- Verify role-to-role effects. A successful seat addition and cancellation update availability on the next catalog read. An admin price edit leaves an existing booking total intact. At the exact start time, booking and cancellation are unavailable. Include loading, empty, validation, error and pending states and verify keyboard and screen-reader behavior.
- Compare the desktop screenshots against the four reference panels. Check sidebar placement and active states, the customer dashboard counts and preview, discovery card hierarchy, booking and history side by side, and the admin form beside its table. Check the derived authentication screens and all narrow layouts against the shared visual language and screen hierarchy above.

## Approved decisions

The requester approved the spec in this conversation on 2026-12-13, including the reference-based design direction, the dedicated admin view, and booking cancellation confirmation.

- Extend the reference's visual language to sign-in and registration and use fallback artwork for catalog cards.
- Keep `/events` for discovery and `/events/new` as the existing admin creation entry point.
- Name the event and ticket quantity when asking a user to confirm cancellation.
