---
feature: tailwind-and-code-docs
status: approved
created: 2026-12-13
approved-by: requester
approved-date: 2026-12-13
---

# Tailwind styling and code documentation plan

## Scope

Implement the [approved spec](spec.md). Change only `className` values, `web/src/index.css`, comments, and the one test query named in the spec. The API, database, routes, copy and visual design stay as they are. The approved [Evently redesign](../evently-ui-redesign/spec.md) remains the visual authority.

## Approach

### Tailwind migration (FR-001, FR-002, FR-003, FR-006)

- **Theme tokens.** Move the palette now defined as CSS variables on `.evently-shell` and `.evently-auth` (plum, violet, lavender, ink, border, plus the status and danger colors used in rules) into one `@theme` block in `index.css`. Components then use utilities such as `bg-plum`, `text-violet` and `border-line`. Base rules keep only the page background, text color, the shared `:focus-visible` outline and the reduced-motion rule.
- **Convert component by component,** in dependency order, so the app works and the full suite is green after each step. Each step replaces a component's `evently-*` classes with utilities and deletes only the CSS rules that no remaining component uses.
- **Responsive rules.** Replace the `@media` and `@container` blocks with Tailwind breakpoint and container-query variants (`md:`, `lg:`, `@container`, `@md:`). Convert the wide management workspace (table beside form at 64rem, focused form below) and the table-to-record reflow with the same breakpoints.
- **State styling.** Use `data-[status=cancelled]:`, `aria-[current=page]:` and `disabled:` variants in place of attribute and state selectors, so the existing roles and data attributes are unchanged.
- **Test query.** Replace the `.evently-event-artwork` lookup in the catalog test with a `data-testid` on the artwork element.
- **Guards.** Add `web/test/styling.test.tsx`. It reads source files and fails if a migrated file still contains an `evently-` class name, and at the end if `index.css` contains any `.evently-` selector. Each migration task adds its files to the guard list first (Red) and then migrates them (Green). This gives the migration the same Red-Green-Refactor trail as feature work.
- **Visual parity.** Before the first conversion, capture the baseline (customer and admin, 320, 768 and 1440 CSS pixels, plus focus, confirmation and form-open states). After each task, recapture the screens it touched and compare. Measure horizontal overflow and the one-line price check in the browser.

### Documentation (FR-004, FR-005)

- Add a header comment to each non-test file in `api/src` and `web/src` stating its purpose and place in the app. Add short doc comments to exported components, hooks and functions whose contract is not obvious.
- Add *why* comments for the areas named in FR-005, found at these places: booking and event locking in `api/src/bookings` and `api/src/events`, the start-time boundary in `web/src/hooks/useUpcomingBoundary.ts` and the cancel and booking flows, token scoping in `web/src/App.tsx` and `web/src/context/EventPermissions.tsx`, exact INR arithmetic in `web/src/lib/bookingPrice.ts`, focus restoration in the management and bookings pages, and admin verification in `web/src/components/EventAdminGate.tsx`.
- Add `api/test/documentation.test.ts` and `web/test/documentation.test.ts`. They fail for any non-test source file without a header comment. Write them first and commit Red with the full file list failing, then add headers by area to reach Green.

## FR mapping

| FR | Component or contract |
| --- | --- |
| FR-001 | `index.css` theme and base rules, all components, pages and layouts under `web/src` |
| FR-002 | Existing suites, one test query change, `styling.test.tsx` guard |
| FR-003 | Baseline and after captures, browser overflow and focus checks |
| FR-004 | Header and doc comments in `api/src` and `web/src`, the two documentation tests |
| FR-005 | Targeted why-comments in the files listed above |
| FR-006 | Diff review at closeout, API changes limited to comments |

## Compatibility and risk

- Class order or specificity differences can change appearance. Captures after each task catch this, and fixes stay inside the task.
- Tailwind's preflight is already active, so form and heading resets are unchanged. Hand-written rules that relied on cascade order are converted together with the component that used them.
- Pure comment changes cannot alter behavior, and `tsc` plus the full suites run after each documentation task as the check.
- Rollback is a revert of the task's commits. No data or contract changes are involved.
