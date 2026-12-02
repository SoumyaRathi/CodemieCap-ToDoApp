# ToDoApp - Implementation Plan

## 1. Overview
This plan implements CAP-7: add a "Remember me" toggle to the login flow to control session persistence. Scope covers:
- UI: add a Remember me checkbox to the login form and provide clear UX text.
- Client: send rememberMe to the API during login, persist auth state accordingly (session-only vs persistent).
- API: accept rememberMe, set session cookie expiration behavior (session cookie when off, persistent cookie when on).
- Logout: ensure logout clears both session and persistent auth.
- Error handling: surface login errors inline without breaking existing flows.

No production refactors beyond what is necessary to support rememberMe are planned.

## 2. Inputs & Traceability
- Story key: CAP-7
- Story URL: https://soumyarathi57.atlassian.net/browse/CAP-7
- Story summary: Add Remember me toggle to control session persistence on login

## 3. Planned File Edits (real repo paths only)
- index.html
  - Add Remember me checkbox to login UI (id="remember-me").
  - Add inline login error region if not already present (e.g., div id="login-error").
  - Ensure label and helper text clarify behavior.
- public/script.js
  - Read rememberMe value on login submit and include in login request payload.
  - Handle auth persistence differences:
    - If rememberMe is enabled, rely on persistent cookie and/or persist minimal client state as needed.
    - If rememberMe is disabled, avoid persisting tokens/user info in localStorage; use session-only storage if needed.
  - Ensure logout clears any persisted state and refreshes UI correctly.
  - Implement consistent inline error rendering for login failures.
- public/styles.css
  - Style Remember me row to align with existing login controls.
  - Style inline login error message (consistent with existing error patterns).
- todoServer.js
  - Update POST /login (or existing auth endpoint) to accept rememberMe.
  - Set cookie attributes based on rememberMe:
    - rememberMe=false -> session cookie (no Expires/Max-Age)
    - rememberMe=true -> persistent cookie (set Max-Age/Expires per policy)
  - Ensure secure defaults: HttpOnly, SameSite, Secure in production.
  - Update logout endpoint to clear cookie regardless of persistence mode.

## 4. Work Breakdown (outcome mapped to real files)

### 4.1 Add Remember me toggle to login UI
Outcome: Users can opt in/out of session persistence at login time.
- index.html
  - Add checkbox input with id="remember-me" and name="rememberMe".
  - Add label text: "Remember me".
  - Add helper text: "If unchecked, you will be logged out when the browser is closed." (or similar).
  - Add inline error container for login (if missing): div id="login-error" with default hidden state.

### 4.2 Send rememberMe to API and implement persistence behavior in client
Outcome: Client behavior respects the Remember me setting and remains compatible with cookie-based sessions.
- public/script.js
  - login submit handler:
    - Read checkbox state: const rememberMe = document.getElementById('remember-me').checked
    - Include rememberMe in request body: { username, password, rememberMe }
  - Auth state handling:
    - Prefer server-managed cookie sessions as source of truth.
    - If current app stores any auth indicator client-side, gate persistence:
      - rememberMe=true -> allow localStorage (only if required by existing app logic)
      - rememberMe=false -> use sessionStorage or in-memory state; ensure nothing auth-related is written to localStorage
  - On page load:
    - If existing code auto-restores session from localStorage, modify to only do so when that state was created with rememberMe=true.
    - Alternatively, remove auto-restore logic and rely on server /me endpoint (if present) to determine logged-in state.
  - Error handling:
    - If login response is non-OK, parse JSON and show inline message in #login-error.
    - Clear #login-error on successful login and on form changes.

### 4.3 Server sets session cookie persistence based on rememberMe
Outcome: The server controls whether auth survives browser restart.
- todoServer.js
  - POST /login:
    - Parse rememberMe from request body; default to false if missing.
    - Validate rememberMe is boolean-like; coerce safely (true/false).
    - When setting auth cookie:
      - rememberMe=false -> set cookie without Max-Age/Expires (session cookie)
      - rememberMe=true -> set cookie with Max-Age (e.g., 30 days) or Expires date
    - Use consistent cookie options:
      - httpOnly: true
      - sameSite: 'lax' (or existing choice)
      - secure: true in production (behind HTTPS), keep existing behavior for localhost
      - path: '/'
  - POST /logout (or existing endpoint):
    - Clear cookie using same cookie name/path and set expiration in the past.
    - Also clear server-side session if applicable.

### 4.4 Ensure logout and session transitions behave correctly
Outcome: Logging out always ends the session and removes persisted auth where applicable.
- public/script.js
  - logout handler:
    - Call logout endpoint.
    - Clear any persisted client state (localStorage/sessionStorage keys used by app).
    - Reset UI to logged-out state.
- todoServer.js
  - Ensure logout invalidates server session and clears cookie regardless of rememberMe.

## 5. Implementation Sequence
1. index.html
   - Add Remember me checkbox and label.
   - Add/confirm inline login error container.
2. public/styles.css
   - Style Remember me row and login error message.
3. public/script.js
   - Add rememberMe to login payload.
   - Implement persistence rules (avoid localStorage when rememberMe is off).
   - Add inline login error rendering and clearing behavior.
   - Ensure logout clears any persisted state.
4. todoServer.js
   - Accept rememberMe in login endpoint.
   - Set cookie expiration based on rememberMe.
   - Ensure logout clears cookie and server session.

## 6. QA Sequence
Manual QA (browser):
1. Login with Remember me unchecked
   - Verify login succeeds.
   - Close the browser completely and reopen -> verify user is logged out (session not persisted).
2. Login with Remember me checked
   - Verify login succeeds.
   - Close the browser completely and reopen -> verify user remains logged in (session persisted).
3. Toggle behavior
   - Login with Remember me checked, then logout -> verify user is logged out and remains logged out after restart.
   - Login with Remember me unchecked, verify no auth state is written to localStorage (devtools -> Application -> Storage).
4. Error handling
   - Attempt login with invalid credentials -> verify inline error message in login area.
   - Fix credentials and login -> verify error clears.
5. Regression checks
   - Verify existing todo CRUD flows still work after login.
   - Verify sorting/filtering and other UI states are unchanged.
6. Cookie validation (devtools)
   - When Remember me unchecked -> verify auth cookie has no Expires/Max-Age (session cookie).
   - When Remember me checked -> verify auth cookie has Expires/Max-Age set.
   - Verify cookie attributes match existing security settings.

## 7. Risks / Mitigations
- Risk: Existing app may rely on localStorage auth markers and break if removed.
  - Mitigation: Preserve existing mechanism but gate it behind rememberMe=true; use sessionStorage or in-memory fallback for rememberMe=false.
- Risk: Cookie options mismatch when clearing cookie on logout (path/sameSite/secure), causing cookie to persist.
  - Mitigation: Use a single helper to set/clear cookies with consistent name and options; ensure logout uses identical path.
- Risk: Localhost HTTP prevents Secure cookies, affecting persistence testing.
  - Mitigation: Keep secure:false for localhost if currently used, secure:true only in production; document expected dev behavior.
- Risk: Users expect Remember me to persist across tabs but not across restarts when off.
  - Mitigation: Rely on session cookie behavior; avoid localStorage when rememberMe is off.

## 8. Acceptance Criteria (Gherkin) mapping
- Given I am on the login page, when I see the login form, then I can toggle "Remember me"
  - index.html (checkbox + label)
  - public/styles.css (layout)
- Given I log in with "Remember me" unchecked, when I close and reopen the browser, then I am logged out
  - todoServer.js (session cookie with no Max-Age/Expires)
  - public/script.js (no localStorage persistence when unchecked)
- Given I log in with "Remember me" checked, when I close and reopen the browser, then I remain logged in
  - todoServer.js (persistent cookie with Max-Age/Expires)
  - public/script.js (optional persisted client marker only if required)
- Given I log out, when I reopen the browser, then I remain logged out regardless of Remember me
  - todoServer.js (logout clears cookie and server session)
  - public/script.js (logout clears persisted client state)
- Given invalid login credentials, when I submit the login form, then I see an inline error message
  - public/script.js (inline error rendering)
  - index.html (login error container)

## 9. Handoff Summary
- How to run: npm install -> npm start -> http://localhost:3000
- Data contract:
  - Login request includes optional boolean rememberMe.
  - rememberMe=false or missing -> server sets a session cookie (no Expires/Max-Age).
  - rememberMe=true -> server sets a persistent cookie (Max-Age/Expires defined by policy, e.g., 30 days).
- Key files to review:
  - index.html (Remember me toggle, login error container)
  - public/script.js (login payload, persistence rules, inline errors, logout clearing)
  - todoServer.js (cookie persistence behavior and logout clearing)
  - public/styles.css (layout and error styling)