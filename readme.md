# Event Ticket Booking System

A full-stack event ticket booking application built using Test-Driven Development (TDD) and Specification-Driven Development (SDD).

## Run locally

Use Node.js 22.12 or later and npm. Copy [api/.env.example](api/.env.example) to `api/.env` and [web/.env.example](web/.env.example) to `web/.env.local`.

Set these values in `api/.env` for the default local ports.

```dotenv
PORT=3000
CLIENT_ORIGIN=http://localhost:5173
```

Set the Express base URL in `web/.env.local`.

```dotenv
VITE_API_BASE_URL=http://localhost:3000
```

If you change the Express port, update `VITE_API_BASE_URL`. If Vite reports a different URL, set `CLIENT_ORIGIN` to its scheme, hostname, and port. Restart the affected dev servers after editing their env files. The health check can run without a database connection. Keep actual database credentials in the ignored `api/.env` if you need database access.

From the repository root, start Express in one terminal.

```sh
cd api
npm ci
npm run dev
```

From the repository root, start Vite in a separate terminal.

```sh
cd web
npm ci
npm run dev
```

Open Vite's local URL. The app displays **API connected** once Express responds to `GET /api/health`. Stop Express and reload the page to see **Unable to connect to the API**.

Run the frontend checks from `web/`. The tests mock the API and can run with Express stopped.

```sh
npm test
npm run typecheck
npm run build
```
