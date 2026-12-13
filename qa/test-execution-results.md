# CAP-13 QA Test Execution Results

- Story: CAP-13 (Add Todo Priority field Low/Medium/High with sorting and filtering)
- PR: https://github.com/SoumyaRathi/CodemieCap-ToDoApp/pull/11 (branch `CAP-13`)
- Tested commit SHA: `11298ad6445e5172ed8ccc12a676d80ee68099b2` (application code under test, "CAP-13: fix review blockers"). The new test files, the `tests/e2e/server.js` seed change and this file are added in a later commit that changes no application code.
- Run date: 2026-12-13 15:27 IST
- This file replaces the previous CAP-7 report at the same path; the CAP-7 version remains in git history.

## Environment

- OS: Windows 11 Enterprise 10.0.26200, shell: Git Bash / PowerShell
- Node v24.21.0, npm 11.19.0
- jest 30.5.2, supertest 6.3.3, @playwright/test 1.65.1, Chromium (headless)
- Data isolation: API tests and the E2E server (`tests/e2e/server.js`, port 3100, started by the Playwright `webServer`) use temp-dir copies via `TODOS_FILE`, `USERS_FILE`, `SESSIONS_FILE`. The real `todos.json`, `users.json` and `sessions.json` are untouched.
- Tooling: jest, supertest and Playwright were already configured in the repo (`npm test`, `npm run test:e2e`, `playwright.config.js`). No dependency, config or script changes were needed. `npm start` is unchanged.

## Commands run

```
npm install
npm test -- --verbose --json --outputFile=<scratch>/api.json
npm run test:e2e -- --reporter=list,json
```

Raw summaries:

```
npm test
  Test Suites: 3 passed, 3 total
  Tests:       37 passed, 37 total

npm run test:e2e   (playwright test --project=chromium)
  Running 22 tests using 1 worker
  22 passed (1.2m)
  JSON stats: expected 22, unexpected 0, flaky 0, skipped 0
```

`npm install` printed only an npm warning that `@parcel/watcher` (a nodemon dependency) has an install script not covered by `allowScripts`. It is unrelated to this change and did not affect the run.

## Results

| Suite | Total | Passed | Failed | Skipped | Blocked |
|---|---|---|---|---|---|
| API (Jest + Supertest) | 37 | 37 | 0 | 0 | 0 |
| E2E (Playwright, Chromium) | 22 | 22 | 0 | 0 | 0 |
| **Overall** | **59** | **59** | **0** | **0** | **0** |

Breakdown: 37 API tests = 20 new CAP-13 tests (`tests/api/priority.api.test.js`) + 17 existing CAP-4/CAP-7 tests. 22 E2E tests = 9 new CAP-13 tests (`tests/e2e/priority.e2e.spec.js`) + 13 existing CAP-4/CAP-7 tests. The existing tests all still pass, so there are no regressions.

Scope of the CAP-13 results alone: 29 tests (20 API + 9 E2E), 29 passed, 0 failed, 0 skipped, 0 blocked.

### API tests: CAP-13 (`tests/api/priority.api.test.js`), 20 of 20 passed

| AC | Test | Result |
|---|---|---|
| 1 | POST /todos without priority defaults to Medium and persists it | pass |
| 2 | POST /todos with priority High saves and returns High | pass |
| 2 | priority is case-insensitive and normalized to canonical casing | pass |
| 3 | PUT /todos/:id changes priority Low -> Medium | pass |
| 3 | PUT without priority keeps the existing priority | pass |
| 4 | GET /todos?filter=high returns only High todos (case-insensitive: high, HIGH, High) | pass |
| 4 | filter=medium and filter=low are NOT priority filters (High-only filtering) | pass |
| 5 | filter=all returns todos of every priority (also ALL, empty and omitted) | pass |
| 6 | GET /todos?sort=priority orders High, Medium, Low | pass |
| 6 | ties within the same priority are ordered by id ascending | pass |
| 7 | POST /todos with priority "Urgent" -> 400 {field: "priority"} and nothing is stored | pass |
| 7 | POST /todos with priority "" -> 400 {field: "priority"} and nothing is stored | pass |
| 7 | POST /todos with priority "   " -> 400 {field: "priority"} and nothing is stored | pass |
| 7 | POST /todos with priority 5 -> 400 {field: "priority"} and nothing is stored | pass |
| 7 | POST /todos with priority null -> 400 {field: "priority"} and nothing is stored | pass |
| 7 | POST /todos with priority ["High"] -> 400 {field: "priority"} and nothing is stored | pass |
| 7 | PUT /todos/:id with invalid priority -> 400 and stored priority is unchanged | pass |
| 8 | legacy todo is loaded fine and is not matched by the High filter | pass |
| 8 | legacy todo sorts as Medium (after High, before Low) | pass |
| 8 | editing a legacy todo without sending priority leaves it untouched (no forced migration) | pass |

### E2E tests: CAP-13 (`tests/e2e/priority.e2e.spec.js`), 9 of 9 passed

| AC | Test | Result |
|---|---|---|
| 1 | create without choosing a priority: modal defaults to Medium and card shows Medium | pass |
| 2 | create with High: card shows High badge, and it persists after reload | pass |
| 3 | edit Low -> Medium: modal preselects Low and the badge updates (also after reload) | pass |
| 4 | filter dropdown High shows only High todos (request carries `filter=high`) | pass |
| 4 | filter dropdown offers only the High priority option (no Medium/Low filters) | pass |
| 5 | filter dropdown All shows every priority, and sends `filter=all` | pass |
| 6 | sort by priority orders High, then Medium, then Low (request carries `sort=priority`) | pass |
| 7 | an invalid priority sent by the UI is rejected inline and nothing is saved | pass |
| 8 | a todo seeded without a priority field is displayed as Medium (card badge and edit modal) | pass |

Existing tests (unchanged, all passing): `tests/api/dueDate.test.js` and `tests/api/rememberMe.test.js` (17 tests), `tests/e2e/dueDate.spec.js` and `tests/e2e/rememberMe.spec.js` (13 tests).

## Acceptance criteria coverage

| Scenario | API | E2E |
|---|---|---|
| 1 Default priority is Medium | covered | covered |
| 2 Set priority when creating | covered | covered |
| 3 Change priority when editing | covered | covered |
| 4 Filter by High | covered | covered |
| 5 Filter All shows all | covered | covered |
| 6 Sort by priority | covered | covered |
| 7 Invalid priority rejected | covered | covered (UI tampering via devtools-style option injection) |
| 8 Todos without priority treated as Medium | covered (see note 1) | covered |

## Deviations / notes

1. **AC8 at API level.** `GET /todos` returns a legacy todo as stored, without a `priority` field. The Medium fallback is applied in server filter/sort logic and in the UI render (`element.priority || 'Medium'`), which matches the LLD's "no forced migration". The API test therefore asserts the actual behavior: the field stays absent, the todo is not matched by `filter=high`, and it sorts as Medium. The UI test asserts the displayed "Priority: Medium". The API does not materialise `"Medium"` in the response body; if the story intends that, it would be a product change and is not made here.
2. **AC4 follows the current branch.** After the review-blocker fix (`11298ad`), only `filter=high` filters by priority. The Confluence LLD still lists `high|medium|low`; the tests follow the code and the PR review decision. They assert that `filter=medium` and `filter=low` do not filter, and that the dropdown has no Medium/Low filter option.
3. **E2E seed for AC8.** `tests/e2e/server.js` now seeds one known user (`legacy@example.com`) with one priority-less todo before the server starts. This is test infrastructure only. Existing specs are unaffected because todos are scoped per user (they all still pass).
4. **No product code was changed.** `todoServer.js` already exports `app`, listens only when run directly, and supports the file env vars, so no refactor was required.
5. **Test locations and naming** follow the repo convention (`tests/api/*.test.js`, `tests/e2e/*.spec.js`) rather than `__tests__/`, and the E2E spec is JavaScript. Names (`priority.api.test.js`, `priority.e2e.spec.js`) differ from the CAP-11 branch's priority test files to avoid file collisions when the branches merge.
6. **Sensitivity check.** The new tests were run once against a deliberately broken copy of `todoServer.js` (flipped sort comparator, `filter=low` also filtering High). 3 API tests and the E2E sort test failed as expected. The file was then restored and the reported results above are from the unmodified code.
7. **Known unrelated quirk, not tested or changed.** `public/styles.css:403` has a pre-existing `display: flex !important` rule that makes the "Completed" toggle visible in the Add modal even though the script hides it inline. This predates CAP-13.
8. Nothing was skipped or blocked.
