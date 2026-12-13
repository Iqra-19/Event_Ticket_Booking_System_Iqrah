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

## Non-goals

- Changing application behavior.
- Deploying the application, unless the requester asks for it as an optional follow-up.
- Rewriting or summarizing any chat history.

## Verification at implementation review

- Each coverage command runs and its figures match the report.
- Every `prompts/` file opens, its index entry matches, and a search for known secrets returns nothing.
- Every README link and screenshot resolves, and a fresh clone follows the setup steps to a running app.
- `git bundle create` and `git bundle verify` succeed in a scratch location.

## Open questions

| Question | Owner | Due |
| --- | --- | --- |
| Coverage needs `@vitest/coverage-v8` in both packages. May it be installed? | requester | before plan approval |
| The Claude Code transcripts contain the demo admin and customer passwords you shared in chat. Redact them with a visible marker, or rotate the passwords first? | requester | before FR-001 work |
| Rewrite the 12 `Co-Authored-By: Claude …` trailers to the assessment's exact form, which rewrites pushed history, or leave them as they are? | requester | before FR-007 work |
| Is the repository public, or will it be submitted as a bundle? Was its first commit made after you received the assessment? | requester | before FR-008 work |
| Please supply or approve the reflection for My AI Usage. | requester | before FR-006 work |
| Is an optional deployment wanted? | requester | optional |
