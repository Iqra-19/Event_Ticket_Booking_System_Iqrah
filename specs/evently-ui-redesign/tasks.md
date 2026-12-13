---
feature: evently-ui-redesign
status: approved
created: 2026-12-13
approved-by: requester
approved-date: 2026-12-13
---

# Evently UI redesign tasks

Follow the [approved spec](spec.md) and [approved plan](plan.md). Implement one approved T-ID at a time. The targeted Vitest commands below run from `web/` and select cases prefixed with `Evently redesign` and the corresponding T-ID. Follow the [milestone workflow](../../docs/ai-engineering-workflow.md#story-3-and-later-milestones) for new behavior. Reuse existing tests for established behavior and preserve their API and state assertions when an entry point moves.

## Shared entry points

### T001 — Build the signed-in shell and shared profile state

**Depends on** — None.

**Satisfies** — [FR-003, FR-004, FR-018, FR-019](spec.md#functional-requirements).

Use the existing route and token guards. Share the profile state across signed-in routes, expose loading and retry, and build the plum sidebar and narrow header with account controls. Keep the root health check and existing direct routes usable.

**Verify** — Run `npm test -- src/App.test.tsx src/Session.test.tsx -t "Evently redesign T001"` for focused cases, then rerun both files without the filter. Expect a valid same-tab refresh to stay on its page, current and stale `401` responses to affect only the matching session, sign-out to return to sign-in, and common navigation to remain usable after profile read failure. Check labeled navigation, current-page indication and visible keyboard focus at 320 and 1440 CSS pixels.

- [x] Shell and session behavior verified. [T001 evidence](notes.md#t001--signed-in-shell-and-profile)

### T002 — Redesign sign-in and registration

**Depends on** — T001.

**Satisfies** — [FR-001, FR-002, FR-018, FR-019](spec.md#functional-requirements).

Apply the approved auth layout to the existing forms with the wordmark, visible labels, errors and a primary submit action. Keep the login and registration contracts and existing redirects.

**Verify** — Run `npm test -- src/Registration.test.tsx src/Session.test.tsx -t "Evently redesign T002"`, then rerun both files without the filter. Expect the same payloads, generic credential errors, duplicate-email feedback, successful redirects, and a single in-flight submit. Walk the forms by keyboard at 320 and 1440 CSS pixels and verify that errors and required fields are clearly associated with their controls.

- [x] Sign-in and registration verified. [T002 evidence](notes.md#t002--sign-in-and-registration)

## Catalog and dashboards

### T003 — Share catalog reads and filters and redesign discovery

**Depends on** — T001.

**Satisfies** — [FR-005, FR-006, FR-018, FR-019, FR-023](spec.md#functional-requirements).

Extract reusable catalog reads and filter state from the events page for management and dashboard previews. Use the reference's filter panel and card hierarchy. Preserve the existing booking and admin actions during this task. Use approved local category artwork where available and a fallback when category artwork is missing or fails.

**Verify** — Run `npm test -- test/Events.test.tsx -t "Evently redesign T003"`, then rerun the file without the filter. Confirm all seven search keys and local date boundaries, draft versus applied values, clear and retry, newest request wins, and sold-out events stay visible. Force an unknown category and image error and verify card data and booking controls remain reachable. Check the grid and collapsed filters at 320, 768 and 1440 CSS pixels.

- [x] Catalog, filters and discovery cards verified. [T003 evidence](notes.md#t003--catalog-reads-filters-and-discovery)

### T004 — Share booking history reads and redesign My Bookings

**Depends on** — T001.

**Satisfies** — [FR-009, FR-018, FR-019](spec.md#functional-requirements).

Reuse the existing authenticated history GET and expose status, retry and refresh for the dashboard and booking preview. Render full history as responsive rows with text statuses and retain the current cancellation action until T009.

**Verify** — Run `npm test -- test/Bookings.test.tsx -t "Evently redesign T004"`, then rerun the file without the filter. Expect the latest booking first, both statuses, started events retained, current event fields and stored totals, and distinct loading, empty and retry states. Verify a previous session's results are discarded and long event names wrap without clipping.

- [x] Full history and shared history read verified. [T004 evidence](notes.md#t004--my-bookings-and-shared-history)

### T005 — Build the customer dashboard

**Depends on** — T001, T003, T004.

**Satisfies** — [FR-004, FR-018, FR-019, FR-020](spec.md#functional-requirements).

Build the welcome band, four counts and next-three-event preview. Use the resolved profile and existing catalog and personal history reads. Link to discovery and full booking history.

**Verify** — Run `npm test -- -t "Evently redesign T005"`. Expect all four counts to match returned data, upcoming previews to follow catalog order, zero to reflect a successful empty result, and a failed resource to leave the other section and navigation usable. Check count wrapping and the event preview at 320 and 1440 CSS pixels.

- [x] Customer dashboard verified. [T005 evidence](notes.md#t005--customer-dashboard)

### T006 — Add the verified admin management route and catalog

**Depends on** — T001, T003.

**Satisfies** — [FR-003, FR-011, FR-012, FR-018, FR-019](spec.md#functional-requirements).

Add `/events/manage` with the shared admin guard, reference table, responsive records and applied filters. Move existing admin row actions into management while retaining discovery and the direct creation route. Add the management and creation destinations to the verified admin navigation. Apply the existing denied screen to unauthorized management entry and admin write rejection.

**Verify** — Run `npm test -- test/Events.test.tsx -t "Evently redesign T006"`, then rerun the file without the filter. Verify signed-out, customer, verified admin, profile failure and revoked-role cases. Expect customers to retain discovery, the admin catalog to distinguish loading, empty, no matches and error, and existing row actions to retain their request and outcome behavior. Check accessible action names and table-to-record reflow.

- [x] Admin management entry and catalog verified. [T006 evidence](notes.md#t006--admin-management-entry-and-catalog)

### T007 — Build the admin dashboard

**Depends on** — T005, T006.

**Satisfies** — [FR-004, FR-018, FR-019, FR-021](spec.md#functional-requirements).

Extend the dashboard with a verified admin welcome band, direct **Manage events** and **Add event** links, and an upcoming inventory preview. Keep discovery and bookings reachable through the shell.

**Verify** — Run `npm test -- -t "Evently redesign T007"`. Verify admin task links are visible after verification and remain usable during a failed catalog read. Confirm the preview uses live available seats and the customer dashboard exposes no admin controls. Verify the task links remain above the inventory preview on a narrow viewport.

- [x] Admin dashboard verified. [T007 evidence](notes.md#t007--admin-dashboard)

## Customer and admin actions

### T008 — Redesign the booking panel and history preview

**Depends on** — T003, T004.

**Satisfies** — [FR-007, FR-008, FR-018, FR-019, FR-022](spec.md#functional-requirements).

Use the focused book-ticket layout, editable quantity with step controls, exact estimated total and separate API-confirmed total. Show the compact history preview on wide layouts and a history link on every width. Return to the same filtered results on dismiss.

**Verify** — Run `npm test -- test/Events.test.tsx -t "Evently redesign T008"`, then rerun the file without the filter. Verify minimum and maximum quantities, big INR totals, double-submission prevention, exact event start, insufficient seats and late catalog responses. Expect the API total and seats after success, retained context when a filter hides the event, and a refreshed three-row preview. Force a history read failure and confirm booking remains usable.

- [x] Booking panel and preview verified. [T008 evidence](notes.md#t008--booking-panel-and-history-preview)

### T009 — Confirm cancellation from My Bookings

**Depends on** — T004.

**Satisfies** — [FR-010, FR-018, FR-019](spec.md#functional-requirements).

Add a confirmation with event name and ticket count. Reuse current eligibility checks, request guards and row state. Keep status and error feedback beside the affected reservation.

**Verify** — Run `npm test -- test/Bookings.test.tsx -t "Evently redesign T009"`, then rerun the file without the filter. Dismiss without a request, verify a confirmed action sends one bodyless POST, and advance the clock to the exact start while confirmation is open and expect no request. A successful response keeps a **Cancelled** row, while rejection shows an error and preserves the last confirmed status. Manually verify keyboard dismissal and focus restoration.

- [x] Cancellation confirmation verified. [T009 evidence](notes.md#t009--cancellation-confirmation)

### T010 — Bring creation and editing into the admin layout

**Depends on** — T006.

**Satisfies** — [FR-012, FR-013, FR-014, FR-017, FR-018, FR-019](spec.md#functional-requirements).

Present the existing form beside the management table on wide layouts and in a focused view on narrow screens. Keep `/events/new` as creation entry and retain the applied filters when returning to management.

**Verify** — Run `npm test -- test/Events.test.tsx -t "Evently redesign T010"`, then rerun the file without the filter. Verify create-only initial seats and next-minute availability, existing seconds and milliseconds in edits, successful create and edit payloads, and an edit with no seat count. Check duplicate-code and missing-event feedback, retained form values on rejection, pending guard and filter restoration on save and cancel. A wide layout retains table context beside the form.

- [x] Admin create and edit verified. [T010 evidence](notes.md#t010--admin-create-and-edit-layout)

### T011 — Redesign seat additions and deletion

**Depends on** — T006.

**Satisfies** — [FR-012, FR-015, FR-016, FR-017, FR-018, FR-019](spec.md#functional-requirements).

Use the existing inventory form in the management layout. Show current seats beside the addition control and name the affected event in each action. Keep the applied query and show the write result independently of catalog refresh.

**Verify** — Run `npm test -- test/Events.test.tsx -t "Evently redesign T011"`, then rerun the file without the filter. Check positive whole seat validation, the API's combined seat-limit rejection and updated seats on success. Check delete dismiss, empty `204` success, `EVENT_HAS_BOOKINGS`, missing event and permission loss. Prevent repeat writes, and preserve the success message when the row leaves the filter or a follow-up read fails.

- [x] Admin seat additions and deletion verified. [T011 evidence](notes.md#t011--seat-additions-and-deletion)

## Workflow review

### T012 — Verify responsive layouts and role-to-role effects

**Depends on** — T002, T005, T007, T008, T009, T010, T011.

**Satisfies** — [FR-001 through FR-023](spec.md#functional-requirements).

Run the full frontend checks and record customer and admin browser evidence with the same depth. Compare wide captures against the four reference panels and inspect the derived auth and narrow layouts. Record any remaining verification gaps.

**Verify** — Run `npm test`, `npm run typecheck` and `npm run build` from `web/`. Capture 320, 768 and 1440 CSS-pixel views and verify keyboard, focus, screen-reader labels and announcements, contrast, reduced motion and long content. In the existing local test environment, use disposable events and the existing customer and admin accounts. Book two of five seats, verify three remain, edit the event price as admin and verify the original total in My Bookings, add seats, then cancel the reservation and verify the retained row and restored seats on the next catalog read. Try deleting the event with confirmed and then cancelled history and expect protection both times. Delete an unbooked event and verify its removal. Run the spec and frontend reviews and record results before marking this task complete.

- [x] Both workflows and regression checks verified, with recorded gaps. [T012 evidence](notes.md#t012--responsive-layouts-and-role-to-role-effects)

## Approval

The requester approved starting implementation from this task breakdown in this conversation on 2026-12-13.
