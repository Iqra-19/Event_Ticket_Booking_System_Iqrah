---
feature: events
status: approved
owner: ~
created: 2026-12-11
approved-by: requester
approved-date: 2026-12-11
---

# Story 4 — Events technical plan

[Approved spec](spec.md)

The requester approved this plan in the Story 4 conversation.

## Architecture and sequencing

Mount an events router at `/api/events` in `api/src/app.ts`. Share the existing lazy pool and signing-secret providers with the auth router. Use `createRequireAuth` on the events router and `requireAdmin` on every write. The API resolves the current database role. Introduce an injectable clock at the events router boundary that defaults to the system clock. Read it once per catalog request and bind that instant in SQL.

Add `/events` beside `/dashboard` in the existing React app and link to it from the dashboard. Pass the current session token and token-specific unauthorized callback to the events page. Redirect signed-out visitors to login. Use `GET /api/auth/me` to resolve the role before showing admin controls. Catalog reads and write controls use `VITE_API_BASE_URL` and the current Bearer token. A current-session 401 clears the session, while a 403 displays the write error.

1. Prepare the migration and isolated fixtures with the separately authorized test setup. Begin behavior work with an admin create request that asserts 201 and the saved row.
2. Deliver the upcoming list in the API and then the browser. Follow with filters, invalid ranges, and browser apply, clear, and request states.
3. Deliver edit, delete, and seat additions with their API and browser failure cases. Cover authentication on all six routes and customer denial on all four writes.
4. Run package checks and the live admin and customer walkthrough. Follow the [milestone workflow](../../docs/ai-engineering-workflow.md#story-3-and-later-milestones) for each behavior. Confirm the focused expected Red and commit it before production changes, then verify and commit Green separately. Record existing passing coverage and setup gaps as such.

## Data and migration

Add `api/migrations/002_create_events.sql`, following the numbered SQL convention in `001_create_users.sql`. Apply the migration in one transaction. The new `events` table has a generated UUID primary key, required event code, name, venue, category, a `timestamptz(3)` start time, exact price and nonnegative integer availability. Store price as integer paise in the range 0–2,147,483,647 and availability as a PostgreSQL integer in the same range. Enforce both lower bounds with database checks. Use a named unique expression index on `lower(event_code)` and persist a trimmed code with its display casing. Use a start-time index for the catalog. Bind all SQL values. Add a UUID tie-breaker after ascending start time.

Insert initial availability once. Edit only catalog fields. Increment seats atomically in a single update, guarding the integer limit so an addition that would overflow returns 400 without writing. Distinguish missing row from rejected overflow within the same database statement or transaction. Map only the event-code uniqueness violation to 409. Story 4 deletes an event row directly. Before Story 5 enables bookings, adopt a restrictive booking-to-event foreign key and replace hard deletion for booked events with archival or another approved policy that preserves booking history.

The migration is additive and needs no backfill. Confirm `TEST_DATABASE_URL` points to an isolated Neon branch and has the users migration before applying the events migration there. Before live browser verification, have the requester confirm the development target, apply the approved migration after users, and use existing demo-admin setup plus a customer login. Use ignored environment files for existing connection and JWT credentials. There are no new environment variables. Apply migrations only with authorization. If a transaction fails, inspect the target and retry the corrected migration. For application rollback, revert app changes and retain the table and data. Any later table removal requires separate authorization.

## API contracts

An event is `{ id, eventCode, name, venue, category, startsAt, ticketPrice, availableSeats }`. Use a canonical INR decimal string with two decimal places in responses, such as `"125.50"`. Requests and filters accept a nonnegative decimal string with up to two places and within the paise storage range. Convert directly from the string to paise and back. Use strict Yup validation for request bodies and query parameters. Trim required text and reject blank values. Category is compared exactly after trimming. Accept ISO 8601 timestamps with millisecond precision or coarser, valid calendar components, and an explicit offset, with `Z` accepted as UTC. Normalize timestamps to UTC on output.

| Route | Request and success | Expected event-specific failures |
| --- | --- | --- |
| `POST /api/events` | JSON `{ eventCode, name, venue, category, startsAt, ticketPrice, availableSeats }`. Return 201 with `{ event }`. | 400 invalid payload, 409 duplicate code. |
| `GET /api/events` | Return 200 with `{ events }` containing only events with `starts_at > now`, including zero-seat events. | — |
| `GET /api/events/search` | Accept optional `name`, `venue`, `category`, `startsFrom`, `startsTo`, `minPrice`, and `maxPrice`. Return 200 with `{ events }`, including `{ events: [] }` on no matches. | 400 invalid/reversed bounds or invalid query shape. |
| `PUT /api/events/:id` | Require the create fields except availability. Return 200 with `{ event }`. | 400 invalid ID or payload, 404 missing event, 409 duplicate code. |
| `DELETE /api/events/:id` | Return 204 with an empty body. | 400 invalid ID, 404 missing event. |
| `POST /api/events/:id/add-seats` | Require JSON `{ seats }` with a positive integer. Return 200 with `{ event }` including the new availability. | 400 invalid ID or quantity, or seat-count overflow. 404 missing event. |

The search query uses the same upcoming predicate and order as list. Combine supplied filters with AND. Match name and venue case-insensitively as literal substrings, escaping SQL pattern characters if using `ILIKE`. Bounds are inclusive, independently optional, and compared as instants or paise. A well-formed UUID pointing to no row is 404. A malformed ID returns 400 after authentication and authorization. Reject supplied availability on ordinary edits. Preserve the existing `{ error: { code, message, fields? } }` shape. Use `VALIDATION_ERROR`, `EVENT_CODE_EXISTS`, and `EVENT_NOT_FOUND` for event-specific errors and a sanitized `INTERNAL_ERROR` for unexpected failures. Keep middleware 401 and 403 contracts and prevent writes on either outcome.

## Browser behavior

Use a shared Formik and Yup admin form with create and edit modes. Display dates and use date controls in the browser's local timezone. Convert date-time values to ISO timestamps with the offset for the selected instant. For calendar-date filters use local start of day and the last millisecond before the following local day, deriving the offset for each boundary separately across daylight-saving transitions. Keep price inputs as decimal text and format displayed prices as INR.

Maintain applied filters separately from draft inputs. Apply calls search, and clear calls list. Require the newest request to own rendered results, using cancellation or request sequencing for stale responses. Show a loading state, empty state, or error for the corresponding request. Admin controls provide create, edit, delete and add-seats actions. Show validation and server errors with the relevant action and preserve input on failure. On success reload the current view with its active filters. If reload fails after a successful write, show the reload error and retain the completed write outcome.

## Requirement mapping

| Requirement | Component, contract, or integration |
| --- | --- |
| FR-001 | Create router, Yup schema, event insert and serializer. |
| FR-002 | Create payload validation and persisted-row absence check. |
| FR-003 | Edit payload validation and persisted-row preservation check. |
| FR-004 | Event-code unique index and 409 mapping for create and edit. |
| FR-005 | Clock-injected list query, ordering and sold-out coverage. |
| FR-006 | Search query with combined named filters, literal matching and inclusive bounds. |
| FR-007 | Search response with empty events array. |
| FR-008 | Search query schema and range validation. |
| FR-009 | Edit handler and SQL update that preserves availability. |
| FR-010 | Delete handler and list/search integration. |
| FR-011 | Atomic availability increment and updated event response. |
| FR-012 | Positive integer seat validation and preservation check. |
| FR-013 | Existing authentication middleware mounted on the events router. |
| FR-014 | Existing admin middleware mounted on every write. |
| FR-015 | UUID validation and no-row handling on all mutable ID routes. |
| FR-016 | Protected events route, loader and catalog display. |
| FR-017 | Filter controls and search request serialization. |
| FR-018 | Clear action and unfiltered list request. |
| FR-019 | List/search state rendering and stale-response handling. |
| FR-020 | Shared admin form and delete and add-seats controls. |
| FR-021 | Post-write reload using the active filters. |
| FR-022 | Action error feedback and persisted-state rendering. |
| FR-023 | Current account role check before rendering admin controls. |

## Constitution Check

- [x] Reuse the existing packages and lockfiles. PostgreSQL, Express, Yup, Formik, React Router, Vitest and Supertest are already declared.
- [x] Preserve existing health, auth and dashboard behavior. Event routing and its migration are additive.
- [x] Map all 23 requirements above to named components or contracts.
- [x] Resolve role from the database through existing middleware and authorize writes before mutation. Browser visibility uses the existing profile contract.
- [x] Store catalog attributes and availability only. Keep session credentials out of migration, fixtures and notes. Restrict database cleanup to test-owned rows.

## Architecture decision records

### ADR-1 — Exact monetary storage

**Problem** — Accept prices with up to two INR decimal places and compare price ranges exactly.

**Options considered** — Floating-point values, PostgreSQL fixed-scale numeric, or integer paise.

**Chosen and reasoning** — Use integer paise in PostgreSQL and decimal strings at the boundary. Floating-point values can introduce rounding error. Fixed-scale numeric is also exact, but integer paise provides simple checked conversion and bound comparisons with existing `pg` integer handling.

### ADR-2 — Database-arbitrated updates

**Problem** — Concurrent writes can collide on event codes or overwrite a seat increase.

**Options considered** — Application-level duplicate checks and read-modify-write, or a database uniqueness check with atomic increments.

**Chosen and reasoning** — Let the unique index arbitrate duplicate codes and increment available seats directly in SQL. This prevents lost increments and race-dependent duplicate inserts across API instances.

### ADR-3 — Local calendar input with instant-based comparison

**Problem** — The same event must compare consistently across clients while calendar-date filters follow the user's local date.

**Options considered** — Store local times without a timezone, force all browser inputs into UTC, or interpret inputs locally and send offset timestamps.

**Chosen and reasoning** — Interpret input in the browser timezone and send offset timestamps to timezone-aware storage. PostgreSQL compares instants while the browser preserves the calendar date selected by the user.

### ADR-4 — One protected catalog surface

**Problem** — Add customer discovery and admin control while preserving the existing sign-in flow.

**Options considered** — Separate admin catalog with past events, or one protected upcoming catalog with role-gated controls.

**Chosen and reasoning** — Use one upcoming screen with admin controls based on the current profile. The API applies the authorization boundary, and the shared screen satisfies the approved browser scope with one list and search integration.

### Admin access and minute-only start times

The requester approved the [spec amendment](spec.md#admin-access-and-minute-only-start-times) and this plan amendment in this conversation. This plan amendment supersedes the customer redirect in the Add event plan.

| Requirement | Implementation and verification |
| --- | --- |
| FR-028 | Render a shared access-denied screen from the admin page's current-role check. Keep its catalog link and filter return state. Verify direct customer access, admin access, and signed-out redirection. |
| FR-029 | Keep the existing API role guard and JSON `403 FORBIDDEN` contract. Surface that response distinctly from validation and network errors in the shared event write path. Render the same access-denied screen for create, edit, delete, and add seats when a write is forbidden. Preserve the session and provide a return to the catalog. Verify the browser transition and the API's denial before writes. |
| FR-030 | Use a create-only `datetime-local` input with a 60-second step and a local minimum aligned to the next whole minute. Refresh the minimum while the page is open and enforce the future boundary and minute precision at submit with Yup. Serialize creation timestamps with the selected local offset and minute precision. Verify boundary rollover, stale selections, offset serialization, and the native picker in a browser. |

Render access denial in the browser from the existing role check and API response. This uses a single screen across entry and write failures and preserves the JSON contract for API callers. The creation picker uses minute precision while the edit form and API continue to support existing timestamps with seconds and milliseconds. Use the existing packages, routes, auth and database setup. No migration or new configuration is required. Roll back the web changes to restore the prior screen and picker behavior.

## Risks and verification

### Add event amendment

The requester approved the [spec amendment](spec.md#add-event-page-and-creation-validation) and this plan amendment on 2026-12-12.

| Requirement | Implementation and verification |
| --- | --- |
| FR-024 | Link from the catalog to a dedicated React Router page at `/events/new`. Pass the applied filter query in route state and restore it on cancel and successful save. Direct visits return to the unfiltered catalog. Reuse the Formik form and extract the existing authenticated write logic for use by both pages. Verify route navigation, payload, return paths, applied filters, success feedback and retained inputs on failed saves. |
| FR-025 | Reuse the event permissions provider. Represent loading, admin, customer and profile failure separately so requests can finish before redirecting customers. The protected route redirects signed-out visitors and the existing callback handles 401. Profile failures show an error without exposing the form. Verify direct access for each state. |
| FR-026 | Extend the create-only Yup schema with the approved trimmed lengths and a strict future check at validation time. Set the local date-time input minimum and validate again on submit as time advances. Keep the existing offset serialization and storage bounds. Test past and equal starts, text boundaries, wrong formats, and a valid future submit. |
| FR-027 | Extend the strict create Yup schema after normalization. Validate future starts against the existing injected clock and preserve existing JSON types, 400 shape and storage bounds. Test invalid requests and valid boundary values with a fixed clock. Confirm rejection before an insert and preserve the existing create and edit regressions. |

The dedicated route leaves the catalog available while giving creation its own URL. Existing event edits keep their current validation so stored values remain editable. Align browser and API rules and cover boundaries in both suites. Existing dependencies, API authentication, migrations and environment setup suffice. Deploy API and web together, or deploy the API first so it enforces the contract before the new browser reaches users. Roll back the app changes without changing stored events.

| Risk | Verification |
| --- | --- |
| Misconfigured Neon target or missing migration | Confirm the isolated branch before writes, use `TEST_DATABASE_URL` only, generate unique owned IDs or codes, delete only those fixtures, and close pools. Check both migrations are present before behavior tests. |
| Clock and timezone boundaries hide valid events or show started events | Use a fixed API clock and test past, equal, future and sold-out events. Cover inclusive bounds and browser conversion across different offsets and local-day boundaries. |
| Duplicate codes, stale edits or concurrent increments | Verify a conflicting trimmed case variant returns 409, a self-edit succeeds, and independent successful seat additions sum correctly without edit overwrites. |
| Stale results or stale role expose incorrect browser behavior | Verify out-of-order responses, current-token 401 handling, action errors, and missing customer admin controls with mocked requests. Prove write denial in the API. |
| Browser and API disagree on request or response formats | Exercise authenticated list, filtering and all admin operations against the real development API during closeout. |

Run focused Supertest and Vitest API checks and mocked React Testing Library checks. Run `npm test` and `npm run typecheck` in both packages and `npm run build` in `web/` for closeout. In the live browser, sign in as an admin, create an upcoming demo event, edit it, add seats, then sign in as a customer and find it with a filter. Verify the absence of admin controls, return as admin, delete the demo event and confirm it disappears from list and search.
