---
feature: tailwind-and-code-docs
status: approved
created: 2026-12-13
approved-by: requester
approved-date: 2026-12-13
---

# Tailwind styling and code documentation tasks

Follow the [approved spec](spec.md) and [approved plan](plan.md). Implement one approved T-ID at a time. Commands run from `web/` unless noted. Each migration task is Red-Green: add its files to the styling guard and commit Red, migrate them, then commit Green with the full suite passing. Recapture the screens a task touches and compare them with the baseline from T001.

## Foundation

### T001 — Add theme tokens, base rules, the styling guard and the visual baseline

**Depends on** — None.

**Satisfies** — [FR-001, FR-003](spec.md#functional-requirements).

Capture the baseline: customer and admin at 320, 768 and 1440 CSS pixels for sign-in, registration, dashboard, discovery, booking panel, My Bookings, management, creation, the edit form open, the cancellation confirmation and a keyboard focus state. Add `web/test/styling.test.tsx` with a guard that reads named source files and fails on any `evently-` class name. Add a first guard that requires an `@theme` block defining the Evently palette tokens in `index.css`. Then add the `@theme` block (plum, violet, lavender, ink, line, danger, success and their tints, font and radii) and keep the existing rules working beside it.

**Verify** — Run `npm test -- test/styling.test.tsx`: Red before the tokens exist, Green after. Run `npm test`, `npm run typecheck` and `npm run build` and expect no change in results (129 passing). Confirm the baseline set of captures exists and the app looks identical.

- [x] Tokens, guard scaffold and baseline verified. [T001 evidence](notes.md#t001--theme-tokens-guard-and-baseline)

## Component migration

### T002 — Migrate layouts, wordmark and authentication screens

**Depends on** — T001.

**Satisfies** — [FR-001, FR-002, FR-003, FR-006](spec.md#functional-requirements).

Convert `AuthLayout`, `SignedInLayout`, `EventlyWordmark`, `Login` and `Registration` to utilities. Use `aria-[current=page]:` for the active navigation state and responsive variants for the sidebar and compact header. Remove their now-unused rules from `index.css`.

**Verify** — Add the five files to the guard and run `npm test -- test/styling.test.tsx` for Red, then Green after migration. Run `npm test -- src/App.test.tsx src/Session.test.tsx src/Registration.test.tsx` and then the full suite unchanged. Compare sign-in, registration and the shell against the baseline at 320 and 1440 CSS pixels, including visible focus.

- [x] Layouts and authentication migrated. [T002 evidence](notes.md#t002--layouts-wordmark-and-authentication)

### T003 — Migrate catalog components and discovery

**Depends on** — T002.

**Satisfies** — [FR-001, FR-002, FR-003, FR-006](spec.md#functional-requirements).

Convert `CatalogFilters`, `CatalogResults`, `EventCard` and the `Events` page. Replace the `.evently-event-artwork` test query with a `data-testid` on the artwork element and update the one assertion.

**Verify** — Guard Red then Green for the four files. Run `npm test -- test/Events.test.tsx` and the full suite with all assertions unchanged except the artwork query. Compare discovery at 320, 768 and 1440 CSS pixels for the one, two and three column grids, the collapsed filters, the sold-out card and the fallback artwork.

- [x] Catalog and discovery migrated. [T003 evidence](notes.md#t003--catalog-components-and-discovery)

### T004 — Migrate the dashboard

**Depends on** — T003.

**Satisfies** — [FR-001, FR-002, FR-003, FR-006](spec.md#functional-requirements).

Convert `Dashboard`, including count tiles, welcome band, admin shortcuts and the upcoming preview.

**Verify** — Guard Red then Green. Run `npm test -- test/Dashboard.test.tsx` and the full suite. Compare the customer and admin dashboards at 320 and 1440 CSS pixels, including count wrapping and shortcuts above the preview.

- [x] Dashboard migrated. [T004 evidence](notes.md#t004--dashboard)

### T005 — Migrate booking and booking history components

**Depends on** — T003.

**Satisfies** — [FR-001, FR-002, FR-003, FR-006](spec.md#functional-requirements).

Convert `EventBooking`, `BookingRow` and `MyBookings`, including the quantity stepper, estimated and confirmed totals, the history preview, status chips and the inline cancellation confirmation. Use container-query variants for the row layout.

**Verify** — Guard Red then Green. Run `npm test -- test/Bookings.test.tsx test/Events.test.tsx` and the full suite. Compare the booking panel (with and without the wide preview) and My Bookings at 320, 768 and 1440 CSS pixels, the confirmation open, a long event name and the largest supported total on one line.

- [x] Booking components migrated. [T005 evidence](notes.md#t005--booking-and-booking-history-components)

### T006 — Migrate admin management and access screens

**Depends on** — T003.

**Satisfies** — [FR-001, FR-002, FR-003, FR-006](spec.md#functional-requirements).

Convert `ManageEvents`, `EventCreatePage`, `EventDetailsForm`, `EventInventoryForm`, `EventAdminGate` and `EventAccessDenied`, including the table-to-record reflow, the workspace with the form beside the table at wide widths and the focused form below 64rem, and the one-line price cell.

**Verify** — Guard Red then Green. Run `npm test -- test/Events.test.tsx` and the full suite. Compare management, creation and edit at 320, 768 and 1440 CSS pixels, the form-open states, the access-denied screen and no price wrapping or page overflow measured in the browser.

- [x] Admin screens migrated. [T006 evidence](notes.md#t006--admin-management-and-access-screens)

### T007 — Remove residual CSS and enforce the final guard

**Depends on** — T002, T003, T004, T005, T006.

**Satisfies** — [FR-001, FR-006](spec.md#functional-requirements).

Delete remaining unused rules. Extend the guard so `index.css` fails on any `.evently-` selector and on any rule beyond the Tailwind import, `@theme`, base element rules, the focus outline and reduced motion. Record each retained rule and its reason in the notes.

**Verify** — Guard Red before the cleanup (while residue exists) and Green after. Run `npm test`, `npm run typecheck` and `npm run build`. Confirm `index.css` is small, and that the production CSS bundle did not grow beyond a reasonable margin compared with the baseline, recording both sizes.

- [x] Residual CSS removed and guard enforced. [T007 evidence](notes.md#t007--residual-css-and-final-guard)

## Code documentation

### T008 — Document the API source

**Depends on** — None.

**Satisfies** — [FR-004, FR-005, FR-006](spec.md#functional-requirements).

Add `api/test/documentation.test.ts` that fails for any non-test file in `api/src` without a header comment. Commit Red. Add a header comment to each file and why-comments for locking and transaction ordering, booking and cancellation boundaries, price handling, search matching and token verification. Make no code changes.

**Verify** — From `api/`, run `npm test -- test/documentation.test.ts` for Red then Green, then `npm test` and `npm run typecheck` with unchanged results (127 passing plus the new guard). Confirm by diff that only comments changed.

- [x] API source documented. [T008 evidence](notes.md#t008--api-source-documentation)

### T009 — Document the web source

**Depends on** — T007.

**Satisfies** — [FR-004, FR-005, FR-006](spec.md#functional-requirements).

Add `web/test/documentation.test.ts` that fails for any non-test file in `web/src` without a header comment. Commit Red. Add headers and why-comments for the start-time boundary, token and stale-response guards, exact INR arithmetic, focus restoration, admin verification and the catalog and history request lifecycles. Make no code changes.

**Verify** — Run `npm test -- test/documentation.test.ts` for Red then Green, then `npm test`, `npm run typecheck` and `npm run build`. Confirm by diff that only comments changed.

- [x] Web source documented. [T009 evidence](notes.md#t009--web-source-documentation)

## Review

### T010 — Verify parity and close out

**Depends on** — T007, T008, T009.

**Satisfies** — [FR-001 through FR-006](spec.md#functional-requirements).

Run all checks in both packages. Capture the full screen set again for both roles at 320, 768 and 1440 CSS pixels and compare it with the baseline. Check keyboard focus, the cancellation confirmation and reduced motion. Run the spec and frontend standards reviews. Record results, differences, retained CSS rules and gaps in the notes.

**Verify** — Both suites, typecheck and build pass. The guards pass. Every screen matches the baseline or has an approved recorded difference, with no overflow in the browser. Reviews report no unresolved defects.

- [x] Migration and documentation verified, with recorded deferrals. [T010 evidence](notes.md#t010--parity-reviews-and-closeout)

## Approval

The requester approved starting implementation of this feature, beginning with T001, in this conversation on 2026-12-13.
