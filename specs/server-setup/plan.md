---
feature: server-setup
status: approved
owner: ~
created: 2026-12-11
approved-by: requester
approved-date: 2026-12-11
---

# Story 1 — Technical plan

[Approved spec](spec.md)

## Architecture and sequencing

Create an npm package under `api/` on Node.js LTS and TypeScript. Use Express for HTTP, cors for the configured frontend origin, Yup for validation, tsx and dotenv for local development, and Vitest and Supertest for tests. Commit the lockfile and provide dev, test, and typecheck scripts.

| Requirement | Component or contract |
| --- | --- |
| FR-001 / API-01 | Export the Express app from src/app.ts. Start the listener only in src/server.ts. Exercise the app directly with Supertest. |
| FR-002 / API-02 | Use a pg pool with direct SQL and parameter binding for values. Close the test pool during teardown. |
| FR-003 / API-03 | Resolve environment configuration before pool construction. Test mode explicitly requires TEST_DATABASE_URL. Test this rule without network access. |

After tooling and environment setup, implement health first, the test URL guard second, and the live query third so the guard is verified before any connected test runs.

## Data, interfaces, and integration

Provision separate Neon databases or branches. Commit placeholder DATABASE_URL, TEST_DATABASE_URL, PORT, and CLIENT_ORIGIN in `api/.env.example`. Store credentials in a Git-ignored `api/.env`. Development uses DATABASE_URL. Database integration tests use TEST_DATABASE_URL. Document distinct database or branch identities and verify the test role has access to its target. Loading the app for the health test requires no database configuration. Configure cors with CLIENT_ORIGIN.

Commit versioned SQL migrations when later stories introduce schema changes. This story has no schema migration or existing API consumers. Keep provisioning and application setup independently reproducible.

## Constitution Check

- [x] Dependency purposes are documented above.
- [x] The health response establishes the first public API contract.
- [x] Each functional requirement maps to a component.
- [x] Health is public and exposes only a status literal.
- [x] This story stores no personal data. Database credentials are local secrets.

## Architecture decision records

### ADR-1 — Direct SQL

**Problem** — Keep database access and future booking transactions easy to explain.  
**Options considered** — Use direct pg queries or an ORM.  
**Chosen** — Use pg, parameterized SQL, and versioned SQL migrations.  
**Reasoning** — The SQL and transaction boundaries remain visible in source control.

## Risks and verification

| Risk | Mitigation or check |
| --- | --- |
| Test queries target development | Verify separate Neon targets during setup. Exercise the missing-test-URL guard before running the live query. |
| Network failure masks missing behavior | Verify credentials against the dedicated test target before the live Red run and record the actual failure reason. |
| Test process stays open | Close the pool in test teardown and confirm Vitest exits. |
