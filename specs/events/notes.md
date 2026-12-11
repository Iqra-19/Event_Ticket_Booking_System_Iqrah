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
