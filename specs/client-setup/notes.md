# Story 2 — Notes

## 2026-12-11 — WEB-01

The requester scoped this milestone to WEB-01. T003 depends on the verified scaffold because its heading test renders without API configuration. T002 remains a prerequisite for WEB-02 alongside T003. The plan and task dependencies reflect that sequence.

The [WEB-01 task](tasks.md#t003--web-01-show-the-app-heading) records the observed Red failure, Green verification, and both commit IDs.

## 2026-12-11 — WEB-02

The [WEB-02 task](tasks.md#t004--web-02-show-a-successful-connection) records the zero-call Red failure and the passing Green checks. Live browser verification is tracked in T007.

## 2026-12-11 — WEB-03

The [WEB-03 task](tasks.md#t005--web-03-show-an-unreachable-api) records the missing-message Red failure and passing Green checks for the mocked network rejection.

## 2026-12-11 — WEB-04

The [WEB-04 task](tasks.md#t006--web-04-show-an-http-failure) records the first-run failure and passing Green checks. The response mock resolved with HTTP 500 and a valid success-shaped JSON body. The existing HTTP status check returned early at Red. Green sets the failure state before that return.
