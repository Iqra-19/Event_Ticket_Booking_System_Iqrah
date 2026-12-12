---
feature: auth
status: approved
owner: ~
approved-by: requester
approved-date: 2026-12-11
---

# Story 3 — Authentication tasks

[Approved plan](plan.md) · [Approved spec](spec.md) · [Story notes](notes.md)

## Strict TDD

- Work one approved T-ID at a time. T001 is setup, and T002 starts behavior work with the FR-001 registration success test. Include the T-ID in focused test names so the command in each task selects the intended cases. Run API behavior checks using Vitest and Supertest against the dedicated Neon test branch. Run browser component checks with Vitest and React Testing Library against mocked responses.
- For each distinct new behavior, add the focused test and observe its expected assertion failure. Commit **Red** before changing production behavior. Make the smallest production change that passes, rerun the focused check and relevant package suite, and commit **Green** separately after they pass. Run the relevant checks again before committing any actual refactor separately. Keep each independently testable behavior in its own cycle even when a task lists related scenarios.
- Record the focused command, observed assertion failure, passing output, and commit IDs in story notes. If an added case already passes, document its result as coverage and identify any unmet behavior that still needs a failing test. Treat connection, fixture, and configuration errors as setup issues to resolve before capturing Red.
- Run connected checks only after verifying the Neon test target. Use synthetic records, clean up only test-owned fixtures, and close test pools. Obtain approval before dependency installation, migrations, deployment, or destructive operations. Follow the [milestone workflow](../../docs/ai-engineering-workflow.md#story-3-and-later-milestones) for manual setup, commits, pushes, and reporting.

## Tasks

### T001 — Prepare isolated test infrastructure

**Depends on** None

**Satisfies** Prepares connected verification for [FR-001](spec.md#fr-001--register-a-customer).

**Verify** Run `npm test` and `npm run typecheck` from both `api/` and `web/`, then run `npm run build` from `web/`. Expect the existing checks to pass. Against the independently verified Neon test branch, inspect the applied `users` schema for the UUID key, required columns, unique email, role constraint, and generated timestamp. Confirm the auth test configuration rejects a missing `TEST_DATABASE_URL` and never chooses an application database URL.

- [x] Obtain approval before installing dependencies or applying the versioned migration. Prepare the isolated test pool, separate signing secret, unique synthetic fixture ownership, and teardown without adding auth behavior. Keep credential and branch connection details out of evidence.

**Verification recorded 2026-12-11**

- `api/` — `npm.cmd test` passed all seven tests, including the read-only Neon check. The configuration checks covered absent and blank test URLs, including an application URL supplied alongside the missing test URL. `npm.cmd run typecheck` passed.
- `web/` — `npm.cmd test` passed all four tests, and `npm.cmd run typecheck` and `npm.cmd run build` passed.
- Matched `TEST_DATABASE_URL` to the Neon Console test endpoint and verified its endpoint differs from `DATABASE_URL`. Applied `001_create_users.sql` in a transaction on the dedicated test branch. Schema inspection confirmed the generated UUID primary key, all six required columns, the unique email constraint, the customer/admin role constraint, and the generated creation timestamp before commit.

### T002 — Register a customer

**Depends on** T001

**Satisfies** [FR-001](spec.md#fr-001--register-a-customer)

**Verify** From `api/`, run `npm test -- -t "T002"`. Submit a valid trimmed name and mixed-case, padded unused email via Supertest. Expect `201`, the exact `{ user: { id, name, email, role } }` shape, normalized persisted values, the customer role, and a stored bcrypt hash that verifies the submitted password. Check that neither plaintext nor hash appears in the response.

- [x] Start behavior work here. Run the test against the migrated test branch and confirm the missing registration behavior fails its acceptance assertion before implementing the endpoint.

**Verification recorded 2026-12-11**

- Red `5d96030` — `npm.cmd test -- -t "T002"` failed at the status assertion because the missing route returned `404` instead of `201`.
- Green `f908e40` — The same focused command passed on the verified Neon test branch. The test confirmed the exact public response, normalized persisted values, and a matching bcrypt hash absent from the response. `npm.cmd test` passed all eight API tests, and `npm.cmd run typecheck` passed.

### T003 — Reject invalid API registration

**Depends on** T002

**Satisfies** [FR-002](spec.md#fr-002--reject-invalid-registration)

**Verify** From `api/`, run `npm test -- -t "T003"`. Submit table-driven invalid name, email, and password inputs, including non-strings, missing values, overlong name or email, invalid email syntax, a 14-code-point password, and a multibyte password over 72 bytes. Expect `400 VALIDATION_ERROR` with relevant field messages and no row inserted for each case. Confirm registration accepts the approved inclusive password limits, including a 72-byte multibyte password.

- [x] Complete the focused verification and record the result.

**Verification recorded 2026-12-11**

- Red `6275620` — `npm.cmd test -- -t T003` returned `500` instead of `400` for all 12 invalid cases after confirming no account was saved. The 15-code-point and 72-byte password boundary cases passed on the first run and were committed as added coverage.
- Green `147b0db` — All 14 focused cases passed against the verified Neon test branch using `TEST_DATABASE_URL`. Invalid inputs returned `400 VALIDATION_ERROR` with the relevant field message and created no account. `npm.cmd test` passed all 22 API tests and `npm.cmd run typecheck` passed.

### T004 — Reject duplicate registrations

**Depends on** T003

**Satisfies** [FR-003](spec.md#fr-003--reject-a-duplicate-email)

**Verify** From `api/`, run `npm test -- -t "T004"`. Register twice using equivalent normalized addresses and differing details. Expect `201`, then `409 EMAIL_EXISTS`, with the first account and hash preserved. Concurrently register a separate equivalent pair. Expect one `201`, one `409`, and exactly one saved row for that address.

- [x] Complete the focused verification and record the result.

**Verification recorded 2026-12-11**

- Red `954d225` — On the first run, `npm.cmd test -- -t T004` failed both cases. The sequential duplicate returned `500` instead of `409` after the original account and hash were confirmed intact. The concurrent pair returned `[201, 500]` instead of `[201, 409]` after confirming exactly one row.
- Green `ad7cb1d` — Both focused tests passed against the verified Neon branch using `TEST_DATABASE_URL`. Sequential registration preserved the original account and hash. Concurrent equivalent requests produced one account, with `201` for the winner and `409 EMAIL_EXISTS` for the duplicate. All 24 API tests and API typecheck passed.

### T005 — Reject a client-supplied registration role

**Depends on** T004

**Satisfies** [FR-004](spec.md#fr-004--reject-self-assigned-admin-privileges)

**Verify** From `api/`, run `npm test -- -t "T005"`. Submit otherwise valid registration JSON with role `admin`, then with role `customer`, using fresh addresses. Expect `400 VALIDATION_ERROR` and no new account for either input.

- [x] Complete the focused verification and record the result.

**Verification recorded 2026-12-11**

- Red `5b3ddb7` — The first `npm.cmd test -- -t T005` run returned `201` and inserted a customer account for each supplied role instead of returning `400`. Test teardown removed the synthetic rows.
- Green `e297058` — Both focused cases passed using only `TEST_DATABASE_URL` on the verified Neon test branch. Each request returned `400 VALIDATION_ERROR` with a role field message and created no account. API typecheck passed. After two default full-suite runs reported test timeouts, `npm.cmd test -- --no-file-parallelism` passed all 26 tests with the same assertions and timeouts.

### T006 — Navigate to sign-in after React registration

**Depends on** T005

**Satisfies** [FR-009](spec.md#fr-009--register-through-react)

**Verify** From `web/`, run `npm test -- -t "T006"`. Open `/register`, fill the form with valid details, and mock the register API to return `201`. Expect a POST to the configured API base with the form payload and navigation to `/login`. Verify the home link opens registration and keep existing home health tests passing.

- [x] Complete the focused verification and record the result.

**Verification recorded 2026-12-11**

- Red `7eeffba` — The first `npm.cmd test -- -t "T006"` run failed on the missing home registration link. Before implementing, the separate direct `/register` case failed on the missing registration heading, and the home-link case confirmed the same missing link.
- Green `4724b97` — Both focused tests passed. The registration test confirmed the JSON payload and configured API URL, then observed `/login` after the mocked `201`. The home link opened `/register`. `npm.cmd test` passed all six web tests, and `npm.cmd run typecheck` and `npm.cmd run build` passed.

### T007 — Show React registration field errors

**Depends on** T006

**Satisfies** [FR-017](spec.md#fr-017--show-registration-validation-errors)

**Verify** From `web/`, run `npm test -- -t "T007"`. Submit missing or invalid fields, including equivalent Unicode and UTF-8 boundary cases from T003. Expect messages for the invalid fields, no POST, and the registration form still visible. Exercise approved inclusive boundaries with a mocked valid submission.

- [x] Complete the focused verification and record the result.

**Verification recorded 2026-12-11**

- Red `062b5dc` — The first `npm.cmd test -- -t T007` run failed all six invalid-input cases because the registration field messages were missing. Both mocked submissions at the inclusive password boundaries passed on the first run and were recorded as added coverage.
- Green `c6dda1d` — All eight focused cases passed. Missing or invalid values showed field messages and stayed on `/register` without sending a POST. Both valid password boundaries reached mocked submission. The full web suite passed all 14 tests, and web typecheck and build passed. No live API or manual setup was needed.

### T008 — Show React registration API errors

**Depends on** T007

**Satisfies** [FR-018](spec.md#fr-018--show-registration-api-errors)

**Verify** From `web/`, run `npm test -- -t "T008"`. Submit valid details and mock the register API to return `409 EMAIL_EXISTS`. Expect an error displayed with the visitor still on `/register`.

- [x] Complete the focused verification and record the result.

**Verification recorded 2026-12-11**

- Red `5be36d6` — The first `npm.cmd test -- -t T008` run failed all three mocked cases because registration displayed no alert after an email conflict, an unexpected HTTP error, or a rejected network request.
- Green `a841d71` — All three focused cases passed. An email conflict displayed a duplicate-email message. Other HTTP errors and network failures displayed a fallback message. All cases remained on `/register`. `npm.cmd test` passed all 17 web tests, and web typecheck and build passed. No live API or manual setup was needed.

### T009 — Issue a JWT on successful API sign-in

**Depends on** T008

**Satisfies** [FR-005](spec.md#fr-005--sign-in-successfully)

**Verify** From `api/`, run `npm test -- -t "T009"`. Sign in through Supertest with correct credentials and equivalent email case or whitespace. Expect `200`, the exact public user shape, and an HS256 token independently verified with the test secret. Assert `sub` matches the user UUID and expiry is 60 minutes from issuance. Check absence of password fields.

- [x] Complete the focused verification and record the result.

**Verification recorded 2026-12-11**

- Red `0a4b6c3` — The first `npm.cmd test -- -t T009` run failed with `404` instead of `200` because the login route was missing. The test used `TEST_DATABASE_URL` on the verified Neon test branch and supplied a generated test signing secret.
- Green `fd5dff5` — The focused test passed. Sign-in accepted case and whitespace variations of the stored email, returned the exact public profile without password data, and produced an independently verified HS256 JWT with the user ID as `sub` and a 60-minute expiry. Default `npm.cmd test` passed all 27 API tests across six files. `npm.cmd run typecheck` passed.
- Local sign-in requires setting `JWT_SECRET` in the ignored `api/.env` using the generation command in [api/.env.example](../../api/.env.example), then restarting Express. The test generates its own signing secret, so this setup did not block T009.

### T010 — Reject incorrect API credentials consistently

**Depends on** T009

**Satisfies** [FR-006](spec.md#fr-006--reject-incorrect-credentials)

**Verify** From `api/`, run `npm test -- -t "T010"`. Compare sign-in responses for an unknown email and an existing email with the wrong password, including a short nonempty password. Expect identical `401 INVALID_CREDENTIALS` bodies with no token. Verify the unknown-account path performs the dummy bcrypt comparison using a focused check.

- [x] Complete the focused verification and record the result.

**Verification recorded 2026-12-11**

- Credential response Red `0895910` — The first `npm.cmd test -- -t T010` run received `401` without the expected JSON body. Green `73ce0d1` — Unknown emails and wrong passwords returned the same `401 INVALID_CREDENTIALS` body with no token, including for a short nonempty password. The focused test, all 28 API tests, and typecheck passed.
- Dummy comparison Red `b265005` — The first run of the new check observed zero bcrypt comparisons for an unknown email. Green `8af9e91` — The unknown-account path performed one real bcrypt comparison with a cost-10 dummy hash before returning `401`. Both focused tests, all 29 API tests in the default suite, and typecheck passed.
- Connected automated tests used only `TEST_DATABASE_URL` on the verified Neon test branch.

### T011 — Reject invalid API sign-in input

**Depends on** T010

**Satisfies** [FR-006](spec.md#fr-006--reject-incorrect-credentials), [FR-019](spec.md#fr-019--show-sign-in-validation-errors)

**Verify** From `api/`, run `npm test -- -t "T011"`. Submit missing and non-string credentials, malformed or overlong email, and a password over 72 UTF-8 bytes. Expect `400 VALIDATION_ERROR` with field errors and no token. Check with injected or spied collaborators that validation precedes database and bcrypt calls.

- [x] Complete the focused verification and record the result.

**Verification recorded 2026-12-11**

- Red `724ac18` — The first `npm.cmd test -- -t T011` run failed all nine cases. Six returned `400` without field errors. Blank, malformed, and overlong email values reached the database and bcrypt spies and returned `401` instead of `400`.
- Green `7516b51` — All nine focused tests passed. Invalid credentials returned `400 VALIDATION_ERROR` with field messages and no token. Neither the query spy nor bcrypt comparison was called. The default `npm.cmd test` run passed all 38 API tests, including the T009 and T010 regressions, and `npm.cmd run typecheck` passed. Live regression tests used `TEST_DATABASE_URL` on the verified Neon test branch. The development migration and live walkthrough remain in T028.

### T012 — Resolve the current account on a protected API request

**Depends on** T011

**Satisfies** [FR-007](spec.md#fr-007--authenticate-a-protected-request)

**Verify** From `api/`, run `npm test -- -t "T012"`. Send a correctly signed token for an existing account to `GET /api/auth/me`. Expect `200` and the public account shape. Change only the role of the synthetic fixture, reuse the token, and expect the updated stored role. With an unknown subject UUID or missing subject or expiry, expect `401 UNAUTHENTICATED`.

- [x] Complete the focused verification and record the result.

**Verification recorded 2026-12-11**

- Red `8b3fe37` — The first `npm.cmd test -- -t T012` run returned `404` for all four cases because `/api/auth/me` did not exist. The expected statuses were `200` for the known account and `401` for each invalid account or claim case.
- Green `adf321c` — All four focused tests passed using `TEST_DATABASE_URL` on the verified Neon test branch. The endpoint returned the exact public profile, reflected a stored role change when the same JWT was reused, and returned `401 UNAUTHENTICATED` for an unknown account, missing subject, or missing expiry. All 42 API tests and API typecheck passed. No manual setup was needed.

### T013 — Reject a missing authorization header

**Depends on** T012

**Satisfies** [FR-012](spec.md#fr-012--reject-a-missing-token)

**Verify** From `api/`, run `npm test -- -t "T013"`. Call `GET /api/auth/me` without the authorization header. Expect `401 UNAUTHENTICATED` and no public profile.

- [x] Complete the focused verification and record the result.

**Verification recorded 2026-12-11**

- Added coverage `fcc9e34` — `npm.cmd test -- -t T013` passed on the first run. A request without an `Authorization` header returned `401 UNAUTHENTICATED` without a public profile or a database query. The T012 middleware already handled this case, so no production change was needed.
- The default `npm.cmd test` run passed all 43 API tests, and `npm.cmd run typecheck` passed. Live regression checks used only `TEST_DATABASE_URL` on the verified Neon test branch. No manual setup was needed.

### T014 — Reject a malformed authorization header or token

**Depends on** T013

**Satisfies** [FR-013](spec.md#fr-013--reject-a-malformed-token)

**Verify** From `api/`, run `npm test -- -t "T014"`. Call `GET /api/auth/me` with a non-Bearer scheme, an empty Bearer value, an invalid JWT, and a signed JWT outside the allowed algorithm. Expect `401 UNAUTHENTICATED` in each case.

- [x] Complete the focused verification and record the result.

**Verification recorded 2026-12-11**

- Added coverage `144a899` — All four cases in `npm.cmd test -- -t T014` passed on the first run. A non-Bearer scheme, empty Bearer value, malformed JWT, and JWT signed with HS384 each returned `401 UNAUTHENTICATED` without querying the database. The existing middleware already handled all four cases.
- The default `npm.cmd test` run passed all 47 API tests, and `npm.cmd run typecheck` passed. Live regression checks used only `TEST_DATABASE_URL` on the verified Neon test branch. No manual setup was needed for T014.

### T015 — Reject an expired JWT

**Depends on** T014

**Satisfies** [FR-014](spec.md#fr-014--reject-an-expired-token)

**Verify** From `api/`, run `npm test -- -t "T015"`. Sign a JWT with the test secret, a valid fixture subject, and an expiry in the past. Call `GET /api/auth/me` and expect `401 UNAUTHENTICATED`.

- [x] Complete the focused verification and record the result.

**Verification recorded 2026-12-11**

- Added coverage `f78d707` — The first `npm.cmd test -- -t T015` run passed. A correctly signed JWT for an existing account with past expiry returned `401 UNAUTHENTICATED`. All 48 API tests and typecheck passed using `TEST_DATABASE_URL`.

### T016 — Reject an incorrectly signed JWT

**Depends on** T015

**Satisfies** [FR-015](spec.md#fr-015--reject-an-incorrectly-signed-token)

**Verify** From `api/`, run `npm test -- -t "T016"`. Send a JWT with a valid subject and future expiry, signed with a different secret. Expect `401 UNAUTHENTICATED` from `GET /api/auth/me`.

- [x] Complete the focused verification and record the result.

**Verification recorded 2026-12-11**

- Added coverage `42bba01` — The first `npm.cmd test -- -t T016` run passed. A JWT with a known subject and future expiry signed with a different secret returned `401 UNAUTHENTICATED`. All 49 API tests and typecheck passed using `TEST_DATABASE_URL`.

### T017 — Deny a customer access to an admin-only route

**Depends on** T016

**Satisfies** [FR-008](spec.md#fr-008--deny-customer-access-to-an-admin-only-route)

**Verify** From `api/`, run `npm test -- -t "T017"`. Mount `GET /test/admin` in the test app with authentication followed by admin authorization. Call it with a valid customer token and expect `403 FORBIDDEN` without running the fixture handler. Call it without credentials and expect `401 UNAUTHENTICATED` without running the handler.

- [x] Complete the focused verification and record the result.

**Verification recorded 2026-12-11**

- Red `c98fe2a` — The customer fixture returned `200` instead of `403`; the unauthenticated `401` case passed as added coverage.
- Green `3c43eaf` — Both focused cases, all 51 API tests, and typecheck passed. The customer and unauthenticated requests never reached the fixture handler. Live tests used only `TEST_DATABASE_URL`.

### T018 — Allow a current admin through the admin guard

**Depends on** T017

**Satisfies** [FR-016](spec.md#fr-016--allow-admin-access-to-an-admin-only-route)

**Verify** From `api/`, run `npm test -- -t "T018"`. Use a valid token for a stored admin against the same test fixture. Expect `200` and its handler response. Change only the test account's role to customer and reuse the token. Expect `403 FORBIDDEN` and no handler execution.

- [x] Complete the focused verification and record the result.

**Verification recorded 2026-12-11**

- Added coverage `75a08fa` — The first `npm.cmd test -- -t T018` run passed. The stored admin reached the handler with `200`; after demotion the same JWT returned `403` without running the handler again. All 52 API tests and typecheck passed using `TEST_DATABASE_URL`.

### T019 — Provision a demo admin explicitly

**Depends on** T018

**Satisfies** [FR-016](spec.md#fr-016--allow-admin-access-to-an-admin-only-route)

**Verify** From `api/`, run `npm test -- -t "T019"`. Against the verified test branch, run the seed with synthetic, environment-supplied credentials. Confirm it saves a normalized admin with a verifiable hash. Repeat and confirm credentials are preserved. Run it with an existing customer's email and expect failure with that customer unchanged. Invalid input creates no admin.

- [x] Keep seeding independent of server startup. Use an opt-in command and confirm authorization and target before any real demo seed.

**Verification recorded 2026-12-11**

- Creation Red `c18fdf6` — `npm.cmd test -- -t T019` failed because the seed entry point did not exist. Green `cfd4c6e` created a normalized admin with a verifiable hash. The focused test, all 53 API tests, and typecheck passed.
- Repeat Red `ee8cb31` — Repeating the seed preserved the account but returned failure. Customer conflicts and invalid input passed as added coverage. Green `fe39522` — All four focused cases, all 56 API tests, and typecheck passed. The seed preserved existing credentials and never promoted a customer.
- The integration tests ran the seed with synthetic environment values and only `TEST_DATABASE_URL`. No real demo seed ran and no manual setup was needed for this milestone. For a separately authorized real seed, set the demo name, email, and a generated passphrase in the ignored `api/.env` using the placeholders in `api/.env.example`, verify the target, then run `npm run seed:demo-admin` from `api/`.

### T020 — Redirect a signed-out dashboard visit

**Depends on** T019

**Satisfies** [FR-011](spec.md#fr-011--redirect-signed-out-dashboard-visits)

**Verify** From `web/`, run `npm test -- -t "T020"`. Render the router directly at `/dashboard` with no session. Expect the sign-in screen and no protected request. Verify the redirect replaces the protected route.

- [x] Complete the focused verification and record the result.

**Verification recorded 2026-12-11**

- Red `e5e0fd0` — The first focused run showed the home fallback with no sign-in heading.
- Green `667d931` — A signed-out dashboard visit replaced its history entry with `/login` and sent no protected request. The focused cases, all 18 web tests, typecheck, and build passed with mocked HTTP requests.

### T021 — Start a React session on sign-in

**Depends on** T020

**Satisfies** [FR-010](spec.md#fr-010--sign-in-through-react)

**Verify** From `web/`, run `npm test -- -t "T021"`. Open `/login` via the home link, submit valid credentials, and mock the API returning `200` with token and public profile. Expect the request to go to the configured API base and the protected dashboard to render.

- [x] Complete the focused verification and record the result.

**Verification recorded 2026-12-11**

- Red `4acc26d` — Both first-run cases failed because the home sign-in link and sign-in fields were absent.
- Green `f28c78f` — The home link opened `/login`, and submitting valid credentials posted to the configured API and opened `/dashboard` with an in-memory session. The focused cases, all 20 web tests, typecheck, and build passed with mocked HTTP requests.

### T022 — Show React sign-in field errors

**Depends on** T021

**Satisfies** [FR-019](spec.md#fr-019--show-sign-in-validation-errors)

**Verify** From `web/`, run `npm test -- -t "T022"`. Submit malformed email and empty or over-limit passwords, including a multibyte over-limit case. Expect field messages, no login request, and no navigation. Cover the shared email format and byte rules.

- [x] Complete the focused verification and record the result.

**Verification recorded 2026-12-11**

- Red `a2daf97` — All five first-run cases lacked the required field feedback.
- Green `410d716` — Each invalid form stayed on `/login`, announced the relevant field error, and sent no request. The focused cases, all 25 web tests, typecheck, and build passed with mocked HTTP requests.

### T023 — Show rejected React credentials

**Depends on** T022

**Satisfies** [FR-020](spec.md#fr-020--show-rejected-credentials)

**Verify** From `web/`, run `npm test -- -t "T023"`. Submit validly formatted credentials and mock `401 INVALID_CREDENTIALS`. Expect an error, the login form still visible, and a later visit to `/dashboard` to redirect to sign-in.

- [x] Complete the focused verification and record the result.

**Verification recorded 2026-12-11**

- Red `4a1f704` — The login form displayed no alert after a mocked `401 INVALID_CREDENTIALS`.
- Green `db5c8bc` — A mocked `401` displayed the error, kept the sign-in form open, and left the dashboard guarded. The focused cases, all 26 web tests, typecheck, and build passed with mocked HTTP requests.

### T024 — Send a Bearer token with the dashboard profile request

**Depends on** T023

**Satisfies** [FR-024](spec.md#fr-024--authenticate-protected-requests-from-react)

**Verify** From `web/`, run `npm test -- -t "T024"`. Complete a mocked login. Expect `GET /api/auth/me` against the configured API base with `Authorization: Bearer <token>` and the returned current profile on the dashboard.

- [x] Complete the focused verification and record the result.

**Verification recorded 2026-12-11**

- Red `9082948` — The first mocked sign-in reached the dashboard but the returned profile was absent.
- Green `e48fefd` — The dashboard sent a Bearer-authenticated GET to the configured API and displayed the profile returned by `/api/auth/me`. The focused cases, all 27 web tests, typecheck, and build passed with mocked HTTP requests.

### T025 — Sign out through React

**Depends on** T024

**Satisfies** [FR-021](spec.md#fr-021--sign-out-through-react)

**Verify** From `web/`, run `npm test -- -t "T025"`. Complete a mocked login with a successful profile response, click sign out, and expect redirect to `/login`. Reopen `/dashboard` and confirm it redirects without sending another protected request using the old token.

- [x] Complete the focused verification and record the result.

**Verification recorded 2026-12-11**

- Red `3c7be0c` — The first run found no `Sign out` button on the dashboard.
- Green `a0ce58e` — Signing out immediately cleared the token and redirected to `/login`. Reopening `/dashboard` sent no request with the old token. The focused cases, all 28 web tests, typecheck, and build passed with mocked HTTP requests.

### T026 — Clear the current session after a protected 401

**Depends on** T025

**Satisfies** [FR-022](spec.md#fr-022--clear-a-session-on-a-protected-api-response-of-401)

**Verify** From `web/`, run `npm test -- -t "T026"`. Complete an active mocked session and return `401` from the current token's protected request. Expect sign-in and no active session. Delay a protected request from one login, sign out, and sign in with a new token before resolving the old request with `401`. Expect the newer session to remain active.

- [x] Complete the focused verification and record the result.

**Verification recorded 2026-12-11**

- Red `2e3662e` — The current `401` left the dashboard open instead of redirecting. The late response case passed on the first run as added coverage.
- Green `82ad9af` — A current protected `401` cleared the session and returned to `/login`. A delayed `401` from the previous token left a newer session active. The focused cases, all 30 web tests, typecheck, and build passed with mocked HTTP requests.

### T027 — Require sign-in after a dashboard reload

**Depends on** T026

**Historical coverage** The original reload behavior was superseded by [FR-023](spec.md#fr-023--keep-the-session-on-refresh) and is now verified by T029.

**Verify** From `web/`, run `npm test -- -t "T027"`. Finish a mocked sign-in, then remount the real router and a fresh session provider at `/dashboard` to model a reload. Expect redirect to `/login` and no old Bearer token used. Confirm in a real browser during T028.

- [x] Complete the focused verification and record the result.

**Verification recorded 2026-12-11**

- Added coverage `2e91c8a` — The first `npm.cmd test -- -t T027` run passed. Remounting the app and BrowserRouter at `/dashboard` redirected to `/login` without a request using the old token. All 31 web tests, typecheck, and build passed. Real browser verification remains scheduled for T028.

### T028 — Verify Story 3 against the running API

**Depends on** T027

**Satisfies** Verifies [FR-001 through FR-024](spec.md#functional-requirements) at closeout.

**Verify** After approval, apply the migration to the verified development branch. Run `npm test` and `npm run typecheck` in both packages, with API integration tests connected to the isolated test branch. Run `npm run build` in `web/`. Expect each command to pass. Start each app with `npm run dev`, register a synthetic customer, sign in, confirm the live dashboard profile and its `200` Bearer request in the Network tab, then reload and confirm the sign-in redirect. Sign in again, sign out, and visit `/dashboard` directly to confirm redirection. Verify the home health flow still works and cite connected Supertest evidence for `401` when unauthenticated and `403` for a signed-in customer.

- [x] Record actual commands, results, test versus development branch roles, browser observations, commit evidence, and any verification gaps in notes. Preserve Story 3 AI session exports under `prompts/` with permitted redactions. Submit requirement evidence for review.

**Verification recorded 2026-12-11**

- Applied `001_create_users.sql` transactionally to the approved development endpoint after verifying it differed from the isolated test endpoint. Inspected the `users` schema before committing the transaction.
- The default API suite passed all 56 tests using only `TEST_DATABASE_URL` for live integration. The web suite passed all 31 tests. Both typechecks and the web build passed.
- The live Chrome walkthrough passed registration, sign-in, an authenticated dashboard profile request, reload, sign-out, and direct dashboard redirects. See the [closeout evidence](notes.md#t028-closeout) for commands, observations, and the requirement mapping.

## Session refresh follow-up

The requester approved T029 on 2026-12-12. Follow the [approved plan amendment](plan.md#session-refresh-amendment).

### T029 — Restore the signed-in session on refresh

**Depends on** T028.

**Satisfies:** FR-010, FR-021–024.

**Scope:** Persist the current access token in tab storage, restore it at app startup, and clear it on sign-out or a matching 401. Keep the current Bearer contract and protect the newer session from stale responses. Replace the superseded T027 reload expectation.

**Verify:** From `web/`, run `npm test -- -t T029`. Remount the router after mocked sign-in and expect the dashboard and a profile request with the original Bearer token. Remount after sign-out or a current 401 and expect sign-in without a protected request. Confirm a delayed 401 preserves a newer token across remount. Run the full web suite, typecheck and build. In a browser, reload the dashboard, sign out, and revisit the dashboard to check both outcomes.

- [x] Verified session restoration, invalidation, and stale-response handling. [T029 evidence](notes.md#session-refresh-follow-up)

## Dependency graph

Each arrow points from a prerequisite to the task that depends on it.

```text
T001 -> T002
T002 -> T003
T003 -> T004
T004 -> T005
T005 -> T006
T006 -> T007
T007 -> T008
T008 -> T009
T009 -> T010
T010 -> T011
T011 -> T012
T012 -> T013
T013 -> T014
T014 -> T015
T015 -> T016
T016 -> T017
T017 -> T018
T018 -> T019
T019 -> T020
T020 -> T021
T021 -> T022
T022 -> T023
T023 -> T024
T024 -> T025
T025 -> T026
T026 -> T027
T027 -> T028
T028 -> T029
```

## Definition of done

- [ ] Every task has passing verification recorded in story notes.
- [ ] The requirement review maps all 24 FRs to actual evidence and resolves open findings.
- [ ] Both package test suites and typechecks pass, the frontend build succeeds, and connected API and browser evidence is recorded.
- [ ] The notes link Red and Green commits and record any refactors, assessment session evidence, and approved milestone pushes where applicable.
- [ ] The tracker reflects verified task count and review status. Mark the feature Done after review and the project's merge or release criterion are met.
