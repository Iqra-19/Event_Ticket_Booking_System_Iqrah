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

## T003 — AI history export (in progress)

- Sources found on this machine: this Claude Code session with four review-agent transcripts, and five Codex rollouts whose working directory is this repository, all from December 13. The Codex store also holds about 30 sessions from unrelated projects. Those were deliberately not copied.
- Exported byte for byte into `prompts/claude-code/` and `prompts/codex/evently-redesign/`, then redacted in place with visible `[REDACTED: kind]` markers: demo account passwords and emails, personal emails, and database hosts, users and endpoint names. Line counts are identical before and after, every line is still valid JSON, and a fresh scan of raw and decoded text finds none of the redacted values.
- `prompts/README.md` indexes every folder, lists the redaction markers and says what is missing. The hand-written `client-setup.md` summary moved to `docs/session-notes/`, since the assessment does not accept summaries in `prompts/`.
- `api/test/prompts.test.ts` (4 tests) now checks every session for valid JSON lines, tokens and connection strings with passwords, leftover endpoint names and personal emails in the redacted exports, and an index entry for each folder.
- Ruling: `prompts/auth/` stays exactly as first committed. A scan found only placeholder connection strings with no passwords, but also Neon endpoint names that are in git history already. Redacting them would edit already-published evidence, so that is left to the requester. The guard applies the strict endpoint check only to the folders exported here.
- Open: the Codex sessions for the earliest stories (server setup, client setup, events, bookings) were run from a different Codex account. The requester exports them with the prepared prompt, and they are added, redacted and indexed the same way. The Claude Code main session keeps growing and is exported again at the end (T009).

## T004 — Test report

- `docs/test-report.md` was generated from fresh runs of `npm run test:coverage` in both packages, with Vitest's JSON reporter for the per-file counts and the text coverage tables copied unchanged. API: 25 files and 138 tests, all passing, 89.9% statements, 90.8% branches, 100% functions. Web: 8 files and 136 tests, all passing, 98.49% statements, 92.83% branches, 99.15% functions.
- API coverage fell from 91.53% to 89.9% since T001 because the new `migrate-cli.ts` entry point is counted and has no test of its own. The report states this and the other known gaps (seed script run as a child process, type-only file, entry points, no screen reader pass, no CI).
- The report also lists the live and browser verification already recorded in the feature notes, with links, and the test-first evidence from the history: 117 `test` commits against 101 `feat`, `fix` and `refactor` commits among 320 commits.
- Every figure in the summary table comes from the JSON results of the same run as the coverage tables.

## T005 — Deployment configuration and guide

- Added `web/vercel.json` (Vite framework, `npm run build`, `dist` output, and a rewrite of every path except `/assets/` to `index.html`), `api/railway.json` (start command `npm start`, pre-deploy command `npm run migrate`, health check `/api/health`) and `docs/deployment.md`. `web/.env.example` now explains `VITE_API_BASE_URL`.
- Settings were checked against the current Vercel and Railway documentation: Vercel's own SPA example rewrites `/(.*)` to `/index.html` and mine also excludes `/assets/`, and Railway's config file does not follow the root directory, so the guide gives the absolute path `/api/railway.json`.
- Verification: `vercel.json` and `railway.json` parse as JSON. A check of the rewrite pattern keeps `/assets/*` files and rewrites `/`, `/dashboard`, `/events/manage`, `/bookings` and `/events/new` to the app. The production build passes. The API started with `npm start` and answered the health check on a test port.
- Correction made during verification: the first draft of the guide said a request from another origin would receive no CORS header. Running the real server showed the `cors` middleware always answers with the single configured origin, even to other origins, and the browser blocks the mismatch. The guide now describes and tests that behavior.
- Not verified yet: the Railway release (migrate step and health check) and the Vercel build have not run on the providers. That is T006 and needs the requester's accounts. The guide can be followed without any secret in the repository.

## T007 — Screenshots

- Sixteen screenshots are in `docs/screenshots/`: eight screens at a 1440 by 960 desktop viewport and at a 390 by 844 mobile viewport, named `NN-screen-desktop.png` and `NN-screen-mobile.png`. The screens are sign-in, customer dashboard, discover events, book tickets with the history preview, My Bookings, admin dashboard, manage events and add event.
- Captured from the local app against the shared development database with the demo customer and demo admin. The sign-in screens were captured before any credentials were typed. No token, password or connection detail appears in any frame. The demo account emails are visible in the sidebar, as they are on any signed-in screen.
- Checked visually: the booking panel with the wide history preview, the mobile management cards and the empty sign-in form. The remaining files come from the same script and sizes.
- Dependency note: the task listed the live deployment as a prerequisite so the images would come from the final app. The interface is the same code, so these are captured now, and they can be retaken from the live address after T006 if the requester prefers.
- The development API server was stopped by mistake during this work (a broad `pkill` also matched it) and was restarted with `npm run dev` before capturing. No data changed.

## T008 — README (in progress)

- Renamed `readme.md` to `README.md`, the name the assessment asks for. Links from `AGENTS.md` and the specs already used the capitalised name or were corrected here (`specs/client-setup/tasks.md` and `docs/test-report.md`), and the moved session summary now resolves to `docs/session-notes/`.
- The README now covers: an overview, features for customers and admins, eight screens at desktop and mobile widths, the tech stack with versions checked against `package.json`, the repository layout, local setup for the API and the frontend (database, migrations, admin seed, demo events, environment variables), an endpoint table, the business rules, tests and coverage, the spec-driven workflow with the feature status table, deployment and **My AI Usage**.
- **My AI Usage** names every tool (Codex, Claude Code, their subagents and project agent roles, the Impeccable skill, Playwright and Context7) with the commit counts from the trailers (259 Codex and 46 Claude Code of 323 commits at the time, 18 early setup commits without one), a phase-by-phase table of what the AI did and what the requester decided, three real failure cases and how they were caught, and a reflection. The reflection was drafted from the project history, as agreed, and the requester is asked to read and adjust it, since it speaks in the first person.
- Verification: every relative link and image in the README resolves. A fresh clone of the pushed repository ran `npm ci`, 136 web tests, `tsc`, the production build, and an API install and typecheck successfully, so the documented steps work. The API tests need a PostgreSQL test database, so they were not run in the clone.
- Still to add: the live application URLs after T006, and the earlier Codex histories in the `prompts/` index.

## T006 — Deployment (in progress)

- **API on Railway: live and verified** at `https://eventticketbookingsystemiqrah-production.up.railway.app`. The service builds from root `/api` with Railpack and runs `npm start`.
- Two first-deploy problems were met and fixed, both configuration and not code, and both are now in the deployment guide's troubleshooting table: the first build ran against the repository root (no Root Directory set, so Railpack found no Node project), and the public domain pointed at a different port from the one the app listens on (`502 Application failed to respond`) until its target port was changed to 8080.
- Checks against the live API: `GET /api/health` returns 200 `{"status":"ok"}`; `GET /api/events` without a token returns 401; a login with wrong credentials returns 401 (so the database is reachable and the credential path works); the demo customer and the demo admin both sign in and receive their correct role, `GET /api/events` returns 15 events for each, `GET /api/bookings/me` returns their own bookings, and `GET /api/events/search?category=Music` returns 200. All of these were read-only requests.
- CORS is not configured yet: the preflight response carries no `Access-Control-Allow-Origin` header because `CLIENT_ORIGIN` is unset. That is set after the Vercel address exists.
- Remaining: create the Vercel project (root `web`, `VITE_API_BASE_URL` set to the Railway address), set `CLIENT_ORIGIN` on Railway to the Vercel origin and redeploy, verify the browser flow end to end, then rotate the demo passwords.

- Frontend deployed on Vercel at `https://event-ticket-booking-system-iqrah.vercel.app`. Deep links (`/login`, `/dashboard`, `/events/manage`, `/bookings`, `/events/new`) return 200, and assets are served as files, so the rewrite works. The first build had no `VITE_API_BASE_URL`: the bundle contained no API paths and the sign-in form showed "Unable to sign in". The cause is visible in the bundle itself, which matches a local build made without the variable, and the check is now in the deployment guide.
- `CLIENT_ORIGIN` on Railway was first saved with a trailing slash, so the API answered with `https://…vercel.app/`, which never equals a browser's origin. It was corrected, and the preflight response now returns `access-control-allow-origin: https://event-ticket-booking-system-iqrah.vercel.app`.

## T003 — AI history export (completed)

- The Codex sessions for the earliest stories came from the other Codex account as a raw export and were added under `prompts/codex/`: 12 setup and planning sessions, 4 auth approval-review sessions, 7 events sessions, 3 frontend and fixes sessions and 11 bookings sessions (37 files, 18,149 lines). The index in `prompts/README.md` lists each folder and explains that many short sessions are automated approval-review runs, and that six Story 3 sessions already kept in `prompts/auth/` were not copied again.
- Checked before committing: every line is valid JSON, and a scan for tokens, database endpoint names, personal emails and connection strings with passwords found nothing. One events session contained the demo account password (10 occurrences). It was redacted with the same `[REDACTED: demo account password]` marker used elsewhere. The redaction replaced text inside lines, so no line was added or removed, and the full scan is clean afterward.
- `api/test/prompts.test.ts` passes (4 tests): valid JSON lines in all 58 session files, no tokens or passwords in connection strings, no endpoint names or personal emails in the redacted folders, and an index entry for every folder. The largest file is 11.4 MB, and the folder totals 79 MB.
- Still to do in T009: export this Claude Code session again so the history is complete up to the final commit.

- **Deployment verified.** Frontend `https://event-ticket-booking-system-iqrah.vercel.app/` and API `https://eventticketbookingsystemiqrah-production.up.railway.app/` are live. The first Vercel build had no `VITE_API_BASE_URL`, and the Railway `CLIENT_ORIGIN` was first saved with a trailing slash. Both were corrected, and the findings are in the deployment guide's troubleshooting table. A browser run against the live site confirmed: the landing page shows **API connected**; the demo customer signs in and sees 15 events and 3 bookings, with a refresh on `/bookings` staying on the page and `/events/manage` showing **Access denied**; the demo admin signs in and a refresh on `/events/manage` keeps the table; the browser console had no errors. A real booking and cancellation through the live site, and the demo password rotation, are left to the requester because they change data and credentials.

## T006 — Deployment (completed)

- The requester ran the live browser flow on the deployed site, including a real booking and cancellation, confirmed that it works, and rotated the demo passwords afterward. Together with the checks recorded above (health, sign-in for both roles, deep-link refresh, access denied for customers on admin pages, no console errors, and the corrected CORS origin), FR-009 is met. The landing page was added and deployed afterward and verified on the live site as well.
- Because the deployed API shares the development database, the demo events and accounts exist there already, and no seeding was needed. The earlier demo passwords no longer work. They remain redacted in the exported chat history.

## T008 — README (completed)

- The README has the live addresses, all nine screenshots, the corrected test figures (API 138 tests, web 144 tests) and a link to `docs/architecture.md`. It also states plainly which commits have no co-author trailer (see T009).
- `docs/architecture.md` was written by the requester's other Codex session and was committed together with the test report in `a3db564` (a `git add` of the `docs` folder picked it up before it had been read). It was reviewed at final submission: the database claims (unique index on `lower(event_code)`, check constraints, `ON DELETE RESTRICT`, integer paise) match the migrations, and it contains no secrets.

## T009 — Attribution audit and submission

- **Final checks.** API: 25 files and 138 tests pass against the test database and `tsc --noEmit` is clean. Web: 9 files and 144 tests pass, with typecheck and production build clean. Coverage is 89.9% statements for the API and 98.54% for the web app (`docs/test-report.md`).
- **Secret scan** of all 227 tracked files against the real values in `api/.env` (connection strings, database password, host and user, signing secret), the retired demo passwords, both personal email addresses, and patterns for JWTs, connection strings with passwords, private keys and API keys: no hits, apart from the scan pattern inside `api/test/prompts.test.ts` itself and the Neon endpoint names in the three original `prompts/auth/` exports, which are not credentials and are discussed below. No `.env` file is tracked.
- **Attribution audit** of 338 commits: 259 carry `Co-authored-by: Codex <AI@users.noreply.github.com>` and 61 carry `Co-authored-by: Claude Sonnet 5.5 <noreply@anthropic.com>`. Eighteen have no trailer: `b680a05` ("Initial project setup", made by hand) and 17 Evently redesign commits, `512a529` through `6243fb7` (December 13, 12:01 to 12:45), which Codex made in the redesign session without adding the trailer. This is disclosed in the README. Adding the trailers would rewrite published history and change every commit hash the specs and notes cite, so it was not done. Fresh submission: the first commit is dated December 11, 2026 12:14, after the assessment was received (confirmed by the requester).
- **Open item for the requester.** The three original exports in `prompts/auth/` still contain Neon endpoint names (62 occurrences). They were published before this work and contain no password. The requester has not asked for them to be redacted, so they are unchanged. Rotating the Neon database password removes any residual risk.
- **Chat history.** This session's transcript and its review agents were exported again at the end and redacted before the final commit. Steps taken after that export (the bundle creation) are not in it.
