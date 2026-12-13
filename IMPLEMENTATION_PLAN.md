# ToDoApp - CAP-12 Implementation Plan
Title: Add Todo Priority field (Low/Medium/High) with sorting and filtering

## 1. Overview
This plan implements CAP-12 by adding a Priority field to todos with strict allowed values "Low", "Medium", and "High". The UI will support selecting a priority during create and edit, defaulting to "Medium" when not selected on create. The UI will also provide filtering by priority (All/Low/Medium/High) and sorting by priority in the order High -> Medium -> Low, while keeping a stable order within the same priority group. Server-side validation will reject invalid values such as "Urgent". Persistence will be done via todos.json, with backward compatible defaults for older records.

## 2. Inputs & Traceability (Story key and URL)
- Story key: CAP-12
- Story URL: https://soumyarathi57.atlassian.net/browse/CAP-12

## 3. Planned File Edits (real repo paths only)
- index.html
  - Add Priority controls to create and edit flows (select with Low/Medium/High).
  - Add Filter control (All/Low/Medium/High).
  - Add Sort control (at minimum a "Sort by priority" option).
  - Add inline status/error regions for priority actions if not already present.
- public/script.js
  - Implement client-side state and rendering for priority display, filter, and sort.
  - Send priority in create and update requests.
  - Enforce default "Medium" on create when not selected.
  - Handle server validation errors (e.g., invalid priority) with consistent inline messaging.
  - Implement stable sort within same priority group.
- public/styles.css
  - Style priority select, filter dropdown, sort control, and priority badge/label in the list.
  - Ensure error/status styling remains consistent and accessible.
- todoServer.js
  - Add/extend API payload schema to include priority on create/update.
  - Validate priority strictly as one of Low/Medium/High and reject invalid values (e.g., "Urgent") with 400.
  - Apply default "Medium" when create payload omits/empty priority.
  - Ensure read responses include priority with backward compatible default for older persisted todos.
- todos.json
  - Persist priority field per todo record.
  - Remain backward compatible if existing records lack priority (treated as "Medium").
- README.md
  - Document the Priority feature, allowed values, default behavior, filter/sort usage, and validation rules.
  - Update any API documentation examples (create/update payloads and responses) if present.

## 4. Work Breakdown (outcome mapped to real files)

### 4.1 Data model and validation (Priority field with strict values)
Outcome: Todos support priority with strict allowed values and safe defaults.
- todoServer.js
  - Define allowed priority values: ["Low", "Medium", "High"].
  - Create validation helper for priority:
    - If provided, must exactly match one of the allowed values (case sensitive unless app already normalizes).
    - If missing/empty on create, default to "Medium".
    - If missing on update, keep existing priority unchanged (do not overwrite unless explicitly provided).
  - Ensure consistent error response shape for invalid priority:
    - HTTP 400 with JSON like { "error": "Invalid priority. Allowed values: Low, Medium, High." }
- todos.json
  - Ensure server read logic treats missing priority as "Medium" (migration-on-read).
  - Ensure server write logic persists priority for all todos after mutations.

### 4.2 Create flow: allow selecting priority with default Medium
Outcome: Users can create todos with priority, defaulting to Medium when not selected.
- index.html
  - Add a Priority select in the create form:
    - Options: Low, Medium, High.
    - Default UI selection should be Medium (or blank with helper text, but submit must result in Medium).
  - Add helper text clarifying default behavior.
- public/script.js
  - On submit create:
    - Read selected priority.
    - If no selection or empty, send "Medium" (and/or rely on server default, but keep UX consistent).
  - Render created todo including its priority label/badge.
- todoServer.js
  - Apply default "Medium" if create request omits priority.

### 4.3 Edit flow: allow updating priority
Outcome: Users can edit an existing todo and update its priority.
- index.html
  - Add a Priority select to the edit UI (inline editor or modal, depending on current UI).
  - Pre-populate with current priority value.
- public/script.js
  - When entering edit mode, load current priority into the select.
  - On save, include priority in update request if changed (or include always for simplicity).
  - Clear priority-specific errors when user changes selection.
- todoServer.js
  - Update endpoint accepts priority updates and validates values strictly.

### 4.4 Filtering: All/Low/Medium/High
Outcome: Users can filter visible todos by priority.
- index.html
  - Add a Filter dropdown with options: All, Low, Medium, High.
  - Place it near existing list controls (search/filter area if present).
- public/script.js
  - Maintain selected filter state.
  - Apply filter on the client render pipeline:
    - All shows all todos.
    - Low/Medium/High shows only those priorities.
  - Ensure filtering works with existing features (search, completion filters, etc.) without breaking them.
- public/styles.css
  - Style filter control consistent with existing controls.

### 4.5 Sorting: priority High -> Medium -> Low with stable order within groups
Outcome: Users can sort todos by priority in the required order without reordering items that share the same priority.
- index.html
  - Add a Sort control (dropdown or toggle) including "Priority (High -> Medium -> Low)".
  - If there is an existing sort mechanism, extend it to include priority.
- public/script.js
  - Implement sorting with explicit rank mapping:
    - High: 0, Medium: 1, Low: 2 (or inverse as long as output matches High -> Medium -> Low).
  - Ensure stable ordering within the same priority:
    - Use a stable sort approach:
      - Decorate-sort-undecorate using original index or a persisted "createdAt" / "id" order if already present.
      - If the UI currently preserves server order, keep that order within each priority group.
  - Ensure sort composes correctly with filter and any existing list transformations.
- todoServer.js
  - No server-side sort required unless current architecture fetches sorted lists from server; if so, keep server behavior unchanged and do sort client-side to meet stability requirement.

### 4.6 Display: show priority in the todo list
Outcome: Users can see priority on each todo clearly.
- index.html
  - Ensure list item template includes a region for a priority label/badge (if templated in HTML).
- public/script.js
  - Render priority as text (e.g., "Priority: High") or a badge.
  - If priority missing in fetched todo (older data), treat as Medium for display.
- public/styles.css
  - Add styles for priority badge/label:
    - Provide distinct but accessible styling for High/Medium/Low if desired.
    - Ensure sufficient contrast and consistent spacing.

### 4.7 Documentation updates
Outcome: Developers/users understand the new priority feature and API expectations.
- README.md
  - Document:
    - Allowed values: Low/Medium/High
    - Default: Medium on create when not selected/provided
    - Edit behavior
    - Filter options: All/Low/Medium/High
    - Sort order: High -> Medium -> Low, stable within group
    - Invalid values rejected (example: "Urgent" -> 400)

## 5. Implementation Sequence
1. todoServer.js
   - Add priority validation and defaulting logic.
   - Ensure API responses include priority (with migration-on-read defaults).
2. todos.json
   - Update existing records if needed for examples; otherwise rely on server defaulting.
   - Confirm persistence includes priority after any mutation.
3. index.html
   - Add Priority select to create and edit UIs.
   - Add Filter and Sort controls and message regions if needed.
4. public/styles.css
   - Style new controls and priority display.
5. public/script.js
   - Wire create/edit to send/receive priority.
   - Implement display, filtering, and stable priority sorting.
   - Implement consistent inline error handling for invalid priority.
6. README.md
   - Update documentation and usage notes.

## 6. QA Sequence
Manual QA (UI + API) focusing on CAP-12 requirements:

1. UI rendering
- Load app and verify:
  - Create form shows Priority select with Low/Medium/High.
  - Filter shows All/Low/Medium/High.
  - Sort includes Priority High -> Medium -> Low.

2. Create default behavior
- Create a todo without selecting priority (or leaving default selection).
- Verify created todo priority is "Medium" in UI and persists after refresh/server restart.

3. Create with explicit values
- Create todos with Low, Medium, High.
- Verify display matches selection and persists across refresh.

4. Edit behavior
- Edit an existing todo:
  - Change priority Medium -> High.
  - Save and verify UI updates immediately.
  - Refresh and verify persistence in todos.json-backed reload.

5. Filtering behavior
- With a mix of priorities:
  - Select Filter = All -> all shown.
  - Filter = High -> only High shown.
  - Filter = Medium -> only Medium shown.
  - Filter = Low -> only Low shown.
- Verify filter interacts correctly with existing UI behaviors (e.g., existing search/completed toggles).

6. Sorting behavior (and stability)
- Create multiple todos with same priority and distinct baseline order (e.g., created order).
- Sort by priority:
  - Verify groups ordered High -> Medium -> Low.
  - Verify within each group the relative order is unchanged (stable).
- Toggle other sorts if present and confirm priority sort still correct when selected.

7. Validation and error handling (invalid priority)
- API-level test (via browser devtools/fetch or curl):
  - Attempt to create or update with priority "Urgent".
  - Verify HTTP 400 and JSON error message.
- UI-level test:
  - If UI prevents invalid values, confirm it cannot be selected.
  - If a request is forced (e.g., tampered payload), confirm inline error is displayed and no invalid data persists.

8. Regression
- Verify existing todo CRUD flows remain unchanged aside from added priority:
  - Create, edit title, complete/uncomplete, delete.
  - Confirm no UI crashes when loading older todos without priority.

## 7. Risks / Mitigations
- Risk: Backward incompatibility with existing todos missing priority.
  - Mitigation: In todoServer.js, default missing priority to "Medium" on read and on create.
- Risk: Client/server disagreement on defaulting and allowed values.
  - Mitigation: Define allowed list once in todoServer.js; client uses the same strings in UI options; server remains source of truth.
- Risk: Sort stability not guaranteed by default JS sort in some environments.
  - Mitigation: Implement explicit stable sort in public/script.js using decorate-sort-undecorate with original index.
- Risk: Filter/sort interactions break existing list transforms.
  - Mitigation: Centralize list pipeline in public/script.js: fetch -> normalize -> filter -> sort -> render, with clear ordering and tests via manual QA steps.
- Risk: Inconsistent error response shapes break client error rendering.
  - Mitigation: Standardize server error responses to { "error": "..." } and keep client parsing defensive.

## 8. Acceptance Criteria (Gherkin) mapping
- Given I open the app, when I view the create todo form, then I can select a priority of Low, Medium, or High
  - index.html
  - public/styles.css
  - public/script.js

- Given I create a todo without selecting a priority, when I submit the form, then the todo is created with priority "Medium"
  - public/script.js
  - todoServer.js
  - todos.json

- Given I edit an existing todo, when I change its priority to Low, Medium, or High and save, then the updated priority is displayed and persisted
  - index.html
  - public/script.js
  - todoServer.js
  - todos.json

- Given I select a priority filter, when I choose All, Low, Medium, or High, then only todos matching that filter are shown (or all for All)
  - index.html
  - public/script.js

- Given I sort by priority, when sorting is applied, then todos are ordered High -> Medium -> Low and items with the same priority keep their previous relative order
  - index.html
  - public/script.js

- Given I attempt to create or update a todo with an invalid priority value such as "Urgent", when the request is processed, then the server rejects it with a validation error and no invalid data is persisted
  - todoServer.js
  - public/script.js
  - todos.json

## 9. Handoff Summary
- How to run: follow existing README.md instructions (typically npm install -> npm start -> http://localhost:3000).
- Data contract (Priority):
  - Allowed values: "Low", "Medium", "High"
  - Default: "Medium" on create when not provided/selected
  - Invalid values (e.g., "Urgent") rejected with HTTP 400 and JSON { "error": "..." }
- UI contract:
  - Filter options: All/Low/Medium/High
  - Sort order: High -> Medium -> Low with stable ordering within each priority group
- Persistence:
  - todos.json stores priority per todo
  - Older records without priority are treated as "Medium" by server on read
- Files to review for CAP-12:
  - todoServer.js (validation, defaults, persistence, API responses)
  - public/script.js (create/edit payloads, filter/sort, stable ordering, error handling)
  - index.html (priority select, filter, sort controls, message regions)
  - public/styles.css (new control styles and priority display)
  - todos.json (persisted priority field)
  - README.md (feature documentation and examples)