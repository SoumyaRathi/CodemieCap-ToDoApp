# ToDoApp - Implementation Plan

## 1. Overview
This plan implements CAP-11: add a Priority field (Low/Medium/High) to todos, including sorting and filtering in the UI. Scope covers:
- Data model: store a priority value per todo with a safe default.
- API: accept and return priority in todo CRUD endpoints; validate inputs.
- UI: allow setting priority when creating/editing a todo; display priority clearly.
- Sorting: enable sorting by priority (and define deterministic secondary sort rules).
- Filtering: enable filtering by priority (All/Low/Medium/High).
- Backward compatibility: handle existing todos missing priority by applying default behavior.

No production refactors beyond what is necessary to support priority, sorting, and filtering are planned.

## 2. Inputs & Traceability
- Story key: CAP-11
- Story URL: https://soumyarathi57.atlassian.net/browse/CAP-11
- Story summary: Add Priority field Low/Medium/High with sorting and filtering

## 3. Planned File Edits (real repo paths only)
- index.html
  - Add Priority select input to the create-todo form (Low/Medium/High).
  - Add Priority control to the edit-todo UI (if inline edit/modal exists).
  - Add Priority filter control (All/Low/Medium/High).
  - Add Priority sort control (e.g., select or clickable header).
- public/script.js
  - Include priority in create and update requests.
  - Render priority for each todo item.
  - Implement client-side sorting and filtering logic (or request server-side if already supported).
  - Ensure default priority is applied when missing.
- public/styles.css
  - Style priority badge/label on todo items.
  - Style filter and sort controls to match existing UI.
- todoServer.js
  - Extend todo schema/model to include priority with default "Medium".
  - Validate priority on create/update.
  - Ensure GET endpoints return priority for each todo.
  - Add optional query params for server-side filtering/sorting if this repo pattern is used (otherwise keep logic client-side).

## 4. Work Breakdown (outcome mapped to real files)

### 4.1 Add Priority to todo creation and editing UI
Outcome: Users can set a priority when creating and editing a todo.
- index.html
  - Add a select input to the create form:
    - id="todo-priority", name="priority"
    - Options: Low, Medium, High (default selected: Medium)
  - If an edit UI exists:
    - Add a priority select with the same options
    - Prepopulate with the todo's current priority
  - Add small helper text if needed: "Priority helps you sort and filter tasks."

### 4.2 Display Priority on each todo item
Outcome: Users can see the priority at a glance.
- public/script.js
  - Update rendering to include a visible label/badge for priority.
  - If priority is missing from server (older data), treat as "Medium".
- public/styles.css
  - Add a compact badge style, with distinct colors per priority:
    - Low -> neutral/gray
    - Medium -> blue/indigo
    - High -> red/orange
  - Ensure accessible contrast and consistent spacing with existing todo item layout.

### 4.3 Persist Priority in API requests and responses
Outcome: Priority is stored and round-tripped reliably.
- todoServer.js
  - Update todo data representation to include "priority".
  - Set default priority to "Medium" when creating a todo if missing.
  - Validate:
    - Accept only "Low", "Medium", "High" (case-sensitive, or normalize consistently).
    - If invalid -> respond 400 with a clear message.
  - Ensure GET endpoints include priority field.
  - Update PUT/PATCH to allow changing priority.
- public/script.js
  - On create:
    - Read priority from UI and include in request payload.
  - On update/edit:
    - Include priority changes in request payload.
  - Normalize client values to match server expectations.

### 4.4 Add Filtering by Priority
Outcome: Users can filter the todo list by priority.
- index.html
  - Add a filter control:
    - id="priority-filter"
    - Options: All, Low, Medium, High
- public/script.js
  - Maintain an active filter state:
    - All -> show all todos
    - Specific priority -> show only matching todos
  - Apply filter after data fetch and after any create/update/delete.
  - Ensure filter interacts correctly with existing filters/search (if present) using a predictable order:
    - Base list -> apply existing filters/search -> apply priority filter -> apply sorting

Optional server-side (only if aligned with existing patterns):
- todoServer.js
  - Support query param for filtering:
    - GET /todos?priority=High
  - Validate query param using same rules.

### 4.5 Add Sorting by Priority
Outcome: Users can sort todos by priority with deterministic ordering.
Priority ordering rules:
- High first, then Medium, then Low (default recommended), or allow user to choose asc/desc.
- Deterministic secondary sort:
  - If priorities equal -> sort by existing default (e.g., createdAt desc or name asc) to avoid jumping.

- index.html
  - Add a sort control:
    - id="priority-sort"
    - Options example:
      - "None" (use existing default)
      - "Priority: High -> Low"
      - "Priority: Low -> High"
- public/script.js
  - Implement stable sorting using defined ranking:
    - rank: High=3, Medium=2, Low=1 (or inverse depending on direction)
  - Apply sorting after filtering.
  - Persist selected sort/filter in memory (and optionally in URL params if app uses that pattern).
Optional server-side (only if aligned with existing patterns):
- todoServer.js
  - Support query params:
    - GET /todos?sort=priority&order=desc
  - Keep behavior consistent with existing sort conventions.

### 4.6 Backward compatibility and defaults
Outcome: Existing todos without priority continue to work and appear as Medium.
- todoServer.js
  - When reading stored todos missing priority, treat as "Medium" in responses (or backfill on read/write).
  - On update, if priority is omitted, preserve existing priority rather than overwriting to default.
- public/script.js
  - If any todo lacks priority, display "Medium" and treat it as Medium for sorting/filtering.

## 5. Implementation Sequence
1. index.html
   - Add create/edit priority select controls.
   - Add priority filter control.
   - Add priority sort control.
2. public/styles.css
   - Add priority badge styles and control layout styles.
3. todoServer.js
   - Add priority field with default "Medium" in todo model.
   - Validate and persist priority on create/update.
   - Ensure responses include priority.
   - Add optional query params for filtering/sorting only if consistent with existing API design.
4. public/script.js
   - Send priority in create/update payloads.
   - Render priority badge/label.
   - Implement filtering and sorting logic (client-side unless server already supports it).
   - Ensure consistent behavior with other existing filters/search and list refresh flows.

## 6. QA Sequence
Manual QA (browser):
1. Create todo default priority
   - Create a new todo without changing the priority control -> verify saved priority is Medium and displays as Medium.
2. Create todo with each priority
   - Create three todos: Low, Medium, High -> verify each displays correct label/badge.
3. Edit priority
   - Edit an existing todo and change priority -> verify it persists after refresh.
4. Filter behavior
   - Set filter to High -> verify only High todos are shown.
   - Switch to Medium, Low, All -> verify list updates correctly each time.
5. Sort behavior
   - Apply "Priority: High -> Low" -> verify ordering High, then Medium, then Low.
   - Apply "Priority: Low -> High" -> verify ordering Low, then Medium, then High.
   - Verify deterministic secondary ordering for equal priorities (no random reshuffling on rerender).
6. Interaction between filter and sort
   - Apply filter High and sort both directions -> verify only High todos remain visible and any secondary sort is consistent.
7. Backward compatibility
   - With existing stored todos (or seeded data) missing priority -> verify they display as Medium and behave as Medium in sort/filter.
8. Validation and error handling
   - Attempt to send invalid priority (via devtools or crafted request) -> verify API returns 400 and UI does not break.
9. Regression checks
   - Verify existing todo CRUD, completion toggles, and any search/sort features still work.

## 7. Risks / Mitigations
- Risk: Existing stored todos lack priority and may render undefined or break sort/filter.
  - Mitigation: Default to "Medium" in server responses and client rendering; preserve existing value on partial updates.
- Risk: Sorting conflicts with existing sorting logic, causing confusing ordering changes.
  - Mitigation: Provide an explicit "None" option to keep existing default; define stable secondary sort rules.
- Risk: UI complexity increases with additional controls, impacting layout on small screens.
  - Mitigation: Keep controls compact, align with existing form styles, and wrap responsively in CSS.
- Risk: Inconsistent priority casing or values between client and server.
  - Mitigation: Centralize allowed values list; validate strictly on server; normalize client inputs.
- Risk: Server-side and client-side sorting/filtering diverge if both implemented.
  - Mitigation: Prefer one approach; only add server query params if the app already uses server-side querying.

## 8. Acceptance Criteria (Gherkin) mapping
- Given I am creating a todo, when I choose a priority, then the todo is saved with that priority
  - index.html (priority select)
  - public/script.js (include priority in create payload)
  - todoServer.js (store/validate priority)
- Given I view the todo list, when todos are displayed, then each todo shows its priority
  - public/script.js (render priority)
  - public/styles.css (priority badge styling)
- Given I have todos with different priorities, when I sort by priority High -> Low, then High appears first, then Medium, then Low
  - index.html (sort control)
  - public/script.js (priority sort logic)
- Given I have todos with different priorities, when I filter by priority High, then only High todos are shown
  - index.html (filter control)
  - public/script.js (priority filter logic)
- Given there are existing todos without a priority, when I load the list, then those todos behave as Medium and do not break the UI
  - todoServer.js (default/backward compatibility)
  - public/script.js (fallback to Medium)

## 9. Handoff Summary
- How to run: npm install -> npm start -> http://localhost:3000
- Data contract:
  - Todo object includes: priority: "Low" | "Medium" | "High"
  - Create todo request may include priority; if missing -> defaults to "Medium"
  - Update todo request may include priority; if missing -> priority is unchanged
  - Invalid priority -> 400 with message indicating allowed values
- Key files to review:
  - index.html (priority create/edit controls, filter, sort)
  - public/script.js (payload updates, rendering, filter/sort behavior)
  - todoServer.js (priority persistence and validation, backward compatibility)
  - public/styles.css (priority badge and control styling)