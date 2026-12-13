---
feature: submission-deliverables
status: draft
owner: ~
created: 2026-12-13
approved-by: ~
approved-date: ~
---

# Assessment submission deliverables

## Context and outcome

The Incubyte assessment lists deliverables beyond working code: a complete README with a **My AI Usage** section, screenshots, a test report, the AI chat history in `prompts/`, and a repository that can be submitted. The code and tests are complete and verified. These deliverables are not.

Current gaps: the README has only a run guide and a frontend structure note; `prompts/` holds the auth sessions and one setup note but not the server-setup, events, bookings and Evently redesign sessions; there is no coverage measurement or test report; and no screenshots are committed.

## Functional requirements

| ID | Requirement | Acceptance criterion |
| --- | --- | --- |
| FR-001 | Include every AI session unedited | **Given** the `prompts/` folder, **when** a reviewer opens it, **then** it holds a complete, unedited export of every Claude Code and Codex session used on this project, grouped by feature, with an index naming the tool and feature for each file. Only credentials, personal information and local paths may be redacted, and each redaction is marked in place. Sessions a tool cannot export are pasted whole and the tool is named. |
| FR-002 | Measure coverage | **Given** the API and web suites, **when** the coverage command runs, **then** each package reports line, branch and function coverage from one documented command, with report output ignored by Git. |
| FR-003 | Publish a test report | **Given** a passing run, **when** the report is read, **then** `docs/test-report.md` shows the commands, date, environment, test file and test counts, pass results and coverage for the API and web suites, and any known gaps. |
| FR-004 | Complete the README | **Given** the README, **when** a new developer opens it, **then** it explains the project, lists features and the stack, gives backend and frontend setup including database configuration, migrations, admin seeding and demo event generation, links the screenshots and test report, and documents the spec-driven workflow and agent roles. |
| FR-005 | Add screenshots | **Given** the running app, **when** screenshots are captured at desktop and mobile widths for sign-in, customer dashboard, discovery, booking panel, My Bookings, admin dashboard, management and creation, **then** they are committed under `docs/screenshots/` and referenced in the README. Screenshots show no credentials or personal data beyond demo accounts. |
| FR-006 | Write the My AI Usage section | **Given** the README, **when** the section is read, **then** it names each AI tool, describes how each was used by phase (specs, plans, tests, implementation, review, debugging), and includes the requester's own reflection on the effect on their workflow. The requester supplies or approves the reflection. |
| FR-007 | Keep commit attribution consistent | **Given** AI-assisted commits, **when** the history is inspected, **then** each carries a co-author trailer naming the tool in the assessment's format. The treatment of the existing differently formatted trailers is decided before any history rewrite. |
| FR-008 | Prepare the submission | **Given** the final repository, **when** it is checked, **then** the working tree is clean of unintended files, the repository can be shared as a link or as a verified bundle, and the requester has confirmed the freshness rules in the assessment. |
| FR-009 | Deploy the application | **Given** the final repository, **when** deployment is complete, **then** the frontend runs on Vercel and the API on Render or Railway against a hosted PostgreSQL database with migrations applied. The deployed frontend loads, direct links and refreshes on SPA routes work, the API health check reports connected, CORS allows only the deployed frontend origin, and the demo admin and customer can sign in. Secrets and connection strings exist only in provider settings, `.env.example` files list placeholders, and the README links the live URLs. |

## Non-goals

- Changing application behavior.
- Paid infrastructure, custom domains, CI/CD pipelines and monitoring.
- Rewriting or summarizing any chat history.

## Verification at implementation review

- Each coverage command runs and its figures match the report.
- Every `prompts/` file opens, its index entry matches, and a search for known secrets returns nothing.
- Every README link and screenshot resolves, and a fresh clone follows the setup steps to a running app.
- `git bundle create` and `git bundle verify` succeed in a scratch location.

## Decisions recorded

Recorded from the requester's answers on 2026-12-13, pending formal spec approval.

- Install `@vitest/coverage-v8` in `api` and `web`.
- The chat transcripts contain demo credentials shared for browser verification. The requester will rotate those passwords. The exported history still redacts them with a visible marker.
- Leave the existing `Co-Authored-By: Claude …` trailers as they are. They are valid trailers, and history is not rewritten. New AI-assisted commits keep using a valid co-author trailer.
- The requester approves the My AI Usage reflection, which the author drafts from the project history. It is recorded as requester-approved.
- Deploy the frontend to Vercel and the API to Render or Railway, so FR-009 is in scope. Deployment is an operation that needs the requester's accounts and settings, and it follows the manual setup step in the workflow.

## Open questions

| Question | Owner | Due |
| --- | --- | --- |
| Is the repository public, or will it be submitted as a verified bundle? Was its first commit made after you received the assessment? | requester | before FR-008 work |
| Which hosted PostgreSQL should the deployed API use: a new Neon database or branch, or the provider's own Postgres? The existing dev and test databases should not be reused. | requester | before the deployment plan |
| Render or Railway for the API? | requester | before the deployment plan |
