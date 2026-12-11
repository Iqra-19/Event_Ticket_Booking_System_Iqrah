---
feature: client-setup
status: approved
owner: ~
created: 2026-12-11
approved-by: requester
approved-date: 2026-12-11
---

# Story 2 — Technical plan

[Approved spec](spec.md)

## Architecture and sequencing

Create a private npm package in `web/`. Vite serves and bundles the app with its React plugin. React and React DOM render the page, TypeScript checks the source and tests, and Tailwind CSS styles the semantic HTML. Vitest runs once per `npm test` invocation. React Testing Library renders the app in jsdom and queries the heading and status text as a user would.

| Requirement | Component, contract, or integration |
| --- | --- |
| FR-001 / WEB-01 | The root React `App` renders a `main` landmark with a level-one heading named **Event Ticket Booking**. |
| FR-002 / WEB-02 | `App` starts a health check when it mounts. Browser `fetch` sends a GET to the configured base URL plus `/api/health`. The app renders **API connected** after receiving a successful response with `status: "ok"`. |
| FR-003 / WEB-03 | A rejected health fetch updates the app to render **Unable to connect to the API**. |
| FR-004 / WEB-04 | A resolved response with a non-success HTTP status updates the app to render **Unable to connect to the API**. The status check takes precedence over the JSON body. |

1. Scaffold the npm package, Vite entry point, React shell, TypeScript, Tailwind wiring, and the jsdom test runner. Provide `dev`, `test`, `typecheck`, and `build` scripts. Commit the scaffold and lockfile together as `chore: scaffold React app`. The heading and health status first appear in their respective TDD cases.
2. Add `web/.env.example` and prepare the local API and frontend settings described below before WEB-02. WEB-01 can run after the scaffold because the heading requires no API configuration.
3. Implement WEB-01 through WEB-04 in order with one approved task per case. Add the focused test, run `npm test -- -t WEB-0N` from `web/` using the case ID in its test name, and confirm the expected assertion failure before committing Red. Add the smallest production change that passes, run `npm test`, and commit Green. Run the suite and commit separately for any actual refactor.
4. Perform the live browser checks and closeout after the case suite passes.

| Case | First run and expected result | Green evidence |
| --- | --- | --- |
| WEB-01 | The semantic role query cannot find a level-one heading named **Event Ticket Booking** in the scaffold. | The same role query finds the heading. |
| WEB-02 | With a mocked `200` response carrying `{ "status": "ok" }`, the rendered app fails the configured request and success assertions. | `fetch` receives the full health URL built from a test-specific `VITE_API_BASE_URL` distinct from the local default. The app shows **API connected**. |
| WEB-03 | With `fetch` rejecting, the separate network test cannot find **Unable to connect to the API**. | The rejection is handled and the failure text appears. |
| WEB-04 | With `fetch` resolving to `500` and a body containing `{ "status": "ok" }`, the test fails if the app still treats the body as a success and the failure message is absent. | The failure text appears despite the body. If the initial test already passes, commit the coverage and record the actual result in the story notes. |

Stub `fetch` for every app render once the health request exists, including the heading test. Restore environment and `fetch` stubs between tests. Await asynchronous status updates through React Testing Library. Use distinct HTTP response and network rejection mocks and run the frontend suite with Express stopped.

## Data, interfaces, and integration

- Document `VITE_API_BASE_URL=http://localhost:3000` in `web/.env.example`, using Story 1's API port. Use the same key in local frontend configuration and document how to override it for a different API port. Treat the value as public frontend configuration. Keep database credentials in the ignored `api/.env`.
- Use Story 1's existing `GET /api/health` route and its HTTP 200 JSON contract. For local verification, match `CLIENT_ORIGIN` in `api/.env` to the actual Vite URL, including scheme, hostname, and port. Restart Express after an origin change so its existing CORS middleware reads the updated value.
- Rollout is local and additive. The Express route, existing callers, and database schema retain their contracts. To recover from a local configuration issue, restore the previous `CLIENT_ORIGIN` value and restart Express. There are no schema migrations or deployment steps for this story.

## Constitution Check

- [x] Dependency purposes are documented in the architecture section.
- [x] The frontend reuses the existing public HTTP interface with its current response contract.
- [x] Every FR maps to the app shell or health integration and to an observable check.
- [x] Health is an existing public endpoint. The frontend sends a GET without credentials and introduces no authentication or authorization changes.
- [x] The health check handles a status literal and introduces no personal data collection or retention.

## Architecture decision records

### ADR-1 — Direct browser health request

**Problem** — Verify local frontend-to-Express connectivity using the configured API URL.

**Options considered** — Call Express directly from the browser or forward same-origin requests through a Vite development proxy.

**Chosen** — Use browser `fetch` with `VITE_API_BASE_URL` and the existing Express `CLIENT_ORIGIN` configuration.

**Reasoning** — A direct request exercises the browser's actual origin, the configured API address, and Express CORS in the smoke check.

### ADR-2 — Mocked behavior tests and a live browser smoke check

**Problem** — Verify each frontend state consistently and also verify that the local servers connect.

**Options considered** — Depend on Express during the frontend test suite or stub browser `fetch` and exercise the running services in a separate browser check.

**Chosen** — Use a `fetch` stub for the frontend cases and run a live browser smoke check with Express and Vite.

**Reasoning** — The tests can reproduce a rejection and HTTP 500 independently. The browser check verifies live configuration and CORS.

## Risks and verification

| Risk | Impact | Mitigation or check |
| --- | --- | --- |
| The Vite URL differs from `CLIENT_ORIGIN` | The browser reports a failed health check while Express is running. | Compare the browser's origin to `CLIENT_ORIGIN`, update the local setting, and restart Express. Confirm the request succeeds in the Network tab. |
| The same failure message can hide differences in how the request finishes | The suite may miss a broken network or HTTP handling path. | Use a rejected promise for WEB-03 and a resolved `500` with a success-shaped body for WEB-04. |
| The local default URL masks a hard-coded endpoint | WEB-02 could pass without reading the Vite configuration. | Stub a distinct base URL and verify the full request target. |

1. With Express stopped, run `npm test`, `npm run typecheck`, and `npm run build` in `web/`. All three commands must succeed. The test run must cover WEB-01 through WEB-04.
2. Start `npm run dev` from `api/` and `npm run dev` from `web/` in separate terminals. Open the Vite URL. Confirm the heading and **API connected**, then inspect the GET to `/api/health` in the browser Network tab for the configured URL, HTTP 200, and `{ "status": "ok" }`.
3. Stop Express, reload the Vite page, and confirm **Unable to connect to the API** appears after the request fails.
4. Document startup commands in the README. Record actual automated and browser results, Red and Green commit IDs, and any WEB-04 coverage exception in the story docs. Save AI sessions under `prompts/` and include the required AI co-author trailer on AI-assisted commits. Use the results to review the spec and demonstrate both live states, one Red and Green pair, and the mocked versus live checks before marking the story `Done`.
