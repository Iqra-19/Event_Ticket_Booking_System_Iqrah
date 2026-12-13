---
feature: submission-deliverables
status: approved
created: 2026-12-13
approved-by: requester
approved-date: 2026-12-13
---

# Assessment submission deliverables tasks

Follow the [approved spec](spec.md) and [approved plan](plan.md). Implement one approved T-ID at a time. Only T002 adds application behavior and follows strict TDD. Other tasks add tooling, documents or exported files and are verified by the checks listed. Manual setup steps owned by the requester are marked as such.

## Measurement and history

### T001 — Add coverage tooling

**Depends on** — None.

**Satisfies** — [FR-002](spec.md#functional-requirements).

Install `@vitest/coverage-v8` in `api` and `web` (requester approved). Add a `test:coverage` script and `v8` coverage configuration with `text` and `html` reporters. Ignore `coverage/` in each package.

**Verify** — Run `npm run test:coverage` in each package. Expect the existing suites to pass (API 127, web 129 or more) and a coverage table with lines, branches and functions. Confirm `git status` shows no coverage output as untracked.

- [x] Coverage tooling verified. [T001 evidence](notes.md#t001--coverage-tooling)

### T002 — Add the migration runner and production start

**Depends on** — None.

**Satisfies** — [FR-009](spec.md#functional-requirements).

Write the integration tests first against the test database: a fresh schema receives all migrations in order, a second run applies nothing, a file that fails leaves earlier files recorded, and a database that already has the three tables from earlier manual setup is recorded without reapplying them. Commit Red. Add `api/src/migrate.ts` and `npm run migrate`, plus `npm start` and `tsx` as a runtime dependency. Commit Green. Add placeholders and explanations to `api/.env.example`.

**Verify** — From `api/`, run the new tests for Red then Green, then `npm test` and `npm run typecheck`. Run `npm run migrate` against the test database twice and expect the second run to apply nothing. Confirm the development database is untouched until T005.

- [x] Migration runner and start script verified. [T002 evidence](notes.md#t002--migration-runner-and-production-start)

### T003 — Export the AI history unedited

**Depends on** — None.

**Satisfies** — [FR-001](spec.md#functional-requirements).

Copy the Claude Code transcript and subagent files and the Codex rollouts byte-for-byte into `prompts/<feature>/`. Move `prompts/client-setup.md` to `docs/session-notes/`. Add `prompts/README.md` indexing tool, feature, date and file. Redact demo credentials, JWT secret, connection strings, account emails and local paths with `[REDACTED: kind]` markers using a script that edits string values and keeps each JSON line valid. The requester rotates the demo passwords.

**Verify** — A parse check passes on every `.jsonl` file. A scan for the known secrets, connection string patterns and account emails returns nothing. Compare file sizes and line counts before and after redaction and expect equal line counts. Confirm every index entry resolves and that sessions from every tool and feature are present.

- [ ] History exported and scanned. Partly done: the sessions available on this machine are exported ([T003 progress](notes.md#t003--ai-history-export-in-progress)). The earlier Codex sessions come from another account and are added when exported.

### T004 — Generate the test report

**Depends on** — T001.

**Satisfies** — [FR-003](spec.md#functional-requirements).

Run both suites with coverage and write `docs/test-report.md` from the real output, including commands, date, Node version, test and file counts, results, coverage tables and known gaps.

**Verify** — Every number in the report matches a fresh run of the same commands. The report states how to regenerate it.

- [x] Test report verified. [T004 evidence](notes.md#t004--test-report)

## Deployment

### T005 — Add the frontend deployment configuration and deployment guide

**Depends on** — None.

**Satisfies** — [FR-009](spec.md#functional-requirements).

Add `web/vercel.json` with an SPA rewrite and update `web/.env.example`. Write `docs/deployment.md` with the exact Railway and Vercel settings, environment variable names, order of operations, how to run the migration and seed scripts, rotation reminder and rollback. Keep real values out of tracked files.

**Verify** — `npm run build` passes in `web/`. A local `vercel.json` check shows the rewrite excludes asset paths. The guide can be followed from a clean checkout without secrets in the repository.

- [x] Deployment configuration and guide verified. [T005 evidence](notes.md#t005--deployment-configuration-and-guide)

### T006 — Deploy and verify (requester setup required)

**Depends on** — T002, T005.

**Satisfies** — [FR-009](spec.md#functional-requirements).

The requester creates the Railway API service (root `api`) and the Vercel project (root `web`) and sets the variables listed in `docs/deployment.md`, then confirms without sharing credentials. After confirmation, the author runs `npm run migrate`, the demo admin seed and the demo event script against the deployed database and checks the deployment. The requester rotates the demo passwords afterward.

**Verify** — The Railway health endpoint reports ok. The Vercel app loads and a direct link and a refresh stay on the page. CORS allows only the Vercel origin. Demo admin and customer sign in, one booking and cancellation complete, and the live URLs are recorded in the notes.

- [ ] Live deployment verified. API on Railway is live and verified; the Vercel frontend and the CORS origin are still to do. [T006 progress](notes.md#t006--deployment-in-progress)

## Documentation and submission

### T007 — Capture screenshots

**Depends on** — T010 of `tailwind-and-code-docs` and T006.

**Satisfies** — [FR-005](spec.md#functional-requirements).

Capture the eight screens at 1440 and 390 CSS pixels from the final app using demo accounts only, and save them under `docs/screenshots/`.

**Verify** — All files exist with descriptive names, each opens and shows the intended screen, and none shows a token or credentials.

- [x] Screenshots verified. [T007 evidence](notes.md#t007--screenshots)

### T008 — Rewrite the README with My AI Usage

**Depends on** — T001, T004, T006, T007.

**Satisfies** — [FR-004, FR-006](spec.md#functional-requirements).

Rewrite `README.md` per the plan, including **My AI Usage** drafted from the project history, the requester-approved reflection, the live URLs, the test report and the screenshots.

**Verify** — Every README link and image resolves. A reviewer following the setup steps from a clean clone reaches a running app. The AI Usage section names each tool, how it was used and the reflection.

- [ ] README verified. Written and checked; the live URLs and the earlier prompt histories are added when T006 and T003 finish. [T008 progress](notes.md#t008--readme-in-progress)

### T009 — Audit attribution and prepare the submission

**Depends on** — T003, T008.

**Satisfies** — [FR-007, FR-008](spec.md#functional-requirements).

List commits without a co-author trailer and record them. Check the working tree for unintended files and secrets. Create the bundle in a scratch location and verify it.

**Verify** — `git bundle verify` reports the bundle is okay. The audit result and the bundle path are recorded in the notes, and no secrets appear in a repository-wide scan.

- [ ] Attribution audited and bundle verified.

## Approval

The requester approved proceeding with this feature after the Tailwind feature, in this conversation on 2026-12-13, and approved installing `@vitest/coverage-v8` in both packages.
