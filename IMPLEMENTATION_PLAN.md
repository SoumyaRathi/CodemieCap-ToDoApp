# ToDoApp - Implementation Plan

## 1. Overview

This plan implements CAP-5: add a user-facing UI option to sort the todo list by due date. The backend already supports GET /todos?sort=dueDate and will be reused. Per story constraints, this change does not introduce new fields or persistence changes and uses existing due date data if present.

## 2. Inputs & Traceability (Story key and URL)

- Story key: CAP-5
- Story URL: https://soumyarathi57.atlassian.net/browse/CAP-5
- Story summary: Add "Sort by due date" option to ToDo list UI
- Confluence Gap Analysis input: https://kb.epam.com/spaces/~Soumya_Rathi@epam.com/pages/2975185392/ToDoApp+-+Gap+Analysis+Report (Gap 3)

## 3. Planned File Edits (real repo paths only)

- index.html -> add a new option to the existing sort dropdown.
- public/script.js -> ensure the selected sort value uses dueDate and triggers refresh (already does for existing sort options); verify default/reset logic.
- todoServer.js -> no planned changes (already supports sort=dueDate); verify behavior aligns with requirements.

## 4. Work Breakdown (outcome mapped to real files)

### 4.1 Add "Sort by Due date" option to UI

- index.html
  - Add a new <option> inside the existing sort <select id="sort-select"> with:
    - value: dueDate
    - label: Sort by Due date

- public/script.js
  - Confirm document.getElementById('sort-select').onchange continues to set currentSort and calls fetchAndRenderTodos().
  - Confirm fetchAndRenderTodos() includes &sort=${currentSort} and therefore will call the backend with sort=dueDate when selected.
  - Confirm reset flow (clear-filters-btn) sets currentSort = 'createdAt' and resets the dropdown.
  - Optional polish (still in-scope): if the sort feedback banner is shown (updateFilterSortFeedback()), ensure it displays the correct selected option text for due date without requiring additional changes.

### 4.2 Confirm backend sorting semantics (verification only)

- todoServer.js
  - Verify GET /todos supports sort=dueDate.
  - Verify sort order: due dates ascending (earliest first), and items with no dueDate are placed after items with dueDate, with deterministic tie-breaker by id.
  - No changes expected unless verification finds a mismatch.

## 5. Implementation Sequence

1. Update index.html: add the new sort dropdown option (value=dueDate).
2. Update public/script.js: verify wiring; adjust only if needed (e.g., defensive handling of unknown sort values).
3. Verify todoServer.js behavior for sort=dueDate using a quick manual call or by using the UI.

## 6. QA Sequence

1. Start app: npm install -> npm start -> open http://localhost:3000
2. Login.
3. Ensure the sort dropdown includes "Sort by Due date".
4. Select "Sort by Due date" and verify the list reorders (network request includes sort=dueDate).
5. Data-driven verification:
   - With a mix of todos that do and do not have dueDate, verify ordering: earliest due date first; items without dueDate last.
   - Verify other sort options (Created/Updated/Title) still work.
6. Regression: Clear filters button resets sort back to Created and updates list accordingly.

## 7. Risks / Mitigations

- Risk: Many todos may not have dueDate yet, making the feature appear to do nothing.
  - Mitigation: Ensure the API still returns a deterministic order (id tie-breaker) and consider adding QA data with dueDate via API/JSON for testing; do not add due-date creation UI in this story.

- Risk: UI label/value mismatch (e.g., value uses due_date but API expects dueDate).
  - Mitigation: Set option value exactly to dueDate to match backend.

- Risk: Backend sort behavior differs from expected (ascending vs descending or missing-last).
  - Mitigation: Verify current implementation in todoServer.js; adjust only if necessary and still within story scope.

## 8. Acceptance Criteria (Gherkin) mapping

No Gherkin acceptance criteria were added to CAP-5. Mapping below is based on the Jira story functional requirements.

- FR: Provide a "Sort by due date" option in UI -> index.html (sort dropdown option)
- FR: Sorting is applied to displayed todo cards and updates immediately on selection change -> public/script.js (sort-select onchange -> currentSort -> fetchAndRenderTodos -> renderTodos) and todoServer.js (GET /todos sorting behavior for sort=dueDate)
- Constraint: Use only existing due date data; no new persistence changes -> no planned changes to todos schema; reuse existing API support in todoServer.js

## 9. Handoff Summary

- Change summary: Adds a new sort option in the UI that calls the existing backend sort (sort=dueDate).
- How to test: login, select "Sort by Due date", confirm reorder and request param; verify items without dueDate appear last.
- No DB/schema changes: dueDate is assumed to already exist for some todos (created via API or prior enhancements).