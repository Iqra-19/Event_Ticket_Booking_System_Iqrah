---
feature: auth
status: approved
owner: ~
created: 2026-12-11
approved-by: requester
approved-date: 2026-12-11
---

# Story 3 — Authentication technical plan

[Approved spec](spec.md)

## Architecture and sequencing

Keep Express's listener in `api/src/server.ts` and mount the auth router in the existing app. Reuse the PostgreSQL pool configuration and the configured CORS origin. Give auth handlers access to a pool and auth configuration through app composition so Supertest can use the same handlers with an isolated test pool. Keep health independent of database and JWT configuration.

In React, use the configured `VITE_API_BASE_URL` for requests and keep the existing health behavior available at the home route. Mount registration and sign-in forms with Formik and Yup and protect the dashboard with React Router and a session provider. Use an authenticated profile request from the dashboard to exercise the live session.

| Requirement | Component, contract, or integration |
| --- | --- |
| FR-001 | Register handler validates input, hashes the password, inserts a customer, and serializes the public profile with HTTP 201. |
| FR-002 | Register payload validation returns 400 before database writes. |
| FR-003 | Normalized email and the database unique constraint produce 409 for duplicate registration, including concurrent submissions. |
| FR-004 | Register payload validation rejects a supplied role with 400. |
| FR-005 | Login handler looks up normalized email, verifies bcrypt hash, and returns profile and signed token with HTTP 200. |
| FR-006 | Login handler returns the same 401 code and message for unknown email and wrong password. |
| FR-007 | `requireAuth` verifies the token and resolves the current account and role. |
| FR-008 | `requireAdmin` denies a current customer with 403. |
| FR-009 | Register form navigates to sign-in on API 201. |
| FR-010 | Login form sets the browser session and routes to the dashboard. |
| FR-011 | Dashboard route guard redirects signed-out visitors to sign-in. |
| FR-012 | `requireAuth` rejects missing authorization with 401. |
| FR-013 | `requireAuth` rejects an invalid Bearer header or malformed JWT with 401. |
| FR-014 | JWT verification enforces expiration and returns 401 when the token has expired. |
| FR-015 | JWT verification rejects invalid signatures with 401. |
| FR-016 | `requireAdmin` calls the next handler for a current admin. |
| FR-017 | Register form's Yup validation displays invalid field messages. |
| FR-018 | Register form displays a submission error on API rejection. |
| FR-019 | Login form's Yup validation displays invalid field messages. |
| FR-020 | Login form displays a rejected-credentials error and leaves the session empty. |
| FR-021 | Dashboard sign-out clears the session and triggers a sign-in redirect. |
| FR-022 | Authenticated request handling clears the current session on HTTP 401 and triggers a sign-in redirect. |
| FR-023 | Draft amendment below restores the session before protected routes render. |
| FR-024 | The authenticated request layer attaches the current Bearer token. |

Once tasks are approved, prepare test infrastructure and obtain approval for dependency installs and migrations as needed. Start behavior work with the FR-001 registration success test, which expects 201, a saved customer, a matching password hash, and no password fields in the response. Then take invalid registration, duplicates, and self-assigned roles through their own cycles. Follow with the React registration flow, API login, API route protection, React login and session behavior, and live closeout. Sequence React cases by dependencies so the guard and dashboard support the first login acceptance test.

For each behavior, run the focused test and confirm the expected assertion failure before committing **Red**. Make the smallest production change that passes, run the focused test and relevant suite, and commit **Green** separately. Verify any actual refactor and commit it separately. Record commands, failure reasons, results, and commit IDs in story notes. If a check passes as soon as it is added, record that actual result and determine whether a distinct regression case can exercise an unmet requirement. Infrastructure failures and pre-existing coverage cannot serve as Red evidence.

## Data, interfaces, and integration

### Data and migration

- Add a versioned SQL migration under `api/migrations/` for `users`. Use a generated UUID primary key, required name, normalized unique email, password hash, role constrained to `customer` or `admin`, and a database-generated `timestamptz` for `created_at`. Public registration sets `customer` on the server.
- Apply the approved migration transactionally to the dedicated Neon test branch before the connected Red run, then to the development branch before browser verification. Document the target and status without credentials. Verify the test branch identity before writes and require `TEST_DATABASE_URL` in test mode.
- Use bound SQL parameters. Handle a violation of the users email unique constraint as 409, including the race where two requests try to register the same normalized address. Return a sanitized generic 500 for unexpected database failures.
- Provide an explicit demo-admin seed command with environment-supplied name, email and password. Validate and hash those values, and fail on an existing customer account at the supplied email. Re-running with an existing admin can report that the account is already provisioned while preserving its credentials. Keep the seed independent of server startup.
- The change is additive. Revert application code while retaining the users table if rollback is needed after account creation. A failed transactional migration can be corrected and retried after inspecting the verified target. Removing a populated table requires a separately approved data operation.

### API contracts

The public user shape is `{ id, name, email, role }`. Return structured errors as `{ error: { code, message, fields? } }`. Include field messages for input errors when available. Keep submitted passwords, hashes, tokens, and secrets out of error messages, telemetry, and notes.

| Route | Request and success | Expected failures |
| --- | --- | --- |
| `POST /api/auth/register` | JSON `{ name, email, password }`. Return 201 with `{ user }`. | 400 `VALIDATION_ERROR` for invalid input or a supplied role. 409 `EMAIL_EXISTS` for a duplicate normalized email. |
| `POST /api/auth/login` | JSON `{ email, password }`. Return 200 with `{ token, user }`. | 400 `VALIDATION_ERROR` for invalid input. 401 `INVALID_CREDENTIALS` with the same message for unknown email or wrong password. |
| `GET /api/auth/me` | Bearer authentication. Return 200 with `{ user }` for the current account. | 401 `UNAUTHENTICATED` when authentication fails. |
| Test fixture `GET /test/admin` | Mount in the API test app with authentication followed by admin authorization. Return 200 when the fixture handler runs. | 401 `UNAUTHENTICATED` for invalid authentication. 403 `FORBIDDEN` for an authenticated customer. |

Apply the approved input rules before database or bcrypt calls. Use equivalent Yup rules and UTF-8 byte counts on API and React. Reject non-string inputs rather than coercing them. Use bcryptjs with a starting work factor of 10. Give unknown account lookups the same generic credentials response and a dummy bcrypt comparison to avoid the straightforward timing difference of an early return.

Sign tokens with HS256 using a dedicated API `JWT_SECRET` and a 60-minute lifetime. Set the account UUID as `sub`. Require the expected algorithm, valid signature, expiry, and subject before looking up the current account. Unknown subject accounts receive 401. Load role from PostgreSQL on every protected request. In test mode provide a separate signing secret without falling back to the app secret. Accept tokens on protected API requests through the authorization header.

### Browser contracts

- Use `/register`, `/login`, and `/dashboard`. Add links for registration and sign-in from the home screen. Preserve health status at `/`.
- Store the token in React state. The dashboard loads the current profile using `GET /api/auth/me` and provides a sign-out control. Protected API 401 clears the session only if the request's token is still current, so an old response cannot clear a later session. Sign-out clears the session immediately. A dashboard redirect replaces the current route.
- Retain the existing API base and origin configuration. Confirm cross-origin requests allow the JSON content type and Authorization header. Serve the SPA's entry for direct client route visits when hosted.

## Constitution Check

- [x] API adds bcryptjs for password hashing, jsonwebtoken and its TypeScript declarations for signed JWTs. React adds Formik for forms, Yup for validation, and React Router for routing and guards. Preserve separate npm packages and lockfiles for the API and React app.
- [x] Auth endpoints and screens are additive. Keep `GET /api/health`, its configuration independence, and the React home behavior compatible with Stories 1 and 2.
- [x] FR-001 through FR-024 each map to a component or contract.
- [x] Account role comes from the database. Middleware enforces authentication before role checks. Public registration assigns customer access.
- [x] Store only the profile and credential fields needed for accounts. Keep secrets in ignored environment files and use synthetic users in tests. Remove only test-owned records during cleanup. Account retention follows the project database lifecycle pending any future account lifecycle requirements.

## Architecture decision records

### ADR-1 — Versioned direct SQL

**Problem** — Enforce a unique customer identity and maintain reproducible test and development schemas.

**Options considered** — Parameterized SQL with a database constraint, an ORM and its migration layer, or application-level duplicate checks alone.

**Chosen** — Reuse `pg` with versioned SQL and a unique constraint on normalized email.

**Reasoning** — This follows server setup and lets PostgreSQL arbitrate concurrent inserts without new persistence abstractions.

### ADR-2 — JWT identifies the account, PostgreSQL authorizes it

**Problem** — Validate bearer credentials and make role changes effective for protected requests.

**Options considered** — Authorize entirely from token claims, or use the JWT subject to read the current account.

**Chosen** — Verify a short-lived signed JWT and load the account and role on every protected request.

**Reasoning** — The API can deny deleted accounts and apply current authorization even while a previously issued token is unexpired. Each protected request requires a database lookup.

### ADR-3 — In-memory browser session (superseded)

**Problem** — Give the React app an access token through browser navigation and meet the reload behavior.

**Options considered** — In-memory state, browser storage, or a cookie-backed session.

**Chosen** — Keep the bearer token in React state and clear it on sign-out or a current authenticated request's 401.

**Reasoning** — It follows the story's bearer contract and deliberately requires a new login on reload. Sign-out clears browser state while issued tokens still follow their expiry.

## Risks and verification

### Session refresh amendment

The requester approved the [spec amendment](spec.md#fr-023--keep-the-session-on-refresh) and this plan amendment on 2026-12-12. This plan amendment supersedes ADR-3.

- Initialize the token in `web/src/App.tsx` from a dedicated `sessionStorage` key before rendering routes. Write the key on successful sign-in. Clear it on sign-out or a protected 401 for the currently active token. Keep storage mutations outside React state updater functions. If storage is unavailable, keep the session usable in React for the current page load.
- Tab-scoped storage preserves the existing Bearer API across refresh. In-memory state loses the token on reload. An HttpOnly cookie would require changing the authentication transport and adding CSRF protections. JavaScript can read session storage, so store only the existing short-lived token. The API remains responsible for enforcing expiry and signature validation.
- Verify reload with an actual router remount, the existing Bearer header on the restored request, and no restoration after sign-out or a matching 401. Verify that a stale 401 preserves the newer token in both React and storage. Reproduce the reload and sign-out flows in a browser during closeout.
- The existing packages, JWT contract, role checks, database and environment setup apply. Roll back the app change to revert to memory-only sessions. The stored key is ignored by the previous version.

| Risk | Impact | Mitigation or check |
| --- | --- | --- |
| Neon target misconfigured | Integration writes could land outside the isolated branch. | Verify target separately before writes, use separate credentials, own fixtures by unique identifiers, and close pools after tests. |
| Missing config or test scaffolding | Setup failures can obscure a genuine Red result. | Prepare and verify infrastructure, then assert the specific missing behavior. Keep health runnable without auth configuration. |
| Duplicate inserts or byte-length mismatch | Account conflicts can escape clean handling or bcrypt may truncate an input. | Assert 409 and preserved account data, and exercise multibyte password boundaries against both validators. |
| Token and role mismatch | Invalid credentials or a customer's role could reach an admin handler. | Verify 401 token cases, current database role, customer 403, and admin handler success with Supertest. |
| Concurrent responses during logout or a new login | An old 401 could invalidate a newer session. | Tie session invalidation to the request's token and cover the relevant session behavior with mocked requests. |
| Browser/API mismatch | Mocked UI tests can pass while live integration fails. | Run the real browser flow and verify protected profile requests reach the configured API origin. |

Run focused Vitest and Supertest API integration cases against the dedicated Neon test branch, and focused Vitest and React Testing Library cases with mocked API responses in `web/`. For closeout run `npm test` and `npm run typecheck` in both packages and `npm run build` in `web/`. Verify live registration, sign-in, dashboard profile, sign-out, and the signed-out redirect in a browser. Record the backend distinction between 401 and 403 with actual results.

Follow the repository’s [milestone workflow](../../docs/ai-engineering-workflow.md#story-3-and-later-milestones). Preserve Story 3 AI session exports under `prompts/` with permitted redactions. Obtain approval before dependency installation, migrations, or deployment.
