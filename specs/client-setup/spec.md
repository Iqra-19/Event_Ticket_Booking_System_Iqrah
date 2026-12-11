---
feature: client-setup
status: approved
owner: ~
created: 2026-12-11
approved-by: requester
approved-date: 2026-12-11
---

# Story 2 — Set up React and connect it to the Express API

## Context and scope

As a developer, I want to run the React app locally and see whether it can reach the Express API, so I can verify the frontend and backend work together before building customer screens.

This story depends on [Story 1 — Server Setup](../server-setup/spec.md) for the existing `GET /api/health` endpoint. The live browser check uses the Express server. Frontend tests mock `fetch` and run with Express stopped.

## Functional requirements

### FR-001 — WEB-01 Show the app heading

**Given** the React app is open

**When** the page renders

**Then** its main heading reads **Event Ticket Booking**.

### FR-002 — WEB-02 Show a successful connection

**Given** `VITE_API_BASE_URL` is configured and `GET /api/health` returns HTTP 200 with `{ "status": "ok" }`

**When** the page opens and the health request completes

**Then** the app has sent a GET request to `/api/health` using the configured base URL and displays **API connected**.

### FR-003 — WEB-03 Show an unreachable API

**Given** the API is stopped or the browser's health request rejects because of a network failure

**When** the page opens and the request rejects

**Then** the app displays **Unable to connect to the API**.

### FR-004 — WEB-04 Show an HTTP failure

**Given** the health request resolves with a non-success HTTP response, such as HTTP 500

**When** the request completes

**Then** the app displays **Unable to connect to the API**.

## Delivery constraints

- Set up `web/` with Vite, React, TypeScript, Tailwind CSS, and semantic HTML. Use browser `fetch` for the health request and Vitest, React Testing Library, and `jsdom` for frontend tests.
- Provide `dev`, `test`, `typecheck`, and `build` scripts. Commit the scaffold and lockfile together as `chore: scaffold React app` before adding the heading or API status behavior.
- Document `VITE_API_BASE_URL` in `web/.env.example` using the Story 1 local API URL `http://localhost:3000`. Match `CLIENT_ORIGIN` in local `api/.env` to the origin reported by Vite. Keep database credentials in `api/.env`.
- Approve the spec, plan, and tasks before coding. Give each WEB case its own task and expected result. Implement in WEB-01 through WEB-04 order, one approved task at a time.
- For each case, run the new test and confirm its expected assertion failure before committing Red. Make the smallest production change that passes, run the suite, and commit Green. Commit any actual refactor separately after confirming the suite still passes. If WEB-04 already passes, record its actual result as additional coverage in the story notes.
- Keep the network rejection and HTTP error as separate mocked tests. The WEB-02 test verifies the configured request URL and the success text.

## Closeout and handover

- Start Express and React in separate terminals. Confirm **API connected** in the browser and inspect `/api/health` in the Network tab. Stop Express, reload, and confirm **Unable to connect to the API**.
- Run `npm test`, `npm run typecheck`, and `npm run build` from `web/`. Add startup commands to the README and record test results, browser checks, and commit IDs in the story docs. Mark the feature `Done` once verification and review are complete.
- Save AI sessions in `prompts/` and include the assessment-required AI co-author trailer on AI-assisted commits.
- The developer handing over the story can demonstrate both browser states, point to one Red and Green commit pair, and explain which checks used mocked responses and which reached the live Express API.

## Out of scope

- Customer screens, registration and login, form interactions, and client-side navigation.
- Introducing `user-event`, Formik, Yup, or React Router in `web/`. Story 3 introduces these for registration and login.

## Open questions

None.
