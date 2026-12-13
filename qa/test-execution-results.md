# CAP-15 QA Test Execution Results

- Story: CAP-15 (Implement forgot password / password reset workflow) - https://soumyarathi57.atlassian.net/browse/CAP-15
- PR: #13 - https://github.com/SoumyaRathi/CodemieCap-ToDoApp/pull/13 (branch `CAP-15`)
- Tested application commit: `ce64e8cebfcc80d7facbe102136f7cf69f2d2d54` ("CAP-15: fix review blockers"). The tests were run against this application code plus the QA files added in the next commit (`tests/api/passwordReset.test.js`, `tests/e2e/passwordReset.spec.js`, a small change to `tests/e2e/server.js`, and this report). The QA commit changes no application code.
- Run date: 2026-12-13 (local time UTC+05:30)

**QA Status: PASS** - 104 of 104 tests passed (57 API, 47 E2E), none failed, skipped or blocked.

## Environment

- OS: Windows 11 Enterprise 10.0.26200, PowerShell
- Node v24.21.0, npm 11.19.0
- jest 30.5.2, supertest 6.3.3, @playwright/test 1.65.1, Chromium (headless, Desktop Chrome 1280x720, locale en-US, timezone UTC)
- Test tooling: nothing had to be added. `package.json` already had Jest, Supertest and Playwright and the `test`, `test:api` and `test:e2e` scripts, and `todoServer.js` already exports `app` and only calls `listen` when run directly (`require.main === module`). `start` is unchanged.
- Data isolation:
  - API tests point `TODOS_FILE`, `USERS_FILE`, `SESSIONS_FILE` and `PASSWORD_RESET_FILE` at a temp directory that is deleted afterwards. Each test signs up its own random user and resets the token file.
  - The E2E server (`tests/e2e/server.js`, started by the Playwright `webServer` config) uses temp copies of the same files. The token file is at a fixed temp path (`<os tmpdir>/cap15-e2e-passwordResetTokens.json`) so the E2E spec can read the token. That is the only change to `tests/e2e/server.js`.
  - The repo's real JSON files are untouched, and no `passwordResetTokens.json` was created in the repo (it is also in `.gitignore`).
- Port: the E2E server uses port 3100 (the existing Playwright config), not 3000. The app reads `PORT` from the environment, so this does not change app behavior.

## Commands run

| Time (local) | Command | Outcome |
|---|---|---|
| before 19:39 | `npm install` | OK (up to date; one npm warning about install scripts for `@parcel/watcher`, unrelated) |
| before 19:39 | `npx playwright install chromium` | OK (already installed) |
| 19:39:28 - 19:39:31 | `npm run test:api -- --json --outputFile=<temp>/api.json` | 4 suites, 57 passed |
| 19:39:38 - 19:42:19 | `npm run test:e2e -- --reporter=list,json` (`PLAYWRIGHT_JSON_OUTPUT_NAME` set to a temp file) | 47 passed |
| after the above | `npx jest tests/api/passwordReset.test.js` (twice) | 26 passed each time |
| after the above | `npx playwright test passwordReset --project=chromium --repeat-each=2` | 26 passed (13 tests x 2) |

The `--json` / `--reporter` arguments only add machine-readable output. The tests run are exactly those of `npm run test:api` and `npm run test:e2e`.

## API results (Jest + Supertest)

Total 57, passed 57, failed 0, skipped 0, blocked 0.

| Suite | Tests | Passed |
|---|---|---|
| `tests/api/passwordReset.test.js` (new, CAP-15) | 26 | 26 |
| `tests/api/todoDetails.test.js` (existing) | 14 | 14 |
| `tests/api/dueDate.test.js` (existing) | 9 | 9 |
| `tests/api/rememberMe.test.js` (existing) | 8 | 8 |

New CAP-15 API tests (`tests/api/passwordReset.test.js`):

1. API-AC2) existing identifier returns the generic success response
2. API-AC2) unknown identifier returns the identical status and body (no enumeration)
3. API-AC2) unknown identifier does not create a token record
4. API-AC2) response never contains the token or user details
5. API-AC2) empty / missing / non-string identifier returns 400 with field "identifier"
6. API-AC3) request needs no authentication
7. API-AC3) creates a token record that is unused and expires in the future (about 30 minutes)
8. API-AC3) each request generates a distinct token
9. API-AC3) reset URL with the token is written to the server log (email delivery is simulated)
10. API-AC3) pruning removes expired tokens but keeps records with missing/invalid expiresAt
11. API-AC4/5) missing token returns 400 with field "token"
12. API-AC4/5) missing newPassword returns 400 with field "newPassword"
13. API-AC4/5) missing confirmPassword returns 400 with field "confirmPassword"
14. API-AC5) mismatched password and confirmPassword returns a clear field-level error and keeps the token usable
15. API-AC5) password policy: shorter than 8 characters is rejected with field "newPassword"
16. API-AC5) non-string passwords are rejected with 400
17. API-AC6) unknown token is rejected with an unambiguous error
18. API-AC6) prototype-key tokens ("__proto__", "constructor") are treated as invalid
19. API-AC6) expired token is rejected with "Token expired." and the password is unchanged
20. API-AC6) token record without expiresAt is rejected as expired (not accepted)
21. API-AC6) token whose user no longer exists is rejected as invalid
22. API-AC3/AC7) valid token updates the password, marks the token used, and the token is single-use
23. API-AC7) after reset the user logs in with the NEW password and not with the OLD one
24. API-AC7) existing sessions of the user are invalidated; other users keep theirs
25. API-AC7) resetting one user does not change another user's password
26. API-AC3) the confirm endpoint needs no authentication (no Authorization header sent)

## E2E results (Playwright, Chromium)

Total 47, passed 47, failed 0, skipped 0, flaky 0, blocked 0.

| Spec | Tests | Passed |
|---|---|---|
| `tests/e2e/passwordReset.spec.js` (new, CAP-15) | 13 | 13 |
| `tests/e2e/todoDetails.spec.js` (existing) | 21 | 21 |
| `tests/e2e/rememberMe.spec.js` (existing) | 9 | 9 |
| `tests/e2e/dueDate.spec.js` (existing) | 4 | 4 |

New CAP-15 E2E tests (`tests/e2e/passwordReset.spec.js`):

1. E2E-AC1) login modal shows a visible "Forgot password?" link that opens the request-reset view
2. E2E-AC1) request view has a way back to login, and the link is not shown in sign-up mode
3. E2E-AC2) empty email shows an inline error and sends no request
4. E2E-AC2) unknown and known emails show the same generic success message
5. E2E-AC4) ?resetToken= link opens the reset view with the token pre-filled
6. E2E-AC5) mismatched passwords show a clear field error and block submission
7. E2E-AC5) password policy: too-short password is rejected with a field error before any request
8. E2E-AC5) empty new/confirm password fields show required-field errors
9. E2E-AC4/AC7) valid reset returns to sign-in with a success message; new password works, old one does not
10. E2E-AC6) invalid token shows a non-ambiguous error and a link to request a new reset email
11. E2E-AC6) already-used token is rejected with "Token already used." and a new-link option
12. E2E-AC6) expired token is rejected with "Token expired." and a new-link option
13. Plan) Enter submits the reset form, and outside click closes the auth modal but inside click does not

## Acceptance criteria to test mapping

| AC | Criterion | Tests |
|---|---|---|
| 1 | "Forgot password?" link on login opens the request-reset screen | E2E 1, 2 |
| 2 | Request reset shows a generic success message whether or not the account exists | API 1-5; E2E 3, 4 |
| 3 | Endpoint initiates reset; single-use, time-limited token; email with reset URL | API 6-10, 22, 26 (email delivery is simulated, see limitations) |
| 4 | Reset screen takes the token from the URL plus new and confirm password and submits | API 11-13, 22; E2E 5, 9 |
| 5 | Password policy, match check, clear field-level errors | API 11-16; E2E 6, 7, 8 |
| 6 | Invalid / expired / used token gives an unambiguous error and a link to request a new reset | API 17-21, 22 (reuse); E2E 10, 11, 12 |
| 7 | After a successful reset, return to sign-in with a success confirmation | API 22-25; E2E 9, 13 |
| - | Review blocker 3 (pruning keeps tokens with missing/invalid `expiresAt`) | API 10, 20 |
| - | Constraint: no scope expansion | The 31 API and 34 E2E tests from CAP-4, CAP-7 and CAP-14 still pass |

## Notes and limitations

- Email sending is not tested. The app does not send email; it logs the reset URL to the server console. API test 9 checks that the log line contains the token URL, and the tests read the token from the persistence file. No real email delivery was validated.
- AC 7 says "redirect to sign-in". The app is a single page, so this is the auth modal switching back to its login view with the success banner and the `resetToken` removed from the URL. The tests assert exactly that.
- AC 2 / AC 5 mention "identifier (email/username)". The app only has email as its login identifier, so only email is tested.
- The "Plan)" E2E test covers the planned modal outside-click consolidation. It is not an acceptance criterion.
- Response timing for known vs unknown emails (a possible enumeration side channel) is not measured.
- Password policy is only a minimum length of 8, as implemented; no other complexity rules exist to test.
- The E2E token file remains in the OS temp directory after a run because Playwright stops the web server without running its cleanup. It is outside the repo and is overwritten on the next run.

## PR comment

PR comment URL: https://github.com/SoumyaRathi/CodemieCap-ToDoApp/pull/13#issuecomment-7673890055 (verified present on the PR after posting; it contains the counts above, tested commit SHAs, and "QA STATUS: PASS").
