# Spec-driven engineering workflow

Use a spec for changes that affect observable behavior or need design review. Keep the artifacts under `specs/<slug>/` with a row in the [feature tracker](../specs/FEATURES.md). See the [agent roles](../AGENTS.md#agent-roles) for phase assignments and handoffs.

## Choose the scope of the workflow

| Change | Path |
| --- | --- |
| Feature or substantive behavior change | Spec → plan → tasks → implementation → review and closeout |
| Small, low-risk fix such as a typo or isolated one-line correction | Describe the change in the issue or review and run a focused check. Use the full workflow if one of the high-impact areas below is involved. |
| Exploratory spike | Start with a question and record findings in [research.md](../templates/research.md). Start a spec when proceeding with a change. |

Changes to shared infrastructure, authentication or authorization, public interfaces, or persistent data schemas use the full workflow regardless of diff size.

## 1. Spec

Add the feature to the tracker as `Spec` and copy [spec.md](../templates/spec.md). Describe the problem, who is affected, and the intended behavior. Use one stable `FR-NNN` per independently testable requirement, with Given/When/Then acceptance criteria. Cover failure paths when they affect behavior. List non-goals and give each open question an owner and due date. The reviewer signs off against the [spec gate](phase-gates.md#spec--plan).

## 2. Plan

After spec approval, move the tracker to `Plan` and copy [plan.md](../templates/plan.md). Map every FR to a component or contract. Describe sequencing, integration points, validation, and compatibility with existing callers and data. Include rollout, migration, and rollback details when applicable. Record significant decisions as ADRs and review the [plan gate](phase-gates.md#plan--tasks).

## 3. Tasks

After plan approval, move the tracker to `Tasks` and copy [tasks.md](../templates/tasks.md). Define small changes that can be reviewed and verified independently. Give each a stable `T001`-style ID, explicit dependencies, a `Satisfies:` link to one or more FRs, and a concrete `Verify:` command or manual check with an expected result. Order tasks by dependency. After the [task gate](phase-gates.md#tasks--implementation) passes, move the tracker to `In Progress` with `0/N` complete.

## 4. Implement

Read the assigned task, plan, spec, and any relevant notes. Work one approved T-ID at a time. Run the task's `Verify:` checks and applicable broader checks such as tests, lint, typecheck, or build. Mark the task complete and update the tracker count after verification passes.

If new information changes behavior, design, or sequencing, update the earliest affected artifact and bring the downstream files back into agreement. Record the decision in [notes.md](../templates/notes.md), flag stale verification evidence, and repeat affected gates before resuming that portion of the work. Keep unrelated work in a follow-up.

### Story 3 and later milestones

1. **Manual setup.** Tell the requester what to do, where to do it, and whether it blocks progress. For each new environment variable, add a placeholder to the relevant `.env.example` and explain how to obtain or generate its value. Have the requester add the real value to the appropriate Git-ignored local environment file and confirm setup without sharing credentials. Continue independent work within the approved scope while waiting for any blocking confirmation.
2. **Strict TDD.** For each new behavior, write and run the focused test first. Confirm it fails for the expected assertion and commit **Red** before changing production behavior. Implement the behavior, rerun the focused test and relevant suite, and commit **Green** separately after both pass. Commit an actual refactor separately after its checks pass. If the test passes on its first run, record it as added coverage. Resolve setup failures before recording a Red result.
3. **Commit and push verified milestones.** Use small commits with short, descriptive messages. Push each verified Red and Green pair together to `origin/main`. Commit and push setup, documentation, and closeout milestones after their checks pass. The requester has authorized these pushes for approved work. Describe the assistance in each AI-assisted commit and add `Co-authored-by: Codex <AI@users.noreply.github.com>`. Keep local `.env` files, credentials, and unrelated changes out of the commits.
4. **Report after each push.** Include the T-ID when assigned, the verification results, commit IDs, push result, and any action needed from the requester. Identify documentation milestones without a T-ID by their scope. Continue within the approved scope and stop at the requested checkpoint.

## 5. Review and close out

Use the [spec review](phase-gates.md#implementation--review) to map every FR to evidence. A review handoff includes the feature and task links, what changed, the checks and their outcomes, and any open findings. Use `In Review` while awaiting sign-off. Mark `Done` after verification and the project’s merge or release criterion are met. Add the completion date and review, merge, or release link when available. Keep decisions and deviations in notes.

The author prepares artifacts and evidence. The project’s designated reviewers approve the spec, plan, task breakdown, and implementation at their respective gates. Record the reviewer, date, and approval reference where available. Separate any approval needed to execute operations such as a deployment or migration from approval of the written plan.
