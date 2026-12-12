---
feature: events
status: approved
owner: ~
approved-by: requester
approved-date: 2026-12-11
---

# Story 4 — Events tasks

[Approved spec](spec.md) · [Approved plan](plan.md) · [Story notes](notes.md)

The requester approved this task breakdown in the Story 4 conversation.

## Milestone workflow

- Work one approved T-ID at a time. T001 is setup. T002 begins application behavior with the focused admin-create test. Include each T-ID in test names so the verification command selects the relevant cases.
- Run API checks with Vitest and Supertest against the verified Neon test branch and browser checks with Vitest and React Testing Library using mocked requests. Use the configured test URL exclusively for automated database tests. Record the expected assertion failure and commit **Red** before changing production behavior. Rerun the focused test and relevant package suite, then commit **Green** separately once they pass. Keep separate cycles for independently testable behavior even when a task groups related cases. Record first-run passes as added coverage. Resolve setup failures before recording Red. Verify and commit any actual refactor separately.
- Check the Neon target before applying either migration and obtain separate authorization. Use existing ignored local configuration and credentials. Story 4 adds no environment variables. Confirm setup without sharing credentials. Continue independent work within approved scope while waiting on blocked setup.
- Record verification commands, outcomes, and commit IDs in feature notes. Push each verified Red and Green pair together to `origin/main`, along with verified and approved setup, documentation and closeout milestones as applicable. Use the required Codex co-author trailer and report the T-ID or scope, verification results, commit IDs, push result, and any requester action after each push. Follow the [milestone workflow](../../docs/ai-engineering-workflow.md#story-3-and-later-milestones).

## Tasks

### T001 — Prepare the events schema and test fixtures

**Depends on:** None

**Satisfies:** FR-001, FR-004, FR-005, FR-011

**Verify:** Confirm the requester-authorized Neon test endpoint differs from the development endpoint and already has `001_create_users.sql` applied. Prepare `002_create_events.sql` and apply it in one transaction only after authorization. Inspect the UUID default, required columns, `timestamptz(3)`, integer paise and seats, lower-bound checks, named `lower(event_code)` unique index, and start-time index. Confirm isolated fixtures use `TEST_DATABASE_URL`, generate unique synthetic records, clean up only owned rows, and close pools. From `api/`, run `npm test` and `npm run typecheck` and expect the existing checks to pass.

- [x] Verified the test migration, schema, fixture cleanup, and API checks. [T001 evidence](notes.md#t001--schema-and-isolated-test-fixtures)

### T002 — Create an event and protect the write

**Depends on:** T001

**Satisfies:** FR-001, FR-013, FR-014

**Verify:** From `api/`, run `npm test -- -t T002`. Start with an authenticated admin request asserting `201`, the full `{ event }` contract, and the persisted row. Include trimmed fields, display casing, canonical INR, UTC normalization from an explicit offset, generated UUID, and zero initial seats. In separate cycles as needed, assert missing or invalid sessions return `401` and a customer receives `403`, with the catalog unchanged. Reuse the lazy providers and Story 3 middleware.

- [x] Verified admin creation and persistence, session and role enforcement, and the API regression suite. [T002 evidence](notes.md#t002--create-an-event-and-protect-the-write)

### T003 — Reject invalid creates and duplicate codes

**Depends on:** T002

**Satisfies:** FR-002, FR-004

**Verify:** From `api/`, run `npm test -- -t T003`. Assert `400 VALIDATION_ERROR` with a clear message and no new row for missing or blank required fields, malformed or offset-free dates, negative or over-precision prices, and negative or fractional seats. Submit equivalent trimmed, case-variant codes, including concurrent requests, and expect `409 EVENT_CODE_EXISTS` for the conflict and exactly one saved row.

- [x] Verified invalid creation requests and sequential and concurrent code conflicts. [T003 evidence](notes.md#t003--reject-invalid-creates-and-duplicate-codes)

### T004 — List upcoming events

**Depends on:** T002

**Satisfies:** FR-005, FR-013

**Verify:** From `api/`, run `npm test -- -t T004`. Freeze the clock and seed past, equal-time, future, and sold-out events. Expect `200` with `{ events }`, only strictly future events, start-time ordering with an ID tie-breaker, and `401` without a valid session.

- [x] Verified the authenticated catalog, strict upcoming boundary, sold-out visibility, and deterministic ordering. [T004 evidence](notes.md#t004--list-upcoming-events)

### T005 — Display the protected events screen

**Depends on:** T004

**Satisfies:** FR-016

**Verify:** From `web/`, run `npm test -- -t T005`. Follow the dashboard link and expect `/events` to request the list with the current Bearer token and show all seven catalog fields, locally formatted start and INR, and sold-out availability. Verify signed-out access redirects to sign-in and a `401` clears only the matching session.

- [x] Verified dashboard navigation, protected catalog details and formatting, and current and stale session handling. [T005 evidence](notes.md#t005--display-the-protected-events-screen)

### T006 — Filter upcoming events and handle empty results

**Depends on:** T004

**Satisfies:** FR-006, FR-007, FR-013

**Verify:** From `api/`, run `npm test -- -t T006`. Verify each named filter, literal case-insensitive name and venue substring matching, trimmed exact category, independent inclusive date and price bounds, and AND semantics. Expect upcoming-only results in list order, `200 { events: [] }` on no match, and `401` without a valid session.

- [x] Verified each filter, combined matches, upcoming-only ordering, empty results, and authentication. [T006 evidence](notes.md#t006--filter-upcoming-events-and-handle-empty-results)

### T007 — Reject invalid search requests

**Depends on:** T006

**Satisfies:** FR-008

**Verify:** From `api/`, run `npm test -- -t T007`. Exercise malformed, repeated or otherwise invalid query values and independently reversed date and price bounds. Expect `400 VALIDATION_ERROR` with a meaningful message. Equal date or price bounds remain valid.

- [x] Verified invalid and reversed filter rejection and inclusive equal bounds. [T007 evidence](notes.md#t007--reject-invalid-search-requests)

### T008 — Apply and clear browser filters

**Depends on:** T005, T007

**Satisfies:** FR-017, FR-018

**Verify:** From `web/`, run `npm test -- -t T008`. Exercise all filter controls and inspect the search request for approved query names, exact price strings, and explicit offsets at local day boundaries. Cover a day with an offset change. Verify edits to draft inputs leave applied results alone, applying shows search results, and clearing fetches and shows the unfiltered list.

- [x] Verified all filter controls, local date boundaries, draft independence, and clearing back to the unfiltered list. [T008 evidence](notes.md#t008--apply-and-clear-browser-filters)

### T009 — Show browser request states and ignore stale responses

**Depends on:** T008

**Satisfies:** FR-019

**Verify:** From `web/`, run `npm test -- -t T009`. Use deferred list and search responses to assert loading, empty, and error states, and that an older response cannot overwrite the latest requested results.

- [x] Verified list and search feedback and protection against late responses. [T009 evidence](notes.md#t009--show-browser-request-states-and-ignore-stale-responses)

### T010 — Edit event details

**Depends on:** T003

**Satisfies:** FR-003, FR-004, FR-009, FR-013, FR-014, FR-015

**Verify:** From `api/`, run `npm test -- -t T010`. Expect a valid edit to return `200 { event }`, retain its own code, and preserve seats. Test invalid required fields, date, price, and submitted availability for `400`; another event’s equivalent code for `409`; malformed ID for `400`; absent well-formed UUID for `404`; unauthenticated request for `401`; and customer request for `403`. Assert existing rows remain unchanged on failure.

- [x] Verified admin edits, preserved availability, and unchanged records after rejected edits. [T010 evidence](notes.md#t010--edit-event-details)

### T011 — Delete an event

**Depends on:** T006

**Satisfies:** FR-010, FR-013, FR-014, FR-015

**Verify:** From `api/`, run `npm test -- -t T011`. Delete an event without bookings as an admin and expect an empty `204`, an absent row, and no event in either list or search. Exercise malformed and missing IDs and unauthenticated and customer access for `400`, `404`, `401`, and `403`, with existing rows preserved on failures.

- [x] Verified admin deletion, catalog removal, and preservation on rejected requests. [T011 evidence](notes.md#t011--delete-an-event)

### T012 — Add seats atomically

**Depends on:** T002

**Satisfies:** FR-011, FR-012, FR-013, FR-014, FR-015

**Verify:** From `api/`, run `npm test -- -t T012`. Add 50 seats to 20 and expect `200 { event }` and 70 persisted seats. Parallel successful additions must leave their combined total. Test missing, zero, negative or fractional quantities and overflow for `400` with no count change. Malformed and missing IDs, invalid session, and customer access return `400`, `404`, `401`, and `403` respectively and leave existing rows unchanged.

- [x] Verified increments, concurrent totals, overflow protection, and rejected requests. [T012 evidence](notes.md#t012--add-seats-atomically)

### T013 — Resolve role and hide customer controls

**Depends on:** T005

**Satisfies:** FR-023

**Verify:** From `web/`, run `npm test -- -t T013`. Mock `GET /api/auth/me` and verify it uses the current Bearer token. Check that role resolution grants admin capability only after a successful admin profile response, keeps it disabled while pending or for a customer, and ignores a stale profile response after the session changes. Verify the visibility of individual controls in T014 and T015.

- [x] Verified role resolution, default denial, and handling of stale and unauthorized profiles. [T013 evidence](notes.md#t013--resolve-role-and-hide-customer-controls)

### T014 — Create and edit events in the browser

**Depends on:** T003, T009, T010, T013

**Satisfies:** FR-020, FR-021, FR-022, FR-023

**Verify:** From `web/`, run `npm test -- -t T014`. As admin, verify both controls are visible, open the shared form in each mode and assert the correct route, Bearer token, amount text, and offset timestamp. Creation sends initial seats and edit omits availability. Verify client validation, successful refresh with applied filters, and server failures with retained inputs and clear feedback. Check neither control is shown for customers.

- [x] Verified the shared admin form, both write payloads, validation and errors, and reloading applied filters. [T014 evidence](notes.md#t014--create-and-edit-events-in-the-browser)

### T015 — Delete events and add seats in the browser

**Depends on:** T011, T012, T014

**Satisfies:** FR-020, FR-021, FR-022, FR-023

**Verify:** From `web/`, run `npm test -- -t T015`. Verify both controls are visible for an admin. Verify admin delete handles an empty `204` and add-seats sends a positive integer to the correct endpoint. Both refresh the currently applied view after success. Failed actions preserve the last saved state and show an error. A failed refresh following a successful write reports the refresh failure while preserving the completed action outcome. Neither control is shown to customers.

- [x] Verified browser deletion and seat additions, filtered refreshes, failure handling, and customer visibility. [T015 evidence](notes.md#t015--delete-events-and-add-seats-in-the-browser)

### T016 — Verify the story and prepare review evidence

**Depends on:** T015

**Satisfies:** FR-001, FR-005, FR-006, FR-009, FR-010, FR-011, FR-014, FR-016, FR-017, FR-020, FR-023

**Verify:** Run `npm test` and `npm run typecheck` from `api/` and `web/`, then `npm run build` from `web/`; expect all checks to pass. Before the live run, confirm the development target with the requester and obtain authorization to apply `002_create_events.sql` after `001_create_users.sql`. Start the existing API and web dev servers, use an existing demo admin or the documented seed process and a customer account. As admin, create an upcoming synthetic event, edit it, and add seats. As customer, find it by filter and confirm admin controls are absent. Re-enter as admin, delete the demo event and confirm it is absent from list and search. Record walkthrough evidence and outcomes by FR in story notes and prepare the review handoff.

- [x] Verified both package suites and type checks, the web build, and the live admin and customer walkthrough. [T016 evidence](notes.md#t016--verify-the-story-and-prepare-review-evidence)

## Add event follow-up

The requester approved T017–T019 on 2026-12-12. Follow the [approved plan amendment](plan.md#add-event-amendment).

### T017 — Enforce event creation validation at the API

**Depends on:** T016.

**Satisfies:** FR-002, FR-027.

**Verify:** From `api/`, run `npm test -- -t T017`. Submit authenticated admin requests with a fixed server clock. Expect `400 VALIDATION_ERROR` and no insert for past or equal starts, text above each trimmed maximum, and incorrect JSON types. Expect `201` at the inclusive text, price, and seat limits with a future start. Run the API suite against the approved isolated test target and run typecheck.

- [x] Verified creation validation, storage boundaries, and existing API behavior. [Evidence](notes.md#add-event-follow-up)

### T018 — Move event creation to a protected page

**Depends on:** T016 and [auth T029](../auth/tasks.md#t029--restore-the-signed-in-session-on-refresh).

**Satisfies:** FR-020–025.

**Verify:** From `web/`, run `npm test -- -t T018`. Confirm the catalog link opens `/events/new`, cancel and success return with applied filters, and a failed POST keeps the input visible. Verify direct and refreshed admin access, signed-out redirection, customer denial and profile-error feedback. Run the web suite, typecheck and build, including the updated T014 creation flow and the existing edit and inventory checks.

- [x] Verified the creation route, direct access, and filtered catalog return. [Evidence](notes.md#add-event-follow-up)

### T019 — Validate creation fields in Formik and Yup

**Depends on:** T017, T018.

**Satisfies:** FR-026.

**Verify:** From `web/`, run `npm test -- -t T019`. Check the local picker minimum and submit past and equal starts, blank or overlong text, invalid INR, and invalid seat counts. Expect field errors with no POST. Submit valid future data at the inclusive limits and inspect the trimmed values, number of seats, and offset timestamp. Run the full web suite, typecheck and build. Verify the picker and create flow in a browser.

- [x] Verified client validation, browser picker constraints, and valid submission. [Evidence](notes.md#add-event-follow-up)

## Admin access and start-time follow-up

The requester approved T020 and T021 in this conversation. Follow the [approved plan amendment](plan.md#admin-access-and-minute-only-start-times).

### T020 — Show access denial for admin pages and writes

**Depends on:** T019.

**Satisfies:** FR-028, FR-029.

**Verify:** From `web/`, run `npm test -- -t T020`. Confirm a signed-in customer who opens `/events/new` sees **Access denied** and **Admin access is required.**, with a link back to the catalog. Confirm signed-out access goes to sign-in and admins can still open the form. Mock a forbidden response for create, edit, delete and add seats. Confirm each shows the denial screen, keeps the session active and leaves the catalog accessible. Verify ordinary validation errors still appear on the form. From `api/`, run `npm test -- test/events-create.integration.test.ts test/events-edit.integration.test.ts test/events-delete.integration.test.ts test/events-add-seats.integration.test.ts --maxWorkers=1` against the isolated test database. Verify customer requests return `403 FORBIDDEN` before any write. Run web typecheck, build, and the full web suite.

- [x] Verified the denial screen and API role guards. [Evidence](notes.md#admin-access-and-start-time-follow-up)

### T021 — Limit Add event to future dates and whole minutes

**Depends on:** T020.

**Satisfies:** FR-030.

**Verify:** From `web/`, run `npm test -- -t T021`. Freeze the clock on and between minute boundaries. Check that the picker advances to the next whole minute, rejects past values and seconds, and accepts a valid future minute. Advance the clock with the form open and verify the new minimum and rejection of a stale choice on submit. Assert the create payload sends the selected local minute and explicit offset. Verify edit retains seconds and milliseconds for an existing timestamp. Run the full web suite, typecheck and build. In a browser, verify the Add event picker shows hours and minutes and disables past choices.

- [x] Verified native picker precision, minute rollover, and existing edit timestamps. [Evidence](notes.md#admin-access-and-start-time-follow-up)

## Dependency graph

Arrows point from a prerequisite to a dependent task.

```mermaid
flowchart TD
    T001 --> T002
    T002 --> T003
    T002 --> T004
    T004 --> T005
    T004 --> T006
    T006 --> T007
    T005 --> T008
    T007 --> T008
    T008 --> T009
    T003 --> T010
    T006 --> T011
    T002 --> T012
    T005 --> T013
    T003 --> T014
    T009 --> T014
    T010 --> T014
    T013 --> T014
    T011 --> T015
    T012 --> T015
    T014 --> T015
    T015 --> T016
    T016 --> T017
    T016 --> T018
    AuthT029["Auth T029"] --> T018
    T017 --> T019
    T018 --> T019
    T019 --> T020
    T020 --> T021
```
