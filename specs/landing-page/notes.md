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

## T003 — Layouts, states, focus and review

- Browser checks against the local app and API: no horizontal overflow at 320, 390, 768 and 1440 CSS pixels; the status area keeps the page from moving when the status appears (document height 900 to 900, first capability block top 514 to 514, with the health response delayed by 1.2 seconds); the failed state shows the alert **Unable to connect to the API**; keyboard focus lands on the wordmark, **Create an account** and **Sign in** in that order, each with the light 2 pixel ring (`rgb(231, 218, 255)`) used on dark surfaces. The unconfigured state (no API address) is covered by a test, because the build reads the address at compile time.
- Review (spec and frontend standards, one read-only agent): **pass with gaps**, no failing requirement. Computed contrast ratios all pass AA: white on the plum about 15.3, the tagline color about 10.8, the status chip about 11.2, the failure alert about 6.9, muted text about 8.7 and 7.8. Every claim in the three capability blocks was traced to a real screen or route.
- Fixed after the review, test first (Red commit `2e2b23c`): the status area is now a persistent `aria-live="polite"` region so a status added to it is announced; a test guards the reserved `min-h-8` space; and the header wordmark link is at least 48 pixels tall (`py-2`, with the header's top padding reduced so the logo stays where it was). The web suite is at 144 tests.
- Noted, not changed: a health response with status 200 whose body is not `status: "ok"` leaves the status blank, which is the original behavior and was kept by the plan. "Live availability" and "see the exact total" are loose phrasings of availability that refreshes on booking and a total that is labelled an estimate in the booking form. The spec uses the same phrases, so they stay.

## T004 — Shipped and documented

- Pushed to `main`, and Vercel built it from the repository. The deployed bundle contains the new landing copy and has the API address baked in.
- Checked on the live site `https://event-ticket-booking-system-iqrah.vercel.app/` with a browser: at 390 and 1440 CSS pixels the `h1` is **Event Ticket Booking**, the status reads **API connected**, there are three capability regions and no horizontal overflow; an unknown path (`/some/unknown/page`) shows the landing page; **Sign in** goes to `/login` and **Create an account** goes to `/register`.
- The README has the landing page in its screenshot table (`docs/screenshots/00-landing-desktop.png` and `00-landing-mobile.png`), the feature list, the corrected test counts and the feature status table.
