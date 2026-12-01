# ToDoApp - Implementation Plan

## 1. Overview
This plan implements CAP-6: add a dedicated "Clear due date" control in the todo Edit modal so users can remove an existing due date with a single action. Scope covers:
- UI: add a clear control next to/under the Due Date field in the Edit modal; ensure it is not shown (or is disabled) in Create mode.
- Client behavior: clicking the control clears the date input, updates internal state, and ensures the subsequent Save sends a clear intent to the API.
- Error handling: clear any existing dueDate inline validation errors when the clear control is used.
- API: no new API surface is required; reuse existing PUT semantics for clearing dueDate via empty string or null.

No production refactors beyond what is necessary to support the clear control are planned.

## 2. Inputs & Traceability
- Story key: CAP-6
- Story URL: https://soumyarathi57.atlassian.net/browse/CAP-6
- Story summary: Add "Clear due date" control in todo edit modal

## 3. Planned File Edits (real repo paths only)
- index.html
  - Add a "Clear due date" button/control associated with the due date input within the todo modal.
  - Ensure the control is only visible/enabled in Edit mode (or hidden/disabled in Create mode).
  - Ensure existing inline error containers can be reused (no new error UX pattern required).
- public/script.js
  - Track modal mode (create vs edit) and toggle the clear control visibility/enabled state.
  - Implement clear handler to reset the due date input and clear due-date field errors.
  - Ensure PUT payload clears dueDate when user saved after clearing.
- public/styles.css
  - Style the clear control to match existing modal UI patterns and maintain accessibility (focus, hover).
  - Optional: spacing/alignment for the due date row with the clear control.
- todoServer.js
  - Verify existing PUT clearing behavior supports empty string and/or null for dueDate.
  - No changes expected unless current behavior does not remove dueDate as required.

## 4. Work Breakdown (outcome mapped to real files)

### 4.1 Add a "Clear due date" control in the Edit modal UI
Outcome: In Edit modal, users see a clear control near the due date input to remove the date quickly.
- index.html
  - Add a button element near the due date input, for example:
    - id="clear-due-date"
    - type="button" (so it does not submit the form)
    - label text: "Clear due date"
  - Ensure it is accessible:
    - Use aria-label if needed.
    - Make it keyboard-focusable and visually consistent.
  - Decide UI behavior by mode:
    - Edit mode: visible and enabled.
    - Create mode: hidden or disabled (prefer hidden to reduce clutter).

### 4.2 Wire the clear control to client state and payload behavior
Outcome: Clicking the clear control actually removes dueDate and the subsequent Save persists the removal.
- public/script.js
  - Introduce/confirm a single source of truth for modal mode:
    - Example: a variable like currentModalMode = 'create' | 'edit'
    - Or infer from presence of currentEditingTodoId.
  - When opening the modal:
    - openCreateModal()
      - Ensure due date input is empty.
      - Hide/disable the clear control.
      - Clear any modal/field-level errors related to dueDate.
    - openEditModal(todo)
      - Pre-fill due date input if todo.dueDate exists, else empty.
      - Show/enable the clear control.
      - Clear any modal/field-level errors related to dueDate.
  - Clear button handler:
    - On click:
      - Set due date input value to ''.
      - Clear due-date field error UI if present.
      - Optionally set a small hint state (not required) such as a flag indicating the user intentionally cleared the field.
  - Submit behavior (Edit):
    - Ensure payload includes dueDate as '' (empty string) or null when the input is empty and the user is editing an existing todo.
    - Preserve existing behavior where creating a todo may omit dueDate or send empty; keep consistent with current server expectations.
  - Error handling:
    - If server returns validation error for dueDate, show it inline as existing pattern.
    - When user clicks "Clear due date", immediately remove dueDate error message to avoid stale validation UX.

### 4.3 Ensure server supports clearing dueDate (verification-only unless broken)
Outcome: PUT updates can remove dueDate from the stored record.
- todoServer.js
  - Verify PUT /todos/:id logic:
    - If request includes dueDate: '' (empty string) or null, remove the dueDate property from the todo (or set to undefined) so subsequent GET does not return dueDate.
    - If request includes dueDate as a valid YYYY-MM-DD string, persist it.
    - If request includes invalid dueDate, return 400 with JSON including field: 'dueDate'.
  - No changes expected if CAP-4 already implemented the correct clear semantics.

### 4.4 Add/update styling for the clear control
Outcome: Clear control looks consistent and is accessible.
- public/styles.css
  - Add styles for the clear button to match existing UI components:
    - Size, spacing relative to the due date input.
    - Hover/focus-visible styles.
    - Disabled/hidden state styling if disabling is chosen over hiding.
  - Keep styles minimal and consistent with existing modal layout.

## 5. Implementation Sequence
1. index.html
   - Add the "Clear due date" button within the todo modal near the due date input.
   - Ensure it has a stable id (e.g., clear-due-date) and is type="button".
2. public/script.js
   - Implement show/hide (or enable/disable) behavior for the clear control based on modal mode.
   - Add click handler to clear the due date input and clear due-date error UI.
   - Ensure edit submit payload clears dueDate when input is empty.
   - Ensure error handling does not reintroduce stale due-date errors after clearing.
3. public/styles.css
   - Style the clear control and adjust spacing/alignment as needed.
4. todoServer.js
   - Confirm PUT clearing behavior is correct; adjust only if required to meet acceptance criteria.

## 6. QA Sequence
Manual QA (browser):
1. Login.
2. Create todo (Create modal):
   - Verify "Clear due date" control is not visible (or is disabled).
   - Verify saving works with empty due date.
3. Create todo with due date:
   - Set a due date and save.
   - Verify due date displays in list.
4. Edit todo that has a due date:
   - Open Edit modal and verify due date is pre-filled.
   - Verify "Clear due date" control is visible/enabled.
   - Click "Clear due date" and verify the date input becomes empty immediately.
   - Click Save and verify due date is removed from list display and does not appear on refresh.
5. Edit todo that does not have a due date:
   - Open Edit modal and verify due date field is empty.
   - Verify "Clear due date" control is visible/enabled (or visible but does nothing harmful).
   - Click it and ensure no errors occur; Save should not add a due date.
6. Validation/error UX:
   - Force an invalid dueDate payload via devtools (e.g., "2026-02-30") and verify inline dueDate error.
   - Click "Clear due date" and verify the inline dueDate error is cleared from the modal UI.
   - Save and verify the server accepts the cleared due date (no dueDate on the todo).

## 7. Risks / Mitigations
- Risk: Clear button accidentally submits the form.
  - Mitigation: ensure the button has type="button" and click handler does not trigger submit.
- Risk: Ambiguous semantics between "empty due date" and "unchanged due date" in Edit mode.
  - Mitigation: in Edit mode, explicitly send dueDate: '' (or null) when the input is empty to indicate clearing; keep behavior consistent and covered by QA.
- Risk: Stale server-side validation errors remain visible after user clears the field.
  - Mitigation: clear dueDate field-level error UI on clear button click and on modal open.
- Risk: Accessibility regressions (keyboard navigation/focus).
  - Mitigation: ensure clear button is reachable by keyboard and has clear focus-visible styling in CSS.

## 8. Acceptance Criteria (Gherkin) mapping
- Scenario: Clear due date control is available in edit modal
  - Given I open the edit modal for an existing todo
  - Then I see a "Clear due date" control near the due date field
  - And the control is enabled
  - Files: index.html, public/script.js, public/styles.css

- Scenario: Clear due date removes due date from a todo
  - Given a todo has a due date
  - When I open the edit modal and click "Clear due date"
  - And I save changes
  - Then the todo no longer has a due date persisted
  - And the list view does not display a due date for that todo
  - Files: public/script.js, todoServer.js

- Scenario: Clear due date does not appear in create modal (or is disabled)
  - Given I open the create todo modal
  - Then I do not see the "Clear due date" control (or it is disabled)
  - Files: index.html, public/script.js

- Scenario: Clearing due date removes dueDate validation error message in the modal
  - Given an invalid due date error is shown inline in the edit modal
  - When I click "Clear due date"
  - Then the due date error message is cleared from the modal UI
  - Files: public/script.js, index.html

- Scenario: API supports clearing dueDate via edit save
  - Given I edit an existing todo
  - When the client sends dueDate as empty string or null in PUT /todos/:id
  - Then the API clears dueDate and returns the updated todo without dueDate
  - Files: todoServer.js

## 9. Handoff Summary
- How to run: npm install -> npm start -> http://localhost:3000
- User-visible change:
  - Edit modal includes a "Clear due date" control to quickly remove an existing due date.
  - Create modal does not show (or disables) the clear control.
- Data contract:
  - dueDate is optional and stored as YYYY-MM-DD when present.
  - Clearing dueDate is done by sending dueDate as '' (empty string) or null in PUT /todos/:id, which removes the field from persisted data.
- Key files to review:
  - index.html (clear control in modal)
  - public/script.js (clear handler, modal mode toggling, PUT payload)
  - public/styles.css (button styling and layout)
  - todoServer.js (verify clearing semantics)