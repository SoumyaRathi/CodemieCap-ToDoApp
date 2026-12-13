# ToDoApp - Implementation Plan

## 1. Overview

Implement a "forgot password" workflow that allows a user to request a password reset link and then set a new password using a single-use, time-limited token. This codebase stores users in users.json and sessions in sessions.json; this plan adds a new reset-token store (JSON file) and two new backend endpoints, plus minimal frontend UI in the existing auth modal flow.

Out of scope for this story: real email delivery provider integration. The server will simulate email sending by logging the reset URL (with token) to the server console and returning a generic success response to the client.

## 2. Inputs & Traceability (Story key and URL)

- Story: CAP-15 - Implement forgot password (password reset) workflow
- URL: https://soumyarathi57.atlassian.net/browse/CAP-15

## 3. Planned File Edits (real repo paths only)

- todoServer.js -> Add password reset endpoints, token generation/validation, and password update logic.
- public/script.js -> Add UI flow: "Forgot password" link, request form, reset form, and API calls with inline validation.
- index.html -> Add additional auth modal sections/fields for forgot/reset flows.
- public/styles.css -> Style new auth modal sections (links, messages, spacing) consistent with existing UI.
- package.json -> No dependency changes planned (use Node crypto).
- passwordResetTokens.json -> New JSON file to persist reset tokens (created by implementation, not committed with production secrets).

## 4. Work Breakdown (outcome mapped to real files)

- Backend: token store read/write helpers -> todoServer.js
- Backend: request reset endpoint (anti-enumeration) -> todoServer.js
- Backend: reset password endpoint (single-use + expiry + password update) -> todoServer.js
- Backend: invalidate token after successful reset -> todoServer.js
- Frontend: add "Forgot password?" entry point on login view -> public/script.js, index.html
- Frontend: reset request form (identifier/email) with validation and generic success -> public/script.js, index.html
- Frontend: reset form (token, new password, confirm) with validation and error handling -> public/script.js, index.html
- Frontend: parse token from URL query (optional UX improvement) -> public/script.js
- UX: inline message banners for success/error (no alerts) -> public/script.js, public/styles.css

## 5. Implementation Sequence

1. Add reset-token persistence file and helpers -> todoServer.js
   - Add constant PASSWORD_RESET_FILE = path.join(__dirname, 'passwordResetTokens.json').
   - Add readPasswordResetTokens() returning an object map (token -> { userId, expiresAt, usedAt }).
   - Add writePasswordResetTokens(tokens).
   - Decide token TTL (ex: 30 minutes). Represent as ISO string in the JSON for debuggability.

2. Implement POST /password-reset/request -> todoServer.js
   - Request body: { identifier } where identifier is expected to be email (per current auth model).
   - Validate empty identifier -> 400 with { error, field: 'identifier' }.
   - Anti-enumeration: always respond 200 with a generic message (e.g., "If an account exists, a reset link has been sent.") even if user not found.
   - If user exists:
     - Generate a random token via crypto.randomBytes(32).toString('hex').
     - Store token record: { userId, expiresAt: now+TTL, usedAt: null }.
     - Log the reset URL to console: http://localhost:3000/?resetToken=<token> (or ${req.protocol}://${req.get('host')}/?resetToken=...).

3. Implement POST /password-reset/confirm -> todoServer.js
   - Request body: { token, newPassword, confirmPassword }.
   - Validate required fields and matching confirm:
     - Missing token/newPassword/confirmPassword -> 400 with field-level errors.
     - Mismatch -> 400 with { error: 'Passwords do not match.', field: 'confirmPassword' }.
   - Token validation:
     - If token not found -> 400/401 with { error: 'Invalid or expired token.' }.
     - If usedAt already set -> reject with { error: 'Token already used.' }.
     - If expiresAt < now -> reject with { error: 'Token expired.' }.
   - On success:
     - Find user by userId in users.json.
     - Update password hash via existing hashPassword().
     - Mark token used (usedAt = now) and persist.
     - Optional security improvement: invalidate all existing sessions for that user by removing matching entries from sessions.json.
     - Return 200 { message: 'Password updated.' }.

4. Frontend: add "Forgot password" link and new modal sections -> index.html, public/script.js, public/styles.css
   - In the login view of the auth modal, add a link/button "Forgot password?".
   - Add two additional modal states/sections:
     - Reset request section: input identifier/email + submit button + message area.
     - Reset confirm section: token (read-only if present from URL), new password, confirm password + submit button + message area.
   - In public/script.js:
     - Add a modal mode enum/state, e.g. window.authView = 'login' | 'signup' | 'forgot' | 'reset'.
     - Add handlers:
       - showForgotPasswordView()
       - showResetPasswordView(token)
     - Parse resetToken from querystring on load. If present, open auth modal directly in reset view.
     - POST request reset call to /password-reset/request. Always show generic success text on 200.
     - POST confirm reset call to /password-reset/confirm. On success, redirect to login view and show success message.
     - All validation errors are inline in auth modal (reuse #auth-error or add a dedicated message container per view).
   - In public/styles.css: styles for the link, spacing, and message banners consistent with current glassmorphism.

5. Backward compatibility and error handling
   - Keep existing /login and /signup flows unchanged.
   - Ensure 401 behavior remains consistent for todo operations; reset endpoints must not require auth.
   - Do not leak whether an account exists from the reset request response.

## 6. QA Sequence

1. Reset request UI
   - From Login modal, click "Forgot password?" -> request view.
   - Submit with empty identifier -> inline validation error.
   - Submit with non-existent email -> still generic success (no enumeration).
   - Submit with existing email -> generic success + server logs reset URL with token.

2. Reset confirm UI
   - Open the logged URL containing ?resetToken=... -> reset view auto-opens and token prefilled.
   - Submit mismatched password/confirm -> inline error.
   - Submit valid token + matching passwords -> success message, return to login view, login works with new password.

3. Token invalidation
   - Reuse the same token after success -> rejected (already used) with a path to request a new reset email.
   - Manually expire token by editing passwordResetTokens.json expiresAt into past -> rejected (expired).

4. Session invalidation (if implemented)
   - Login, then reset password. Verify prior token no longer works for /todos (should get 401) and user must login again.

## 7. Risks / Mitigations

- Risk: Token store file growth / stale tokens
  - Mitigation: On read, optionally prune used or expired tokens; or prune during request endpoint before writing.

- Risk: User enumeration via response timing or messages
  - Mitigation: Always return the same response structure/message; avoid returning 404 for unknown email on request endpoint.

- Risk: Weak password rules
  - Mitigation: Add minimal length check (ex: >= 8) and return field-level error. (No new dependency.)

- Risk: Existing auth modal JS has multiple window.onclick handlers (conflicts)
  - Mitigation: Consolidate modal close handlers into a single addEventListener with guarded target checks while implementing new views.

## 8. Acceptance Criteria (Gherkin) mapping

- AC: Forgot password link is available on sign-in and navigates to reset request screen
  - UI -> index.html, public/script.js: add link and view-switch function.

- AC: Reset request accepts identifier and always shows generic success message (anti-enumeration)
  - API -> todoServer.js: POST /password-reset/request always 200 generic message.
  - UI -> public/script.js: always show generic success banner on 200.

- AC: Reset request validates empty identifier and shows field-level validation
  - API -> todoServer.js: 400 with field hint.
  - UI -> public/script.js: block submit and show inline error if empty.

- AC: Email reset link uses single-use, time-limited token
  - API -> todoServer.js: token persisted with expiresAt; usedAt marked on success.

- AC: Reset screen sets new password successfully with valid token and matching confirmation
  - API -> todoServer.js: confirm endpoint updates users.json.
  - UI -> public/script.js: success handling redirects back to login view.

- AC: Reset screen rejects mismatched password/confirm with clear validation
  - UI -> public/script.js: client-side validation + server-side guard.

- AC: Reset screen rejects expired/invalid/used token and offers path to request a new reset email
  - API -> todoServer.js: consistent error responses for invalid/expired/used.
  - UI -> public/script.js, index.html: show error + link/button back to forgot-password view.

- AC: Successful reset redirects to sign-in and shows success confirmation
  - UI -> public/script.js: after 200 from confirm endpoint, open login view and render success banner.

## 9. Handoff Summary

- Adds password reset request + confirm endpoints to the Node/Express server using JSON-file persistence.
- Implements anti-enumeration behavior on reset requests and single-use + TTL enforcement on reset tokens.
- Extends the existing auth modal UI with "Forgot password" and "Reset password" views; token can be auto-read from the URL querystring.
- Optional hardening: invalidate existing sessions for the user after password reset.