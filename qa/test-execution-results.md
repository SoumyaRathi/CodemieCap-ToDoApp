# CAP-14 QA Test Execution Results

- Story: CAP-14 (Add Todo details view, modal) - https://soumyarathi57.atlassian.net/browse/CAP-14
- PR: https://github.com/SoumyaRathi/CodemieCap-ToDoApp/pull/12 (branch `CAP-14`)
- Tested commit SHA: `01b74d1fc44b3c7e820e4b4fe288eedd8ea1420a` ("CAP-14: fix review blockers"). This is the application code under test. The new test files and this report are added in a later commit that changes no application code.
- PR comment with this summary: see the "PR comment" section at the bottom.
- Run date: 2026-12-13 (local time UTC+05:30)

**QA Status: BLOCKED** - 1 E2E test fails because of a real layout defect (see "Defect found").

## Environment

- OS: Windows 11 Enterprise 10.0.26200, PowerShell
- Node v24.21.0, npm 11.19.0
- jest 30.5.2, supertest 6.3.3, @playwright/test 1.65.1, Chromium (headless, Desktop Chrome 1280x720, locale en-US, timezone UTC)
- Data isolation: API tests and the E2E server (`tests/e2e/server.js`, port 3100, started by the Playwright `webServer` config) use temp-dir copies through `TODOS_FILE`, `USERS_FILE`, `SESSIONS_FILE`. The repo's real JSON files are untouched. Each test signs up a unique random user.
- No application refactor or new dependency was needed: `todoServer.js` already exports `app` and listens only when run directly, and Jest/Supertest/Playwright and the `test`, `test:api`, `test:e2e` scripts already existed.
- Selectors: the details modal already has stable `details-*` ids, so no `data-testid` attributes were added.

## Commands run

| Time (local) | Command |
|---|---|
| 18:16:50 | `npm install` (completed; only an npm warning about install scripts for `@parcel/watcher`) |
| 18:16:53 - 18:16:56 | `npm test` (Jest, API) - 31 passed |
| 18:17:26 - 18:19:43 | `npm run test:e2e` - first full run: 32 passed, 2 failed. One failure was a brittle assertion in my own test (`Date.parse` on a locale string in Chromium), fixed in the test; the other is the defect below |
| 18:20:16 - 18:22:54 | `npm run test:e2e` - final full run with the final test code: 33 passed, 1 failed |
| 18:23:05 / 18:23:30 | `npm test -- --verbose` and `npx jest --json` - re-runs of the unchanged API suite for per-test evidence, 31 passed each time |

`npm run test:e2e` is `playwright test --project=chromium`; `npm test` is `jest` (testMatch `tests/api/**/*.test.js`).

## Results (full suites, final run)

| Suite | Total | Passed | Failed | Blocked | Skipped |
|---|---|---|---|---|---|
| API (Jest + Supertest) | 31 | 31 | 0 | 0 | 0 |
| E2E (Playwright, Chromium) | 34 | 33 | 1 | 0 | 0 |
| **Overall** | **65** | **64** | **1** | **0** | **0** |

Of these, the new CAP-14 tests are: API 14 (14 passed), E2E 21 (20 passed, 1 failed). The remaining 17 API and 13 E2E tests are the existing CAP-4 and CAP-7 suites; all of them passed (no regressions).

## Defect found (the failing test)

**Very long todo title pushes the details fields and the Back button out of the dialog.**

- Test: `AC4) very long title does not push the fields or Back button out of the dialog` (`tests/e2e/todoDetails.spec.js:277`)
- Failure: `expect(back.y + back.height).toBeLessThanOrEqual(dialog.y + dialog.height)` - Expected `<= 715.37`, Received `964.00` (viewport height 720).
- Cause (measured with a throwaway script, since removed): the review fix for blocker 2 puts the todo title into the dialog header (`#details-modal-title`). With a 259-character title the header is about 309px tall. `.todo-details-content` has `max-height: 90vh`, but the content inside it is not constrained (the fields area is capped at `60vh` and the header is unbounded), so the fields area and Back button render below the dialog (Back at y 923-966 on a 720px viewport) and cannot be reached. The x close button and Escape still close the dialog, so the user is not trapped. Narrow (360x640) viewport shows the same overflow with a long title.
- Impact: AC "Must handle boundary cases such as very long text" is not fully met for long titles. A long description with a normal title is fine (test 28 and 31 pass).
- Not fixed here: this QA run only adds tests and reports results; no application code was changed.

## Observation (not part of CAP-14, not counted as a failure)

On the main list page, cards do not wrap unbreakable long text: with a 400-character unbroken word, the page was about 6400px wide (document `scrollWidth` 6397 vs 1280). This exists on the list before CAP-14, and the details modal does not cause it. The mobile modal test therefore asserts on the dialog and its fields area, not on the whole document.

## API test cases (Jest + Supertest) - `tests/api/todoDetails.test.js`

Evidence: `npx jest --json` run at 18:23:39, 14/14 of these passed.

| # | AC | Test | Result |
|---|---|---|---|
| 1 | AC2 | `GET /todos/:id` returns 200 with the full stored todo payload for the owner (equals the create response; `createdAt`/`updatedAt` valid) | PASS |
| 2 | AC2 | completed status is reflected after toggle | PASS |
| 3 | AC2 | returns the requested todo, not another todo of the same user | PASS |
| 4 | AC4 | absent `dueDate`: 200 and no `dueDate` key (no crash) | PASS |
| 5 | AC4 | present `dueDate` is returned exactly as stored | PASS |
| 6 | AC3 | 404 with `{ error: 'Record Not Found!' }` for a non-existent id | PASS |
| 7 | AC3 | 404 for a non-numeric id | PASS |
| 8 | AC3 | 404 for a deleted todo (stale link) | PASS |
| 9 | AC3 | 404 for another user's todo, and the body does not leak its content | PASS |
| 10 | Auth | 401 when the Authorization header is missing | PASS |
| 11 | Auth | 401 when the token is invalid | PASS |
| 12 | Auth | 401 after logout invalidates the token | PASS |
| 13 | AC4 | very long title (500 chars) and description (about 12.5k chars) are returned unmodified | PASS |
| 14 | AC4 | list endpoint still returns the todo and the details payload equals the list item | PASS |

Existing API suites (all passed): `tests/api/dueDate.test.js` (9), `tests/api/rememberMe.test.js` (8).

## E2E test cases (Playwright, Chromium) - `tests/e2e/todoDetails.spec.js`

Evidence: final full run 18:20:16 - 18:22:54; durations are from the Playwright list reporter.

| # | AC | Test | Result |
|---|---|---|---|
| 14 | AC1 | every todo card has a Details button that opens the details dialog (`role=dialog`, `aria-hidden=false`) | PASS |
| 15 | AC2 | header identifies the selected todo (title in `#details-modal-title`) and fields show stored data; switching todos updates the header | PASS |
| 16 | AC2 | created/updated timestamps are real dates and match the card | PASS |
| 17 | AC2 | completed status is shown for a completed todo | PASS |
| 18 | AC4 | missing optional `dueDate`: row hidden, no "undefined"/"null"/"NaN"/"Invalid Date" in the dialog | PASS |
| 19 | AC4 | `dueDate` row is not carried over from a previously opened todo | PASS |
| 20 | Review blocker | details view does not show a Priority field | PASS |
| 21 | AC3 | close via x, Back and Escape returns to the list and restores focus to the Details button | PASS |
| 22 | AC3 | overlay click closes details; click inside the content does not | PASS |
| 23 | AC3 | search, filter and sort are preserved after closing details | PASS |
| 24 | AC3 | stale todo (deleted through the API after the list rendered): Not Found state and "Back to list" works | PASS |
| 25 | AC3 | unknown id opened directly: Not Found state; a later valid open recovers (this test took 23.9s in the final run, the others 2-8s) | PASS |
| 26 | AC3 | server 500: error message plus a working "Back to list" | PASS |
| 27 | Auth | invalid token while opening details shows the login modal and closes details | PASS |
| 28 | AC4 | very long description: fully shown, wraps, scrolls (`scrollHeight > clientHeight`), no horizontal overflow, dialog inside the viewport, Back and x reachable | PASS |
| 29 | AC4 | very long title: fully shown in the header and the Title row, no horizontal overflow | PASS |
| 30 | AC4 | very long title does not push the fields or Back button out of the dialog | **FAIL** (see "Defect found") |
| 31 | AC4 | long description at 360x640: dialog inside the screen, fields area has no horizontal overflow, Back reachable | PASS |
| 32 | AC4 | after closing details, edit, details-reflects-edit, toggle and delete still work | PASS |
| 33 | AC4 | Escape closes the edit modal and the auth modal (handler consolidation regression check) | PASS |
| 34 | AC4 | Escape closes only the details dialog when it is open | PASS |

Failure excerpt (from the Playwright output):

```
✘  30 [chromium] › tests\e2e\todoDetails.spec.js:277:3 › CAP-14 UI: todo details › AC4) very long title does not push the fields or Back button out of the dialog
  Error: expect(received).toBeLessThanOrEqual(expected)
  Expected: <= 715.370361328125
  Received:    964.0028076171875
  > 285 |     expect(back.y + back.height).toBeLessThanOrEqual(dialog.y + dialog.height);
  1 failed
  33 passed (2.6m)
```

Existing E2E suites (all passed): `dueDate.spec.js` (4), `rememberMe.spec.js` (9).

## AC coverage summary

| AC | Covered by | Status |
|---|---|---|
| 1 Access from the list, modal pattern | E2E 14 | Pass |
| 2 Complete stored info, clearly identifies the todo | API 1-3, 13; E2E 15-17, 20 | Pass |
| 3 Close/back, list context kept, not-found state with return | API 6-9; E2E 21-26 | Pass |
| 4 No break to existing interactions, long text, missing optional fields | API 4, 5, 13, 14; E2E 18, 19, 28, 29, 31-34 | **One failure**: E2E 30 (very long title layout) |
| Auth handling (401) | API 10-12; E2E 27 | Pass |

## PR comment

https://github.com/SoumyaRathi/CodemieCap-ToDoApp/pull/12#issuecomment-7672561580 (posted after this report was first pushed in `43f7208`; this link was added in a follow-up commit that changes only this file).
