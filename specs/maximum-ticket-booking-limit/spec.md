---
feature: maximum-ticket-booking-limit
status: approved
owner: ~
created: 2026-12-22
approved-by: requester
approved-date: 2026-12-22
---

# Maximum ticket booking limit

As an event manager, I want each customer to book at most five tickets per event so that more customers have a fair chance to attend.

The requester approved Q1–Q8 on 2026-12-22. The limit is fixed. Admin configuration and partial fulfilment are out of scope.

## Functional requirements

- FR-001. The API must allow an otherwise eligible purchase up to five tickets and reject any single request above five.
- FR-002. Sum confirmed ticket quantities across requests. Accept only when that sum plus the requested quantity is at most five.
- FR-003. Scope the sum to the authenticated account and event ID. The same rule applies to admins booking tickets.
- FR-004. Reject the entire excess request without changing seats or booking records. Return HTTP 409 with `error.code` set to `BOOKING_LIMIT_EXCEEDED` and `error.message` set to “You can book a maximum of 5 tickets per event.”
- FR-005. Cancellation releases the cancelled quantity. Preserve existing over-limit bookings and block purchases until the confirmed total falls below five.
- FR-006. Concurrent purchases and cancellations must produce a result consistent with processing them one at a time.
- FR-007. Preserve authentication, input validation, missing and started event errors, then insufficient seats, before evaluating the cap. Preserve successful pricing, inventory and receipt behavior.
- FR-008. Display the server message in the booking panel and allow correction. Keep existing seat-based quantity controls.
- FR-009. Block known excess quantities before submission and show the remaining allowance when history is available.

## Acceptance criteria

Unless specified, the account is signed in and the event is upcoming with sufficient seats. All limit rejections include FR-004's response and unchanged database state.

| ID | Given | When | Then |
| --- | --- | --- | --- |
| AC-01 | No prior tickets | Request 5 | Return 201, charge exactly five unit prices and deduct five seats |
| AC-02 | No prior tickets | Request 6 | Reject for the limit |
| AC-03 | 3 confirmed | Request 2 | Accept and reach 5 |
| AC-04 | 3 confirmed | Request 3 | Reject without filling the remaining 2 |
| AC-05 | 5 confirmed | Request 1 | Reject for the limit |
| AC-06 | Two confirmed purchases of 2 | Request 2 | Reject based on 4 existing tickets |
| AC-07 | A holds 5 for event X | A requests 5 for Y or B requests 5 for X | Each independent request succeeds |
| AC-08 | An admin holds 5 | Admin requests 1 more for that event | Reject for the limit |
| AC-09 | Confirmed purchases of 3 and 2 | Cancel the 3 and request 3 again | Accept and reach 5 confirmed |
| AC-10 | Legacy purchases of 4 and 3 | Request 1, cancel the 3, then request 1 | Reject first, preserve history, then accept |
| AC-11 | No holdings and 20 seats | Same account concurrently requests 3 and 3 | One 201, one limit rejection, one booking and 17 seats left |
| AC-12 | No holdings and 20 seats | Same account concurrently requests 2 and 3 | Two successes, 5 confirmed and 15 seats left |
| AC-13 | Missing, zero, negative, fractional or nonnumeric quantity | Submit | Return existing 400 validation error |
| AC-14 | Missing event, started event or only 2 available seats | Request 6 | Return existing event-not-found, started or insufficient-seats error respectively |
| AC-15 | Server rejects an excess request | Panel receives the response | Announce the exact message, show no receipt and allow retry |
| AC-16 | Customer holds 4 or 1 confirmed tickets | Enter 2 or 5 respectively | Show remaining allowance, block submission and allow correction to exactly five total |
