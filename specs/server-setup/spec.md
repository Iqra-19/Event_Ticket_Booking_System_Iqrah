---
feature: server-setup
status: approved
owner: ~
created: 2026-12-11
approved-by: requester
approved-date: 2026-12-11
---

# Story 1 — Set up the Express API and Neon PostgreSQL

## Context and scope

As a developer, I want to start the API, connect it to PostgreSQL, and run tests against a separate database so I can build backend features with confidence.

### FR-001 — API-01 Health endpoint

**Given** the Express app  
**When** a client calls GET /api/health  
**Then** it returns HTTP 200 and the JSON body `{"status":"ok"}`.

### FR-002 — API-02 PostgreSQL connection

**Given** valid credentials for the dedicated Neon test database  
**When** the database module executes `SELECT 1 AS ok` in test mode  
**Then** it returns a row with numeric `ok` equal to 1.

### FR-003 — API-03 Separate test configuration

**Given** test mode with DATABASE_URL present and TEST_DATABASE_URL absent or blank  
**When** database configuration is loaded  
**Then** it reports that TEST_DATABASE_URL is required before constructing a pool or opening a connection.

## Out of scope

User, event, and booking schemas and endpoints, frontend implementation, and deployment.

## Open questions

None. Development and test Neon database or branch identities will be recorded during environment setup without recording credentials.
