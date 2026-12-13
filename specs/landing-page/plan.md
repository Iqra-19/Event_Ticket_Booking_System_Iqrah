---
feature: landing-page
status: approved
created: 2026-12-13
approved-by: requester
approved-date: 2026-12-13
---

# Landing page plan

## Scope

Implement the [spec](spec.md) in `web/`. Change only the home screen and its tests. The API, routing table, session handling and other screens stay as they are.

## Approach

- **Move, then redesign.** The home screen currently lives inside `web/src/App.tsx`. First move it, unchanged, to `web/src/pages/Home.tsx` and keep the existing tests passing, so the redesign diff is small and reviewable. `App.tsx` keeps only routing and session state, as the structure documents say.
- **Status stays a separate concern.** The health check effect and its three states (pending, connected, failed) move with the screen and keep their exact text, roles and the rule that no address means no status.
- **Layout (FR-001, FR-002, FR-004, FR-005).** A plum hero band reusing the sidebar's palette holds the wordmark, the heading, the supporting text and the two actions. Below it, three feature blocks on the lavender background use the shared panel style and one footer line. Everything uses Tailwind utilities and tokens, with container and breakpoint variants for the single-column to three-column change. The status chip has reserved space so it does not move content.
- **Accessibility.** One `h1`, `header`, `main` and `footer` landmarks, the status as a polite live region and the failure as the existing alert, focus rings from the base layer.
- **Tests (strict TDD).** Add tests before the design: the heading and both links with their targets, the three feature blocks, the single `h1` and landmarks, and the status states with an unchanged wording. Existing home tests must pass unmodified.
- **Visual check.** Captures at 320, 768 and 1440 CSS pixels with the connected, failed and unconfigured states, and keyboard focus on both links. Add a landing screenshot to `docs/screenshots` and the README.

## FR mapping

| FR | Component |
| --- | --- |
| FR-001, FR-002 | `web/src/pages/Home.tsx` markup and copy |
| FR-003 | The health-check effect and status chip in `Home.tsx` |
| FR-004 | Landmarks, live region, responsive utilities, captures |
| FR-005 | Tailwind tokens and utilities, the existing wordmark and ticket mark, the styling guard |
| FR-006 | The unchanged `App.tsx` routes and the existing test suites |

## Compatibility and risk

- `path="*"` renders the home screen for unknown URLs today, and it continues to. The tests that read the status text keep their selectors.
- The page is public and static apart from the health request, so nothing user-specific is exposed.
- Rollback is a revert of the task commits. No data or contract changes.
