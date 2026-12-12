# Story 4 — Events notes

## T001 — Schema and isolated test fixtures

- Prepared the versioned events migration and isolated fixture support. Event fixtures reuse the authentication test pool and per-fixture signing secret. Cleanup targets fixture-owned event codes before releasing the pool through the existing authentication cleanup.
- `api/` — `npm.cmd run typecheck` passed. `npm.cmd test -- test/health.test.ts test/database-config.test.ts test/auth-fixtures.test.ts` passed all six local tests.
- The configured test endpoint is a Neon endpoint distinct from development after normalizing pooled hostnames. Story 3 records the Neon Console test endpoint check and application of the users migration. The T001 connection targeted only the configured test endpoint.
- Pre-migration Red check from `api/`: `npm.cmd test -- test/events-schema.integration.test.ts`. The sandboxed run failed at connection setup with `EACCES`. The read-only retry with network access confirmed the users relation exists, then failed the intended assertion because the events relation was absent (`expected null to be 'events'`).
- Red commit `94d9dd5` contains only the read-only schema test. Re-ran it before committing and confirmed the expected missing-events assertion.
- With explicit requester authorization, rechecked endpoint separation and the users prerequisite, then applied `002_create_events.sql` in one transaction on the test branch. Before commit, verified eight required columns, the UUID default and primary key, timestamp precision, nonnegative price and availability constraints, the case-insensitive unique code index, and the start-time index.
- Green commit `46f6ca9` contains the migration and fixture support. The focused schema test passed after migration, the full API suite passed all 57 tests across 9 files, and API type checking passed.
- Live fixture verification removed its case-variant synthetic event, preserved a separately generated synthetic event, and closed the fixture pool. The verification cleaned up the temporary records it inserted. The development database was untouched.

## T002 — Create an event and protect the write

- Red commit `198a803` recorded the focused admin creation test failing with `404` instead of `201` before implementation.
- The focused T002 suite passed all four cases on the isolated Neon test branch on 2026-12-12. The admin case verified the response and persisted row. Missing and invalid credentials returned `401`, and customer credentials returned `403`. The permission cases passed as added coverage and verified that no event was created.
- API type checking passed in the workspace and against the staged snapshot, which retains the auth and database module paths on `origin/main`. The six non-database checks passed against the staged snapshot.
- The full API regression run reported 35 passing and 26 failing tests. Neon connection and test timeouts affected existing auth and database checks as well as a T002 case. A serial staged-snapshot run also timed out during T002 fixture cleanup, and the standalone read-only database probe failed. Cleanup was therefore unconfirmed for some synthetic fixtures from the failed runs.
- Follow-up DNS and TCP checks succeeded. Three sequential standalone PostgreSQL clients connected through the configured Neon pooler and completed read-only SQL. The activity snapshot showed only the probe for its role on that database. The read-only inventory found zero rows matching the T002 event and account signatures. No manual deletions were performed.
- Fixture teardown attempts cleanup against generated codes and emails and closes the pool in a finally block. A serial rerun still timed out before the admin create handler, while 60 of 61 API tests passed. The evidence supports intermittent connectivity to the configured endpoint, with no code, configuration, or pooling leak established. The exact network or Neon-side cause was not isolated.
- The staged snapshot passed the focused suite (4/4), then the entire API suite (61/61 across 10 files) with `--maxWorkers=1 --retry=1` as a one-time invocation. TypeScript checking passed. A post-run read-only inventory found zero matching event or account fixtures. No Neon settings or shared test infrastructure changed.
- Green commit `fef4b7c` implements admin event creation and adds permission coverage. The release commit retains the repository's tracked import paths. There was no separate refactor.

## T003 — Reject invalid creates and duplicate codes

- Red commit `ed8f3fd` captured sequential and concurrent code conflicts returning `500` instead of `409`. The 19 invalid-input cases already returned `400 VALIDATION_ERROR` and left no event for the test code, so they were recorded as added coverage.
- Green commit `d9edf58` maps only PostgreSQL's unique violation for `events_event_code_key` to `409 EVENT_CODE_EXISTS`. The duplicate tests verify that whitespace and case variants compete for the same code and exactly one row remains, with the successful request's details.
- The staged snapshot passed TypeScript checking, all three focused T003 tests, and all 64 API regression tests across 10 files. The full suite used a serial invocation with one retry allowed. Automated database tests used `TEST_DATABASE_URL`. No migration or separate refactor was needed.

## T004 — List upcoming events

- Red commit `39f4185` captured the authenticated list returning `404` instead of `200`. Missing and invalid session cases already returned `401` and were recorded as added coverage.
- Green commit `f56a36a` adds the authenticated list with a single clock reading per request, a strict future predicate, and ascending start time and ID order. It shares the create response's event serializer. The fixed-clock integration test covers one millisecond before and after the cutoff, an exact-cutoff row, equal start times, and a sold-out event.
- The staged snapshot passed TypeScript checking, all three focused T004 tests, and all 67 API regression tests across 11 files. The full suite used a serial invocation with one retry allowed. Automated database tests used `TEST_DATABASE_URL`. No migration or separate refactor was needed.

## T005 — Display the protected events screen

- Red commit `5d2d663` captured four failing browser checks before the dashboard link and protected events screen existed.
- Green commit `53fa7e0` adds the dashboard link and the signed-in events route. The screen sends the current Bearer token, displays catalog fields and sold-out availability, formats dates in the browser timezone and prices in INR, and handles current and stale unauthorized responses.
- All four focused tests, all 35 web tests, TypeScript checking, and the production build passed. The full web suite, type checking, and build also passed on the exact staged snapshot. The tests mock the API and use no database. The commit preserves the existing tracked dashboard and sign-in module paths while leaving local file moves out of the staged changes.

## T006 — Filter upcoming events and handle empty results

- Red commit `0f3599d` captured authenticated searches returning `404` instead of `200` for both the catalog and no-match cases. Missing and invalid session checks already returned `401` and were recorded as added coverage.
- Green commit `ee2e8dc` adds authenticated search. It shares the list query's cutoff, start-time and ID order, and event format. Verification covered each named filter, literal case-insensitive text matching, trimmed exact category, independent inclusive bounds, combined matches, sold-out results, and an empty response for no matches.
- The staged snapshot passed TypeScript checking, all four focused T006 tests, and all 71 API tests across 12 files. The full suite ran serially with one retry allowed and used `TEST_DATABASE_URL`. Reversed-range validation is tracked in T007.

## T007 — Reject invalid search requests

- Red commit `b79c104` captured reversed date and price ranges, unknown and structured parameters, and a blank filter returning `200`. A null character in a text filter returned `500`. Malformed and repeated bounds and equal-bound behavior had passing coverage before the fix.
- Green commit `492cb79` rejects invalid query shape, blank or unsupported text, and reversed ranges with `400 VALIDATION_ERROR`. Date bounds are compared as instants and price bounds as integer paise. Equal bounds remain inclusive.
- The exact staged snapshot passed both focused tests, all 73 API tests across 12 files, and TypeScript checking. The full suite ran serially with one retry allowed and used `TEST_DATABASE_URL`.

## T008 — Apply and clear browser filters

- Red commit `40100a1` captured both browser tests failing because the filter controls were absent.
- Green commit `a6c597b` adds a draft filter form and captures its values only on Apply. Clear resets the form and fetches the unfiltered endpoint. Tests verify all seven parameter names, decimal price strings, literal text, and the local start and end offsets on a daylight-saving transition.
- Both focused browser tests, all 37 web tests, TypeScript checking, and the production build passed. The full suite, type checking, and build passed on the exact staged snapshot. The tests used mocked API responses.

## T009 — Show browser request states and ignore stale responses

- Red commit `ba5416f` captured filtered searches showing generic catalog messages for empty results and errors. List loading, empty and error states and the stale-response sequence already passed and were recorded as added coverage.
- Green commit `bf9b934` shows distinct feedback for empty or failed searches. Deferred requests verify that a late list success and a late search failure cannot replace the newest results.
- All five focused tests, all 42 web tests, TypeScript checking, and the production build passed on the staged snapshot. Workspace type checking also passed. The tests used mocked API responses.

## T010 — Edit event details

- Red commit `14f5148` captured the missing edit route and its failure cases. Requests without a session already returned `401` and were recorded as added coverage.
- Green commit `46fb1c7` adds admin-only `PUT /api/events/:id`. It shares input normalization, validation, the event response shape, and duplicate-code handling with creation. Its SQL leaves availability out of the update. Tests verify persistence when retaining or changing an event code, required fields, invalid date and price, rejected seat values, conflicting codes, malformed and missing IDs, and unchanged records after unauthorized or invalid requests.
- Both focused tests, all 75 API tests across 13 files, and TypeScript checking passed on the exact staged snapshot. The full suite ran serially with one retry allowed and used only `TEST_DATABASE_URL` for database connections.

## T011 — Delete an event

- Red commit `fa493f0` captured the missing deletion route and its validation, missing-record, and customer access failures. Missing and invalid sessions already returned `401`.
- Green commit `c4846ec` adds admin-only `DELETE /api/events/:id` with UUID validation, a single row-targeted delete, and an empty `204` response. Tests verified removal from the database, list, and search, preservation of a control event, and no change after rejected requests.
- Both focused tests and TypeScript checking passed. The first full run passed 76 of 77 tests after the existing read-only schema check timed out. That check passed on its own, then all 77 API tests across 14 files passed in a serial rerun with one retry allowed. All database checks used `TEST_DATABASE_URL` and deletion was exercised only on owned synthetic fixtures.

## T012 — Add seats atomically

- Red commit `2fff8c6` captured the missing addition route in the valid, concurrent, and rejected request tests. The existing guard already returned `401` for missing and invalid sessions.
- Green commit `5bb31d1` adds admin-only `POST /api/events/:id/add-seats`. A single statement locks the target row and checks capacity before incrementing. Tests verify the change from 20 to 70, cumulative concurrent totals, exactly one successful increment when two requests contend for the remaining space below the integer limit, and unchanged rows after rejected requests.
- All four focused tests, all 81 API tests across 15 files, and TypeScript checking passed on the exact staged snapshot. The full suite ran serially with one retry allowed and used only `TEST_DATABASE_URL`.

## T013 — Resolve role and hide customer controls

- Red commit `3f799cd` introduced the unwired default-deny provider as a test scaffold and captured five assertion failures for missing profile requests, admin capability, and unauthorized response handling. The pending customer case and existing catalog checks passed.
- Green commit `0dbac85` resolves the events profile using the current Bearer token. The provider grants admin capability only for a confirmed admin profile on the current token, aborts superseded requests, and forwards a current `401` to the existing token-aware session handler. Individual management controls are covered in T014 and T015.
- All six focused tests, all 48 web tests, TypeScript checking, and the production build passed. Tests used mocked API responses. The full web suite, type checking, and build passed on the exact staged snapshot.

## T014 — Create and edit events in the browser

- Red commit `ff7a838` captured three failures for missing admin form controls. Customer visibility was passing coverage and was rerun after the controls were added.
- Green commit `3308638` adds the shared Formik and Yup form behind the profile-based admin capability. Tests verify create and edit routes, Bearer authorization, local timestamps with offsets, exact price strings, initial seats only on create, and successful refresh with the current filters. Invalid input blocks requests and rejected saves retain the draft and show feedback.
- All four focused tests, all 52 web tests, TypeScript checking, and the production build passed. The full suite, type checking, and build passed against the exact staged snapshot. Tests mocked API responses.

## T015 — Delete events and add seats in the browser

- Red commit `8dc7dc8` captured five failing browser tests for the missing admin actions. The customer visibility test passed and was rerun after the controls were added.
- Green commit `c42f04c` adds admin delete confirmation and the seat quantity form. It shares request and refresh handling with create and edit. Tests verify the empty `204`, positive integer quantity, unchanged list and retained inputs after action errors, active filters after success, and a completed-action notice if the subsequent read fails.
- All six focused tests, all 58 web tests, TypeScript checking, and the production build passed. The full suite, type checking, and build passed against the exact staged snapshot using mocked API responses.
## T016 — Verify the story and prepare review evidence

- Verified revision `98067f1`. The API suite passed 81 tests across 15 files using `TEST_DATABASE_URL`. The web suite passed 58 tests across four files. Both TypeScript checks and the production web build passed.
- The read-only preflight confirmed a distinct Neon development endpoint, an existing `public.users` table, no `public.events` table, and no admin account. The development migration and live browser walkthrough remain pending. Automatic approval review could not run the headless browser preflight because of a usage limit.

| Requirements | Task evidence | Result |
| --- | --- | --- |
| FR-001–004 | T002, T003, T010 cover create, invalid payloads, and code conflicts. | Automated checks passed |
| FR-005–008 | T004, T006, T007 cover upcoming results, filters, and query validation. | Automated checks passed |
| FR-009–012 | T010–T012 cover update, delete, and atomic seat additions. | Automated checks passed |
| FR-013–015 | T002, T004, T006, T010–T012 cover sign-in, admin authorization, and missing records. | Automated checks passed |
| FR-016–019 | T005, T008, T009 cover catalog rendering, filters, and request states. | Mocked browser checks passed |
| FR-020–023 | T013–T015 cover admin actions, refreshes, errors, and customer visibility. | Mocked browser checks passed |

After requester authorization, rechecked that development and test use distinct endpoints and applied `002_create_events.sql` to development in one transaction. Verified the eight required columns, UUID default and primary key, timestamp precision, both nonnegative constraints, and both event indexes before committing.

The documented seed command provisioned one synthetic admin. Express and Vite responded on localhost, but headless Chrome did not complete the connected-home and signed-out-route preflight before its deadline. The run stopped before sign-in, customer registration, or any demo event writes. The synthetic admin remains in development. Its generated password was held only in process memory and is unavailable after the run.

With requester authorization, reset only the synthetic admin using a generated password that satisfies the sign-in policy. The headless Chrome retry passed against local Express and Vite connected to the verified development branch. The run created and edited a synthetic event, moved availability from 20 to 70, registered and signed in a synthetic customer, located the edited event with a filter, verified that admin controls were hidden, and signed back in as admin to confirm deletion from search and list.

Live verification supplements FR-001, FR-005, FR-006, FR-009–011, FR-016–018, FR-020–021, and FR-023. Connected API tests verify FR-014. The synthetic event was deleted through the UI and both synthetic accounts remain on development. Credentials were held in memory and were not recorded. All 16 tasks are verified and ready for designated reviewer sign-off.
## Add event follow-up

The requester approved [FR-024 through FR-027](spec.md#add-event-page-and-creation-validation), the [plan amendment](plan.md#add-event-amendment), and [T017 through T019](tasks.md#add-event-follow-up) on 2026-12-12.

- T017 `dbe0aa5` / `38d9c29`: Six regression checks reproduced acceptance of past or equal starts and overlong text. All ten focused checks and API typecheck passed after implementation. The serial suite passed 89 of 91 tests and both pre-existing registration failures passed on targeted retry after intermittent Neon connection delays.
- T018 `6b48874` / `f8b9ec7`: Seven checks reproduced missing route and permission behavior. All 63 web tests, typecheck and build passed after implementation.
- T019 `c9a7ddb` / `26cb853`: Two focused checks reproduced the missing picker minimum and text limits. All 65 web tests, typecheck and build passed after implementation. Headless Chrome with a local mocked API confirmed the admin page survives refresh, a past value falls below the native picker minimum and is rejected on submit, and valid event data returns to the catalog.

The final two-worker API rerun passed 73 of 91 tests and reported further connection and test timeouts. The focused creation checks and prior passing integration results provide task evidence. A clean full API run in a single invocation remains unverified.

## Admin access and start-time follow-up

The requester approved the [FR-028 through FR-030 spec amendment](spec.md#admin-access-and-minute-only-start-times), [plan amendment](plan.md#admin-access-and-minute-only-start-times), and [T020 and T021](tasks.md#admin-access-and-start-time-follow-up) in this conversation.

- T020 Red `1e34ba9` / Green `1654fca`: Five regressions initially failed because the denial screen was missing. After implementation, all 69 web tests, typecheck, and build passed. All 15 targeted API integration tests passed against the isolated Neon test database, including rejection of customer writes. The browser keeps the session active after a forbidden write and hides admin controls on return to the catalog.
- T021 Red `c3d6b03` / Green `fe6b16d`: Three regressions reproduced the previous picker precision and boundary. Existing edit precision passed on the first run. All 71 web tests, typecheck, and build passed after implementation. Headless Chrome against a local mocked API confirmed the native control renders hour and minute fields, rejects past values, and sends a creation timestamp with minute precision and an explicit offset. The timer rollover and stale submit checks passed with a controlled clock.
