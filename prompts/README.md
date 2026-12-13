# AI session history

This folder holds the AI chat history for this project. Each `.jsonl` file is one session as the tool stored it, one JSON event per line. Nothing is summarized or reworded. The only edits are the redactions listed below.

## Index

| Tool | Feature | Files |
| --- | --- | --- |
| Codex | auth | [auth/](auth/): one main session and five delegated agent sessions |
| Codex | setup-and-planning (server and client setup, before Story 3) | [codex/setup-and-planning/](codex/setup-and-planning/): 12 sessions |
| Codex | auth (approval-review sessions beside the main Story 3 sessions in `auth/`) | [codex/auth/](codex/auth/): 4 sessions |
| Codex | events (Story 4) | [codex/events/](codex/events/): 7 sessions |
| Codex | frontend-and-fixes (login persistence and admin UI work on December 12) | [codex/frontend-and-fixes/](codex/frontend-and-fixes/): 3 sessions |
| Codex | bookings (Story 5) | [codex/bookings/](codex/bookings/): 11 sessions |
| Codex | evently-ui-redesign (spec, plan, tasks and T001 to T008) | [codex/evently-redesign/](codex/evently-redesign/) |
| Claude Code | evently-ui-redesign (T008 to T012), tailwind-and-code-docs, submission-deliverables | [claude-code/](claude-code/) |

### Codex, `codex/evently-redesign/` (December 13, 2026)

| File | What it is |
| --- | --- |
| `rollout-2026-12-13T11-23-49-…efb0….jsonl` | Main session: understanding the implementation, setup, agents and workflows |
| `rollout-2026-12-13T11-23-49-…f001….jsonl` | Delegated agent run started from the session above |
| `rollout-2026-12-13T11-43-23-…d811….jsonl` | Main session: shaping and implementing the Evently UI redesign |
| `rollout-2026-12-13T11-43-23-…d82b….jsonl` | Delegated agent run started from the session above |
| `rollout-2026-12-13T12-01-23-…53e9….jsonl` | Session with no direct user prompts, run by the redesign work |

### Claude Code, `claude-code/` (December 13, 2026)

| File | What it is |
| --- | --- |
| `session-3e73a77f-main.jsonl` | Main session: redesign tasks T008 to T012, the Tailwind and documentation feature, and the submission deliverables |
| `subagents/agent-*.jsonl` and `.meta.json` | Review agents launched from the main session. Each `.meta.json` names the agent type and the request. |

## Earlier Codex sessions

The Codex sessions for the earliest stories came from a different Codex account and were added from a raw export (December 11 and 12, 2026). Files keep the names Codex gave them (`rollout-<start time>-<session id>.jsonl`). The date and time in each name is the session's local start time. A session folder groups them by the work they were doing when they started. Many short sessions in these folders are automated approval-review runs that Codex started beside a main session, not conversations typed by hand.

Six of the exported sessions are the Story 3 sessions already kept in [auth/](auth/). They are not copied again. `auth/` holds an earlier export of the same sessions, which has a few records replaced by `Internal runtime or control record` placeholders. A hand-written summary of one earlier story is kept in [docs/session-notes/](../docs/session-notes/client-setup.md). It is a summary, not chat history, so it lives outside this folder.

The Claude Code main session was exported for the last time just before submission. The steps taken after that export (creating the submission bundle) are not in it.

## Redactions

Only credentials, personal information and connection details were replaced, in place, with a visible marker of the form `[REDACTED: kind]`. Line counts and JSON structure are unchanged.

| Marker | What it replaced |
| --- | --- |
| `[REDACTED: demo account password]` and `[REDACTED: demo account email]` | Credentials of demo accounts used for browser checks, rotated afterward |
| `[REDACTED: personal email]` | Personal email addresses |
| `[REDACTED: database host]`, `[REDACTED: database user]` | Hosted database identifiers |

The files in `auth/` are exactly as first exported. They contain only placeholder connection strings such as `postgresql://development.example.invalid/…`, plus database endpoint names, and no passwords or tokens. Documentation URLs are also left as they were.

`api/test/prompts.test.ts` checks every `.jsonl` file here for valid JSON, leaked credentials and a matching index entry.
