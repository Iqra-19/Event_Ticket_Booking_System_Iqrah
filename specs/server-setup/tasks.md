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

- [ ] All task evidence and matching Red and Green commit IDs are recorded.
- [ ] Run `npm test` against the dedicated Neon test database and `npm run typecheck` successfully.
- [ ] Run `npm run dev` and open /api/health on the configured port to confirm the response.
- [ ] Review evidence against API-01 through API-03 and update the tracker.
