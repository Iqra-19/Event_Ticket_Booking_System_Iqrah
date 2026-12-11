---
feature: server-setup
status: approved
owner: ~
created: 2026-12-11
approved-by: requester
approved-date: 2026-12-11
---

# Story 1 — Tasks

[Approved plan](plan.md) · [Approved spec](spec.md)

For each behavior, run the new test and confirm the expected failure, then commit Red before writing production behavior. Make the smallest change that passes the same test, run the relevant suite, and commit Green. If a refactor is warranted, rerun the suite and suggest a separate refactor commit subject. Add the assessment-required AI co-author trailer to every AI-assisted commit.

### T001 — Add the API tooling

**Depends on:** None  
**Supports:** FR-001, FR-002, FR-003  
**Verify:** From api/, run `npm ci` and `npm run typecheck`. Confirm dev, test, and typecheck scripts exist and package-lock.json is tracked in the tooling commit. Export an Express app without the health route and use a separate listener entry point.

### T002 — Prepare local and Neon environments

**Depends on:** T001  
**Supports:** FR-002, FR-003  
**Verify:** Confirm separate Neon targets and credentials, verify `git check-ignore api/.env` reports the file, and review api/.env.example for all four placeholder keys. Confirm CLIENT_ORIGIN configures cors on the Express app.

### T003 — API-01 Health endpoint

**Depends on:** T002  
**Satisfies:** FR-001  
**Verify:** From api/, run `npm test -- health.test.ts`. Red must receive HTTP 404 from the app. After committing Red, add the route. Green must receive HTTP 200 and the exact JSON response from the spec.

### T004 — API-03 Require the test database URL

**Depends on:** T003  
**Satisfies:** FR-003  
**Verify:** From api/, run `npm test -- database-config.test.ts`. Set test mode and a development URL, omit the test URL, and assert a clear missing-URL error and zero pool constructions. Commit the failing assertion before implementing the guard. Green must pass without network access.

### T005 — API-02 Query the Neon test database

**Depends on:** T004  
**Satisfies:** FR-002  
**Verify:** With the dedicated TEST_DATABASE_URL set, run `npm test -- database.integration.test.ts` from api/. Use a callable stub if needed so Red shows the missing query behavior. Commit Red, implement the pg query, and rerun to verify numeric `ok: 1`. Close the pool and confirm the suite exits.

## Dependency tree

`T001 → T002 → T003 → T004 → T005`

## Definition of done

- [x] All task evidence and matching Red and Green commit IDs are recorded.
- [x] Run `npm test` against the dedicated Neon test database and `npm run typecheck` successfully.
- [x] Run `npm run dev` and open /api/health on the configured port to confirm the response.
- [x] Review evidence against API-01 through API-03 and update the tracker.

## Acceptance review

| Acceptance criterion | Red commit and observed failure | Green commit and verified result | Verdict |
| --- | --- | --- | --- |
| API-01 / FR-001 | `5b5ff86` — 1 failed. Expected HTTP 200, received 404. | `9144fd1` — Supertest received HTTP 200 and exact JSON `{"status":"ok"}`. The dev listener returned the same response with the configured CORS origin. | PASS |
| API-02 / FR-002 | `6332d50` — 1 failed suite, 0 tests collected. Vitest reported `Cannot find module '../src/database.ts'`. | `e2ae691` — 1 live test passed. `SELECT 1 AS ok` returned numeric 1 in a read-only transaction against the dedicated Neon test branch. The test supplied only TEST_DATABASE_URL and closed the pool. | PASS |
| API-03 / FR-003 | `a42a665` — 2 failed. The missing and blank test URLs did not raise the expected error. | `0ad0fdc` — 2 passed. With a development URL present, both missing and blank test URLs raise `TEST_DATABASE_URL is required`. The pool factory resolves configuration before constructing the pool. | PASS |

## Closeout verification

- `npm ci --no-audit --no-fund` installed 176 packages from the committed lockfile.
- `npm test -- database.integration.test.ts` passed 1 test in 1 file on Green.
- `npm test` passed 4 tests in 3 files at closeout. Database configuration passed 2, health passed 1, and the live Neon query passed 1.
- `npm run typecheck` exited successfully.
- The `tsx watch src/server.ts` dev entry point returned HTTP 200 and `{"status":"ok"}`. The response included the expected CORS header for the configured origin.
- Both Neon URLs passed read-only connection checks against distinct endpoints. The requester confirmed database verification was complete before the live case. `git check-ignore api/.env` confirmed local credentials are ignored. The tracked example has four placeholder settings.

### PostgreSQL SSL warning

The driver reported that it currently treats SSL modes `prefer`, `require`, and `verify-ca` as aliases for `verify-full`. It warned that pg-connection-string 3 and pg 9 will adopt standard libpq semantics for those modes, with weaker guarantees. The live test passed with the current driver. No connection settings were changed during closeout.
