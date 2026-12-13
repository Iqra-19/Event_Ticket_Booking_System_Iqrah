---
feature: landing-page
status: approved
owner: ~
created: 2026-12-13
approved-by: requester
approved-date: 2026-12-13
---

# Landing page

## Context and outcome

The home page at `/` is the first screen a visitor sees on the deployed application. It is still the original connection-check placeholder: an unstyled heading, the API status line and two plain links. It does not say what Evently is, and it does not match the rest of the application.

This feature gives `/` a designed landing page in the established Evently style. It explains the product, offers the two actions a visitor needs (create an account or sign in), and keeps the API connection status that deployment checks rely on. It changes no API, route, session or booking behavior.

## Functional requirements

| ID | Requirement | Acceptance criterion |
| --- | --- | --- |
| FR-001 | Introduce the product and offer the entry actions | **Given** a visitor opens `/`, **when** the page loads, **then** it shows the Evently wordmark, one top-level heading that states what the product does, a short supporting paragraph, a primary **Create an account** link to `/register` and a secondary **Sign in** link to `/login`. |
| FR-002 | Explain what each role can do | **Given** the landing page, **when** a visitor scrolls, **then** short blocks describe browsing and filtering events, booking and cancelling tickets with live availability, and event and seat management for admins. The copy matches behavior the application actually has. |
| FR-003 | Keep the API connection status | **Given** the API address is configured, **when** the page loads, **then** it shows **API connected** after a successful health check and **Unable to connect to the API** (as an alert) after a failure, with the same wording the tests and deployment checks use. The status does not shift the layout when it appears. With no API address configured, no status is shown. |
| FR-004 | Work at every width and for assistive technology | **Given** widths of 320, 768 and 1440 CSS pixels, **when** the page is viewed, **then** content reflows with no horizontal scrolling or overlap. There is one `h1`, landmarks for header, main and footer, visible keyboard focus, text and controls meeting contrast guidance, and a status that is announced politely. |
| FR-005 | Match the application's design system | **Given** the existing theme, **when** the page is built, **then** it uses the Evently Tailwind tokens, the existing wordmark and ticket mark, and the shared class strings where they apply. It adds no custom stylesheet rules, and the styling guard test still passes. |
| FR-006 | Change nothing outside the home screen | **Given** the existing routes and tests, **when** the feature is complete, **then** every existing test passes, the API and routes are unchanged, and unknown paths that rendered the home page before still do. |

## Non-goals

- Public browsing of events. The events API requires a signed-in user, and public discovery was excluded from the redesign.
- Marketing copy beyond what the application does, testimonials, pricing, analytics or tracking.
- New images or illustrations. The existing ticket mark is the only artwork.
- Changes to sign-in, registration, sessions or any API.
- A different treatment for signed-in visitors. They see the same page.

## Verification at implementation review

- `npm test`, `npm run typecheck` and `npm run build` pass in `web/`, including the guard tests.
- Captures at 320, 768 and 1440 CSS pixels show no overflow, a visible focus state on each link, and both API status states (connected and failed).
- The deployed page shows **API connected** after the change, and the README gains a landing page screenshot.
- The spec and frontend standards reviews run before the feature is marked complete.

## Decisions recorded

Recorded on 2026-12-13 when the requester asked for the landing page to be the default root route.

- `/` is the landing page and `/login` stays the sign-in screen. Unknown addresses still fall back to the landing page.
- A signed-in visitor sees the same page, with no **Go to dashboard** link (the recommended answer, not objected to).
- The visual direction is a plum hero band with the lavender workspace below (the recommended answer, not objected to).
- Ruling: the existing test `WEB-01` requires the top-level heading to read exactly **Event Ticket Booking**. FR-006 keeps existing tests unmodified, so that remains the `h1` (the product name) and the tagline that says what the product does sits directly beneath it.
