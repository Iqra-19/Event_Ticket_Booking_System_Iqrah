---
feature: landing-page
status: approved
created: 2026-12-13
approved-by: requester
approved-date: 2026-12-13
---

# Landing page tasks

Follow the [spec](spec.md) and [plan](plan.md). Implement one approved T-ID at a time. Commands run from `web/`. Behavior changes are Red-Green.

### T001 — Move the home screen out of the app shell

**Depends on** — None.

**Satisfies** — [FR-003, FR-006](spec.md#functional-requirements).

Move the home screen and its health check, unchanged, from `App.tsx` to `pages/Home.tsx`, and import it in the route table.

**Verify** — Run `npm test`, `npm run typecheck` and `npm run build`. Expect the same 136 tests to pass with no test edits, and the home screen's text, roles and routes unchanged. Record it as a refactor.

- [x] Home screen moved. [T001 evidence](notes.md#t001--home-screen-moved)

### T002 — Build the landing page

**Depends on** — T001.

**Satisfies** — [FR-001, FR-002, FR-003, FR-004, FR-005, FR-006](spec.md#functional-requirements).

Write the tests first: one `h1`, the wordmark, the **Create an account** link to `/register` and the **Sign in** link to `/login`, the three feature blocks, header, main and footer landmarks, and the status states with their existing wording. Commit Red. Then build the page with Tailwind utilities and tokens and commit Green.

**Verify** — Run `npm test -- test/Home.test.tsx` for Red then Green, then the full suite, `npm run typecheck` and `npm run build`. The styling and documentation guards pass. The existing home tests pass unmodified.

- [x] Landing page built. [T002 evidence](notes.md#t002--landing-page-built)

### T003 — Verify layouts, status states and focus

**Depends on** — T002.

**Satisfies** — [FR-003, FR-004, FR-005](spec.md#functional-requirements).

Capture the page at 320, 768 and 1440 CSS pixels in the connected, failed and unconfigured states, and with keyboard focus on each link. Measure horizontal overflow in the browser. Run the spec and frontend standards reviews and record findings.

**Verify** — No overflow at any width, a visible focus ring on both links, the status chip causing no layout shift, and reviews with no unresolved defects.

- [x] Layouts and accessibility verified. [T003 evidence](notes.md#t003--layouts-states-focus-and-review)

### T004 — Ship and document

**Depends on** — T003.

**Satisfies** — [FR-004, FR-006](spec.md#functional-requirements).

Add a landing page screenshot to `docs/screenshots` and the README, push, and confirm the deployed page.

**Verify** — The Vercel page shows the new design and **API connected**, a refresh on `/` and on an unknown path both work, and the README image resolves.

- [x] Deployed and documented. [T004 evidence](notes.md#t004--shipped-and-documented)

## Approval

The requester approved starting this feature on 2026-12-13 by asking for the landing page to be the default root route.
