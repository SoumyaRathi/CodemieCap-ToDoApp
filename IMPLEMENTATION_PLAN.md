# ToDoApp - Implementation Plan

## 1. Overview
This plan implements CAP-4: expose an optional Due Date for todo items end-to-end in the existing ToDoApp. Scope covers:
- UI: add Due Date field to Create/Edit modal, display due date on todo cards.
- Sorting: add "Sort by Due date" option and ensure due-date sorting behavior.
- API: accept optional dueDate in YYYY-MM-DD, validate, persist, and sort by dueDate with items missing dueDate placed last.
- Error handling: show API validation errors for dueDate inline in the todo modal.

No production refactors beyond what is necessary to support dueDate are planned.

## 2. Inputs & Traceability
- Story key: CAP-4
- Story URL: https://soumyarathi57.atlassian.net/browse/CAP-4
- Story summary: Expose Due Date in UI for todo items (create/edit, display, sort)

## 3. Planned File Edits (real repo paths only)
- index.html
  - Add Due Date input to Add/Edit todo modal.
  - Add inline error container(s) for the todo modal.
  - Add sort dropdown option for "Due date".
- public/script.js
  - Wire dueDate into modal open/create/edit flows.
  - Render dueDate on todo cards.
  - Handle inline API error rendering for todo modal create/edit.
  - Ensure sort dropdown uses value "dueDate".
- public/styles.css
  - Style due date display and inline error message for todo modal.
- todoServer.js
  - Verify existing dueDate parse/validate/persist logic and sorting behavior match acceptance criteria; adjust only if needed.
- todos.json
  - No direct edits; file updates are via API during runtime.

## 4. Work Breakdown (outcome mapped to real files)

### 4.1 Add Due Date field to Create/Edit modal
Outcome: Users can set or clear a due date when creating/editing a todo.
- index.html
  - Add a labeled date input (type="date") in the todo modal form with id="edit-due-date".
  - Add modal inline error region (e.g., div id="todo-modal-error") and optionally a field-level error (e.g., div id="due-date-error").
- public/script.js
  - openCreateModal()
    - Clear due date input value.
    - Clear/hide modal error containers.
  - openEditModal(todo)
    - Pre-fill due date input from todo.dueDate (expected YYYY-MM-DD) if present; otherwise empty.
    - Clear/hide modal error containers.
  - todo-form onsubmit
    - Read due date input and include dueDate in request payload.
    - Prefer sending dueDate as '' (empty string) to mean "clear" during edit.
    - Add client-side guardrails (basic format check) and show inline message if invalid.

### 4.2 Display Due Date on todo cards
Outcome: Todos show due date in the list view when present.
- public/script.js
  - renderTodos(data)
    - If element.dueDate exists, render a dedicated line/label (e.g., "Due: <formatted>").
    - If element.dueDate is missing, omit the line or display a neutral placeholder per UI decision.
    - Format for display using toLocaleDateString, but keep stored value as YYYY-MM-DD.
- public/styles.css
  - Add styles for .todo-due-date so it is visually distinct from description and timestamps.

### 4.3 Sort dropdown includes "Due date" option
Outcome: Users can sort the list by due date.
- index.html
  - Add option to the sort select: value="dueDate", label "Sort by Due date".
- public/script.js
  - Ensure sort-select onchange sets currentSort to "dueDate".
  - Ensure clear-filters resets to createdAt and updates UI accordingly.

### 4.4 API validate/persist dueDate and implement dueDate sort
Outcome: Server supports dueDate lifecycle and sorting semantics.
- todoServer.js
  - Validate: parseDueDate() enforces YYYY-MM-DD and rejects invalid dates.
  - POST /todos
    - Accept optional dueDate; if provided and valid, persist as string YYYY-MM-DD.
    - On invalid dueDate, return 400 with JSON: { error: <msg>, field: 'dueDate' }.
  - PUT /todos/:id
    - Support updating dueDate and clearing it (null or empty string).
  - GET /todos?sort=dueDate
    - Confirm ascending order by dueDate.
    - Items missing dueDate must be placed last.
    - Ensure stable tie-breaker (id).

## 5. Implementation Sequence
1. index.html
   - Add due date input to todo modal.
   - Add modal inline error containers.
   - Add "Sort by Due date" dropdown option.
2. public/script.js
   - Add helper(s) for showing/hiding todo modal errors.
   - Populate/clear due date in openCreateModal/openEditModal.
   - Include dueDate in POST/PUT payloads.
   - Handle non-OK responses by parsing JSON and rendering inline errors.
   - Render due date on cards.
3. public/styles.css
   - Add styles for due date line and modal inline error region.
4. todoServer.js
   - Verify dueDate behavior already present matches acceptance criteria; adjust only if discrepancies are found.

## 6. QA Sequence
Manual QA (browser):
1. Login.
2. Create todo without due date -> verify it saves and list renders without due date.
3. Create todo with due date -> verify it saves and list shows formatted due date.
4. Edit todo
   - Set due date -> verify persisted and displayed.
   - Clear due date -> verify removed from display and subsequent GET does not include dueDate.
5. Sort dropdown
   - Select "Sort by Due date" -> verify ascending sort and no-due-date items last.
   - Switch back to Created/Updated/Title -> regression check.
6. Validation and error UX
   - Force invalid dueDate via devtools (e.g., "2026-02-30") -> verify API returns 400 with field="dueDate" and UI shows inline error in modal.

## 7. Risks / Mitigations
- Risk: Client-side date input differences across browsers.
  - Mitigation: server remains source of truth via parseDueDate(); UI uses ISO string from input type="date".
- Risk: Current todo modal submit code ignores non-OK responses (silent failure).
  - Mitigation: implement consistent response parsing and inline error display for create/edit.
- Risk: Sorting behavior for missing dueDate could be inconsistent.
  - Mitigation: keep explicit comparator placing missing dueDate last and tie-break by id.

## 8. Acceptance Criteria (Gherkin) mapping
- Create todo with a valid due date persists and shows in list
  - index.html (due date input)
  - public/script.js (include dueDate in POST, render dueDate)
  - todoServer.js (POST validation and persistence)
- Edit todo due date updates persisted value and display
  - public/script.js (modal prefill + PUT payload)
  - todoServer.js (PUT update)
- Clear due date on edit removes due date from display
  - public/script.js (send dueDate as ''/null)
  - todoServer.js (clear -> delete dueDate)
  - public/script.js (render omits dueDate)
- Todos with due dates display formatted due date; missing due date shows nothing/neutral placeholder
  - public/script.js (formatting and conditional rendering)
  - public/styles.css (presentation)
- Sort by Due date orders items by due date ascending with no-due-date items last
  - index.html (dropdown option)
  - public/script.js (currentSort wiring)
  - todoServer.js (sort=dueDate comparator)
- Invalid due date input is blocked with validation messaging
  - public/script.js (client-side validation and inline error)
  - todoServer.js (server-side validation)
- API validation error for due date is surfaced using existing inline error pattern
  - public/script.js (parse error JSON and show inline in todo modal)

## 9. Handoff Summary
- How to run: npm install -> npm start -> http://localhost:3000
- Data contract:
  - dueDate is optional.
  - When present, dueDate is stored and sent as YYYY-MM-DD.
  - Clearing dueDate is supported by sending null or empty string in PUT.
- Key files to review:
  - index.html (modal + sort dropdown)
  - public/script.js (payload + rendering + inline errors)
  - todoServer.js (validation/persistence/sort)
