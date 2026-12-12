# Story 3 — Notes

## 2026-12-11

- The requester approved the Story 3 spec and asked to begin technical planning. The [spec](spec.md#input-validation) records the name, email, and password rules chosen as planning defaults.
- The architect drafted the [technical plan](plan.md). The requester approved it and asked to begin task breakdown. The planner owns the task draft, and the developer checks the implementation prerequisites.
- Verification at this phase covered requirement mapping and document checks. The Red and Green evidence, API and web checks, and live browser verification are pending implementation.
- The requester approved the task list and authorized T001. The migration approval covers only the independently verified dedicated Neon test branch.
- T001 installed the approved API and web packages and prepared the users migration, isolated fixture pool, randomized test signing secret, and fixture cleanup. The current test URL matched the console-provided test endpoint. The migration committed on that test target after schema inspection. Both package suites, both typechecks, and the web build passed. See [T001 verification](tasks.md#t001--prepare-isolated-test-infrastructure).
- T002 completed the first Red and Green cycle. Red `5d96030` observed an actual `404` on the expected `201` assertion. Green `f908e40` returned `201`, persisted a normalized customer account, and exposed only the public profile. The focused test, eight-test API suite, and API typecheck passed. The registration test reused the already migrated Neon test branch and required no new environment variables. See [T002 verification](tasks.md#t002--register-a-customer).
- T006 wired the home link and registration form to `/register` and navigates to the `/login` placeholder after `201`. Red `7eeffba` and Green `4724b97` covered both the link and the mocked success flow. The full web suite, typecheck, and build passed. The tests needed no manual setup. Live browser verification remains part of closeout. See [T006 verification](tasks.md#t006--navigate-to-sign-in-after-react-registration).
- Default parallel API suite verification recovered at T009. Two default runs timed out at T005, and `npm.cmd test -- --no-file-parallelism` passed all 26 tests at that milestone. The default `npm.cmd test` run at T009 passed all 27 tests. See [T005 verification](tasks.md#t005--reject-a-client-supplied-registration-role) and [T009 verification](tasks.md#t009--issue-a-jwt-on-successful-api-sign-in).
- Local sign-in smoke check before T010. The requester confirmed `JWT_SECRET` setup and restarted Express. Local health returned `200`. Demo registration and the login preflight returned `500`. A read-only check on the development database confirmed that `users` was absent. The development migration requires separate authorization and verified target identity. This blocks the local demo check and did not block T010 on the Neon test branch.

## T028 closeout

- The requester identified the intended development branch by Neon Console endpoint and approved T028. Matched `DATABASE_URL` to that endpoint and `TEST_DATABASE_URL` to the separately verified Neon test endpoint. Applied `001_create_users.sql` to development in a transaction. Before committing, confirmed the generated UUID primary key, six required columns, email uniqueness, customer/admin role constraint, and generated creation timestamp. API integration tests continued to use the test branch.
- From `api/`, `npm.cmd test` passed 56 tests in 8 files with default file parallelism, and `npm.cmd run typecheck` passed. From `web/`, `npm.cmd test` passed 31 tests in 3 files, and `npm.cmd run typecheck` and `npm.cmd run build` passed. Connected Supertest verified `401 UNAUTHENTICATED` and `403 FORBIDDEN` for the signed-in customer on the admin fixture.
- The isolated smoke check started the Express entry point with `node --import tsx src/server.ts` and Vite with `node node_modules/vite/bin/vite.js --host localhost --port 5174 --strictPort`. Express used port 3010 and the confirmed development configuration. Headless Chrome drove the real UI and inspected HTTP status and the presence of Bearer authorization through the DevTools Network protocol. The first attempt timed out during browser navigation. The retry with a longer navigation deadline and Chrome proxy bypass completed.
- The home page showed **API connected** after `GET /api/health` returned `200`. One synthetic customer registered with `201` and reached sign-in. Login returned `200`, the dashboard displayed the current profile, and `GET /api/auth/me` returned `200` with a Bearer header. Reload redirected to sign-in without another profile request. Signing in again worked. Sign-out and a direct dashboard visit both redirected to sign-in without reusing the token. The synthetic account remains on the development branch. No credentials or token values were recorded in the smoke results.
- Preserved the [main JSONL session snapshot](../../prompts/auth/session-main.jsonl) and five linked agent snapshots in `prompts/auth/`. The snapshots retain JSONL record order and redact credentials, private runtime records, and account metadata. The main snapshot was captured during T028 after the browser verification.
- With 28 tasks verified, the feature is **In Review** pending designated reviewer sign-off. The task records link the Red, Green, and added-coverage commits. The evidence below is submitted for review.

| Requirement | Tasks | Verified evidence |
| --- | --- | --- |
| FR-001 | T002, T028 | Registration `201`, persisted customer with a matching bcrypt hash, exact public response, and live browser registration. |
| FR-002 | T003 | Invalid registration returned `400` with field messages and no inserted account. |
| FR-003 | T004 | Sequential conflict preserved the original row. Concurrent requests yielded one account and one `409`. |
| FR-004 | T005 | A supplied role returned `400` and created no account. |
| FR-005 | T009, T028 | Valid login returned `200` with an independently verified expiring JWT and public profile. Live login also returned `200`. |
| FR-006 | T010, T011 | Unknown email and wrong password returned the same `401` body and no token. Invalid input was rejected before lookup or comparison. |
| FR-007 | T012, T028 | A verified token returned the current stored profile and role. Live profile request returned `200`. |
| FR-008 | T017 | An authenticated customer received `403` and never reached the admin fixture handler. |
| FR-009 | T006, T028 | React navigated to sign-in after a successful registration in mocked and live checks. |
| FR-010 | T021, T028 | React opened the dashboard after login in mocked and live checks. |
| FR-011 | T020, T028 | A signed-out dashboard visit redirected to sign-in in mocked and live checks. |
| FR-012 | T013, T017 | Missing authentication returned `401` without reaching the profile lookup or admin handler. |
| FR-013 | T014 | Malformed authorization header, malformed token, and disallowed algorithm returned `401`. |
| FR-014 | T015 | A correctly signed expired JWT returned `401`. |
| FR-015 | T016 | A JWT signed with a different secret returned `401`. |
| FR-016 | T018, T019 | A stored admin reached the fixture. Demotion took effect on the same JWT. The explicit seed preserved existing accounts. |
| FR-017 | T007 | Invalid registration input showed field messages and sent no request. Valid boundaries still submitted. |
| FR-018 | T008 | Registration API rejection displayed an error and kept the form open. |
| FR-019 | T011, T022 | API and React checks confirmed invalid sign-in input produced field feedback. The form sent no request. |
| FR-020 | T023 | Rejected login showed an error and left the session signed out. |
| FR-021 | T025, T028 | Sign-out cleared the session, redirected to sign-in, and prevented reuse of the old token. |
| FR-022 | T026 | A current protected `401` cleared the session. A delayed `401` preserved a newer session. |
| FR-023 | T027, T028 | App remount and real browser reload each required sign-in without reusing the old token. |
| FR-024 | T024, T028 | The mocked and live profile requests carried Bearer authorization. |

## Session refresh follow-up

The requester approved the [FR-023 amendment](spec.md#fr-023--keep-the-session-on-refresh), [plan amendment](plan.md#session-refresh-amendment), and [T029](tasks.md#t029--restore-the-signed-in-session-on-refresh) on 2026-12-12. T029 supersedes the previous reload checks in T027 and T028.

- Red `984ea03`: Both reload checks redirected to sign-in. Sign-out and current-401 checks passed before the production change.
- Green `3e06c1b`: All 58 web tests, typecheck, and build passed. A later headless Chrome run with a local mocked API confirmed login, dashboard refresh, sign-out, and the signed-out redirect on a direct dashboard visit.
