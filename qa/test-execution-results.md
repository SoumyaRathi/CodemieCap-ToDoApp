# CAP-7 QA Test Execution Results

- Story: CAP-7 (Add "Remember me" toggle to control session persistence on login)
- PR: https://github.com/SoumyaRathi/CodemieCap-ToDoApp/pull/5 (branch `CAP-7`)
- Tested commit SHA: `5d748978df59640bacd286668bde41df0a64e2bc` (application code under test). The new test files, the `test:e2e` script change and this file are added in a later commit that changes no application code.
- Run date: 2026-12-02

## Auth mechanism as implemented (confirmed from code)

Auth is hybrid, and the tests cover both halves:

- **Authorization is a bearer token**, not a cookie. `POST /login` returns `{ token, name, email }` and the server stores `token -> userId` in `sessions.json`. Protected routes read the `Authorization` header (`todoServer.js`, `getUserIdFromToken`).
- **Client persistence** (`public/script.js`): remember OFF stores token/name/email in `sessionStorage`; ON stores them in `localStorage`. Each write clears the other storage. Startup reads `sessionStorage` first, then `localStorage` (legacy fallback). Logout posts `/logout` best-effort and always clears both storages.
- **Server cookie** (`todoServer.js`, `POST /login`): sets `auth_session=<token>` (HttpOnly, SameSite=Lax, Path=/). With `rememberMe` missing or not `true`/`"true"` there is no `Max-Age`/`Expires`; with `rememberMe` true it has `Max-Age=2592000` (30 days). `POST /logout` clears it. The server does not read this cookie to authorise requests; only the `Authorization` header counts.
- **Server-side session lifetime is not tied to rememberMe.** The `sessions.json` entry has no expiry in either mode and is removed only on logout. "Session-only" is therefore enforced by the browser (cookie and `sessionStorage` lifetime), not by the server. Only the logout-driven invalidation is asserted at API level.

## Environment

- OS: Windows 11 Enterprise 10.0.26200, shell: PowerShell / Git Bash
- Node v24.21.0, npm 11.19.0
- jest 30.5.2, supertest 6.3.3, @playwright/test 1.65.1, Chromium (headless)
- Data isolation: API tests and the E2E server (`tests/e2e/server.js`, port 3100, started by Playwright `webServer`) use temp-dir copies via `TODOS_FILE`, `USERS_FILE`, `SESSIONS_FILE`. The real JSON files are untouched. No application refactor was needed (`todoServer.js` already exports `app` and listens only when run directly).
- Each test signs up a unique random user.

## Commands run

```
npm test
npm run test:e2e        # playwright test --project=chromium
```

Chromium was already installed locally (`npx playwright install chromium` from CAP-4 setup).

## Results

| Suite | Total | Passed | Failed | Blocked | Skipped |
|---|---|---|---|---|---|
| API (Jest + Supertest) | 17 | 17 | 0 | 0 | 0 |
| E2E (Playwright, Chromium) | 13 | 13 | 0 | 0 | 0 |
| **Overall** | **30** | **30** | **0** | **0** | **0** |

Breakdown: the API total is 8 new CAP-7 tests (AC7 and AC8 are one `test.each`, counted as two) plus 9 existing CAP-4 tests. Jest reports 17 tests across 2 suites. The E2E total is 9 new CAP-7 tests plus 4 existing CAP-4 tests.

### API tests (`tests/api/rememberMe.test.js`)

| AC | Scenario | Result |
|---|---|---|
| AC5 | `rememberMe` missing: 200, token returned, cookie has no Max-Age/Expires, HttpOnly | pass |
| AC1 | `rememberMe=false`: no Max-Age/Expires; token authenticates `GET /todos` | pass |
| AC2 | `rememberMe=true`: `Max-Age=2592000` and `Expires` present; session-only has no Max-Age; token authenticates | pass |
| AC5 | non-true values (`"false"`, `"yes"`, `1`, `null`) are session-only | pass |
| AC6 | invalid password with `rememberMe=true`: 401, error body, no token, no Set-Cookie, no new session in `sessions.json` | pass |
| AC7 | remember ON: logout 200, cookie cleared (empty value, 1970 expiry), session removed, `GET /todos` with old token is 401 | pass |
| AC8 | remember OFF: same assertions as AC7 | pass |
| n/a | logout without a token: 400, no Set-Cookie | pass |

### E2E tests (`tests/e2e/rememberMe.spec.js`)

| AC | Scenario | Result |
|---|---|---|
| AC1/AC5 | toggle visible and unchecked on login; hidden in signup mode; reset to unchecked on reopen | pass |
| AC1/AC4 | OFF: token/name/email in `sessionStorage` only, cookie is a session cookie (`expires = -1`); a new browser context is logged out and shows the login modal | pass |
| AC2/AC3 | ON: keys in `localStorage` only, cookie expires about 30 days out; a new context restored from `storageState` is still logged in | pass |
| AC2/AC3 | ON survives a persistent Chromium profile restart (`launchPersistentContext`, close, reopen same `userDataDir`) | pass |
| AC6 | invalid credentials with ON: error shown, login modal stays, nothing in either storage, no cookie | pass |
| AC7 | logout with ON: UI logged out, both storages and cookie cleared, old token gets 401, a restored context stays logged out | pass |
| AC8 | logout with OFF: same assertions as AC7 | pass |
| n/a | logout with the `/logout` request aborted: client still clears both storages | pass |
| n/a | legacy `localStorage` login (no `sessionStorage`) is honoured on startup | pass |

## Notes / limits

- No skips, no flakes, no failed runs; one run of each suite on the tested code.
- "Browser restart" for OFF is a fresh `browser.newContext()`, which has an empty cookie jar and `sessionStorage`. This is a simulation, not a real browser quit. For ON, one test uses a restored `storageState`, and one uses a real persistent profile closed and reopened.
- Playwright's `storageState` does not carry `sessionStorage`; the OFF test asserts that no `localStorage` token is present in the saved state.
- AC2's "longer expiry than session-only" is asserted on the cookie (Max-Age 30 days vs none), because the server session itself has no expiry in either mode (see mechanism notes above).
- E2E total includes the 4 CAP-4 due-date tests, which also pass.

## Test files

- `tests/api/rememberMe.test.js`
- `tests/e2e/rememberMe.spec.js`
- `package.json`: `test:e2e` script changed to `playwright test --project=chromium`
- Playwright HTML report: `playwright-report/index.html` (local, git-ignored)

---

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
