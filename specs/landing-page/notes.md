# Landing page verification

## T001 — Home screen moved

- The home screen and its health check moved unchanged from `App.tsx` to `pages/Home.tsx`, and `/` is now an explicit route above the `*` fallback, which still renders the same screen. This is a refactor: the full web suite of 136 tests passes with no test edits, and typecheck passes.
- The four existing home tests (`WEB-01` to `WEB-04`) cover the heading, the exact health request and both status messages. They keep their selectors, which is why the new design keeps `Event Ticket Booking` as its `h1`.

## T002 — Landing page built

- Red commit `0d9a00a` recorded four expected failures (tagline, feature blocks, landmarks and status roles). Two tests passed on first run (no status and no request without an API address, and the root and unknown-path routes) and are retained as added coverage. After the build, the six landing tests, the four original home tests (unmodified) and the full web suite of 142 tests pass, with typecheck and the production build clean. The styling and documentation guards pass.
- The page is a plum header and hero (wordmark, the `h1` **Event Ticket Booking**, the tagline, **Create an account** as a white primary link and **Sign in** as an outline link, and the status), a row of three labelled capability blocks on the lavender background, and a footer. It uses only tokens, utilities and the existing wordmark, ticket mark and panel class. No stylesheet rules were added.
- Ruling: as recorded in the spec, the `h1` stays **Event Ticket Booking** because the existing `WEB-01` test requires that exact name. The descriptive tagline sits directly beneath it.
- Ruling: the connected status is a `role="status"` element inserted when the health check succeeds, and the failure is a `role="alert"`, because the tests require no status element when no address is configured. The status area has a reserved minimum height so the arrival of the message does not move the page.
- Focus rings inside the dark header and hero use the sidebar's light ring color, since the violet default is too dark on plum.
