# Assessment submission deliverables verification

## T001 — Coverage tooling

- Installed `@vitest/coverage-v8` (requester approved) as a dev dependency in `api` (`^3.2.7`) and `web` (`^3.2.7`, resolved from `^3.2.0` to match Vitest 3). Both packages have `npm run test:coverage`, a `v8` provider with `text` and `html` reporters, and `coverage/` ignored by Git. The API config is new (`api/vitest.config.ts`). The web config lives in `web/vite.config.ts`.
- Web: 8 files and 136 tests pass. Coverage: 98.49% statements, 92.82% branches, 99.15% functions and 98.49% lines. `src/lib/catalogNavigation.ts` is a type-only file and reports 0 of 0 useful lines.
- API: 23 files and 129 tests pass against the test database. Coverage: 91.53% statements, 91.84% branches, 100% functions and 91.53% lines. `src/seed-demo-admin.ts` reports 0%, because its integration test runs the script as a separate process, which in-process coverage cannot see. The test exists and passes.
- `src/server.ts` (API) and `src/main.tsx` (web) are excluded because they only start the listener and mount the app.
- `web/package-lock.json` also carries about 760 lines of optional-dependency entries from earlier installs. They are committed with the new dependency so the lockfile matches the installed tree.
