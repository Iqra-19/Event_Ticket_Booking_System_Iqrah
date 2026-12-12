---
feature: auth
status: approved
owner: ~
created: 2026-12-11
approved-by: requester
approved-date: 2026-12-11
---

# Story 3 — Register, sign in, and protect routes with JWT

## Context and scope

Customers need to create an account and sign in before they can use protected features. Admins need the API to enforce their role before allowing event management. This story covers account registration, sign-in, JWT authentication, role authorization, and a React dashboard placeholder that demonstrates the protected session. It builds on [server setup](../server-setup/spec.md) and [client setup](../client-setup/spec.md).

Use Express and TypeScript with Neon PostgreSQL via `pg` and versioned SQL migrations. Use Yup to validate API input and React forms, `bcryptjs` for password hashing, and `jsonwebtoken` for tokens. The React flow uses Formik and React Router. Provision the demo admin outside public registration using environment-supplied credentials. Keep credentials and signing secrets out of tracked files and project memory.

## Functional requirements

### FR-001 — Register a customer

**Given** a valid name, email, and password for an unused email address

**When** the client sends them to `POST /api/auth/register`

**Then** the API returns `201`, saves a customer account with a hashed password, and omits both the plaintext password and the hash from the response.

### FR-002 — Reject invalid registration

**Given** invalid registration details

**When** the client sends them to `POST /api/auth/register`

**Then** the API returns `400` and creates no account.

### FR-003 — Reject a duplicate email

**Given** an account exists for an email address

**When** the client registers again with that address, including an equivalent variation in case or surrounding whitespace

**Then** the API returns `409` and preserves the existing account.

### FR-004 — Reject self-assigned admin privileges

**Given** an otherwise valid public registration request that includes `role: "admin"`

**When** the client submits it

**Then** the API returns `400` and creates no account.

### FR-005 — Sign in successfully

**Given** an existing account and its correct password

**When** the client sends those credentials to `POST /api/auth/login`, including an equivalent variation of the account email in case or surrounding whitespace

**Then** the API returns `200`, an expiring JWT with the account ID as its subject, and the user's public profile without password fields.

### FR-006 — Reject incorrect credentials

**Given** an unknown email or an existing email paired with a wrong password

**When** the client submits those credentials to `POST /api/auth/login`

**Then** the API returns the same generic `401` error for both cases and issues no token.

### FR-007 — Authenticate a protected request

**Given** a valid JWT for an existing account

**When** the client calls a protected API route with `Authorization: Bearer <token>`

**Then** the API identifies the account and uses its current stored role for authorization.

### FR-008 — Deny customer access to an admin-only route

**Given** a request authenticated as a customer

**When** the client calls an admin-only route

**Then** the API returns `403`.

### FR-009 — Register through React

**Given** a visitor has entered valid details on the registration form

**When** the registration API returns `201` after submission

**Then** React navigates the visitor to the sign-in screen.

### FR-010 — Sign in through React

**Given** a visitor has entered valid credentials on the sign-in form

**When** the API accepts the submission and returns a token

**Then** React starts a browser session and opens the protected dashboard.

### FR-011 — Redirect signed-out dashboard visits

**Given** a visitor has no active React session

**When** the visitor opens the dashboard

**Then** React redirects to sign-in.

### FR-012 — Reject a missing token

**Given** a request without an authentication header

**When** the client calls a protected route

**Then** the API returns `401`.

### FR-013 — Reject a malformed token

**Given** a Bearer token that cannot be parsed as a JWT

**When** the client calls a protected route with that token

**Then** the API returns `401`.

### FR-014 — Reject an expired token

**Given** a correctly signed JWT whose expiration has passed

**When** the client calls a protected route with that token

**Then** the API returns `401`.

### FR-015 — Reject an incorrectly signed token

**Given** an otherwise valid JWT with an invalid signature

**When** the client calls a protected route with that token

**Then** the API returns `401`.

### FR-016 — Allow admin access to an admin-only route

**Given** a request authenticated as an admin

**When** the client calls the same admin-only route used to verify customer denial

**Then** the API allows the route handler to proceed.

### FR-017 — Show registration validation errors

**Given** a visitor has entered invalid registration details

**When** the visitor submits the registration form

**Then** React displays validation messages for the invalid fields and stays on the form.

### FR-018 — Show registration API errors

**Given** a visitor has entered valid registration details

**When** the registration API rejects the submission

**Then** React displays an error and stays on the registration form.

### FR-019 — Show sign-in validation errors

**Given** a visitor has entered invalid sign-in input

**When** the visitor submits the sign-in form

**Then** React displays validation messages and stays on the sign-in screen.

### FR-020 — Show rejected credentials

**Given** a visitor submits validly formatted credentials

**When** the API rejects those credentials

**Then** React displays an error and stays on the sign-in screen without starting a session.

### FR-021 — Sign out through React

**Given** a visitor has an active React session

**When** the visitor signs out

**Then** React clears the session and redirects to sign-in.

### FR-022 — Clear a session on a protected API response of 401

**Given** a visitor has an active React session

**When** a protected API request returns `401`

**Then** React clears the session and redirects to sign-in.

### FR-023 — Keep the session on refresh

The requester approved this amendment on 2026-12-12.

**Given** a user has signed in and their JWT is still valid\
**When** they reload a protected page in the same browser tab\
**Then** they stay on that page and protected requests use the existing Bearer token.

Sign-out clears the restored session. A protected `401` clears only the matching session and returns the user to sign-in. The existing JWT expiry applies.

### FR-024 — Authenticate protected requests from React

**Given** a visitor has an active React session

**When** React makes a protected API request

**Then** it sends the current JWT in the `Authorization: Bearer <token>` header.

## Verification and strict TDD

- Begin implementation with the FR-001 registration success test. For each new behavior, write and run the focused acceptance test, confirm it fails for the expected behavior, and commit it as **Red** before changing production code. Implement the behavior, rerun the focused test and relevant suite, and commit **Green** separately once they pass. Commit any refactor separately after Green and rerun the relevant checks.
- Record the focused command, expected Red failure, Green results, and commit IDs in the story's verification evidence. Run API integration tests with Vitest and Supertest against the Neon test branch. Run React tests with Vitest and React Testing Library using mocked responses. Authentication and authorization can be exercised on routes mounted for API tests.
- Before closeout, verify registration, sign-in, sign-out, and the signed-out dashboard redirect in a browser with the real API running. Run both test suites, both typechecks, and the frontend build. Record the results, including the API evidence for `401` without valid authentication and `403` for an authenticated customer.
- Follow the repository’s [milestone workflow](../../docs/ai-engineering-workflow.md#story-3-and-later-milestones) for manual setup, verification, commits, pushes, and reporting. Preserve Story 3 AI sessions under `prompts/` in their original export format with assessment-permitted redactions. Obtain approval before running migrations, installing dependencies, or deploying.

## Out of scope

- Event management and booking features and screens, which belong to Stories 4 and 5.
- Persistent browser sessions, token refresh, password reset, and email verification.

## Input validation

- Registration requires a string name with 1–100 Unicode code points after trimming and a string email that passes Yup email validation and is at most 254 characters after trimming and lowercasing. Sign-in uses the same email rules.
- Registration requires a string password of at least 15 Unicode code points and at most 72 UTF-8 bytes. Preserve whitespace and apply no character-class rules. The minimum follows [NIST's single-factor password guidance](https://pages.nist.gov/800-63-4/sp800-63b.html). The maximum prevents truncation with the story's chosen bcrypt implementation. [OWASP password storage guidance](https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html#input-limits-of-bcrypt)
- Sign-in requires a nonempty string password within the same 72-byte limit. The registration minimum applies when creating passwords. A sign-in password that passes input validation but fails verification receives the generic `401` in FR-006.

## Open questions

None. The input rules above are planning defaults recorded alongside the requester's approval of the story.

The plan will record the JWT lifetime, response field shapes, and route paths for the React screens and API test fixtures.
