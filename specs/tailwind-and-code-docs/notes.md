# Tailwind styling and code documentation verification

## T001 — Theme tokens, guard and baseline

- Red commit `cf46e30` recorded the expected failure for the missing `@theme` palette. The second guard (migrated files contain no `evently-` classes) passed on an empty list and is retained as added coverage.
- Green added the `@theme` block to `web/src/index.css` with 14 colors and three radii (`control` 0.5rem, `card` 0.75rem, `panel` 0.875rem). The full web suite (131 tests), typecheck and build pass. The change adds tokens only, so no screen changes.
- Ruling: the guard resolves source files from the working directory. Under jsdom `import.meta.url` is an `http://` URL, so a file-URL lookup fails. The task's verify commands already run from `web/`.
- Ruling: the token set starts at 14 colors. Colors used once or twice in the current CSS (for example the lilac borders and soft backgrounds) become arbitrary values or new tokens in the task that migrates their component, and each addition is recorded here.
- Baseline: 48 captures (customer and admin, public screens, 320, 768 and 1440 CSS pixels) cover sign-in with and without errors, registration, both dashboards with a keyboard focus state, discovery, the booking panel, My Bookings with the cancellation confirmation open, the customer denied screen, management, edit, add seats, delete confirmation and creation. None shows horizontal overflow. They are stored in the session scratchpad, not in the repository, and the capture script is reused after each task.

## T002 — Layouts, wordmark and authentication

- Red commit `617d3de` recorded the expected guard failure for the five files. After migration the guard, all 131 web tests, typecheck and build pass. Rules for the shell, sidebar, navigation, account block, wordmark, skip link and authentication forms were removed from `index.css`, which shrank from 1,345 to 1,131 lines. The built CSS is 32.4 kB (baseline 29.2 kB, which still contains all legacy rules).
- Visual comparison: a pixel diff of 48 captures against the T001 baseline initially flagged layout drift and two real defects, both fixed before Green. The registration submit button had lost its styling, and the skip link padding was off. After the fixes, 45 of 48 captures are identical within a small tolerance.
- Ruling: Tailwind's named text sizes (`text-sm`) also set a line height, while the original CSS only set `font-size` and inherited the page's 1.5. Migrated code uses arbitrary sizes such as `text-[0.875rem]` and `py-[0.65rem]` where the original did not set a line height or used 0.65rem, so layouts stay pixel-identical. Later tasks follow the same rule.
- Ruling: global `:focus-visible` is in `@layer base`. Unlayered CSS beats Tailwind's layered utilities, so an unlayered rule stopped the sidebar's light focus ring from applying. Computed styles confirm violet rings on the skip link and content and light rings in the sidebar, as before.
- Ruling: the three keyboard-focus captures cannot be compared with the baseline. The baseline script pressed Tab before the page settled, so it captured different focus targets. The script now waits for the page first, and focus was checked directly through computed styles and the tab order (skip link, wordmark, then navigation).
- Ruling: the skip link target id `evently-content` became `main-content` so the guard, which rejects any `evently-` string, stays simple. No test or other code referenced the old id.
- New shared pieces: `components/TicketMark.tsx` (the ticket glyph with mask and star, used by the wordmark now and by cards and rows in later tasks) and `lib/authClasses.ts` (class strings shared by sign-in and registration). Legacy `--evently-*` variables are kept as `:root` aliases of the theme tokens until T007 removes them.

## T003 — Catalog components and discovery

- Red commit `fd0e351` recorded two expected failures: the guard for the four files and the artwork test, which now queries `data-testid="event-artwork"` through a role-scoped lookup. After migration, all 131 web tests, typecheck and build pass. Built CSS is 33.4 kB (it grows while utilities and not-yet-pruned legacy rules coexist; T007 records the final size) and `index.css` is 961 lines.
- Visual comparison: 45 of 48 captures are identical within tolerance. The remaining differences are sub-pixel anti-aliasing of the scaled ticket mark at 768 pixels and a 0.04% difference in a management heading at 320 pixels, both on screens migrated later. The three focus captures are covered in T002.
- Shared styles live in `lib/catalogClasses.ts` (page container, heading, results line, actions, panel, feedback, primary and secondary buttons, chip). Management, dashboard and booking screens reuse them as they migrate. Container queries (`@[30rem]:` and `@[59rem]:`) replace the `@container` rules, and `max-md:` with a `group` data attribute replaces the collapsed-filter media rule.
- Ruling: the unused `::before` cover-image rule and its `--evently-event-cover` variable were dropped. No code or data ever set the variable, and the fallback artwork is unchanged. If approved category artwork is added later, an `<img>` with `onError` fallback is the replacement.
- The CSS pruner (`prune_css.py`, kept outside the repository) removes only selectors whose classes no source or test file references. It removed 36 selectors, and shared classes stay until their last consumer migrates.

## T004 — Dashboard

- Red commit `e93ac77` recorded the expected guard failure for `pages/Dashboard.tsx`. After migration the guard, all 131 web tests, typecheck and build pass. `index.css` is 747 lines.
- Visual comparison: customer and admin dashboards at 320, 768 and 1440 CSS pixels match the baseline. The only differences are the sub-pixel ticket-mark rendering noted in T003.
- New shared strings: `lib/bookingClasses.ts` (the outlined booking button, reused by T005) and `eventGrid` in `lib/catalogClasses.ts`, which discovery and the dashboard now share. Count tiles take their color from a small helper (`countValueClass`) instead of attribute selectors, and the container-query rules became `@[34rem]:` and `@[36rem]:` variants on the page container.
- The pruner removed 36 selectors in this step, bringing the legacy rules for dashboard, welcome, counts, inventory preview and event cards out of `index.css`.

## T005 — Booking and booking history components

- Red commit `0a5d02c` recorded the expected guard failure for `EventBooking`, `BookingRow` and `MyBookings`. After migration, the guard, all 131 web tests, typecheck and build pass. `index.css` is 312 lines. The pruner removed 74 selectors.
- Visual comparison caught two layout regressions before Green, both fixed: the **Starts** row of a booking lost its two-column layout (a multi-line element my first replacement missed), which made My Bookings 63 px taller, and the compact history preview rows lost vertical centering that the original inherited from the wide-container rule. After the fixes, every booking screen matches the baseline at 320, 768 and 1440 CSS pixels, including the cancellation confirmation and the wide booking panel with its preview. The only remaining differences are the sub-pixel ticket-mark noise noted in T003.
- Row layout uses container-query variants (`@[38rem]:` for the full row and `@[52rem]:` for the preview), with a single `compact` switch inside `BookingRow`. The stepper, estimate and confirmation panel are plain utilities in `EventBooking`. New shared strings in `lib/bookingClasses.ts` cover the danger button, inline errors, the feedback panel and the stepper edge.

## T006 — Admin management and access screens

- Red commit `7c9a8c1` recorded the expected guard failure for `ManageEvents` and `EventAdminGate`. The other four admin files (`EventCreatePage`, both forms and `EventAccessDenied`) were already Tailwind-only and passed on first run, so they are recorded as added coverage. After migration, the guard, all 131 web tests, typecheck and build pass. `index.css` is 49 lines. Built CSS is 28.5 kB.
- Visual comparison: management, edit, add seats, delete, creation and the customer access-denied screen match the baseline at 320, 768 and 1440 CSS pixels. A one-pixel shift in the **Show filters** toggle at 320 pixels (a stray `items-center` added in T003) was fixed. The table-to-record reflow uses `@max-[52rem]:` variants, and the workspace uses `lg:` with data-attribute variants for the form-open states.
- Ruling: row dividers are computed per row (`index > 0`) as plain classes. A `tr + tr td` variant has higher specificity than the narrow-screen `border-0` reset and cannot be overridden by the container variant.
- Ruling: the Delete row action keeps its own `text-[#922346]` class instead of a `:last-child` rule.
- The only remaining differences from the baseline are the sub-pixel ticket-mark rendering at 768 pixels noted in T003. The cause is the order of individual `rotate` and `scale` properties, which commute for a uniform scale and differ only in rounding.

## T007 — Residual CSS and final guard

- Red commit `0e6ba6d` recorded the expected failure for the stylesheet guard, which found the temporary `--evently-*` compatibility variables. The source-tree guard (no `evently-` string in any non-test file under `src`) passed on first run and is retained as added coverage. After removing the variables, the full web suite (133 tests), typecheck and build pass.
- `web/src/index.css` is now 33 lines: the Tailwind import, the `@theme` block (14 colors and three radii) and one `@layer base` rule for the keyboard focus outline. It was 1,345 lines before the migration. The production CSS bundle is 28.3 kB, down from the 29.2 kB baseline.
- Retained rules and their reasons: `@theme` supplies the palette and radii as utilities, and the base `:focus-visible` outline gives every focusable control the brand ring, which components override only in the sidebar. No `prefers-reduced-motion` rule exists because the application defines no transitions or animations.
- The visual set still matches the T001 baseline, apart from the sub-pixel ticket-mark noise recorded in T003. Nothing in the migration added colors beyond the 14 tokens, so one-off lilac and tint values remain as arbitrary values in the components that use them.
