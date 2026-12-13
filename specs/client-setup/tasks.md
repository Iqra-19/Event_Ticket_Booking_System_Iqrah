---
feature: client-setup
status: approved
owner: ~
approved-by: requester
approved-date: 2026-12-11
---

# Story 2 — Tasks

[Approved plan](plan.md) · [Approved spec](spec.md)

## Red–Green workflow

Work one approved T-ID at a time. For each WEB case, put the case ID in the test name and run the focused check from `web/` with Express stopped. Confirm the expected assertion failure, then commit the failing test as Red before editing production behavior. Make the smallest change that passes the same test, run the focused check and `npm test`, then commit Green. Run the suite again before committing any actual refactor separately. Record the observed outcomes and commit IDs in the story notes. For WEB-04, follow its coverage exception if the first run passes.

Push each completed WEB case to `origin` after its Green commit and any separate refactor commit, before starting the next case. If WEB-04 already passes, push its verified coverage commit at the same checkpoint.

Once the health request exists, stub `fetch` for every app render, including WEB-01. Restore `fetch` and environment stubs between tests and await asynchronous UI assertions with React Testing Library.

## Tasks

### T001 — Scaffold `web/`

**Depends on:** None

**Satisfies:** [FR-001](spec.md#fr-001--web-01-show-the-app-heading), [FR-002](spec.md#fr-002--web-02-show-a-successful-connection), [FR-003](spec.md#fr-003--web-03-show-an-unreachable-api), and [FR-004](spec.md#fr-004--web-04-show-an-http-failure) by providing the app shell and test tooling.

**Verify:** After dependency installation is authorized, run `npm run typecheck` and `npm run build` from `web/` and confirm both exit successfully. Run `npm run dev` and open the Vite URL. The React shell loads without the story heading, health text, or health request. Run `npm test` with a temporary test that renders a neutral element using React Testing Library and finds it in the jsdom document. Confirm it passes and Vitest exits. Remove the temporary test before committing. Inspect `git show --stat <scaffold-commit>` to confirm the scaffold and `web/package-lock.json` share the `chore: scaffold React app` commit.

- [x] Set up Vite, React, TypeScript, Tailwind CSS, Vitest, React Testing Library, and jsdom. Provide `dev`, `test`, `typecheck`, and `build` scripts.

**Evidence:** Typecheck and production build exited successfully. Vitest passed one temporary React Testing Library smoke test in jsdom and exited successfully. The temporary test was removed before committing. Vite served `http://localhost:5173/`. Headless Chrome rendered the empty React `main` element with no story heading, health status, or `/api/health` request.

### T002 — Configure the local API URL and browser origin

**Depends on:** T001

**Satisfies:** [FR-002](spec.md#fr-002--web-02-show-a-successful-connection).

**Verify:** Confirm `web/.env.example` contains `VITE_API_BASE_URL=http://localhost:3000`. Use that setting in local frontend configuration. Run `npm run dev` from `web/` and compare the displayed URL's origin with `CLIENT_ORIGIN` in local `api/.env`. Scheme, hostname, and port must match. Restart Express if it was running when the origin changed. From the repository root, run `git check-ignore api/.env` and confirm it reports the local file.

- [x] Track the frontend example and align the local origin. Keep database credentials in `api/.env`.

**Evidence:** `web/.env.example` and the ignored `web/.env.local` use `VITE_API_BASE_URL=http://localhost:3000`. Vite reported `http://localhost:5173/`, matching `CLIENT_ORIGIN=http://localhost:5173` in the ignored `api/.env`. Express was stopped, so no restart was needed. `git check-ignore` confirmed that both local env files are ignored, and `git ls-files` confirmed they are untracked. The frontend suite passed one test.

### T003 — WEB-01 Show the app heading

**Depends on:** T001

**Satisfies:** [FR-001](spec.md#fr-001--web-01-show-the-app-heading).

**Verify:** Run `npm test -- -t WEB-01`. Red fails because the app has no level-one heading named **Event Ticket Booking**. Green finds that heading after it is added to the `main` landmark, and `npm test` passes.

- [x] Record the Red and Green checks and commit IDs for the semantic heading.

**Evidence:** Red `85acad9` ran `npm test -- -t WEB-01` and exited 1 with one failed test. Testing Library could not find an accessible heading named `Event Ticket Booking` in the empty scaffold. Green `415b694` passed the focused test and full frontend suite (one test each), and `npm run typecheck` exited 0.

### T004 — WEB-02 Show a successful connection

**Depends on:** T002 and T003

**Satisfies:** [FR-002](spec.md#fr-002--web-02-show-a-successful-connection).

**Verify:** Stub a `VITE_API_BASE_URL` distinct from the local default and mock an HTTP 200 response containing `{ "status": "ok" }`. Run `npm test -- -t WEB-02`. Red fails because the app has yet to call the configured health URL or show the success message. Green verifies a GET to the full configured `/api/health` URL and displays **API connected**. Run `npm test` with Express stopped and confirm it passes.

- [x] Record the Red and Green checks and commit IDs for the health request and success message.

**Evidence:** Red `e4d476d` ran `npm test -- -t WEB-02` and exited 1 because the mocked `fetch` recorded zero calls. Green `2cf50f5` passed the focused check (one test) and the full frontend suite (two tests) with Express stopped. `npm run typecheck` exited 0. The success test verified the configured GET URL and **API connected** using a mocked HTTP 200 response.

### T005 — WEB-03 Show an unreachable API

**Depends on:** T004

**Satisfies:** [FR-003](spec.md#fr-003--web-03-show-an-unreachable-api).

**Verify:** Mock a rejected `fetch` promise in its own test and run `npm test -- -t WEB-03`. Red fails because **Unable to connect to the API** does not appear. Record any unhandled rejection reported during Red. Green handles the rejection and displays that message. Run `npm test` and confirm it passes without an unhandled rejection.

- [x] Record the Red and Green checks and commit IDs for network rejection.

**Evidence:** Red `a78aad9` ran `npm test -- -t WEB-03` and exited 1 because Testing Library could not find **Unable to connect to the API** after the mocked `fetch` rejected. Vitest reported no unhandled rejection. Green `4a88b51` passed the focused check (one test) and full frontend suite (three tests) with Express stopped. `npm run typecheck` exited 0.

### T006 — WEB-04 Show an HTTP failure

**Depends on:** T005

**Satisfies:** [FR-004](spec.md#fr-004--web-04-show-an-http-failure).

**Verify:** In a separate test, mock `fetch` resolving to HTTP 500 with `{ "status": "ok" }` and run `npm test -- -t WEB-04`. Red fails because the failure message is absent if the app treats the response body as success. Green checks the HTTP status and displays **Unable to connect to the API** despite the body. If the first run already passes, record the actual result in the story notes and commit the test as additional coverage. In either case, `npm test` passes.

- [x] Record the check results and either the Red and Green commits or the coverage commit for the already-passing test.

**Evidence:** The first run of `npm test -- -t WEB-04` exited 1. Testing Library could not find **Unable to connect to the API** after the mocked request resolved with HTTP 500 and a valid `{"status":"ok"}` body. Red was committed as `112dccd`. Green `e47c09a` passed the focused check (one test) and full frontend suite (four tests) with Express stopped. `npm run typecheck` exited 0.

### T007 — Verify both states in the browser

**Depends on:** T006

**Satisfies:** [FR-001](spec.md#fr-001--web-01-show-the-app-heading), [FR-002](spec.md#fr-002--web-02-show-a-successful-connection), and [FR-003](spec.md#fr-003--web-03-show-an-unreachable-api).

**Verify:** Run `npm run dev` from `api/` and `npm run dev` from `web/` in separate terminals. Open the Vite URL and confirm **Event Ticket Booking** and **API connected**. In the Network tab, confirm the GET to the configured `/api/health` URL returned HTTP 200 and `{ "status": "ok" }`. Stop Express, reload, and confirm the request fails and **Unable to connect to the API** appears.

- [x] Record the browser observations with Express running and stopped.

**Evidence:** Headless Chrome opened `http://localhost:5173/` and rendered **Event Ticket Booking** and **API connected** with Express running. Chrome DevTools Protocol Network events showed `GET http://localhost:3000/api/health` returning HTTP 200 with `{"status":"ok"}`. After Express stopped, Vite remained running and Chrome reloaded the page. Chrome reported `net::ERR_CONNECTION_REFUSED` for the same request, and the app displayed **Unable to connect to the API**.

### T008 — Close out and prepare the handover

**Depends on:** T007

**Satisfies:** [FR-001](spec.md#fr-001--web-01-show-the-app-heading), [FR-002](spec.md#fr-002--web-02-show-a-successful-connection), [FR-003](spec.md#fr-003--web-03-show-an-unreachable-api), and [FR-004](spec.md#fr-004--web-04-show-an-http-failure).

**Verify:** With Express stopped, run `npm test`, `npm run typecheck`, and `npm run build` from `web/`. Expect case coverage for WEB-01 through WEB-04 and all three commands to exit successfully. Confirm the README lists the startup commands and configuration override, the story docs link the actual checks and commits, and AI sessions are saved under `prompts/`. Cross-check AI-assisted commits for an assistance description and the assessment-required co-author trailer. In the handover, show both live browser states, one actual Red and Green pair, and identify which checks use mocked responses and which reach Express.

- [x] Record final verification and review the evidence against the spec and frontend standards.

### Final verification

Ran the following from `web/` with Express stopped.

| Command | Result |
| --- | --- |
| `npm test` | 4 tests passed in 1 file. |
| `npm run typecheck` | Exit 0. |
| `npm run build` | Exit 0. Vite produced the frontend in `web/dist/`. |

| Requirement | Acceptance evidence | Verdict |
| --- | --- | --- |
| WEB-01 / FR-001 | T003 finds **Event Ticket Booking** as a level-one heading. T007 confirmed the heading in the live app. | PASS |
| WEB-02 / FR-002 | T004 asserts a GET to the stubbed base URL plus `/api/health` and verifies **API connected** after a mocked 200 response. T007 recorded the live GET, HTTP 200 body, and success text. | PASS |
| WEB-03 / FR-003 | T005 verifies the failure message after a rejected fetch. T007 recorded the same message after Express stopped and Chrome reported `net::ERR_CONNECTION_REFUSED`. | PASS |
| WEB-04 / FR-004 | T006 verifies the failure message after fetch resolves with HTTP 500 and a valid success-shaped JSON body. | PASS |

The frontend review checked the story's documented stack, semantic heading inside `main`, accessible network error alert, and distinct mocked success, network rejection, and HTTP error cases. No findings against those requirements.

### Handover

Use the [local startup instructions](../../README.md#run-locally) from `485aac7` to show the browser states with Express running and stopped. Point to WEB-04's Red `112dccd` and Green `e47c09a` to show the test failure and the response status fix. The frontend tests stub fetch. T007 made real browser requests to Express. The [Codex session record](../../docs/session-notes/client-setup.md) summarizes the milestone prompts and outputs. The Story 2 commits through browser verification were checked for the Codex co-author trailer.

## Dependency tree

```text
T001 → T002 ┐
     → T003 ┴→ T004 → T005 → T006 → T007 → T008
```

## Definition of done

- [x] Each task has verified evidence, including actual Red and Green results for the four WEB cases.
- [x] The spec review demonstrates all four requirements.
- [x] Automated checks and both live browser states are recorded in the story docs.
- [x] The README, AI session record, and handover evidence are complete.
- [x] The tracker reflects all eight verified tasks and Story 2 closeout.
