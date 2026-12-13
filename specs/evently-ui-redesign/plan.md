---
feature: evently-ui-redesign
status: approved
created: 2026-12-13
approved-by: requester
approved-date: 2026-12-13
---

# Evently UI redesign implementation plan

## Scope

Implement the [approved redesign spec](spec.md) in the existing React, React Router, Tailwind, Formik and Yup frontend. Keep the Express API, database schema and data, booking transactions, auth token contract and environment configuration unchanged. Use the attached four-panel Evently reference to review the rendered layouts alongside the spec's adaptations for narrow screens and existing data.

## Integration

### App shell and permissions

- Keep the existing entry and route guards in [App.tsx](../../web/src/App.tsx). Preserve the health check and direct entry links at `/`, public `/login` and `/register`, and protected `/dashboard`, `/events`, `/events/new` and `/bookings`. Add `/events/manage` as the protected admin catalog route. Existing direct links to creation continue to resolve.
- Mount a shared shell for signed-in routes. Extend the current profile lookup in [EventPermissions.tsx](../../web/src/pages/EventPermissions.tsx) to serve the shell and dashboard, with token-scoped loading, ready, and error states plus retry. Recheck on entry to an admin route. Keep the current-token `401` callback and discard late responses from previous tokens or superseded reads. An admin write's `403` replaces the admin surface with **Access denied**, invalidates local admin access and preserves the signed-in session. A cancellation's ownership failure stays with the booking row.
- Put reusable color, typography, focus, panel and action styles in [index.css](../../web/src/index.css) alongside the existing Tailwind setup. Use the same form controls, status labels and request feedback for both roles. Keep login and registration validation and submit handling in their current forms. Use local project-approved category artwork and a built-in fallback so any asset gap leaves the workflow usable.

### Catalog and dashboards

- Reuse the existing catalog query serialization in [Events.tsx](../../web/src/pages/Events.tsx), including local day boundaries and all seven search keys. Factor the applied-versus-draft filter state and request lifecycle for discovery and management to share. Dashboard previews request the unfiltered upcoming catalog. Keep search and list requests cancelable and scope results to the current token and query.
- Share a read-only event card between the customer dashboard and discovery where their data overlaps. Give admins a compact upcoming preview with available seats and direct create and manage links. Derive customer dashboard counts from the existing catalog and personal history responses. Keep each resource's loading, empty, retry and success states independent.
- Pass applied filters between management and creation using the existing route-state convention. Direct visits to `/events/new` start with an unfiltered management list. The desktop editor and table use that same query context. On narrow screens, creation or editing takes focus as its own view, and save or cancel returns to the originating filtered management list.

### Booking and history

- Move the existing [EventBooking.tsx](../../web/src/pages/EventBooking.tsx) control into the booking panel. Reuse the pending-request guard, [exact INR helpers](../../web/src/pages/bookingPrice.ts) and [event-start timer](../../web/src/pages/useUpcomingBoundary.ts). Check eligibility again at submit. Use the returned booking total and seat count, and keep confirmation visible if the event leaves the results. For insufficient seats, refresh the active catalog before making confirmation available again. Guard against late list reads overwriting a successful booking.
- Reuse the authenticated history loader and row presentation from [MyBookings.tsx](../../web/src/pages/MyBookings.tsx) across the full page, preview and dashboard counts as needed. The booking preview is independent of reservation submission and refreshes after success. Keep the current event fields and stored purchase total distinct. Confirm cancellation in context, recheck eligibility at confirmation, prevent duplicates, and merge the successful status into the correct row. A failed or ambiguous write shows feedback and permits an explicit refresh to check server state. Booking and cancellation requests are never replayed automatically.

### Event management

- Use a management table at wide widths and labeled records at narrow widths. Keep discovery available to both roles and expose a direct link to management for admins. Route management entry and creation through the same verified-role guard. Reuse [EventDetailsForm.tsx](../../web/src/pages/EventDetailsForm.tsx), [EventInventoryForm.tsx](../../web/src/pages/EventInventoryForm.tsx) and the [event write client](../../web/src/pages/eventWrite.ts) for create, edit, add seats and delete. Keep create-only initial seats and minute-precision future validation. Edit retains existing timestamp compatibility and continues to omit seat count.
- Keep server validation and messages authoritative. On success, refresh the exact applied query and preserve the write outcome if that read fails or the record moves outside the filter. Prevent repeat writes while pending. Keep values on editable failures and explain a deletion conflict using the returned booking-history restriction. Seat additions use the existing combined limit enforced by the API.

## Requirement mapping

| Requirement | Component or contract | Verification |
| --- | --- | --- |
| FR-001 | `Login.tsx`, existing login POST and session callback | Valid login, generic credential rejection, validation, pending guard and retry. |
| FR-002 | `Registration.tsx`, existing registration POST | Customer payload, validation and duplicate/error states, successful redirect. |
| FR-003 | `App.tsx`, signed-in shell, existing token storage | Signed-out direct links, same-tab refresh, current versus stale `401`, sign-out and health entry. |
| FR-004 | `Dashboard.tsx`, shared profile state | Customer and admin destinations, loading, error and retry. |
| FR-005 | Discovery cards and shared catalog reads | Data fields and ordering, sold-out cards, catalog loading, empty and failed-read states. |
| FR-006 | Shared filters and existing search contract | All seven keys, draft versus applied state, local inclusive boundaries, clear and no matches. |
| FR-007 | `EventBooking.tsx`, exact price helpers and clock | Quantity controls and bounds, estimate, invalid input and exact start boundary. |
| FR-008 | Booking panel, catalog refresh and booking POST | Duplicate prevention, authoritative total and seat count, stale inventory and late reads. |
| FR-009 | `MyBookings.tsx` and existing history GET | Current event fields, stored amount, both statuses, ordering and failure states. |
| FR-010 | Booking row confirmation and bodyless cancellation POST | Dismiss, confirm, duplicate prevention, boundary while open, retain cancelled row and show rejection. |
| FR-011 | Management route, responsive catalog and actions | Admin direct entry, existing create link, filtered catalog, empty and failed reads. |
| FR-012 | Shared profile and admin entry guard, event write `403` | Direct visits across roles and permission loss at write time with session retained. |
| FR-013 | `EventCreatePage.tsx` and `EventDetailsForm.tsx` | Current payload and date rules, retained input on error, cancel and success return with filters. |
| FR-014 | `EventDetailsForm.tsx` in edit mode | Prefill, existing timestamps, unchanged inventory, failure and applied-query refresh. |
| FR-015 | `EventInventoryForm.tsx` and add-seats POST | Positive whole quantities, current and returned availability, existing seat-limit error. |
| FR-016 | Named deletion confirmation and existing DELETE | Cancel, empty `204`, missing event and both history-status conflicts. |
| FR-017 | Administration mutation and refresh state | Pending guard, filter context, write outcome when the row disappears or reload fails. |
| FR-018 | Shell, forms, panels, confirmation and status elements | Keyboard and screen-reader walkthrough, focus recovery, labeled states, contrast and reduced motion. |
| FR-019 | Shell, forms, card grid, history and management list | Browser checks at 320, 768 and 1440 CSS pixels with long names, large amounts and seat counts. |
| FR-020 | Customer dashboard catalog and history summaries | Zero counts, independent read failures, three-event preview, no fixture data in live views. |
| FR-021 | Admin dashboard actions and catalog preview | Manage and Add links after verified role and during catalog failure. |
| FR-022 | History preview and booking success refresh | Three newest rows, unavailable-history isolation, refreshed result and all-width history link. |
| FR-023 | Event card artwork fallback | Unknown category and failed image preserve event fields and the booking action. |

## Sequence and verification

1. Establish the shell, shared profile and session routing, form styling and visual primitives. Verify public and protected entry points before migrating the screens.
2. Establish shared catalog and history reads and the two dashboards. Deliver the discovery and management list layouts together so both roles have a usable navigation and list flow.
3. Complete booking and cancellation, and complete admin creation, editing, seat additions and deletion as independently verifiable work. Reuse existing test coverage for API requests and add focused tests for new behavior.
4. Run the full web test suite, typecheck and build. Capture reference comparisons and exercise keyboard, screen-reader, reduced-motion and responsive behavior for both roles. In the existing local test environment, use a disposable event to verify booking, admin price edit, retained purchase total, cancellation, restored seats and history-protected deletion. Record any unavailable browser or integration check as a verification gap.

Follow the [milestone workflow](../../docs/ai-engineering-workflow.md#story-3-and-later-milestones) for approved tasks and strict TDD. Adapt tests that exercise an intentionally moved UI entry point to its new route while keeping their API and state assertions. This plan requires no new environment setup. If the live API environment is unavailable, continue tests with mocked responses and track the live check for sign-off.

The web baseline passed on 2026-12-13 with 92 tests, typecheck and the production build. These checks establish the pre-change baseline. The repository paths for the plan template and phase-gate document are absent in this checkout, so this plan follows the requirements in the available engineering workflow.

## Rollout and rollback

Release the web build against the current API. Roll back by restoring the previous web build. Existing accounts, events, bookings and API clients remain compatible in both directions. The existing `/events/new` URL remains available before and after a rollback. The new management path is specific to this web release.

## Architecture decisions

### Keep role-specific screens on the same data contracts

Use `/events` for discovery and `/events/manage` for event operations. Share catalog reads, filters, validation and writes across the relevant surfaces. This supports the reference's different information hierarchies and keeps server authorization and event behavior in one place.

### Derive summaries from existing responses

Use the current full upcoming catalog and personal booking history for previews and counts. This matches their existing data scopes and lets loading and errors appear per section. Keep price and inventory confirmation tied to mutation responses.

## Approval

The requester approved proceeding to the task breakdown in this conversation on 2026-12-13. The [task breakdown](tasks.md) maps the plan to independently verifiable changes.
