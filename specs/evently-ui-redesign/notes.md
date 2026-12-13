# Evently UI redesign verification

## T001 — Signed-in shell and profile

- Red commit `3085f80` added two tests. The targeted run failed because the shared main navigation and profile recovery were missing.
- Both focused cases passed after implementation. The full frontend suite passed all 94 tests, and typecheck and production build passed. Existing tests covered same-tab refresh, sign-out, current and stale unauthorized responses, direct route guards, and the root health check.
- Chrome captures at 320 and 1440 CSS pixels confirmed the compact header and desktop sidebar, a selected navigation link, a visible keyboard outline, and no horizontal overflow. The browser check used a mocked profile. The live two-role walkthrough and broader accessibility checks are scheduled in T012.
- The dashboard and booking history share a profile read. The catalog and creation routes recheck the profile on entry because they currently expose admin actions. A failed permission check on creation announces its error and retry in the page body.

## T002 — Sign-in and registration

- Red commit `bb04f41` recorded three expected failures for cross-links between the forms, duplicate registration submission, and retry feedback after a failed sign-in request.
- All three focused cases and all 97 web tests passed after implementation. Typecheck and production build passed. Existing tests cover validation, duplicate email, generic credential rejection, payloads and redirects.
- Chrome checks at 320 and 1440 CSS pixels verified visible keyboard focus, tab order to submit, required labels, linked errors and no horizontal overflow on both forms. Request behavior was tested with mocked API responses. The live walkthrough remains part of T012.

## T003 — Catalog reads, filters and discovery

- Red commit `5e4e18d` recorded the expected failures for search retry, validation feedback and the artwork fallback. All three cases and the full web suite of 100 tests passed after implementation. Typecheck and production build passed.
- Chrome checks with fixture events at 320, 768 and 1440 CSS pixels confirmed one, two and three columns, mobile filter expansion, visible card details and disabled sold-out booking. An invalid cover image left the fallback and booking control usable. The repository has no approved category images, so the cards use the reference's ticket mark on a neutral field.
- Existing tests verified all seven query keys, local date boundaries, filter draft behavior, stale responses, booking inventory changes and admin writes. The live API walkthrough is scheduled in T012.

## T004 — My Bookings and shared history

- Red commit `b05d7c1` recorded the expected failure for the missing history retry. The empty-state navigation test passed on the baseline and was retained as coverage.
- Both focused tests and all 102 web tests passed. Typecheck and production build passed. Existing tests verified live start-time eligibility, a retained cancellation row, the original POST contract and current versus superseded session behavior.
- Chrome checks with mocked history at 320, 768 and 1440 CSS pixels verified retry, status labels, eligibility, long-name wrapping and the largest supported stored total on one line. The live walkthrough is scheduled in T012.

## T005 — Customer dashboard

- Red commit `a774028` recorded the expected failures for missing counts, upcoming preview, and independent resource recovery. All three focused cases and all 105 web tests passed after implementation. Typecheck and production build passed.
- Chrome checks with API fixtures at 320 and 1440 CSS pixels verified two and four count columns, all four counts, the first three events in catalog order, and the discovery link. A simulated catalog failure kept the booking counts and navigation usable. The live walkthrough is scheduled in T012.
- The dashboard uses the signed-in profile and the existing catalog and personal booking history endpoints. It uses the neutral ticket artwork from discovery for event previews.

## T006 — Admin management entry and catalog

- Red commit `3741cff` recorded five expected failures for management entry, permission checks, and recovery. All five focused cases and all 110 web tests passed after implementation. Typecheck and production build passed.
- The existing creation, edit, add-seats and delete tests now exercise the management entry point. Applied filters survive creation save and cancel, including when creation starts from the sidebar. A forbidden write hides admin controls and preserves the signed-in session.
- Chrome checks with fixtures at 320, 768 and 1440 CSS pixels verified labeled narrow records, the wide table, accessible row-action names and the active management navigation. The live two-role walkthrough is scheduled in T012.

## T007 — Admin dashboard

- Red commit `cb33500` recorded the expected failures for missing admin shortcuts and inventory recovery. Both focused tests and all 112 web tests passed after implementation. Typecheck and production build passed.
- The verified admin dashboard shows the next three events using the existing catalog, with start times and available seats. Customer dashboard and session regressions passed with the new admin catalog read.
- Chrome checked the layout at 320 and 1440 CSS pixels with fixture data. The shortcuts precede the preview and remain available during a simulated catalog failure. The live walkthrough is scheduled in T012.

## T008 — Booking panel and history preview

- Red commit `6243fb7` recorded four expected failures for the missing panel, quantity controls, recent history, and start-time handling in the open panel. All four focused cases and all 116 web tests passed after implementation. Typecheck and production build passed.
- Existing booking tests verified one POST while pending, the unchanged payload, exact INR amounts, stale response handling, the applied search after a seat conflict, and current versus superseded session behavior. An insufficient-seat rejection keeps the selection and quantity, refreshes availability, and blocks confirmation until the quantity fits.
- Chrome checks with fixtures at 320, 768 and 1440 CSS pixels verified the editable quantity, history link, side-by-side preview at wide width, refreshed history after confirmation, and focus restoration on dismissal. The live API walkthrough is scheduled in T012.

## T009 — Cancellation confirmation

- Red commit `06be3d6` recorded three expected failures for the missing confirmation, single bodyless POST after confirming, and the start boundary passing while confirmation is open. All three focused cases and all 119 web tests passed after implementation. Typecheck and production build passed.
- The confirmation is inline in the affected row (a labeled group naming the event and ticket count) with **Confirm cancellation** and **Keep booking**. Escape and **Keep booking** dismiss without a request and return focus to **Cancel**. Confirmation hides when the event starts, so no request is sent at or after the boundary.
- The existing cancellation tests now go through the confirmation and keep their request, success, rejection and 401 assertions. Row-level errors and status stay beside the reservation.
- Verification gap: keyboard dismissal and focus restoration are asserted in jsdom only. The browser check at 320 and 1440 CSS pixels and the live walkthrough are scheduled in T012.

## T010 — Admin create and edit layout

- Red commit `89d7c3f` recorded two expected failures for the missing shared event workspace on creation and edit. Both focused cases and all 121 web tests passed after implementation. Typecheck and production build passed.
- `/events/new` now renders the management catalog in a creation mode, so the creation form sits beside the applied-filter table on wide layouts. Below 64rem an open form hides the table and shows the form alone. Create and edit use the same workspace, and cancel or save returns to `/events/manage` with the applied filters.
- Ruling: the creation route now reads the catalog to show table context, so two existing creation tests changed. One expected an absent table heading and the other asserted a single catalog request. They now allow the table and two reads. Their request payload, validation, duplicate-code and filter-restoration assertions are unchanged.
- Verification gap: the wide side-by-side and narrow focused layouts are CSS behavior that jsdom cannot assert. Chrome captures at 320, 768 and 1440 CSS pixels and the live walkthrough are scheduled in T012.

## T011 — Seat additions and deletion

- Red commit `7c411f8` recorded three expected failures for the missing current-seat context and named seat result. All focused cases and all 124 web tests passed after implementation. Typecheck and production build passed.
- The inventory form already lived in the management workspace from T010. It now shows the event name with **Current seats**. Success notices name the event (`Seats added to …`, `Deleted …`), and they stay after the row leaves the applied filter or the follow-up catalog read fails.
- Existing tests continue to verify positive whole-seat validation, request payloads, delete dismissal, write rejection, permission loss and one-write guards. Two assertions changed from `Event deleted.` to the named notice.
- Verification gap: the combined seat-limit rejection, `EVENT_HAS_BOOKINGS` and missing-event responses rely on the API's error message passing through the existing write path. The live API walkthrough is scheduled in T012.

## T012 — Responsive layouts and role-to-role effects

- Checks: `npm test` (129 tests), `npm run typecheck` and `npm run build` pass from `web/`.
- Live API walkthrough with the existing customer and admin accounts and disposable `T012-` events: the admin created a 5-seat event. The customer booked two, leaving 3. After an admin price edit from 100.00 to 250.00, My Bookings kept 200.00 (unit 100.00) while the catalog showed 250.00. Adding 4 seats gave 7. Delete returned `409 EVENT_HAS_BOOKINGS` with the confirmed booking. Cancelling returned the row as `cancelled` with total 200.00 and seats rose to 9. Delete returned `409 EVENT_HAS_BOOKINGS` again with the cancelled history. An unbooked event deleted with `204` and left the catalog. A customer create attempt returned `403`.
- Browser (Chrome, Playwright) as customer and admin at 320, 768 and 1440 CSS pixels: dashboard, discovery, My Bookings, management and creation showed no horizontal overflow. The wide create view shows the table beside the form. The 320 px create view shows the focused form. Keyboard open, Escape and focus restoration worked on the cancellation confirmation, without confirming. Reduced-motion emulation loaded, and the app has no transitions. A price wrapping mid-number beside the open form was found and fixed (`a633294`).
- Spec and frontend reviews found real defects, fixed test-first (red commit `ffd6b09`, then the fix): the add-seats notice now states the new seat count, the edit form names the original event, row actions disable while an event write is pending, closing admin forms and finishing a cancellation restore focus, the seat validation error is announced, and the booking error width rule no longer affects the ticket form.
- Ruling: the reviewers reported that admin navigation unmounts while the profile re-verifies on a route change. Showing admin controls only after verification is FR-003 and FR-012, so I did not keep the previous profile while it reloads. Cost if wrong: keyboard focus on an admin nav link can drop to the page on navigation.
- Ruling: the live-region rework for outcome notices, the Retry and Clear-filters buttons that unmount while focused, stepper-button focus, 2.7:1 stepper border contrast, the notice for edits that leave the applied filter, literal **Cancel booking** and **Clear filters** labels, and shared date-format and API-fetch helpers are deferred as minor. They are recorded here, not fixed.
- Open verification gaps: no screen reader pass (announcements were checked only through roles and tests); the four reference panels are not in the repository, so wide fidelity was judged against the spec, not pixel-compared; `EVENT_STARTED` on booking has no dedicated test; the disposable `T012-` events with booking history remain in the database because delete protection prevents removing them. Data created: `T012-*-A` (booked then cancelled) and `T012-*-P` (booked then cancelled) events, plus the `DEMO-*` events.
