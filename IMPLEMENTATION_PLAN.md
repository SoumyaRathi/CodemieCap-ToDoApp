# ToDoApp - Implementation Plan

## 1. Overview
Implement a Todo details view so a user can open a dedicated details UI for a selected todo, view all stored fields, and return to the list. The implementation will use a modal overlay (no routing library) and will reuse the existing authenticated API endpoint GET /todos/:id.

## 2. Inputs & Traceability (Story key and URL)
- Story: CAP-14 - Add Todo details view (dedicated page/modal)
- Jira URL: https://soumyarathi57.atlassian.net/browse/CAP-14

## 3. Planned File Edits (real repo paths only)
- index.html
  - Add Todo details modal markup (container, fields list, close/back controls, not-found state region).
- public/script.js
  - Add details-view state, open/close handlers, fetch single todo by id, and wiring from list item.
  - Add graceful error handling for 401/404 and keyboard interactions.
- public/styles.css
  - Add styles for the details modal, long-content wrapping/scrolling, and not-found state presentation.

## 4. Work Breakdown (outcome mapped to real files)
- Details modal UI shell -> index.html, public/styles.css
- Open details from todo list card (button and/or card click) -> public/script.js
- Fetch and render selected todo fields (title, description, completed, createdAt, updatedAt, dueDate if present) -> public/script.js
- Close/back behavior returns to list without losing current filter/sort/search -> public/script.js
- Not-found handling for invalid/non-existent todo id -> public/script.js, index.html
- Long content layout safety (wrap + scroll) -> public/styles.css
- Graceful rendering for missing optional fields (ex: dueDate) -> public/script.js

## 5. Implementation Sequence
1. Add modal markup to index.html
   - Create a new modal similar to the existing edit/auth modals:
     - Modal container with aria-hidden and role="dialog".
     - Header with title "Todo details" and a close button.
     - Body area containing:
       - A details fields container (rows for each field).
       - A not-found / error block (hidden by default).
     - Footer with a "Back" button (same behavior as close).

2. Add CSS styling in public/styles.css
   - Reuse existing modal styles where possible.
   - Ensure long text is safe:
     - overflow-wrap: anywhere; word-break: break-word;
     - Scrollable body region with max-height + overflow: auto.
   - Style not-found state consistently (banner/text + return action spacing).

3. Add details state + functions in public/script.js
   - Add state:
     - let activeTodoDetailsId = null;
     - let lastFocusedElement = null;
   - Add functions:
     - openDetailsModal(todoId)
       - Save last focused element.
       - Show details modal and set loading skeleton/text in modal body.
       - Fetch GET `${API_BASE}/todos/${todoId}` using fetchWithAuth.
       - Handle responses:
         - 200 -> renderTodoDetails(todo)
         - 401 -> clearAuth(); showAuthModal(false)
         - 404 -> renderTodoDetailsNotFound()
         - other -> render inline error
     - renderTodoDetails(todo)
       - Render all existing stored fields:
         - title, description, completed, createdAt, updatedAt
         - include dueDate if present (optional)
       - Format dates consistently via toLocaleString() / toLocaleDateString() for dueDate.
       - If optional fields missing/empty, show '-' or omit the row.
     - renderTodoDetailsNotFound()
       - Show Not Found state with a return action button.
     - closeDetailsModal()
       - Hide modal, clear active id, restore focus to lastFocusedElement if still present.

4. Wire entry points from the list in public/script.js
   - In renderTodos(), add a "Details" button to each card.
   - Clicking it calls openDetailsModal(element.id).
   - Keep existing Edit/Delete/Toggle actions unchanged.

5. Keyboard and outside-click behavior
   - Escape closes details modal when open.
   - Clicking on overlay closes details modal (optional) but must not close when clicking inside modal content.
   - Important: public/script.js currently assigns window.onclick multiple times.
     - Consolidate modal-close logic into a single window click handler or migrate to addEventListener with guarded checks for each modal.

## 6. QA Sequence
1. Manual UI smoke
   - Login, verify todo list loads.
   - Open details for an active todo and a completed todo.
   - Verify all fields render and date formatting looks correct.

2. Not-found and invalid id
   - In browser console run openDetailsModal(999999) and verify Not Found state.
   - Click return action and confirm user is back on list view.

3. Long content
   - Create a todo with a very long title/description.
   - Open details and verify content is fully viewable (scroll) without breaking layout.

4. Auth edge
   - Logout or clear token, then attempt to open details.
   - Verify 401 handling triggers login modal.

## 7. Risks / Mitigations
- Risk: Conflicting modal close logic because window.onclick is assigned multiple times in public/script.js.
  - Mitigation: Consolidate into one handler or use addEventListener and check event.target against each modal overlay.
- Risk: Optional fields (dueDate) render as undefined or throw errors.
  - Mitigation: Conditional rendering with placeholder '-' or omit the row.
- Risk: Long text breaks the modal layout.
  - Mitigation: CSS wrap rules and scrollable content container.

## 8. Acceptance Criteria (Gherkin) mapping
- Open todo details view from a todo list item
  - public/script.js: add Details entry point in renderTodos() -> openDetailsModal(id)
- Details view displays all existing stored fields for the selected todo
  - public/script.js: fetch GET /todos/:id and render fields; index.html provides the container
- Close/back from details view returns user to the todo list
  - public/script.js: closeDetailsModal() + focus restore; index.html back/close buttons
- Invalid/non-existent todo shows Not Found state with return action
  - public/script.js: handle 404 -> renderTodoDetailsNotFound(); index.html not-found block
- Long todo content is fully viewable without breaking layout
  - public/styles.css: wrap + scroll area for details modal
- Missing/empty optional fields render gracefully (no errors, sensible placeholders/omissions)
  - public/script.js: conditional rendering for optional fields (dueDate)

## 9. Handoff Summary
- Adds a read-only Todo details modal reachable from each todo card.
- Uses existing authenticated endpoint GET /todos/:id (no backend changes required).
- Includes not-found and auth-expired handling, plus CSS protections for long content.
- No production feature code is implemented in this phase; this is planning only.