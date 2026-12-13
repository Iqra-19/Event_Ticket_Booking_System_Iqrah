# Architecture

Evently is a two-part app: a React single-page app (`web/`) that talks JSON over HTTP to a Node.js and Express API (`api/`), which stores everything in PostgreSQL hosted on Neon.

```
┌────────────────────────┐   HTTPS + JSON     ┌────────────────────────┐   SQL over TLS   ┌────────────────────────┐
│  Browser               │  Authorization:    │  API                   │  pg connection   │  Database              │
│  React 19 + Tailwind   │  Bearer <JWT>      │  Node.js + Express 5   │  pool            │  PostgreSQL            │
│  hosted on Vercel      │ ─────────────────▶ │  hosted on Railway     │ ───────────────▶ │  hosted on Neon        │
└────────────────────────┘                    └────────────────────────┘                  └────────────────────────┘
```

## Tech stack

| Layer | Technology | Role |
| --- | --- | --- |
| Frontend | React 19, React Router, Tailwind CSS 4, Vite, TypeScript | Single-page app: routing, forms, styling, build |
| Frontend hosting | Vercel | Serves the static build; rewrites all paths to `index.html` |
| API | Node.js, TypeScript, Express 5 | REST endpoints and business rules |
| API libraries | `pg`, Yup, `bcryptjs`, `jsonwebtoken`, `cors` | Database access, validation, password hashing, JWT, CORS |
| API hosting | Railway | Runs migrations before each deploy, then `npm start`, with a health check |
| Database | PostgreSQL | Users, events and bookings, with constraints and row locks |
| Database hosting | Neon | Managed serverless PostgreSQL |
| Testing | Vitest, Supertest, Testing Library | API integration tests against a real database, and UI tests |
| Workflow | Git and GitHub, spec-first TDD, AI assistants (Codex, Claude Code) | See [ai-engineering-workflow.md](ai-engineering-workflow.md) |

## Repository layout

| Path | What lives there |
| --- | --- |
| `api/src/` | The API: `app.ts` (wiring), `auth.ts`, `events/router.ts`, `bookings/` (`router.ts`, `book.ts`, `cancel.ts`), `database/transaction.ts`, and migration and seed tooling |
| `api/migrations/` | Ordered SQL files: `001_create_users`, `002_create_events`, `003_create_bookings` |
| `api/test/` | Vitest tests. Most are integration tests that run against a real database through `supertest` |
| `web/src/` | The SPA: `pages/`, `layouts/`, `components/`, `hooks/`, `lib/`, `context/` |
| `web/test/`, `web/src/*.test.tsx` | Component and page tests (Testing Library) |
| `specs/` | Feature specs, plans and task lists (spec-first workflow) |
| `prompts/` | AI session history, as required by the assessment |
| `docs/` | Deployment, test report, workflow notes, screenshots |

## Backend

### Request flow

1. `createApp()` in `api/src/app.ts` adds CORS (only for the origin in `CLIENT_ORIGIN`), JSON parsing, `GET /api/health`, then mounts three routers: `/api/auth`, `/api/events`, `/api/bookings`.
2. The database pool is created on first use, so importing the app never opens a connection. Tests inject their own pool and signing secret.
3. Protected routes pass through `requireAuth`, then `requireAdmin` where the route is admin-only.
4. A handler validates input with Yup, runs SQL, and returns JSON. Failures return `{ "error": { "code", "message" } }` with a stable code such as `VALIDATION_ERROR` or `INSUFFICIENT_SEATS`.

### Authentication

- `POST /api/auth/register` hashes the password with bcrypt and stores the user. Anyone registering becomes a `customer`; the server decides the role and rejects a client-supplied one. Admins are created by the seed script (`npm run seed:demo-admin`).
- `POST /api/auth/login` returns a signed HS256 JWT valid for one hour. The token carries only the user id (`sub`).
- `requireAuth` verifies the token and then loads the user from the database. The role is read fresh on every request, so demoting or deleting an account takes effect immediately.

### Endpoints

| Method and path | Access | Purpose |
| --- | --- | --- |
| `POST /api/auth/register`, `POST /api/auth/login` | Public | Create an account, get a token |
| `GET /api/auth/me` | Signed in | Current user |
| `GET /api/events`, `GET /api/events/search` | Signed in | Upcoming events, soonest first; search filters by name, venue, category, date range and price range |
| `POST /api/events` | Admin | Create an event (event code must be unique, case-insensitive) |
| `PUT /api/events/:id`, `DELETE /api/events/:id` | Admin | Update or delete an event |
| `POST /api/events/:id/add-seats` | Admin | Increase available seats |
| `POST /api/events/:id/book` | Signed in | Book `{ "tickets": n }` |
| `GET /api/bookings/me` | Signed in | The caller's bookings |
| `POST /api/bookings/:id/cancel` | Booking owner | Cancel a booking |

### Data model

```
users 1 ──< bookings >── 1 events
```

- **users**: `id`, `name`, unique `email`, `password_hash`, `role` (`customer` or `admin`), `created_at`.
- **events**: `id`, `event_code` (unique on `lower(event_code)`), `name`, `venue`, `category`, `starts_at`, `ticket_price_paise`, `available_seats`. Check constraints stop negative price or seats.
- **bookings**: `id`, `user_id`, `event_id`, `tickets` (> 0), `unit_price_paise`, `total_price_paise`, `booked_at`, `status` (`confirmed` or `cancelled`). Foreign keys use `ON DELETE RESTRICT`.

Money is stored as integer paise and formatted to a two-decimal rupee string only at the API boundary. Totals use `BigInt`, so there is no floating-point rounding.

### Booking and cancellation

Both run inside one transaction (`withTransaction`) and lock rows with `SELECT ... FOR UPDATE`.

- **Book** (`bookings/book.ts`): lock the event row, reject if the event has started or seats are short, decrease seats, insert the booking with the unit price at purchase time. Locking means concurrent bookings queue up, so seats can never be oversold, and later price edits do not change what a customer paid.
- **Cancel** (`bookings/cancel.ts`): check the booking exists and belongs to the caller (404 or 403), lock the event row and then the booking row, reject if it is already cancelled or the event has started, then mark it cancelled and return the tickets to the event.
- Lock order is always event first, then booking, in book, cancel, add-seats and delete, so these operations cannot deadlock.
- The clock is injected (`now()`), so tests can pin the exact moment an event starts.

## Frontend

- **Stack:** React, React Router, Tailwind CSS, built with Vite.
- **Routing** (`App.tsx`): public routes are `/` (landing), `/register` and `/login`. Everything else sits behind a session guard inside `SignedInLayout`: `/dashboard`, `/events`, `/bookings`, and the admin pages `/events/manage` and `/events/new`.
- **Session:** the JWT is kept in `sessionStorage`, so it belongs to one tab and ends when the tab closes. The layout is keyed by the token, so signing in as a different user discards the previous user's cached data. A 401 signs the user out only if it was for the token still in use.
- **Data loading:** hooks such as `useCatalog` and `useBookingHistory` call the API at `VITE_API_BASE_URL`. A new request aborts the previous one, and screens handle loading, error and ready states.
- **Admin UI:** `EventAdminGate` and `EventPermissions` show the add, edit, delete and add-seats forms only to admins. The API enforces the rule regardless, so hiding the UI is a convenience, not security.
- **Booking UI:** the Book button lets the user pick a ticket count and is disabled for sold-out or started events. My Bookings shows Cancel only on bookings that can still be cancelled.

## End-to-end example: booking tickets

1. The user clicks **Book** on an event card and picks 2 tickets.
2. The SPA sends `POST /api/events/:id/book` with `{ "tickets": 2 }` and the Bearer token.
3. `requireAuth` verifies the JWT and loads the user.
4. The handler validates the ticket count, then calls `bookTickets` inside a transaction.
5. The API returns the booking and the new seat count; the SPA refreshes the catalog and booking list.
6. If a rule fails (event started, not enough seats), the transaction rolls back, seats are unchanged, and the SPA shows the error message.

## Deployment and configuration

- **Frontend (Vercel):** `web/vercel.json` rewrites every non-asset path to `index.html` so client-side routes work on refresh. Needs `VITE_API_BASE_URL`.
- **API (Railway):** `api/railway.json` runs `npm run migrate` before each deploy, starts with `npm start`, and health-checks `/api/health`. Connects to the Neon database and needs the connection settings, `JWT_SECRET` and `CLIENT_ORIGIN`.
- Details and troubleshooting are in [deployment.md](deployment.md). Test results are in [test-report.md](test-report.md).

## Testing approach

- Features are built test-first, one task at a time, following the specs under `specs/` and the workflow in [ai-engineering-workflow.md](ai-engineering-workflow.md).
- API tests exercise real HTTP requests against a real PostgreSQL database, including concurrency cases for booking and cancelling.
- Web tests render pages and components with Testing Library and stub the API.
