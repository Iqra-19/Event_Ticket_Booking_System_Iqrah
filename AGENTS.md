# Agent instructions

Read the [README](README.md) and `.codex/memory/project.md` if it exists. Use the [engineering workflow](docs/ai-engineering-workflow.md) and [phase gates](docs/phase-gates.md) for feature work in this folder.

- For an existing feature, read its `tasks.md`, `plan.md`, `spec.md`, and relevant notes when they exist. For a new feature, start with the [feature tracker](specs/FEATURES.md) and the spec template.
- Implement one approved T-ID at a time. Keep changes scoped, run the task's verification checks, and update the task and tracker when the checks pass.
- Record changed decisions and verification gaps in the feature's notes. Keep durable repository facts in project memory when available. Keep credentials and session secrets out of tracked files and memory.
- For Story 3 and all later stories, follow the [milestone workflow](docs/ai-engineering-workflow.md#story-3-and-later-milestones) for manual setup, strict TDD, commits, pushes, and reporting. The requester authorizes pushes of verified, approved milestones to `origin/main`. Ask before other pushes, deployments, migrations, dependency installs, or destructive operations unless the requester has already authorized the operation.

## Agent roles

Use the role for the requested phase when the user asks to delegate. Give it the feature slug, relevant brief or artifact links, and the exact scope. Keep dependent phases in order and use the [phase gates](docs/phase-gates.md) before handing work over.

| Role | Codex | Claude Code | Handoff |
| --- | --- | --- | --- |
| Product manager | [product_manager](.codex/agents/product_manager.toml) | [product-manager](.claude/agents/product-manager.md) | Brief or linked issue → draft spec and open decisions |
| Architect | [architect](.codex/agents/architect.toml) | [architect](.claude/agents/architect.md) | Approved spec → draft plan and FR mapping |
| Planner | [planner](.codex/agents/planner.toml) | [planner](.claude/agents/planner.md) | Approved plan → draft task list, dependencies, and checks |
| Developer | [feature_developer](.codex/agents/feature_developer.toml) | [developer](.claude/agents/developer.md) | Slug and one approved T-ID → scoped change and verification evidence |
| Spec reviewer | [spec_reviewer](.codex/agents/spec_reviewer.toml) | [reviewer](.claude/agents/reviewer.md) | Slug and task or diff → findings and verdict based on requirement evidence |
| Frontend standards reviewer | [frontend_standards_reviewer](.codex/agents/frontend_standards_reviewer.toml) | [frontend-standards-reviewer](.claude/agents/frontend-standards-reviewer.md) | Frontend paths or diff → findings tied to the repository’s frontend standards |

For example, ask “Use `planner` to turn the approved `csv-export` plan into tasks.” Once the task list is approved, ask “Use `feature_developer` to implement `csv-export T001` and report its verification results.” In Claude Code, use the corresponding agent name from the table.

The [import error report walkthrough](examples/import-error-report/README.md#agent-handoffs) shows what to give each agent, what the reviewer checks, and how a review finding moves work back to implementation.

The requester or designated reviewers record phase approvals. Review agents return findings and a verdict for the requested scope. The frontend review supplements the spec review when the change touches frontend behavior or conventions.

The profiles inherit the session’s model. Both reviewer roles are instructed to work read-only. For an enforced read-only Codex review, select read-only permissions on the parent session before delegating. [Codex subagents](https://developers.openai.com/codex/subagents)
