# Maximum ticket booking limit — verification

The requester verified T001 and T002 and approved Green. Both refactor reviews found no necessary changes.

T003–T005 added six integration cases. All passed on the first run against the existing implementation. No production edits or refactors were needed. Counts below include repeated regression coverage.

| Task | API checks | Result |
| --- | --- | --- |
| T003 | Booking limits including independent accounts, events and admin purchases | 8/8 passed |
| T004 | Booking limits and cancellation including legacy holdings of seven | 21/21 passed |
| T005 | Booking limits and transaction isolation with both purchases queued | 14/14 passed |

From 20 seats, concurrent 3 + 3 left 17 seats and one booking. Concurrent 2 + 3 left 15 seats and two bookings. API typecheck passed.

## T006 and T007

- T006 passed 71/71 Events tests. The panel announced the limit, withheld the receipt and submitted the corrected quantity on retry.
- T007 passed 19/19 booking input tests, including six tickets for missing, started and understocked events. Both tasks added first-run coverage without production changes.
- Final standard runs passed 152/152 API tests and 145/145 web tests. Both typechecks and the web build passed. Earlier API runs scored 150/152 and 151/152 with five-second timeouts observed in exported-session and migration rollback checks. No timeout settings or assertions were relaxed.

## T008 — Requester follow-up to Q7
Four frontend cases reproduced the enabled submit button. The panel now checks full loaded history. The API remains authoritative during loading, failures or concurrent changes. All 14 booking-limit tests passed, including both requested examples. All 149 web tests passed on rerun after a cancellation focus failure. Both typechecks and web build passed.
