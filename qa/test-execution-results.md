# CAP-14 QA Test Execution Results

- Story: CAP-14 (Add Todo details view, modal) - https://soumyarathi57.atlassian.net/browse/CAP-14
- PR: https://github.com/SoumyaRathi/CodemieCap-ToDoApp/pull/12 (branch `CAP-14`)
- Tested commit SHA: `2936bc9b25636e1332f01ab65111b3625315a8bf` ("CAP-14: fix details dialog layout with very long titles"). This is the application code and test code that produced the final results below. This report is added in a later commit that changes only this file.
- Earlier QA run (commit `01b74d1`, before the layout fix): 64 of 65 passed, 1 failed, BLOCKED. Kept in the run history below.
- PR comments with the QA summaries: see the "PR comments" section at the bottom.
- Run date: 2026-12-13 (local time UTC+05:30)

**QA Status: PASSED** - all 65 tests pass on `2936bc9`.

## Environment

- OS: Windows 11 Enterprise 10.0.26200, PowerShell
- Node v24.21.0, npm 11.19.0
- jest 30.5.2, supertest 6.3.3, @playwright/test 1.65.1, Chromium (headless, Desktop Chrome 1280x720, locale en-US, timezone UTC)
- Data isolation: API tests and the E2E server (`tests/e2e/server.js`, port 3100, started by the Playwright `webServer` config) use temp-dir copies through `TODOS_FILE`, `USERS_FILE`, `SESSIONS_FILE`. The repo's real JSON files are untouched. Each test signs up a unique random user.
- No application refactor or new dependency was needed: `todoServer.js` already exports `app` and listens only when run directly, and Jest/Supertest/Playwright and the `test`, `test:api`, `test:e2e` scripts already existed.
- Selectors: the details modal already has stable `details-*` ids, so no `data-testid` attributes were added.

## Commands run

`npm test` is `jest` (testMatch `tests/api/**/*.test.js`); `npm run test:e2e` is `playwright test --project=chromium`.

Final results (commit `2936bc9`):

| Time (local) | Command | Outcome |
|---|---|---|
| 18:28:55 | `npm test` | 31 passed |
| 18:31:31 - 18:33:57 | `npm run test:e2e` | 34 passed |
| after 18:33:57 | `npx playwright test todoDetails --project=chromium --repeat-each=2` | 42 passed (21 tests x 2), run to check stability |

Run history (kept for transparency):

| Time (local) | Code under test | Outcome |
|---|---|---|
| 18:16:50 - 18:16:56 | `01b74d1` | `npm install`; `npm test`: 31 passed |
| 18:17:26 - 18:19:43 | `01b74d1` | `npm run test:e2e`: 32 passed, 2 failed (a race in my timestamps test, fixed in the test; and the defect below) |
| 18:20:16 - 18:22:54 | `01b74d1` | `npm run test:e2e`: 33 passed, 1 failed (the long-title layout defect) |
| 18:28:57 - 18:31:12 | layout fix + test hardening | `npm run test:e2e`: 33 passed, 1 failed (the same timestamps race reappeared, so the earlier explanation of it was wrong; the test now waits for the details to load) |
| 18:31:31 - 18:33:57 | `2936bc9` | `npm run test:e2e`: 34 passed (final) |

## Results (full suites, final run on `2936bc9`)

| Suite | Total | Passed | Failed | Blocked | Skipped |
|---|---|---|---|---|---|
| API (Jest + Supertest) | 31 | 31 | 0 | 0 | 0 |
| E2E (Playwright, Chromium) | 34 | 34 | 0 | 0 | 0 |
| **Overall** | **65** | **65** | **0** | **0** | **0** |

Of these, the new CAP-14 tests are: API 14, E2E 21 (all passed). The other 17 API and 13 E2E tests are the existing CAP-4 and CAP-7 suites; all of them passed (no regressions).

## Defect found earlier and fixed

**Very long todo title pushed the details fields and the Back button out of the dialog** (found on `01b74d1`, test `AC4) very long title does not push the fields or Back button out of the dialog`).

- Cause: the review fix for blocker 2 put the todo title into the dialog header. A 259-character title made the header about 309px tall, and nothing constrained it inside the `max-height: 90vh` dialog, so the fields and the Back button rendered below the dialog and off-screen (Back at y 923-966 on a 720px viewport). The x button and Escape still closed the dialog.
- Fix (`2936bc9`): the header has `max-height: 4.5em` with scrolling; `#details-body` and `.details-fields` are flex children that shrink and scroll inside the dialog; the loaded body is shown as `display: flex` (`public/script.js`, `public/styles.css`).
- Verified by the test above (now passing) and by a throwaway check with a long title and long description at 1280x720, 1280x500 and 360x640: dialog inside the viewport, Back and x fully on screen, fields area scrolls with no horizontal overflow.
- Test changes made at the same time: layout tests wait for the dialog's fade-in (a 40px slide) to finish before measuring, and the timestamps test waits for the details to load before reading them.

## Observation (not part of CAP-14, not counted as a failure)

On the main list page, cards do not wrap unbreakable long text: with a 400-character unbroken word, the page was about 6400px wide (document `scrollWidth` 6397 vs 1280). This exists on the list before CAP-14, and the details modal does not cause it. The mobile modal test therefore asserts on the dialog and its fields area, not on the whole document. It was not changed here.

## API test cases (Jest + Supertest) - `tests/api/todoDetails.test.js`

Evidence: `npx jest --json` at 18:23:39 (per-test statuses; API code unchanged afterwards) and `npm test` at 18:28:55 on `2936bc9` (31 passed).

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

Evidence: final full run 18:31:31 - 18:33:57 on `2936bc9`; durations are from the Playwright list reporter.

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
| 25 | AC3 | unknown id opened directly: Not Found state; a later valid open recovers | PASS |
| 26 | AC3 | server 500: error message plus a working "Back to list" | PASS |
| 27 | Auth | invalid token while opening details shows the login modal and closes details | PASS |
| 28 | AC4 | very long description: fully shown, wraps, scrolls (`scrollHeight > clientHeight`), no horizontal overflow, dialog inside the viewport, Back and x reachable | PASS |
| 29 | AC4 | very long title: fully shown in the header and the Title row, no horizontal overflow | PASS |
| 30 | AC4 | very long title does not push the fields or Back button out of the dialog (dialog inside the viewport, Back inside the dialog, Back and x fully on screen) | PASS (failed on `01b74d1`, fixed in `2936bc9`) |
| 31 | AC4 | long description at 360x640: dialog inside the screen, fields area has no horizontal overflow, Back reachable | PASS |
| 32 | AC4 | after closing details, edit, details-reflects-edit, toggle and delete still work | PASS |
| 33 | AC4 | Escape closes the edit modal and the auth modal (handler consolidation regression check) | PASS |
| 34 | AC4 | Escape closes only the details dialog when it is open | PASS |

Existing E2E suites (all passed): `dueDate.spec.js` (4), `rememberMe.spec.js` (9).

## AC coverage summary

| AC | Covered by | Status |
|---|---|---|
| 1 Access from the list, modal pattern | E2E 14 | Pass |
| 2 Complete stored info, clearly identifies the todo | API 1-3, 13; E2E 15-17, 20 | Pass |
| 3 Close/back, list context kept, not-found state with return | API 6-9; E2E 21-26 | Pass |
| 4 No break to existing interactions, long text, missing optional fields | API 4, 5, 13, 14; E2E 18, 19, 28-34 | Pass |
| Auth handling (401) | API 10-12; E2E 27 | Pass |

## PR comments

- Earlier QA summary (`01b74d1`, BLOCKED): https://github.com/SoumyaRathi/CodemieCap-ToDoApp/pull/12#issuecomment-7672561580
- Updated QA summary (`2936bc9`, PASSED): https://github.com/SoumyaRathi/CodemieCap-ToDoApp/pull/12#issuecomment-7672963172 (posted after this report was pushed in `09ba72a`; this link was added in a follow-up commit that changes only this file).
