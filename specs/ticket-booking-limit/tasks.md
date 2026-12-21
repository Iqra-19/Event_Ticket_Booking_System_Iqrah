---
feature: ticket-booking-limit
status: approved
approved-by: requester
approved-date: 2026-12-21
---

# Ticket limit implementation

Follow the [approved plan](plan.md) and [milestone workflow](../../docs/ai-engineering-workflow.md#story-3-and-later-milestones). Confirm the isolated TEST_DATABASE_URL in api/.env before integration tests. Use owned fixtures only.

Dependency order is T001 → T002 → T003 → T004 → T005 → T006 → T007 → T008.

Prefix test names with the indicated TL-Txxx label. For each scenario run its focused command with the full case name first. Commit the expected assertion failure before changing production code. Record immediate passes as coverage. After minimal changes rerun the focused test, npm test and npm run typecheck in the affected package. Commit Green and verified refactors separately. Push verified milestones, update task and tracker counts and record evidence in notes.md.

## [x] T001 — Reject six with ten seats available. Expect 409, TICKET_LIMIT_EXCEEDED and the five-ticket explanation.

- Depends on no prior task.
- Satisfies: [FR-003](spec.md#functional-requirements), [FR-011](spec.md#functional-requirements)
- Verify: In api run `npm test -- test/bookings-create.integration.test.ts -t "TL-T001"` and confirm the outcomes above.

## [x] T002 — Book five and one in separate fresh events. Expect 201, correct quantities and seat deductions.

- Depends on T001.
- Satisfies: [FR-002](spec.md#functional-requirements), [FR-001](spec.md#functional-requirements)
- Verify: In api run `npm test -- test/bookings-create.integration.test.ts -t "TL-T002"` and confirm the outcomes above.

## [x] T003 — Sum prior purchases after locking. Reject 3+3, (1+2)+3 and 5+1 with the limit conflict.

- Depends on T002.
- Satisfies: [FR-005](spec.md#functional-requirements), [FR-013](spec.md#functional-requirements), [FR-006](spec.md#functional-requirements)
- Verify: In api run `npm test -- test/bookings-create.integration.test.ts -t "TL-T003"` and confirm the outcomes above.

## [ ] T004 — Allow 3+2 with enough seats. With one seat left expect INSUFFICIENT_SEATS and no purchase.

- Depends on T003.
- Satisfies: [FR-004](spec.md#functional-requirements), [FR-014](spec.md#functional-requirements)
- Verify: In api run `npm test -- test/bookings-create.integration.test.ts -t "TL-T004"` and confirm the outcomes above.

## [ ] T005 — After five, allow five on another event and separately allow another user five on the original event.

- Depends on T004.
- Satisfies: [FR-007](spec.md#functional-requirements), [FR-008](spec.md#functional-requirements)
- Verify: In api run `npm test -- test/bookings-create.integration.test.ts -t "TL-T005"` and confirm the outcomes above.

## [ ] T006 — Compare persisted rows and availability around a rejected purchase. Expect identical state.

- Depends on T005.
- Satisfies: [FR-010](spec.md#functional-requirements)
- Verify: In api run `npm test -- test/bookings-create.integration.test.ts -t "TL-T006"` and confirm the outcomes above.

## [ ] T007 — Race two requests for two after three purchased using the plan’s lock barrier. Verify one 201, one limit conflict, five tickets held and two seats deducted.

- Depends on T006.
- Satisfies: [FR-009](spec.md#functional-requirements)
- Verify: In api run `npm test -- test/bookings-create.integration.test.ts -t "TL-T007"` and confirm the outcomes above.

## [ ] T008 — Mock the limit conflict in EventBooking. Verify the server message, usable form, unchanged seats and no receipt. Run npm run build in web.

- Depends on T007.
- Satisfies: [FR-012](spec.md#functional-requirements)
- Verify: In web run `npm test -- test/Events.test.tsx -t "TL-T008"` and confirm the outcomes above.
