# ToDoApp - Implementation Plan

## 1. Overview
This plan implements CAP-13 by adding a Todo priority field with allowed values Low/Medium/High, including:
- Create/edit support in the modal UI
- Server-side validation (reject invalid priority values)
- Filter by High priority
- Sort by priority (High -> Medium -> Low)
- Backward compatibility: existing todos without priority treated as Medium

## 2. Inputs & Traceability (Story key and URL)
- Story key: CAP-13
- Story title: Add Todo Priority field (Low/Medium/High) with sorting and filtering
- Story URL: https://soumyarathi57.atlassian.net/browse/CAP-13

## 3. Planned File Edits (real repo paths only)
- todoServer.js
- public/script.js
- index.html
- public/styles.css
- todos.json (seed/backward-compat verification only; no manual edits required)

## 4. Work Breakdown (outcome mapped to real files)
- Add priority field to todo create/update flows (default Medium) -> todoServer.js
- Validate priority values; reject invalid values with 400 -> todoServer.js
- Implement sort=priority (High -> Medium -> Low) -> todoServer.js
- Implement filter=high and keep filter=all as no priority filtering -> todoServer.js
- Add priority selector to Add/Edit modal; include in POST/PUT payloads -> index.html, public/script.js
- Display priority in each todo card -> public/script.js, public/styles.css
- Backward compatibility: treat missing priority as Medium in UI and API logic -> todoServer.js, public/script.js

## 5. Implementation Sequence
1) Backend: schema helpers and validation (todoServer.js)
- Add a parsePriority(input) helper:
  - If undefined: { provided:false }
  - If string and case-insensitively equals low/medium/high: normalize to canonical "Low"/"Medium"/"High"
  - Else: { provided:true, valid:false }
- Update validateTodoInput(todo):
  - Keep existing title/description/completed checks
  - Add: if todo.priority is present, it must be one of Low/Medium/High

2) Backend: create/update behavior (todoServer.js)
- POST /todos:
  - Read priority from req.body.priority
  - If provided and invalid -> 400 { error: "Invalid priority. Expected one of Low, Medium, High.", field:"priority" }
  - Else set newTodo.priority = normalized value OR default "Medium"
- PUT /todos/:id:
  - If priority is provided and invalid -> 400 with same payload
  - If provided and valid -> set updatedTodo.priority
  - If omitted -> keep existing priority
  - Ensure that if existing todo has no priority, treat as "Medium" for response/sort/filter logic
- Signup default todo:
  - Add priority: "Medium" to the seeded welcome todo

3) Backend: filtering and sorting (todoServer.js)
- Filtering:
  - Extend current single-select filter behavior by adding: if filter === "high" then keep only todos where (todo.priority || "Medium") === "High"
  - Keep existing "completed" and "active" filters unchanged
- Sorting:
  - Add sort === "priority" branch:
    - Use rank map: { High:3, Medium:2, Low:1 }
    - Sort descending by rank, tie-breaker by id asc (stable and deterministic)

4) Frontend: UI controls (index.html)
- Add filter option for High priority in the filter dropdown (value="high")
- Add sort option "Sort by Priority" in sort dropdown (value="priority")
- Add a Priority select field in the Add/Edit modal:
  - id="edit-priority"
  - options Low/Medium/High
  - default selected Medium

5) Frontend: payload wiring and rendering (public/script.js)
- Modal behavior:
  - openCreateModal(): set edit-priority to "Medium"
  - openEditModal(todo): set edit-priority to todo.priority || "Medium"
- Form submit wiring:
  - Read priority from edit-priority
  - Create: POST body includes { title, description, completed:false, priority }
  - Edit: PUT body includes { title, description, completed, priority }
- Rendering:
  - In renderTodos(): show a priority badge/chip (element.priority || "Medium")

6) Styling (public/styles.css)
- Add .priority-badge base style and variants:
  - .priority-high (more prominent)
  - .priority-medium
  - .priority-low
- Ensure badge placement does not overlap status badge on small screens

## 6. QA Sequence
Manual QA (UI):
1) Start app: npm install, npm start, open http://localhost:3000
2) Login
3) Create todo without changing priority -> should be Medium
4) Create todos with High and Low priorities -> should display correctly
5) Edit a todo and change its priority -> should persist after refresh
6) Filter dropdown: select High -> list contains only High priority todos
7) Filter dropdown: select All -> list contains all priorities
8) Sort dropdown: select Sort by Priority -> ordering High -> Medium -> Low

API QA (curl/Postman):
- Invalid priority create:
  - POST /todos with priority="Urgent" -> 400 and field="priority"
- Backward compatibility:
  - Existing todos without priority should behave as Medium in list, sort, and rendering

## 7. Risks / Mitigations
- Risk: filter parameter is single-select (active/completed/high) and cannot combine states.
  - Mitigation: keep single-select semantics and ensure UI feedback shows current filter clearly.
- Risk: existing todos.json items have no priority.
  - Mitigation: always use (todo.priority || "Medium") for filter/sort/render; optionally set priority on write during edit.
- Risk: client sends different casing.
  - Mitigation: normalize server-side to canonical values.

## 8. Acceptance Criteria (Gherkin) mapping
- Default priority is Medium for new todos
  - todoServer.js POST /todos default; public/script.js openCreateModal sets Medium
- User can set priority when creating a todo
  - index.html priority select; public/script.js includes priority in POST
- User can change priority when editing a todo
  - public/script.js openEditModal preselect + PUT payload; todoServer.js updates
- Filter by High priority
  - index.html filter option value=high; todoServer.js filter=high
- Filter All shows all priorities
  - existing filter=all behavior (no priority filtering)
- Sort by priority orders High before Medium before Low
  - index.html sort option value=priority; todoServer.js sort=priority rank map
- Invalid priority value is rejected
  - todoServer.js returns 400 with field="priority"
- Existing todos without priority are treated as Medium
  - todoServer.js and public/script.js use priority || "Medium"

## 9. Handoff Summary
- This branch contains planning only (no production code).
- Primary changes will be in:
  - todoServer.js for validation + API filter/sort
  - public/script.js and index.html for UI and payload wiring
  - public/styles.css for priority badge styling
- Backward compatibility is required: missing priority is treated as Medium.