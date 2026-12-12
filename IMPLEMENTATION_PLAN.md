# ToDoApp - Implementation Plan

## 1. Overview
This plan implements CAP-10: add Todo Priority (Low/Medium/High) with filter and sort. Scope covers:
- Data model: include a priority field on each todo.
- UI: allow users to set priority when creating/editing a todo, display it in the list, and provide filter + sort controls.
- Client: send/receive priority via API, maintain current filter/sort state, and re-render consistently.
- API: accept priority on create/update, return priority on reads, and validate values.
- Backward compatibility: existing todos without priority default to Medium.
- Error handling: validate and surface priority-related errors without breaking existing flows.

No production refactors beyond what is necessary to support priority are planned.

## 2. Inputs & Traceability
- Story key: CAP-10
- Story URL: https://soumyarathi57.atlassian.net/browse/CAP-10
- Story summary: Add Todo Priority (Low/Medium/High) with filter and sort

## 3. Planned File Edits (real repo paths only)
- index.html
  - Add priority selector to Add Todo form (name="priority", id="todo-priority").
  - Add priority control to Edit Todo UI if editing exists.
  - Add filter control (id="priority-filter") with options: All/Low/Medium/High.
  - Add sort control (id="priority-sort") to sort by priority (and optionally tie-break by existing sort).
- public/script.js
  - Include priority in create/update payloads.
  - Normalize missing priority to Medium on read.
  - Implement filtering by priority in the UI rendering pipeline.
  - Implement sorting by priority (High -> Medium -> Low by default) with stable ordering.
  - Persist UI state for filter/sort (in-memory; optionally sessionStorage if existing patterns require).
  - Surface validation errors inline (e.g., invalid priority).
- public/styles.css
  - Style priority badges (Low/Medium/High) with consistent, accessible colors.
  - Style filter/sort controls to match existing UI.
- todoServer.js
  - Update todo schema/storage to include priority.
  - Update endpoints:
    - POST /todos -> accept priority
    - PUT/PATCH /todos/:id -> accept priority
    - GET /todos -> return priority
  - Validate priority values; default to Medium when missing.
  - Ensure backward compatibility for existing persisted todos.

## 4. Work Breakdown (outcome mapped to real files)

### 4.1 Add priority to todo creation and editing UI
Outcome: Users can assign Low/Medium/High priority when creating and editing todos.
- index.html
  - Add a select input near the add-todo input/button:
    - Label: "Priority"
    - Select id="todo-priority", name="priority"
    - Options: Low, Medium (default), High
  - If edit UI exists:
    - Add similar select control to edit form/modal with id="edit-todo-priority"
  - Ensure default selection is Medium for new todos.

### 4.2 Send/receive priority in client and render it in the list
Outcome: Priority is persisted and displayed.
- public/script.js
  - Create todo:
    - Read selected priority from #todo-priority
    - Send in request body: { text, priority }
  - Update todo:
    - Read selected priority from edit control (if applicable)
    - Send in request body: { text, completed, priority }
  - Read todos:
    - When mapping response -> ensure todo.priority exists:
      - If missing/empty -> set to "Medium"
  - Render:
    - Display a priority badge next to each todo item (e.g., [High])
    - Ensure badge text is plain ASCII and consistent.
  - Error handling:
    - If API rejects priority -> show inline message near the form area.

### 4.3 Implement priority filter
Outcome: Users can filter todo list by priority.
- index.html
  - Add filter select with id="priority-filter"
  - Options:
    - All (default)
    - Low
    - Medium
    - High
- public/script.js
  - Track currentPriorityFilter (default "All")
  - On change of #priority-filter:
    - Update state
    - Re-render list using filter rule:
      - If "All" -> include all
      - Else -> include todos where todo.priority == selected
  - Ensure filter composes with existing filters (e.g., completed/active) if present:
    - Apply existing filters first/last consistently; document the order in code comments.

### 4.4 Implement priority sort
Outcome: Users can sort todos by priority.
- index.html
  - Add sort select with id="priority-sort"
  - Options:
    - None (preserve existing order)
    - Priority (High -> Medium -> Low)
    - Priority (Low -> Medium -> High) (optional if requested by story; otherwise keep a single direction)
- public/script.js
  - Define priority rank mapping:
    - High -> 3
    - Medium -> 2
    - Low -> 1
  - Sorting rules:
    - If sort is enabled -> sort by rank
    - Tie-breaker -> preserve stable order or use existing secondary sort (e.g., createdAt if available)
  - Ensure sorting composes with filter:
    - Filter first, then sort.

### 4.5 Server stores and validates priority
Outcome: API supports priority with validation and defaults.
- todoServer.js
  - Define allowed priorities: ["Low", "Medium", "High"]
  - Defaulting:
    - On create/update, if priority missing -> set "Medium"
    - On reads, if stored item missing priority -> treat as "Medium"
  - Validation:
    - If priority present but not allowed -> return 400 with JSON error:
      - { error: "Invalid priority. Must be Low, Medium, or High." }
  - Storage:
    - Ensure persisted representation includes priority for new/updated items.
    - Provide migration behavior:
      - When loading existing todos without priority -> do not break; supply default at runtime.

## 5. Implementation Sequence
1. index.html
   - Add priority select to add form and (if applicable) edit form.
   - Add filter and sort controls for priority.
2. public/styles.css
   - Add badge styles and control layout.
3. todoServer.js
   - Add priority to todo model/storage and implement validation/defaulting.
   - Update create/update/read endpoints to accept/return priority.
4. public/script.js
   - Include priority in create/update requests.
   - Normalize missing priority to Medium on reads.
   - Implement filter and sort logic and integrate with existing render pipeline.
   - Add inline error rendering for priority validation failures.

## 6. QA Sequence
Manual QA (browser):
1. Create todos with each priority
   - Add todo with Low, Medium, High -> verify list shows correct badge and persistence after reload.
2. Default behavior
   - Create todo without changing priority selector -> verify saved as Medium.
3. Backward compatibility
   - Existing todos (created before change) -> verify they display as Medium and can be updated.
4. Edit flow (if applicable)
   - Edit a todo and change priority -> verify it updates and persists.
5. Filter behavior
   - Set filter to High -> only High todos visible.
   - Set filter to All -> all todos visible.
   - Combine with existing completed/active filter if present -> verify consistent composition.
6. Sort behavior
   - Enable priority sort -> verify ordering matches mapping (High -> Medium -> Low).
   - Verify stable ordering within same priority group.
7. Validation errors
   - Force invalid priority via devtools/API call -> verify server returns 400 and UI shows inline error message.
8. Regression checks
   - Verify existing CRUD, login/session behavior, and any existing sorting/filtering still work.

## 7. Risks / Mitigations
- Risk: Existing stored todos lack priority and could break rendering or sorting.
  - Mitigation: Client and server default missing priority to Medium.
- Risk: Sorting may conflict with existing ordering expectations.
  - Mitigation: Provide a "None" sort option and keep default as existing behavior.
- Risk: UI becomes cluttered with new controls.
  - Mitigation: Group filter/sort controls in a compact toolbar and keep labels concise.
- Risk: Color-based badges may fail accessibility.
  - Mitigation: Use text labels (Low/Medium/High) and ensure sufficient contrast; do not rely on color alone.

## 8. Acceptance Criteria (Gherkin) mapping
- Given I am viewing the add todo form, when I create a todo, then I can choose a priority of Low, Medium, or High
  - index.html (priority select)
  - public/script.js (send priority)
  - todoServer.js (store priority)
- Given a todo exists, when I view the todo list, then I see the todo priority displayed
  - public/script.js (render badge)
  - public/styles.css (badge styling)
- Given I select a priority filter, when the list renders, then only matching todos are shown
  - index.html (filter control)
  - public/script.js (filter logic)
- Given I enable priority sort, when the list renders, then todos are ordered by priority
  - index.html (sort control)
  - public/script.js (sort logic)
- Given a todo has no priority (legacy), when I load the list, then it is treated as Medium
  - todoServer.js (default on read)
  - public/script.js (normalize on read)

## 9. Handoff Summary
- How to run: npm install -> npm start -> http://localhost:3000
- Data contract:
  - Todo object includes optional priority: "Low" | "Medium" | "High"
  - If missing -> treated as "Medium"
  - Create/Update accepts priority; invalid values -> 400 with error JSON
- Key files to review:
  - index.html (priority select, filter, sort controls)
  - public/script.js (payloads, normalization, filtering, sorting, rendering)
  - todoServer.js (validation, defaults, persistence)
  - public/styles.css (priority badge styles, controls layout)