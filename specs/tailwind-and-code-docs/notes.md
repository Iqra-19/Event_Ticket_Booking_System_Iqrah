# Tailwind styling and code documentation verification

## T001 — Theme tokens, guard and baseline

- Red commit `cf46e30` recorded the expected failure for the missing `@theme` palette. The second guard (migrated files contain no `evently-` classes) passed on an empty list and is retained as added coverage.
- Green added the `@theme` block to `web/src/index.css` with 14 colors and three radii (`control` 0.5rem, `card` 0.75rem, `panel` 0.875rem). The full web suite (131 tests), typecheck and build pass. The change adds tokens only, so no screen changes.
- Ruling: the guard resolves source files from the working directory. Under jsdom `import.meta.url` is an `http://` URL, so a file-URL lookup fails. The task's verify commands already run from `web/`.
- Ruling: the token set starts at 14 colors. Colors used once or twice in the current CSS (for example the lilac borders and soft backgrounds) become arbitrary values or new tokens in the task that migrates their component, and each addition is recorded here.
- Baseline: 48 captures (customer and admin, public screens, 320, 768 and 1440 CSS pixels) cover sign-in with and without errors, registration, both dashboards with a keyboard focus state, discovery, the booking panel, My Bookings with the cancellation confirmation open, the customer denied screen, management, edit, add seats, delete confirmation and creation. None shows horizontal overflow. They are stored in the session scratchpad, not in the repository, and the capture script is reused after each task.
