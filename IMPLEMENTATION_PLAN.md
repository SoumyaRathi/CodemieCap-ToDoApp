# ToDoApp - Implementation Plan

## 1. Overview
Implement an authenticated "Change Password" feature for ToDoApp. This adds a protected UI entry point for signed-in users, a modal form to submit current/new passwords, and a backend endpoint to verify the current password and update the stored password hash in users.json. The work focuses on secure, non-sensitive error handling, clear validation messages, and regression safety for existing login/signup/todos flows.

## 2. Inputs & Traceability (Story key and URL)
- Story: CAP-9 - Add authenticated Change Password account management
- URL: https://soumyarathi57.atlassian.net/browse/CAP-9

## 3. Planned File Edits (real repo paths only)
- todoServer.js
  - Add authenticated change-password endpoint, request validation, password verification, and password update logic
- public/script.js
  - Add "Change Password" UI logic, modal open/close, form validation, API call via fetchWithAuth, and success/error rendering
- index.html
  - Add a "Change Password" control in the authenticated header area and add modal markup for the change password form
- public/styles.css
  - Add styles for the change-password button, modal fields, and inline success/error states
- README.md (optional)
  - Document the new endpoint contract and manual test steps

## 4. Work Breakdown (outcome mapped to real files)
- Backend API: change password
  - todoServer.js
    - Add POST /change-password protected by requireAuth
    - Validate body fields: currentPassword, newPassword, confirmPassword
    - Verify currentPassword by hashing (sha256) and comparing to stored user.password
    - Enforce minimal password policy (example: min length, new != current)
    - Update users.json for req.userId, persist via writeUsers
    - Decide on session invalidation behavior and implement (see Risks)

- Frontend UI: entry point + modal + behavior
  - index.html
    - Add "Change Password" button (visible only when authenticated)
    - Add a modal similar to auth-modal/edit-modal with fields:
      - Current password
      - New password
      - Confirm new password
      - Inline message region (error/success)
  - public/script.js
    - Add showChangePasswordModal/closeChangePasswordModal
    - Add submit handler with client validation:
      - required fields
      - confirm matches
    - Call fetchWithAuth(`${API_BASE}/change-password`, { method: 'POST', headers, body })
    - Handle response codes:
      - 200 -> show success, clear inputs, close modal or keep open with message
      - 400 -> show validation/policy error returned by server
      - 401 -> clearAuth + showAuthModal(false)
      - network error -> show "Network error" and allow retry

- Styling
  - public/styles.css
    - Reuse existing modal styles and add message styles (success vs error)

- Documentation (optional)
  - README.md
    - Add endpoint description and sample curl

## 5. Implementation Sequence
1. Backend: implement endpoint in todoServer.js
   - Define POST /change-password with requireAuth
   - Validate request body
   - Lookup user by req.userId from users.json
   - Verify current password hash
   - Apply minimal policy checks (length, confirm match, new != current)
   - Update stored hash and writeUsers
   - Return 200 { message: "Password updated." }

2. Frontend: add entry point + modal markup
   - Add button near logout in index.html
   - Add modal structure and message placeholder

3. Frontend: wire JS logic
   - Add open/close handlers and escape/outside click handling
   - Add submit handler and client validation
   - Add robust response handling without exposing secrets

4. Styling
   - Add or refine CSS for the new control and modal

5. Docs update (optional)

## 6. QA Sequence
- API-level manual tests
  - Unauthenticated request -> 401
  - Missing fields -> 400 and no password update
  - Wrong currentPassword -> 401 (or 400) with generic error
  - Policy failure -> 400 with clear policy message
  - Success -> 200 and login works with new password

- UI manual tests
  - Unauthenticated: cannot access change password (button hidden; any attempt triggers login)
  - Required fields enforced
  - Confirm mismatch blocks submit
  - Success shows message and clears fields
  - Network failure shows error and user can retry

- Regression
  - Signup/login/logout unchanged
  - Todos list and CRUD operations still work

## 7. Risks / Mitigations
- Weak hashing approach (SHA-256, no salt)
  - Mitigation: Keep consistent with existing app for this scope; document as tech debt for future bcrypt migration

- Session invalidation decision
  - Risk: Keeping sessions valid after password change may be less secure
  - Mitigation: Prefer invalidating all sessions for that user (iterate sessions.json and delete tokens with that userId), and ensure UI handles re-login gracefully

- Frontend event handler conflicts
  - Risk: public/script.js currently defines window.onclick multiple times; adding more modal handlers can overwrite behavior
  - Mitigation: Consolidate click/keydown handlers or carefully extend existing ones without reassignment conflicts

- JSON file write concurrency
  - Mitigation: Keep writes minimal; avoid multiple writes per request; consider future locking/DB

## 8. Acceptance Criteria (Gherkin) mapping
- Authenticated user can access Change Password from account area
  - index.html: add control
  - public/script.js: show/hide based on authToken; open modal

- Unauthenticated user is blocked from Change Password and redirected to login
  - public/script.js: guard open action -> showAuthModal(false)
  - todoServer.js: requireAuth -> 401

- Required-field validation prevents submit when any field is empty
  - public/script.js: client validation
  - todoServer.js: server validation

- New password confirmation must match to submit
  - public/script.js: block submit on mismatch
  - todoServer.js: optionally validate confirmPassword for defense-in-depth

- Successful password change shows success message
  - todoServer.js: 200 with message
  - public/script.js: render success

- Incorrect current password shows non-sensitive error and does not change password
  - todoServer.js: verify hash match; return generic error; do not update users.json

- API/network failure shows error and allows retry without exposing secrets
  - public/script.js: catch + status handling; no passwords logged

- New password rejected by server policy shows clear validation error
  - todoServer.js: policy checks + descriptive message; public/script.js displays it

## 9. Handoff Summary
- Adds a new authenticated "Change Password" flow.
- Backend: new protected endpoint validates current password and updates stored hash in users.json.
- Frontend: new modal form with required + confirm validation and safe error handling.
- Includes manual QA steps and notes about session invalidation and current hashing limitations.