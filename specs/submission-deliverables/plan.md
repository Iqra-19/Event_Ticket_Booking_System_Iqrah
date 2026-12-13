---
feature: submission-deliverables
status: approved
created: 2026-12-13
approved-by: requester
approved-date: 2026-12-13
---

# Assessment submission deliverables plan

## Scope

Implement the [approved spec](spec.md). It adds measurement, documentation, exported history and deployment. The one new behavior is a migration runner and production start script for the API, which follows strict TDD. The application's features and contracts do not change.

## Approach

### Coverage and test report (FR-002, FR-003)

- Install `@vitest/coverage-v8` as a dev dependency in `api` and `web`, add a `test:coverage` script to each, and configure the `v8` provider with `text` and `html` reporters. Ignore `coverage/` in each package's `.gitignore`.
- Run both suites with coverage against the test database, then write `docs/test-report.md` from the real output: commands, date, Node version, file and test counts, results, coverage tables and any gaps. State how to regenerate it.

### AI history (FR-001)

- Sources are the Claude Code transcript and its subagent files under `~/.claude/projects/-home-tntra-work-iqra-Event-Ticket-Booking-System-Iqrah/`, and the Codex rollout files under `~/.codex/sessions/`. Copy files byte-for-byte into `prompts/<feature>/`, naming each tool and session, and keep the existing Codex `auth` exports.
- Move `prompts/client-setup.md` to `docs/session-notes/`, because it is a hand-written summary and the assessment forbids summarized history in `prompts/`. Replace it with the raw Codex session.
- Add `prompts/README.md` as the index: tool, feature, session date and file. Mark it as an index, not history.
- Redaction is limited to credentials, personal information and local paths. A script finds the demo passwords, JWT secret, database connection strings and the account emails, replaces each with a `[REDACTED: kind]` marker, and reports the count per file. A second scan must return nothing. Redaction is the only edit made to any transcript.

### Documentation and screenshots (FR-004, FR-005, FR-006)

- Capture screenshots with Playwright against the running app and demo data at 1440 and 390 CSS pixels for the eight screens named in the spec. Save them under `docs/screenshots/` with descriptive names. Use demo accounts only and keep tokens out of the frame.
- Rewrite `readme.md` with: overview and features, stack, architecture, setup for API and web (database configuration, migrations, admin seeding, demo events), the spec-driven workflow with agent roles and the AI tool setup, test report and screenshots, deployment, and **My AI Usage**. Draft the AI usage section from the project history and the requester-approved reflection, and name every tool and phase.

### Commit attribution (FR-007)

- Leave the existing trailers as they are. Verify that every AI-assisted commit has one and list any that lack it in the notes. New commits continue to carry a valid trailer.

### Deployment (FR-009)

- **API migration runner (new behavior, strict TDD).** Add `api/src/migrate.ts` and an `npm run migrate` script. It applies `api/migrations/*.sql` in order, records each applied file in a `schema_migrations` table and is safe to run again. Integration test it against the test database: a fresh schema gets all three tables, a second run applies nothing, and a failed file leaves earlier files recorded.
- **Production start.** Add `npm start` (`tsx src/server.ts`) and move `tsx` to runtime dependencies so a production install can run it, or add a build step if the requester prefers compiled output. Keep `PORT` support, which exists.
- **CORS and environment.** `CLIENT_ORIGIN` must equal the Vercel origin. Add the provider variables to `api/.env.example` and `web/.env.example` as placeholders and document each.
- **Frontend.** Add `web/vercel.json` with an SPA rewrite so direct links and refreshes work. The build command is `npm run build`, the output is `dist` and the project root is `web`. `VITE_API_BASE_URL` points at the Railway API.
- **Manual setup, owned by the requester.** Create the Railway project from the repository with root `api`, set `DATABASE_URL`, `JWT_SECRET`, `CLIENT_ORIGIN` and the start and migrate commands, then create the Vercel project with root `web` and `VITE_API_BASE_URL`. The author gives exact values and steps and does not hold credentials. The author runs `npm run migrate` and the demo admin and event scripts against the deployed database only after the requester confirms the setup and the database choice.
- **Verification.** Check the health endpoint, CORS from the Vercel origin, sign-in for both demo roles, direct link refresh, and one booking and cancellation. Add the live URLs to the README.

### Submission (FR-008)

- Confirm the working tree contains no unintended files and no secrets. Create the bundle with `git bundle create` in a scratch location, run `git bundle verify`, and report the path. Do not commit the bundle.

## FR mapping

| FR | Component or contract |
| --- | --- |
| FR-001 | `prompts/` raw copies, index, redaction script and scan |
| FR-002 | Coverage dependencies, scripts and config in `api` and `web` |
| FR-003 | `docs/test-report.md` |
| FR-004 | `readme.md` |
| FR-005 | `docs/screenshots/` and README links |
| FR-006 | README **My AI Usage** |
| FR-007 | Commit trailer audit in the notes |
| FR-008 | Clean tree check and verified bundle |
| FR-009 | `api/src/migrate.ts`, `npm start`, `web/vercel.json`, env examples, Railway and Vercel setup |

## Compatibility and risk

- The migration runner must not alter data in the existing development database. On first run against it, the runner records the three existing migrations only if the tables already exist, otherwise it applies them. This case is tested.
- The deployed API shares the development database, so demo data and local testing affect each other. Rotate the demo passwords after the transcripts are exported and before the live URL is shared.
- Redaction must not corrupt JSON lines. The script parses each line, edits string values and rewrites it, and a parse check runs on every file afterward.
- Rollback for deployment is to disable the provider services. No repository data is affected.
