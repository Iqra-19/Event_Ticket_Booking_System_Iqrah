# Test report

Generated from fresh runs on 2026-12-13 with Node v24.14.1 and npm 11.11.0. Regenerate it with the commands in [How to regenerate](#how-to-regenerate).

## Summary

| Suite | Test files | Tests | Passed | Failed | Skipped | Statements | Branches | Functions | Lines |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| API | 25 | 138 | 138 | 0 | 0 | 89.9% | 90.8% | 100% | 89.9% |
| Web | 9 | 142 | 142 | 0 | 0 | 98.54% | 92.99% | 99.15% | 98.54% |

## API tests (`api/`)

Command: `cd api && npm run test:coverage`.

| Test file | Tests | Passed | Failed | Skipped |
| --- | --- | --- | --- | --- |
| `test/auth-fixtures.test.ts` | 3 | 3 | 0 | 0 |
| `test/auth-login.integration.test.ts` | 12 | 12 | 0 | 0 |
| `test/auth-me.integration.test.ts` | 14 | 14 | 0 | 0 |
| `test/auth-register.integration.test.ts` | 19 | 19 | 0 | 0 |
| `test/booking-transaction.test.ts` | 2 | 2 | 0 | 0 |
| `test/bookings-cancel.integration.test.ts` | 11 | 11 | 0 | 0 |
| `test/bookings-create.integration.test.ts` | 1 | 1 | 0 | 0 |
| `test/bookings-history.integration.test.ts` | 4 | 4 | 0 | 0 |
| `test/bookings-input.integration.test.ts` | 17 | 17 | 0 | 0 |
| `test/bookings-schema.integration.test.ts` | 1 | 1 | 0 | 0 |
| `test/database-config.test.ts` | 2 | 2 | 0 | 0 |
| `test/database.integration.test.ts` | 1 | 1 | 0 | 0 |
| `test/documentation.test.ts` | 2 | 2 | 0 | 0 |
| `test/events-add-seats.integration.test.ts` | 4 | 4 | 0 | 0 |
| `test/events-create-validation.test.ts` | 10 | 10 | 0 | 0 |
| `test/events-create.integration.test.ts` | 7 | 7 | 0 | 0 |
| `test/events-delete.integration.test.ts` | 2 | 2 | 0 | 0 |
| `test/events-edit.integration.test.ts` | 2 | 2 | 0 | 0 |
| `test/events-list.integration.test.ts` | 3 | 3 | 0 | 0 |
| `test/events-schema.integration.test.ts` | 1 | 1 | 0 | 0 |
| `test/events-search.integration.test.ts` | 6 | 6 | 0 | 0 |
| `test/health.test.ts` | 1 | 1 | 0 | 0 |
| `test/migrate.integration.test.ts` | 5 | 5 | 0 | 0 |
| `test/prompts.test.ts` | 4 | 4 | 0 | 0 |
| `test/seed-demo-admin.integration.test.ts` | 4 | 4 | 0 | 0 |

### API coverage

```text
-------------------|---------|----------|---------|---------|-------------------
File               | % Stmts | % Branch | % Funcs | % Lines | Uncovered Line #s 
-------------------|---------|----------|---------|---------|-------------------
All files          |    89.9 |     90.8 |     100 |    89.9 |                   
 src               |   78.08 |    85.55 |     100 |   78.08 |                   
  app.ts           |    93.1 |    71.42 |     100 |    93.1 | 17-18             
  auth.ts          |   92.05 |    89.83 |     100 |   92.05 | ...48-151,189-192 
  ...ase-config.ts |     100 |       80 |     100 |     100 | 8                 
  database.ts      |     100 |      100 |     100 |     100 |                   
  migrate-cli.ts   |       0 |      100 |     100 |       0 | 2-19              
  migrate.ts       |   97.87 |       75 |     100 |   97.87 | 62                
  ...demo-admin.ts |       0 |      100 |     100 |       0 | 4-44              
 src/bookings      |   97.12 |    90.47 |     100 |   97.12 |                   
  book.ts          |   96.66 |     87.5 |     100 |   96.66 | 94-95             
  cancel.ts        |     100 |     92.3 |     100 |     100 | 31                
  router.ts        |   95.34 |     92.3 |     100 |   95.34 | 35-36             
 src/database      |   89.47 |       60 |     100 |   89.47 |                   
  transaction.ts   |   89.47 |       60 |     100 |   89.47 | 22-23             
 src/events        |   99.23 |    96.46 |     100 |   99.23 |                   
  router.ts        |   99.23 |    96.46 |     100 |   99.23 | 189-190           
-------------------|---------|----------|---------|---------|-------------------
```

## Web tests (`web/`)

Command: `cd web && npm run test:coverage`.

| Test file | Tests | Passed | Failed | Skipped |
| --- | --- | --- | --- | --- |
| `src/App.test.tsx` | 4 | 4 | 0 | 0 |
| `src/Registration.test.tsx` | 15 | 15 | 0 | 0 |
| `src/Session.test.tsx` | 17 | 17 | 0 | 0 |
| `test/Bookings.test.tsx` | 18 | 18 | 0 | 0 |
| `test/Dashboard.test.tsx` | 5 | 5 | 0 | 0 |
| `test/Events.test.tsx` | 70 | 70 | 0 | 0 |
| `test/Home.test.tsx` | 6 | 6 | 0 | 0 |
| `test/documentation.test.ts` | 2 | 2 | 0 | 0 |
| `test/styling.test.tsx` | 5 | 5 | 0 | 0 |

### Web coverage

```text
-------------------|---------|----------|---------|---------|-------------------
File               | % Stmts | % Branch | % Funcs | % Lines | Uncovered Line #s 
-------------------|---------|----------|---------|---------|-------------------
All files          |   98.54 |    92.99 |   99.15 |   98.54 |                   
 src               |   94.11 |    88.23 |     100 |   94.11 |                   
  App.tsx          |   94.11 |    88.23 |     100 |   94.11 | 24-25,40          
 src/components    |   99.83 |    94.48 |   96.77 |   99.83 |                   
  BookingRow.tsx   |     100 |      100 |     100 |     100 |                   
  ...ogFilters.tsx |     100 |    97.43 |    87.5 |     100 | 80                
  ...ogResults.tsx |     100 |      100 |     100 |     100 |                   
  ...essDenied.tsx |     100 |      100 |     100 |     100 |                   
  ...AdminGate.tsx |     100 |      100 |     100 |     100 |                   
  EventBooking.tsx |   99.34 |    87.67 |     100 |   99.34 | 94                
  EventCard.tsx    |     100 |      100 |     100 |     100 |                   
  ...tailsForm.tsx |     100 |    97.01 |     100 |     100 | 24,135            
  ...ntoryForm.tsx |     100 |    93.54 |     100 |     100 | 25,38             
  ...yWordmark.tsx |     100 |      100 |     100 |     100 |                   
  TicketMark.tsx   |     100 |      100 |     100 |     100 |                   
 src/context       |   97.01 |    91.89 |     100 |   97.01 |                   
  ...rmissions.tsx |   97.01 |    91.89 |     100 |   97.01 | 80-81             
 src/hooks         |   97.14 |     87.8 |     100 |   97.14 |                   
  ...Submission.ts |     100 |      100 |     100 |     100 |                   
  ...ingHistory.ts |   92.18 |    81.25 |     100 |   92.18 | 36-38,41-42       
  useCatalog.ts    |     100 |    89.74 |     100 |     100 | 55,68,90          
  ...ngBoundary.ts |     100 |      100 |     100 |     100 |                   
 src/layouts       |     100 |      100 |     100 |     100 |                   
  AuthLayout.tsx   |     100 |      100 |     100 |     100 |                   
  ...dInLayout.tsx |     100 |      100 |     100 |     100 |                   
 src/lib           |   96.38 |    89.65 |     100 |   96.38 |                   
  authClasses.ts   |     100 |      100 |     100 |     100 |                   
  ...ingClasses.ts |     100 |      100 |     100 |     100 |                   
  bookingPrice.ts  |     100 |      100 |     100 |     100 |                   
  ...logClasses.ts |     100 |      100 |     100 |     100 |                   
  ...Navigation.ts |       0 |        0 |       0 |       0 |                   
  eventDateTime.ts |     100 |      100 |     100 |     100 |                   
  eventWrite.ts    |   86.95 |       80 |     100 |   86.95 | 27-29             
 src/pages         |   98.35 |    93.45 |     100 |   98.35 |                   
  Dashboard.tsx    |     100 |     98.3 |     100 |     100 | 144               
  ...reatePage.tsx |     100 |      100 |     100 |     100 |                   
  Events.tsx       |   96.15 |    88.23 |     100 |   96.15 | 45-47             
  Home.tsx         |     100 |      100 |     100 |     100 |                   
  Login.tsx        |    92.4 |     87.5 |     100 |    92.4 | 35-37,56-58       
  ManageEvents.tsx |     100 |    95.83 |     100 |     100 | 29,109,145        
  MyBookings.tsx   |   99.09 |    87.23 |     100 |   99.09 | 81                
  Registration.tsx |   96.73 |       96 |     100 |   96.73 | 39-41             
-------------------|---------|----------|---------|---------|-------------------
```

## Live and browser verification

These checks run against the real API and database and are recorded in the feature notes, not in the automated suites.

| Check | Result | Evidence |
| --- | --- | --- |
| Role-to-role walkthrough through the live API with disposable events | Pass: booking two of five seats left three, an admin price edit kept the original booking total, adding seats and cancelling restored seats, delete returned `409 EVENT_HAS_BOOKINGS` with confirmed and with cancelled history, an unbooked event deleted with `204`, and a customer create attempt returned `403` | [Evently T012 notes](../specs/evently-ui-redesign/notes.md#t012--responsive-layouts-and-role-to-role-effects) |
| Customer and admin screens at 320, 768 and 1440 CSS pixels in Chrome | Pass: no horizontal overflow, 48 captures diffed pixel by pixel against a baseline after every styling change | [Tailwind notes](../specs/tailwind-and-code-docs/notes.md) |
| Keyboard walk: focus order, visible rings, cancellation confirmation and Escape restoration, reduced-motion emulation | Pass | [Tailwind T010 notes](../specs/tailwind-and-code-docs/notes.md#t010--parity-reviews-and-closeout) |
| Migration runner against the real test database | Pass: first run recorded the three existing tables, second run applied nothing | [Submission T002 notes](../specs/submission-deliverables/notes.md#t002--migration-runner-and-production-start) |
| Spec and frontend standards reviews | Findings fixed or recorded as deferrals | The Evently and Tailwind feature notes |

## Test-first evidence

The history shows the Red-Green pattern the assessment asks for. Each feature task commits a failing test first (`test(...)`), then the implementation (`feat(...)`, `fix(...)` or `refactor(...)`).

| Commit type | Count |
| --- | --- |
| `test` | 117 |
| `feat`, `fix`, `refactor` | 101 |
| `docs`, `chore` | 101 |
| All commits | 320 |

Run `git log --oneline` to see the pairs. Examples: the Tailwind guard tests precede every component migration, and the migration runner's four tests failed against a stub before the implementation existed. A fifth regression test, which catches the pooled-connection `search_path` leak, was committed failing before its fix.

## Known gaps

- `src/seed-demo-admin.ts` and `src/migrate-cli.ts` report 0% in the API coverage. The seed script is exercised by an integration test that runs it as a separate process, which in-process coverage cannot see. The migration CLI is a thin entry point around `runMigrations`, which has its own tests, and was verified by running it against the test database.
- `web/src/lib/catalogNavigation.ts` contains only a type, so it has nothing to measure.
- `src/server.ts` (API) and `src/main.tsx` (web) are excluded from coverage because they only start the listener and mount the app.
- Visual layout, hover and focus styling are checked in the browser. jsdom cannot compute them, so the unit tests do not cover them.
- There is no screen reader pass, and there is no continuous integration pipeline. Both suites run locally.
- The API integration tests need a PostgreSQL database in `TEST_DATABASE_URL`. They create and clean up their own rows and use a throwaway schema for migration tests.

## How to regenerate

From the repository root:

```sh
cd api && npm ci && npm run test:coverage
cd ../web && npm ci && npm run test:coverage
```

`api/.env` must contain `TEST_DATABASE_URL`, as described in the [README](../README.md). Coverage reports are also written as HTML to `api/coverage/` and `web/coverage/`, which Git ignores. The tables above are copied from the text output of those runs.
