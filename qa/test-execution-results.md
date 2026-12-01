# CAP-4 QA Test Execution Results

- Story: CAP-4 (Expose Due Date in UI for todo items)
- PR: https://github.com/SoumyaRathi/CodemieCap-ToDoApp/pull/2 (branch `CAP-4`)
- Tested commit SHA: `a37b7ee5d5df76a8152f447d51ce009ea245db62`
  (this results file is added in a later commit that changes no code)

## Environment / prerequisites

- OS: Windows 11 Enterprise, shell: PowerShell
- Node v24.21.0, npm 11.19.0
- jest 30.5.2, supertest 6.3.3, @playwright/test 1.65.1, Chromium (headless shell, installed via `npx playwright install chromium`)
- Data isolation: `todoServer.js` now reads `TODOS_FILE`, `USERS_FILE`, `SESSIONS_FILE` and `PORT` from env vars (defaults unchanged), exports `app`, and calls `listen` only when run directly. API tests and the E2E server use temp-dir JSON fixtures, so the real `todos.json`, `users.json` and `sessions.json` are untouched.
- E2E server: `tests/e2e/server.js` on port 3100, started by Playwright's `webServer`.

## Commands run

```
npm install
npm i -D jest @playwright/test
npx playwright install chromium
npm run test:api
npm test
npm run test:e2e
```

## Results (final run on the tested SHA)

| Suite | Total | Passed | Failed | Blocked | Skipped |
|---|---|---|---|---|---|
| API (Jest + Supertest) | 9 | 9 | 0 | 0 | 0 |
| E2E (Playwright, Chromium) | 4 | 4 | 0 | 0 | 0 |
| **Overall** | **13** | **13** | **0** | **0** | **0** |

`npm test` (Jest only) also reported 9 passed, 9 total.

### API tests (`tests/api/dueDate.test.js`)

| AC / scenario | Result |
|---|---|
| A) create with dueDate persists (POST 201, then GET list) | pass |
| B) edit dueDate updates persisted value (PUT, then GET by id) | pass |
| C) clear dueDate with `""` removes it | pass |
| C) clear dueDate with `null` removes it | pass |
| D) `sort=dueDate` ascending, missing last | pass |
| E) invalid POST `2030-13-40` returns 400, `field: dueDate`, message mentions YYYY-MM-DD | pass |
| E) invalid POST `not-a-date` returns 400, `field: dueDate` | pass |
| E) invalid POST `2026-02-30` returns 400, `field: dueDate` | pass |
| E) invalid PUT is rejected and the stored value is unchanged | pass |

### E2E tests (`tests/e2e/dueDate.spec.js`)

| Scenario | Result |
|---|---|
| 1) create with due date shows `Due: 1/15/2030` on the card; undated card shows none | pass |
| 2) edit changes the due date, then clears it; stays cleared after reload | pass |
| 3) "Sort by Due date" option exists; order is Sooner, Later, NoDate | pass |
| 4) API-rejected due date shows an inline error in the modal, modal stays open, input keeps its value | pass |

## Earlier failed run (same code under test, before test fixes)

The first E2E run, before the test fixes, was 2 failed / 2 passed. Both failures were defects in the test code, not in the product code.

1. **Scenario 1: timeout on `page.click('#add-todo-btn')`**
   ```
   <div class="modal-overlay"></div> from <div class="modal" id="edit-modal" aria-hidden="false"> subtree intercepts pointer events
   ```
   Triage: my test opened the Add modal to check the empty due date field and never closed it, so the overlay blocked the next click. Fix: close the modal before continuing.
2. **Scenario 3: unexpected extra card**
   ```
   Expected: ["Sooner", "Later", "NoDate"]
   Received: ["Sooner", "Later", "Welcome to your To-Do List!", "NoDate"]
   ```
   Triage: `POST /signup` seeds a default "Welcome" todo for each new user, and that todo has no due date. Fix: filter the assertion to the todos the test created. The ordering itself was already correct.

No product defects were found by these tests.

## Artifacts

- Playwright HTML report: `playwright-report/index.html` (generated locally, git-ignored)
- Playwright traces on failure: `test-results/` (git-ignored)

## Notes / limits

- Chromium only, headless; the locale is pinned to en-US and the timezone to UTC, so the card date text is asserted as `M/D/YYYY`.
- E2E scenario 4 forces an invalid date by rewriting the POST body with `page.route`, because `input[type=date]` blocks typing an invalid value. The client-side format check is not exercised by that scenario.
