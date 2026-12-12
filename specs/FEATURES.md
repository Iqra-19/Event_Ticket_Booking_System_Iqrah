# Feature tracker

Add one row per feature when drafting starts. Link artifacts as they are created. Update the task count as verified T-IDs are completed. [Workflow](../docs/ai-engineering-workflow.md)

Status follows `Spec` → `Plan` → `Tasks` → `In Progress` → `In Review` → `Done`. Use `Dropped` for abandoned features and record the reason. For a temporary blocker, keep the current phase and put the blocker and next action in Notes.

| Feature | Owner | Status | Spec | Plan | Tasks | Notes |
| --- | --- | --- | --- | --- | --- | --- |

| server-setup | — | Done | [Spec](server-setup/spec.md) | [Plan](server-setup/plan.md) | [Tasks](server-setup/tasks.md) | 5/5 tasks verified |
| client-setup | — | Done | [Spec](client-setup/spec.md) | [Plan](client-setup/plan.md) | [Tasks](client-setup/tasks.md) | 8/8 tasks verified · 2026-12-11 |
| auth | — | In Review | [Spec](auth/spec.md) | [Plan](auth/plan.md) | [Tasks](auth/tasks.md) | 28/28 tasks verified · [Closeout evidence](auth/notes.md#t028-closeout) |
| events | — | In Progress | [Spec](events/spec.md) | [Plan](events/plan.md) | [Tasks](events/tasks.md) | 9/16 tasks verified · [T009 evidence](events/notes.md#t009--show-browser-request-states-and-ignore-stale-responses) |
