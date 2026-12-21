# Ticket limit verification

## T001 — 2026-12-21

- Red `fff6081`. TL-T001 received 201 when expecting 409 for six tickets with ten seats available.
- Green `92bb378`. The focused test passed with the expected code and explanation. Existing price coverage now uses five tickets at the maximum unit price. Requests beyond the integer range exercise limit precedence over insufficient seats.
- The first API run passed 133/139. Booking input and prompt checks passed on retry. Test setup `5d9cdcd` fixed Windows migration fixture paths. The full API rerun passed 139/139 with `npm test -- --maxWorkers=4 --testTimeout=60000`. Typecheck passed.
- Extracted MAX_TICKETS_PER_USER_PER_EVENT and reused it in the message. Rechecked the focused TL-T001 case and API typecheck after refactoring. Prior purchases are addressed in T003.

## T002 — 2026-12-21

The five-ticket case passed on its first run, followed by the one-ticket case on its first run. Both add coverage for the 201 response, persisted quantity and remaining seats. No production changes were needed. TL-T002 passed 2/2, API typecheck passed and the four-worker API suite passed 141/141 with a 60-second timeout.
