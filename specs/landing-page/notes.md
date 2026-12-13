# Landing page verification

## T001 — Home screen moved

- The home screen and its health check moved unchanged from `App.tsx` to `pages/Home.tsx`, and `/` is now an explicit route above the `*` fallback, which still renders the same screen. This is a refactor: the full web suite of 136 tests passes with no test edits, and typecheck passes.
- The four existing home tests (`WEB-01` to `WEB-04`) cover the heading, the exact health request and both status messages. They keep their selectors, which is why the new design keeps `Event Ticket Booking` as its `h1`.
