---
feature: tailwind-and-code-docs
status: approved
owner: ~
created: 2026-12-13
approved-by: requester
approved-date: 2026-12-13
---

# Tailwind styling and code documentation

## Context and outcome

The assessment requires a frontend built with HTML5, CSS3, Tailwind and React. The Evently redesign delivered the approved visual design, but most of it lives in about 1,350 lines of hand-written component CSS in `web/src/index.css`, with Tailwind used only in the admin forms. The assessment also asks for clean, well-documented code, and none of the 41 non-test source files in `api/src` and `web/src` has a header comment.

This feature moves component styling to Tailwind utility classes and documents the code. It changes no behavior, API, data or visual design. The approved [Evently UI redesign spec](../evently-ui-redesign/spec.md) stays the authority for what the screens look like and do.

## Functional requirements

| ID | Requirement | Acceptance criterion |
| --- | --- | --- |
| FR-001 | Style components with Tailwind utilities | **Given** any component, page or layout in `web/src`, **when** it is rendered, **then** its styling comes from Tailwind utility classes in the JSX. `web/src/index.css` keeps only the Tailwind import, theme tokens for the Evently palette, fonts and radii, and base element rules. Any other rule is listed with its reason in the notes. No `evently-*` component class rules remain. |
| FR-002 | Preserve behavior and accessibility | **Given** the existing web test suite, **when** the migration is complete, **then** all tests pass with their request, state, role, name and focus assertions unchanged. The only allowed test edit is replacing the one query that depends on a removed class name with a role, label or test-id query. Visible focus rings, `prefers-reduced-motion` handling and accessible names are unchanged. |
| FR-003 | Preserve the approved visual design | **Given** the customer and admin screens at 320, 768 and 1440 CSS pixels, **when** they are captured after the migration, **then** layout, colors, spacing, wrapping, the wide table-beside-form workspace and the narrow focused form match the pre-migration captures, with no page-level horizontal scroll, no overlap and prices kept on one line. Differences are recorded and either fixed or approved. |
| FR-004 | Document every source module | **Given** any non-test file in `api/src` and `web/src`, **when** a reader opens it, **then** it starts with a short comment stating its purpose and where it fits. Exported components, hooks, functions and types have a brief doc comment where their purpose or contract is not obvious from the name. |
| FR-005 | Explain non-obvious decisions | **Given** logic whose reason is not evident from the code, **when** it is read, **then** a comment states why it exists. At least these areas are covered: seat locking and transaction ordering, start-time boundary checks, token-scoped session and stale-response guards, exact INR arithmetic, focus restoration, and admin permission verification. Comments explain intent and constraints, never restate the code, and are free of task IDs and status notes. |
| FR-006 | Change no behavior outside styling and comments | **Given** the API and web code, **when** the change is reviewed, **then** its diff outside `className` values, `index.css` and comments is limited to what the migration requires, such as replacing a class-dependent test query. API source changes are comments only. |

## Non-goals

- New screens, redesign, new colors or changed copy.
- API, schema, booking-rule or dependency changes beyond Tailwind configuration already installed.
- Rewriting components for style, or renaming files.
- Extracting a shared component library.

## Verification at implementation review

- `npm test`, `npm run typecheck` and `npm run build` pass from `web/`, and `npm test` passes from `api/`.
- A search shows no `evently-` class selectors in `index.css` or class names in the JSX, and `index.css` contains only the entries FR-001 allows.
- Before and after captures for both roles at 320, 768 and 1440 CSS pixels are compared screen by screen, including focus states and the cancellation confirmation, and overflow is checked in the browser.
- A script reports any non-test source file that lacks a header comment. The diff for FR-005 areas is reviewed for comments that explain why.
- The spec and frontend standards reviews run before the feature is marked complete.

## Decisions recorded

Recorded from the requester's answers on 2026-12-13, approved with the spec on 2026-12-13.

- Define the Evently palette, fonts and radii as Tailwind 4 theme tokens in CSS with `@theme`. Do not add a Tailwind config file.
- Replace the single class-dependent test query (`.evently-event-artwork`) with a role, label or `data-testid` query.
