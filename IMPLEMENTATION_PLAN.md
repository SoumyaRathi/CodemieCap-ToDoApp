# ToDoApp - Implementation Plan

## 1. Overview
This plan implements CAP-8: add a "Remember me" toggle on Login to control session persistence. The current app uses an auth token stored in localStorage plus a server-side sessions.json mapping (token -> userId). To support non-persistent sessions, we will store auth in sessionStorage when Remember me is OFF, and in localStorage when Remember me is ON.

Scope is limited to adding the toggle, sending the value to the backend, and adjusting client persistence behavior. No production code is written in this phase.

## 2. Inputs & Traceability
- Story key: CAP-8
- Story URL: https://soumyarathi57.atlassian.net/browse/CAP-8
- Summary: Add "Remember me" toggle to control session persistence on login

## 3. Planned File Edits (real repo paths only)
- index.html
  - Add a "Remember me" checkbox/toggle control inside the Login modal form (Login mode only).
- public/script.js
  - Send rememberMe in the login request payload.
  - Persist auth in sessionStorage vs localStorage based on rememberMe.
  - Update bootstrap logic (initial token read) and clearAuth to consider both storages.
- public/styles.css
  - Style the Remember me control in the auth modal.
- todoServer.js
  - Accept rememberMe on POST /login (optional boolean) without breaking existing clients.
  - Ensure invalid credentials do not create server session regardless of toggle.

## 4. Work Breakdown (outcome mapped to real files)
- UI control for Remember me on Login
  - index.html
    - Add checkbox input with id auth-remember and label "Remember me".
    - Show only when auth modal is in Login mode (not Signup).
  - public/styles.css
    - Add styles for a checkbox row within the auth modal (spacing, alignment).

- Client login payload includes rememberMe
  - public/script.js
    - In auth-form onsubmit, when isSignup is false, read auth-remember.checked and include rememberMe in POST /login body.

- Client persistence behavior
  - public/script.js
    - Refactor setAuth(token, name, email) to accept rememberMe (or store rememberMe in a variable read at submit).
    - If rememberMe true:
      - Write token/name/email to localStorage.
      - Remove token/name/email from sessionStorage.
    - If rememberMe false (default):
      - Write token/name/email to sessionStorage.
      - Remove token/name/email from localStorage.
    - Bootstrap logic on page load:
      - Determine active token/name/email by checking sessionStorage and localStorage in a fixed precedence order.
      - Maintain backward compatibility: if localStorage has old token from previous versions, continue to honor it.
    - clearAuth() should remove auth data from BOTH storages.

- Server receives rememberMe and remains backward compatible
  - todoServer.js
    - Update /login to parse { email, password, rememberMe }.
    - Do not require rememberMe (missing field behaves like rememberMe=false).
    - Optionally store session metadata in sessions.json as an object, e.g. { userId, rememberMe, createdAt } (future cleanup); if done, update getUserIdFromToken to support both the legacy value (number) and the new object shape.

## 5. Implementation Sequence
1. Backend: todoServer.js
   - Extend POST /login handler to accept rememberMe (optional).
   - Decide sessions.json representation:
     - Option A (lowest risk): keep sessions[token] = userId, ignore rememberMe server-side for now.
     - Option B (future-proof): sessions[token] = { userId, rememberMe, createdAt } and make getUserIdFromToken backward compatible.

2. Frontend markup: index.html
   - Add a Remember me checkbox row to the auth modal form.
   - Ensure it is only shown in Login mode.

3. Frontend behavior: public/script.js
   - showAuthModal(isSignup): ensure remember checkbox visibility toggles correctly; default unchecked for Login.
   - auth-form onsubmit:
     - For Login, include rememberMe in request body.
     - On success, call setAuth with rememberMe so storage choice is applied.

4. Auth storage refactor: public/script.js
   - Implement helper(s): readAuthFromStorage(), writeAuthToStorage(storage), clearAuthFromStorage().
   - Update initial authToken/currentName/currentEmail assignment to check sessionStorage and localStorage per chosen precedence.
   - Update clearAuth to remove from both storages.

5. Styling: public/styles.css
   - Add styles for the Remember me checkbox row so it matches existing modal layout.

## 6. QA Sequence
- UI
  - Login modal shows Remember me in Login mode.
  - Signup modal does not show Remember me.
  - Default is unchecked.
  - User can toggle checkbox before submit.

- Persistence behavior
  - Remember me OFF:
    - Login successfully.
    - Refresh page -> still logged in.
    - Close browser and reopen -> should be logged out (sessionStorage cleared).
  - Remember me ON:
    - Login successfully.
    - Close browser and reopen -> should remain logged in (localStorage retained).

- API / security
  - Inspect login request payload includes rememberMe boolean.
  - Invalid credentials:
    - No token is stored in localStorage or sessionStorage.
    - sessions.json is not modified.
  - Authorization rules unchanged:
    - /todos still requires Authorization token.

## 7. Risks / Mitigations
- Risk: Both storages have tokens (stale vs current), causing unexpected auth state.
  - Mitigation: On successful login, always clear the non-selected storage. On logout and 401, clear both.

- Risk: sessions.json has no expiry and can grow indefinitely.
  - Mitigation: Keep scope to client-side persistence. Optionally record createdAt/rememberMe for later cleanup but do not add cleanup logic in this story.

- Risk: Users already logged in with legacy localStorage token may be unexpectedly logged out after upgrade.
  - Mitigation: Bootstrap logic should continue to honor an existing localStorage token even if Remember me defaults to OFF.

## 8. Acceptance Criteria (Gherkin) mapping
- Default is non-persistent session
  - index.html: remember checkbox unchecked by default
  - public/script.js: default storage path uses sessionStorage

- Remember me enabled creates persistent session
  - public/script.js: when rememberMe true, store auth in localStorage

- Remember me disabled does not persist after browser close
  - public/script.js: when rememberMe false, store auth in sessionStorage only

- Remember me value is sent to backend
  - public/script.js: include rememberMe in POST /login
  - todoServer.js: accept rememberMe field without breaking

- Invalid credentials do not create session regardless of toggle
  - todoServer.js: only generate token and write sessions.json after successful credential check
  - public/script.js: only call setAuth on HTTP 200

- Toggle state can be changed before submit
  - index.html/public/script.js: checkbox read at submit time

- Remember me does not affect authorization rules
  - todoServer.js: requireAuth continues to validate Authorization token via sessions.json

## 9. Handoff Summary
- Add Remember me checkbox to Login modal.
- Send rememberMe to backend on login.
- Store auth in sessionStorage (default) or localStorage (persistent) based on toggle.
- Clear both storages on logout and 401 to prevent stale auth.
- Backend remains backward compatible; optional future enhancement to add session expiry cleanup.