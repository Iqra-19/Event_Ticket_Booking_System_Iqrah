# Evently: Event Ticket Booking System

Evently is a full-stack event ticket booking application. Customers browse upcoming events, filter them, book a number of tickets and manage their bookings. Admins create, edit and delete events and add seats. It was built test-first (TDD) and specification-first (SDD) with AI assistance, and the process is documented in this repository.

- **Live application:** https://event-ticket-booking-system-iqrah.vercel.app/ (frontend on Vercel). The API runs on Railway at https://eventticketbookingsystemiqrah-production.up.railway.app/ (health check: `/api/health`). See [Deployment](#deployment).
- **Architecture:** [docs/architecture.md](docs/architecture.md)
- **Test report:** [docs/test-report.md](docs/test-report.md) (API 138 tests, web 144 tests, all passing).
- **AI history:** [prompts/](prompts/README.md) and the [My AI Usage](#my-ai-usage) section.

## Contents

- [Features](#features)
- [Screenshots](#screenshots)
- [Tech stack](#tech-stack)
- [Architecture](docs/architecture.md)
- [Repository layout](#repository-layout)
- [Run locally](#run-locally)
- [API reference](#api-reference)
- [Business rules](#business-rules)
- [Tests and coverage](#tests-and-coverage)
- [Spec-driven development](#spec-driven-development)
- [Deployment](#deployment)
- [My AI Usage](#my-ai-usage)

## Features

**Customers**

- A public landing page at `/` that explains the product, shows the API connection status, and links to registration and sign-in.
- Register and sign in. Sessions use a signed token that lasts one hour.
- A dashboard with booking counts and the next three upcoming events.
- Browse upcoming events, soonest first, and filter by name, venue, category, date range and price range.
- A **Book** button on every event with a quantity stepper, an exact estimated total in INR, and the API's confirmed total after booking. It is disabled when the event is sold out or has started.
- **My Bookings** lists every booking with its stored total and status. **Cancel** asks for confirmation naming the event and ticket count, and is offered only for confirmed bookings of events that have not started.

**Admins**

- Everything above, plus **Manage events** with a table of upcoming events and a form beside it for creating and editing.
- Create an event with a unique event code, edit its details, add seats, and delete it when it has no booking history.
- Admin controls appear only after the server has confirmed the account's role.

**Design**

- A responsive purple and lavender interface checked at 320, 768 and 1440 CSS pixels, with visible keyboard focus, labelled controls and text status labels (colour is never the only signal).

## Screenshots

Desktop (1440 px) on the left and mobile (390 px) on the right.

| Screen | Desktop | Mobile |
| --- | --- | --- |
| Landing page | <img src="docs/screenshots/00-landing-desktop.png" width="420" alt="Landing page on desktop"> | <img src="docs/screenshots/00-landing-mobile.png" width="150" alt="Landing page on mobile"> |
| Sign in | <img src="docs/screenshots/01-sign-in-desktop.png" width="420" alt="Sign-in screen on desktop"> | <img src="docs/screenshots/01-sign-in-mobile.png" width="150" alt="Sign-in screen on mobile"> |
| Customer dashboard | <img src="docs/screenshots/02-customer-dashboard-desktop.png" width="420" alt="Customer dashboard on desktop"> | <img src="docs/screenshots/02-customer-dashboard-mobile.png" width="150" alt="Customer dashboard on mobile"> |
| Discover events | <img src="docs/screenshots/03-discover-events-desktop.png" width="420" alt="Event discovery on desktop"> | <img src="docs/screenshots/03-discover-events-mobile.png" width="150" alt="Event discovery on mobile"> |
| Book tickets | <img src="docs/screenshots/04-book-tickets-desktop.png" width="420" alt="Booking panel with recent bookings on desktop"> | <img src="docs/screenshots/04-book-tickets-mobile.png" width="150" alt="Booking panel on mobile"> |
| My Bookings | <img src="docs/screenshots/05-my-bookings-desktop.png" width="420" alt="My Bookings on desktop"> | <img src="docs/screenshots/05-my-bookings-mobile.png" width="150" alt="My Bookings on mobile"> |
| Admin dashboard | <img src="docs/screenshots/06-admin-dashboard-desktop.png" width="420" alt="Admin dashboard on desktop"> | <img src="docs/screenshots/06-admin-dashboard-mobile.png" width="150" alt="Admin dashboard on mobile"> |
| Manage events | <img src="docs/screenshots/07-manage-events-desktop.png" width="420" alt="Event management table on desktop"> | <img src="docs/screenshots/07-manage-events-mobile.png" width="150" alt="Event management cards on mobile"> |
| Add event | <img src="docs/screenshots/08-add-event-desktop.png" width="420" alt="Add event form beside the table on desktop"> | <img src="docs/screenshots/08-add-event-mobile.png" width="150" alt="Add event form on mobile"> |

## Tech stack

| Area | Technology |
| --- | --- |
| API | Node.js, TypeScript, Express 5, `pg`, Yup validation, `bcryptjs` password hashing, JSON Web Tokens |
| Database | PostgreSQL (hosted on Neon). Money is stored as integer paise, never as floating point. |
| Frontend | React 19, React Router, Formik with Yup, Tailwind CSS 4, Vite, HTML5 and CSS3 |
| Tests | Vitest, Supertest and Testing Library, with `@vitest/coverage-v8` for coverage |
| Deployment | Vercel (frontend) and Railway (API). See [docs/deployment.md](docs/deployment.md). |

## Repository layout

A longer explanation of how the pieces fit together is in [docs/architecture.md](docs/architecture.md).

```text
api/            Express API
  src/            app, auth, events and bookings routers, database access, migration runner
  migrations/     SQL schema files, applied by `npm run migrate`
  scripts/        demo event generator
  test/           integration and unit tests
web/            React application
  src/pages/      route screens
  src/components/ reusable UI
  src/layouts/    sign-in and signed-in frames
  src/hooks/      data and behaviour hooks
  src/context/    account profile and permissions
  src/lib/        pure helpers and shared class strings
  test/           screen tests
specs/          one folder per feature: spec, plan, tasks and verification notes
docs/           workflow, test report, deployment guide, screenshots, session notes
prompts/        exported AI chat history
```

## Run locally

You need Node.js 22.12 or later, npm, and a PostgreSQL database. The API integration tests use a second, separate database.

### 1. API

```sh
cd api
npm ci
cp .env.example .env
```

Edit `api/.env`. The values are described in the example file.

| Variable | Purpose |
| --- | --- |
| `DATABASE_URL` | PostgreSQL connection string for the application |
| `TEST_DATABASE_URL` | A different database used only by the test suite. Tests never use `DATABASE_URL`. |
| `JWT_SECRET` | Signing secret. Generate one with `node -p "require('node:crypto').randomBytes(32).toString('hex')"` |
| `CLIENT_ORIGIN` | The frontend origin allowed to call the API, `http://localhost:5173` locally |
| `PORT` | Defaults to 3000 |
| `DEMO_ADMIN_NAME`, `DEMO_ADMIN_EMAIL`, `DEMO_ADMIN_PASSWORD` | Used only by the admin seed script. The password needs at least 15 characters. |

Create the tables, then create an admin account:

```sh
npm run migrate          # applies api/migrations once each; safe to repeat
npm run seed:demo-admin  # creates the admin from the DEMO_ADMIN_* values
npm run dev              # starts the API on http://localhost:3000 with reload
```

Customers register themselves in the app. Public registration always creates customers, and only the seed script creates an admin.

Optionally fill the catalogue with 12 varied demo events, using the admin account:

```sh
ADMIN_EMAIL=<admin email> ADMIN_PASSWORD=<admin password> node scripts/generate-events.mjs
```

The script is safe to run again. Events whose codes already exist are skipped.

### 2. Frontend

```sh
cd web
npm ci
cp .env.example .env.local
npm run dev              # http://localhost:5173
```

`web/.env.local` needs `VITE_API_BASE_URL=http://localhost:3000`, or whatever address the API uses. If Vite picks a different port, set `CLIENT_ORIGIN` in `api/.env` to match and restart the API. The home page shows **API connected** when the API responds to `GET /api/health`.

### 3. Run the checks

```sh
cd api && npm test && npm run typecheck
cd web && npm test && npm run typecheck && npm run build
```

The frontend tests mock the API and run without a database. The API tests need `TEST_DATABASE_URL` to point at a PostgreSQL database that has had `npm run migrate` applied.

## API reference

All endpoints are under `/api`. Errors use one envelope: `{ "error": { "code": "...", "message": "..." } }`, with a `fields` object for validation errors.

| Method and path | Access | Purpose |
| --- | --- | --- |
| `GET /health` | Public | Health check, `{ "status": "ok" }` |
| `POST /auth/register` | Public | Create a customer account |
| `POST /auth/login` | Public | Returns `{ token, user }` |
| `GET /auth/me` | Signed in | The current account, read fresh from the database |
| `GET /events` | Signed in | Upcoming events, soonest first |
| `GET /events/search` | Signed in | Filter by `name`, `venue`, `category`, `startsFrom`, `startsTo`, `minPrice`, `maxPrice` |
| `POST /events` | Admin | Create an event |
| `PUT /events/:id` | Admin | Update an event's details |
| `DELETE /events/:id` | Admin | Delete an event that has no booking history |
| `POST /events/:id/add-seats` | Admin | Add seats, `{ "seats": 50 }` |
| `POST /events/:id/book` | Signed in | Book tickets, `{ "tickets": 2 }` |
| `GET /bookings/me` | Signed in | The signed-in user's bookings, newest first |
| `POST /bookings/:id/cancel` | Signed in | Cancel the user's own booking |

Protected routes take `Authorization: Bearer <token>`.

## Business rules

- **Unique event code.** Creating or updating an event with a code that exists returns `409 EVENT_CODE_EXISTS`.
- **Ticket count.** A whole number of at least 1 that does not exceed the available seats. Invalid requests are rejected and seats do not change.
- **No past events.** An event that has started cannot be booked, and new events must start in the future.
- **Booking record.** Each booking stores the user, event, ticket count, the unit and total price at the time of booking, the booking time and a status of `confirmed` or `cancelled`.
- **Cancellation.** Only the booking's owner can cancel it, only before the event starts, and only once. Cancelling returns the tickets to the event's seats.
- **Concurrency.** Booking, cancelling, adding seats and deleting lock the event row, so concurrent requests cannot oversell seats, restore them twice or delete an event that has just been booked.
- **Deletion protection.** An event with any booking, confirmed or cancelled, cannot be deleted (`409 EVENT_HAS_BOOKINGS`).
- **Roles.** The role is read from the database on every request. It is never trusted from the token.

## Tests and coverage

| Suite | Tests | Statements | Branches |
| --- | --- | --- | --- |
| API (`api/`) | 138 passing in 25 files | 89.9% | 90.8% |
| Web (`web/`) | 144 passing in 9 files | 98.54% | 92.98% |

Run `npm run test:coverage` in either package. The [test report](docs/test-report.md) lists every test file, the full coverage tables, the live verification that was done by hand, and the known gaps.

The git history follows Red-Green-Refactor: a failing `test` commit comes before the `feat`, `fix` or `refactor` commit that makes it pass (119 `test` commits and 105 `feat`, `fix` and `refactor` commits among 338).

## Spec-driven development

Every feature moves through gates, and nothing is implemented without an approved task.

1. **Spec**: the problem, who is affected, and numbered requirements (`FR-001`…) with Given/When/Then acceptance criteria.
2. **Plan**: how each requirement is met, in which component, and how it stays compatible with existing behaviour.
3. **Tasks**: small `T001`-style tasks, each with the requirements it satisfies, its dependencies and a concrete check.
4. **Implement**: one approved task at a time, test first, with Red and Green committed separately.
5. **Review and closeout**: a spec review maps every requirement to evidence, and a frontend review checks accessibility and style.

Each feature lives in [specs/](specs/) with its `spec.md`, `plan.md`, `tasks.md` and a `notes.md` of verification evidence and rulings. The [feature tracker](specs/FEATURES.md) shows where each one stands. The process is described in [docs/ai-engineering-workflow.md](docs/ai-engineering-workflow.md), and [AGENTS.md](AGENTS.md) defines the roles the AI assistants play.

| Feature | Status |
| --- | --- |
| [server-setup](specs/server-setup/spec.md) | Done |
| [client-setup](specs/client-setup/spec.md) | Done |
| [auth](specs/auth/spec.md) | In review |
| [events](specs/events/spec.md) | In review |
| [bookings](specs/bookings/spec.md) | Done |
| [evently-ui-redesign](specs/evently-ui-redesign/spec.md) | In review |
| [tailwind-and-code-docs](specs/tailwind-and-code-docs/spec.md) | In review |
| [landing-page](specs/landing-page/spec.md) | In progress |
| [submission-deliverables](specs/submission-deliverables/spec.md) | In progress |

## Deployment

The frontend deploys to Vercel and the API to Railway, against a hosted PostgreSQL database. [docs/deployment.md](docs/deployment.md) has the exact settings, the order of operations, verification steps and how to roll back. `web/vercel.json` and `api/railway.json` hold the repeatable settings, and secrets live only in the providers' settings.

## My AI Usage

### Tools

| Tool | Where it was used |
| --- | --- |
| **OpenAI Codex** (VS Code extension) | The first five stories (server setup, client setup, auth, events, bookings) and the first part of the Evently redesign. It co-authored 259 commits, plus 17 more of the redesign commits that were committed without the trailer (see below). |
| **Claude Code** (CLI in VS Code) | The rest of the redesign, the Tailwind migration, code documentation, coverage, the migration runner, the test report, deployment configuration, screenshots and this README. It co-authored more than 60 commits. |
| Codex skills and the project's own agent roles | A product manager, architect, planner, developer and reviewers, defined in [AGENTS.md](AGENTS.md), took a feature from brief to reviewed code. The Impeccable design skill shaped the redesign from a reference image. |
| Claude Code subagents | Independent read-only reviewers: a spec reviewer and a frontend standards reviewer, run at the end of each feature. |
| Playwright (browser automation) | Checked every screen in a real browser at three widths, compared screenshots pixel by pixel after each styling change, and walked the keyboard flows. |
| Context7 | Looked up current Vercel and Railway documentation before the deployment settings were written. |

### How I used them

| Phase | What the AI did | What I did |
| --- | --- | --- |
| Specs, plans and tasks | Drafted each from my brief, with numbered requirements and acceptance criteria | Read and approved every gate, answered open questions and set scope. Nothing was built from an unapproved spec. |
| Tests | Wrote the failing test for each task first, and I required the Red run to fail for the expected reason before any code | Reviewed what was covered and where coverage was thin |
| Implementation | Wrote the minimum code to pass, then refactored with the tests green | Chose between options when the spec was silent, for example keeping the existing design when a review suggested changing it |
| Reviews | Separate reviewer agents checked the work against the spec and the frontend standards | Decided which findings to fix now and which to defer, and every deferral is recorded in the notes |
| Debugging and verification | Reproduced problems in the browser and against the real database, and compared screenshots with a pixel diff | Supplied accounts and credentials by environment variable, and confirmed the data it was allowed to touch |
| Documentation | Wrote the comments, test report, deployment guide and README from the code and the history | Read them for accuracy |

### What went wrong and how it was caught

Two things came up repeatedly, and both were reasons to keep the evidence-first rules in the workflow.

- **Confident but wrong.** The AI wrote comments and guide text that sounded right and were not: a claim that form length limits matched database columns (they are unconstrained `text`), and a claim that a foreign origin would receive no CORS header (the middleware always answers with the configured origin). A reviewer and a real run caught these.
- **Plausible code with a hidden cost.** The first migration runner used a session-level `SET search_path`. Tests passed, but running it against the hosted database showed the setting leaking into other connections through the connection pooler. A regression test now fails if that ever returns, and the fix uses a transaction-scoped setting.
- **Visual regressions.** Moving the styling to Tailwind introduced layout shifts of a pixel or two and a lost hover state. A pixel diff against a baseline after every task found each of them.

### Reflection

Using AI changed what the slow parts of the work were. Producing code stopped being the bottleneck. Deciding what to build, and proving that it worked, became the work. The spec and task gates kept that honest: each change had a requirement behind it and a check I could run, so I could judge a result by evidence and not by how convincing it sounded.

I found the AI most useful as a fast, tireless implementer inside tight constraints, and as a second reviewer that did not share the author's blind spots. I found it least reliable when it explained its own work, because explanations were written to sound complete. The habit that paid off was to make every claim verifiable: run the real command, diff the real screenshot, read the real database state.

It also needed boundaries. I kept decisions about scope, approvals, deferrals and what data it could touch, and I asked for secrets to be passed only through the environment and redacted from the history. The full record is in [prompts/](prompts/README.md): every session that could be exported, with only credentials and personal details replaced by visible `[REDACTED]` markers.

### Chat history and commit attribution

- [prompts/](prompts/README.md) holds the exported chat history, indexed by tool and feature.
- Commits made with AI help carry a `Co-authored-by` trailer naming the tool: `Co-authored-by: Codex <AI@users.noreply.github.com>` or `Co-authored-by: Claude Sonnet 5.5 <noreply@anthropic.com>`.
- **Eighteen of the 338 commits have no trailer, and they are not all hand-written.** The first commit, `b680a05` ("Initial project setup"), was made by hand. The other 17 are the Evently redesign commits `512a529` through `6243fb7` (December 13, 12:01 to 12:45): the spec, plan and tasks, and the test-first commits for tasks T001 to T008. Codex made them in the redesign session recorded in [prompts/codex/evently-redesign/](prompts/codex/evently-redesign/), and the trailer was omitted by mistake. They are left as committed, because rewriting published history would change every commit identifier that the specs and notes refer to.
