# ToDoApp - Implementation Plan

## 1. Overview
This plan implements CAP-3: Add todo priorities (P1/P2/P3) with filter and sort.

Scope:
- Add a new todo field: priority (P1, P2, P3)
- API: validate priority on create/update; support filtering by priority; support sorting by priority (P1 -> P2 -> P3) with deterministic tie-breaking
- UI: allow selecting priority when creating/editing; show priority on todo cards; add UI controls for filtering/sorting by priority

Non-goals:
- No database introduction or schema migration framework
- No production feature code beyond what is required to support CAP-3

## 2. Inputs & Traceability (Story key and URL)
- Story key: CAP-3
- Story title: Add todo priorities (P1/P2/P3) with filter and sort
- Jira URL: https://soumyarathi57.atlassian.net/browse/CAP-3

## 3. Planned File Edits (real repo paths only)
- todoServer.js
  - Add priority parsing/validation
  - Persist priority on POST/PUT
  - Add filter and sort logic for priority in GET /todos
- public/script.js
  - Add priority to create/edit form state
  - Include priority in POST/PUT payloads
  - Render priority in todo cards
  - Add filter/sort query wiring
- index.html
  - Add Priority field to Add/Edit modal
  - Add Priority filter UI
  - Add Sort by Priority option
- public/styles.css
  - Add styling for priority badge/label

## 4. Work Breakdown (outcome mapped to real files)
1) Backend: priority field support
- todoServer.js
  - Add allowed priorities constant: ["P1","P2","P3"]
  - Add parsePriority(input) helper (patterned after parseDueDate)
  - Update validateTodoInput(todo) to validate priority when present

2) Backend: persist priority on create/update
- todoServer.js
  - POST /todos
    - Accept req.body.priority
    - Default to P3 when missing
    - Validate and store on newTodo
  - PUT /todos/:id
    - Accept and validate req.body.priority
    - Persist to updatedTodo

3) Backend: filter/sort by priority
- todoServer.js
  - GET /todos
    - Add priority filtering support
    - Add sort=priority support
    - Apply deterministic tie-break within same priority (documented)

4) Frontend: create/edit priority
- index.html
  - Add <select> for priority in the modal (id: edit-priority)
- public/script.js
  - openCreateModal(): default edit-priority to P3
  - openEditModal(todo): populate edit-priority from todo.priority (fallback P3)
  - todo-form submit handler: include priority in POST/PUT payloads

5) Frontend: list display + filter/sort controls
- public/script.js
  - renderTodos(): show a priority badge/label on each card
  - fetchAndRenderTodos(): include priority filter param and sort selection
- index.html
  - Add Priority filter control (either extend existing filter-select or add a dedicated priority-select)
  - Add a new sort-select option: Sort by Priority
- public/styles.css
  - Style priority badge/label (and optionally color-code P1/P2/P3)

## 5. Implementation Sequence
1) Backend first
- Implement parsePriority and validation updates in todoServer.js
- Update POST /todos to set default priority and validate
- Update PUT /todos/:id to update and validate priority
- Update GET /todos to support:
  - Priority filter
  - sort=priority
  - Deterministic tie-break

2) Frontend next
- Update index.html with the priority field in modal and filter/sort options
- Update public/script.js to:
  - Read/write priority in create/edit modal
  - Send priority in API requests
  - Render priority on cards
  - Wire filter/sort controls to backend query params

3) Styling
- Update public/styles.css to support the new badge/label and controls

## 6. QA Sequence
API (manual):
- Create todo with priority P1 -> 201 and response includes priority
- Create todo with invalid priority (e.g., P0) -> 400 with safe error and field "priority"
- Update todo priority to P2 -> 200 and persists
- Filter by priority (P1) -> only P1 items
- Filter with All priorities -> shows across priorities
- Sort by priority -> P1 then P2 then P3; stable ordering within priority

UI (manual):
- Add todo: priority defaults to P3; can pick P1/P2/P3
- Edit todo: priority dropdown pre-populates; changes persist
- Todo cards display priority after fetch
- Priority filter changes list results
- Sort by Priority changes ordering

Regression:
- Existing active/completed filters still work
- Existing sorts (createdAt/updatedAt/title/dueDate) still work
- Search still works with the new controls

## 7. Risks / Mitigations
- Risk: Existing todos.json records lack priority
  - Mitigation: Treat missing priority as P3 consistently (API response, filtering, sorting)
- Risk: Overloading existing "filter" query param (active/completed) with priority values becomes confusing
  - Mitigation: Prefer a separate query param "priority" (P1/P2/P3) and keep "filter" for active/completed
- Risk: Deterministic tie-breaking not implemented or not documented
  - Mitigation: Explicitly implement and comment tie-breaker (e.g., createdAt desc then id asc)

## 8. Acceptance Criteria (Gherkin) mapping
- Create a todo with a valid priority (P1/P2/P3) and verify it persists
  - todoServer.js (POST /todos), public/script.js + index.html (priority input + payload)
- Update an existing todo's priority and verify it persists
  - todoServer.js (PUT /todos/:id), public/script.js + index.html (edit modal + payload)
- Reject invalid priority value on create/update via API validation
  - todoServer.js (parsePriority + validation)
- Filter todo list by priority (P1) and return only matching items
  - todoServer.js (GET /todos filter), public/script.js + index.html (filter control)
- Filter todo list with "All" priorities and return items across priorities
  - public/script.js + index.html (All behavior)
- Sort todo list by priority ascending (P1 -> P2 -> P3)
  - todoServer.js (GET /todos sort=priority), index.html (sort option)
- Sort todo list by priority with deterministic tie-breaking within same priority
  - todoServer.js (stable tie-break)
- UI displays priority on todo list items after fetch
  - public/script.js (renderTodos), public/styles.css (badge)
- UI filter selection updates the list results accordingly
  - public/script.js (onchange -> fetchAndRenderTodos)
- UI sort selection updates the list ordering accordingly
  - public/script.js (onchange -> fetchAndRenderTodos)

## 9. Handoff Summary
- Backend will support a validated priority field and add priority filter/sort capabilities to GET /todos.
- Frontend will expose priority in create/edit, show it in the list, and provide filter/sort controls.
- Backward compatibility will be preserved by defaulting missing priority to P3.
