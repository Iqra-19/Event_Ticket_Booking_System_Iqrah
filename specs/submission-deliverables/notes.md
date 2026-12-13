# Assessment submission deliverables verification

## T001 — Coverage tooling

- Installed `@vitest/coverage-v8` (requester approved) as a dev dependency in `api` (`^3.2.7`) and `web` (`^3.2.7`, resolved from `^3.2.0` to match Vitest 3). Both packages have `npm run test:coverage`, a `v8` provider with `text` and `html` reporters, and `coverage/` ignored by Git. The API config is new (`api/vitest.config.ts`). The web config lives in `web/vite.config.ts`.
- Web: 8 files and 136 tests pass. Coverage: 98.49% statements, 92.82% branches, 99.15% functions and 98.49% lines. `src/lib/catalogNavigation.ts` is a type-only file and reports 0 of 0 useful lines.
- API: 23 files and 129 tests pass against the test database. Coverage: 91.53% statements, 91.84% branches, 100% functions and 91.53% lines. `src/seed-demo-admin.ts` reports 0%, because its integration test runs the script as a separate process, which in-process coverage cannot see. The test exists and passes.
- `src/server.ts` (API) and `src/main.tsx` (web) are excluded because they only start the listener and mount the app.
- `web/package-lock.json` also carries about 760 lines of optional-dependency entries from earlier installs. They are committed with the new dependency so the lockfile matches the installed tree.

## T002 — Migration runner and production start

- Red commit `27a45f4` recorded four expected failures against an interface stub (nothing applied, no tracking table, no rejection on a bad file, nothing adopted). The first Green made them pass.
- Running the real CLI against the test database then exposed a defect the integration tests had not caught. Red commit `ce50885` records a regression test for it. The runner's session-level `SET search_path` **leaked into shared pooled server connections**: the Neon pooler is a transaction-mode PgBouncer, so the throwaway schema name became the default search path for other clients (12 of 30 fresh connections showed it), and the CLI failed with "no schema has been selected". The leak came from the test run itself and was cleared with `RESET search_path` on every pooled connection, which is not persistent catalog state (`pg_db_role_setting` was empty).
- Fix: the runner selects its schema with `SET LOCAL` inside each transaction, and the test's own setup does the same, so nothing persists on a connection. The same rule protects the deployed API, whose database connection also goes through a pooler.
- Results: 5 migration tests pass (fresh schema, repeat run, failed file rollback with earlier files kept, adoption of hand-made tables, and no change to other connections' search path). The full API suite passes (24 files, 134 tests), and typecheck is clean. Against the real test database, `npm run migrate` adopted the 3 existing tables on the first run and applied nothing on the second. A bad `DATABASE_URL` prints only the error message, never the connection settings.
- Added `npm run migrate` (`src/migrate-cli.ts`) and `npm start` (`tsx src/server.ts`), and moved `tsx` to runtime dependencies so a production install can run it. `api/.env.example` now explains `PORT`, `CLIENT_ORIGIN` and the migrate step with placeholders only.
- Not done on purpose: no advisory lock, because one API instance runs migrations once per deploy. If several instances migrate concurrently, the transaction and primary key on `schema_migrations` make a second instance fail cleanly instead of double-applying.
- The development database was not touched. The runner has not yet run against any database other than the test one.
