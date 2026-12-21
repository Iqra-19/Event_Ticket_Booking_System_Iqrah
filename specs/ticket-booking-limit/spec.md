---
feature: ticket-booking-limit
status: approved
owner: ~
created: 2026-12-21
approved-by: requester
approved-date: 2026-12-21
---

# Maximum ticket booking limit per user

## Context and outcome

Evently checks available seats on each purchase. A customer can currently take more than five seats by making one large purchase or several smaller ones. To give other customers a fair opportunity, every signed-in user may book at most five tickets per event across all successful purchases.

## Functional requirements

For each request, add the requested quantity to the sum of tickets across the user's previous successful bookings for that event. Reject the entire request if the result exceeds five. Enforce this at the booking API even when a customer bypasses the web interface.

Unless stated otherwise, the customer is signed in, the event is upcoming, enough seats remain for all requests, and all other validations pass. Success means one new confirmed booking at the existing price calculation and a seat deduction equal to the requested quantity.

| ID | Story | Given | When | Then |
| --- | --- | --- | --- | --- |
| FR-001 | TL-01 | The customer has no tickets for the event | They request one | The booking succeeds and their total is one. |
| FR-002 | TL-02 | The customer has no tickets for the event | They request five | The booking succeeds and their total is five. |
| FR-003 | TL-03 | The customer has no tickets for the event | They request six | The API rejects the request for exceeding the limit. |
| FR-004 | TL-04 | The customer has three tickets | They request two more | The booking succeeds and their total is five. |
| FR-005 | TL-05 | The customer has three tickets | They request three more | The API rejects all three tickets. |
| FR-006 | TL-06 | The customer has five tickets | They request one more | The API rejects the request. |
| FR-007 | TL-07 | The customer has five tickets for A and none for B | They request five for B | The booking succeeds and they have five for each event. |
| FR-008 | TL-08 | User A has five tickets and user B has none for the same event | B requests five | The booking succeeds and each user has five. |
| FR-009 | TL-09 | The customer has three tickets and at least four seats remain | They submit two simultaneous requests for two tickets each | Exactly one succeeds and the other returns a limit error. Only one new booking exists, two seats are deducted and the customer's total is five. |
| FR-010 | TL-10 | Existing bookings and available seats are recorded | The API rejects an over-limit request | No booking is created, all previous records are unchanged and the seat count stays the same. |
| FR-011 | TL-11 | A request exceeds the limit | The API rejects it | The response explains that each customer can book at most five tickets per event, including previous bookings. |
| FR-012 | TL-11 | The customer submits a booking in Evently | The API returns a limit error | The booking interface displays the server's explanation and shows no success confirmation. |
| FR-013 | TL-05 | Two previous bookings contain one and two tickets respectively for the same user and event | The customer requests three more | The API rejects the request because the combined total would be six. |
| FR-014 | Existing rules | The customer has three tickets and only one seat remains | They request two | The existing insufficient seats error applies and no purchase occurs. |

## Non-goals

- Changes to cancellation, including deciding whether cancellation restores a customer's allowance. The scenarios above involve no cancellations.
- Altering past purchases, introducing configurable limits, or changing authentication, pricing, start-time checks or seat allocation rules.

## Verification at implementation review

Follow the [milestone workflow](../../docs/ai-engineering-workflow.md#story-3-and-later-milestones) one test at a time. Run the test first, verify the expected failure and commit Red before changing behavior. Make the minimum change, pass the focused test and relevant suite, then commit Green. Verify and commit any refactor separately. Record tests that already pass as coverage.

Preserve the story's cycle order. Within each cycle, finish each case before starting another.

1. Reject six tickets and check the API explanation (TL-03, TL-11).
2. Allow exactly five and a first single ticket (TL-02, TL-01).
3. Count previous purchases, including multiple records and a customer already at five (TL-05, TL-06).
4. Allow the remaining two tickets and check seat availability (TL-04, FR-014).
5. Verify event and user isolation separately (TL-07, TL-08).
6. Compare persisted bookings and seat counts before and after rejection (TL-10).
7. Exercise simultaneous requests against the database with enough seats for both (TL-09).
8. Verify the customer sees the API explanation in the booking interface (TL-11).

Completion requires evidence for every requirement, passing backend and frontend regression suites, and review for consistency with Evently's existing architecture.

## Review

The requester approved this specification in the feature conversation on 2026-12-21. Cancellation policy remains outside scope.
