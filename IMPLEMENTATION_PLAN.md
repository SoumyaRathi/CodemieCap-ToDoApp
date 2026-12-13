# ToDoApp - CAP-12 Implementation Plan

## 1. Overview
This plan implements CAP-12. Scope covers updates across UI, client logic, server endpoints, styling, and persistence in todos.json. The work is limited to the files listed in this plan and focuses on implementing the CAP-12 behavior end-to-end with clear UX, consistent error handling, and no unnecessary refactors.

## 2. Inputs and Traceability
- Story key: CAP-12
- Story URL: https://soumyarathi57.atlassian.net/browse/CAP-12
- Story summary: CAP-12

## 3. Planned File Edits (real repo paths only)
- index.html
  - Update UI elements required for CAP-12.
  - Add any missing inline status or error regions needed for CAP-12 flows.
- public/script.js
  - Implement client-side behavior required by CAP-12.
  - Integrate with server endpoints for CAP-12.
  - Ensure consistent inline error rendering and clearing behavior.
- public/styles.css
  - Add or adjust styles for CAP-12 UI elements and error/status states.
- todoServer.js
  - Implement or update API endpoints required by CAP-12.
  - Update validation, error responses, and persistence logic as needed.
  - Ensure read/write behavior is consistent with todos.json as the persistence layer.
- todos.json
  - Update data shape if CAP-12 requires new fields.
  - Ensure backward compatible migration behavior on read where applicable.

## 4. Work Breakdown (outcome mapped to real files)

### 4.1 UI updates required for CAP-12
Outcome: Users can access and use the CAP-12 functionality from the UI without confusion.
- index.html
  - Add or modify required input controls, buttons, and labels for CAP-12.
  - Add an inline error container for the CAP-12 area if not present (for example, a div with a stable id).
  - Add an inline success/status container if CAP-12 benefits from user feedback (optional but recommended).
  - Ensure helper text explains CAP-12 behavior in plain language.

### 4.2 Client-side behavior for CAP-12
Outcome: Client implements CAP-12 logic, calls server endpoints, updates UI, and handles errors.
- public/script.js
  - Add event handlers for CAP-12 UI controls.
  - Send requests to todoServer.js endpoints that implement CAP-12, using JSON payloads and robust response handling.
  - Update in-memory UI state after successful operations and refresh relevant UI components.
  - Error handling:
    - For non-OK responses, parse JSON when possible and surface a readable inline error message.
    - Clear error messages on successful actions and when the user edits relevant inputs.
  - Keep client logic aligned with server validation rules to prevent inconsistent behavior.

### 4.3 Server-side implementation for CAP-12
Outcome: API supports CAP-12, validates input, persists to todos.json, and returns stable responses.
- todoServer.js
  - Add or update endpoints needed for CAP-12.
  - Validate request payloads and return clear error messages with appropriate HTTP status codes (400 for validation, 404 for missing resources, 409 for conflicts, 500 for unexpected errors).
  - Ensure all mutations persist through todos.json reads and writes.
  - Ensure responses are consistent and include enough data for the client to update UI without extra fetches where practical.

### 4.4 Persistence updates in todos.json
Outcome: Data required for CAP-12 is persisted reliably and remains compatible with existing data.
- todos.json
  - If CAP-12 introduces new fields, define them in a backward compatible manner (default values when missing).
  - Ensure server-side read logic can handle older records without the new fields.
  - Ensure write logic preserves existing fields and only changes what is required by CAP-12.

### 4.5 Styling updates for CAP-12
Outcome: CAP-12 UI is consistent with existing app styling and accessible.
- public/styles.css
  - Add styles for any new CAP-12 controls and layout changes.
  - Add styles for inline error and status messages (consistent with existing patterns).
  - Ensure focus states and spacing align with the existing UI style.

## 5. Implementation Sequence
1. index.html
   - Add required CAP-12 UI controls and inline error/status containers.
2. public/styles.css
   - Style the CAP-12 controls and message regions.
3. todoServer.js
   - Implement CAP-12 endpoints and persistence behavior using todos.json.
   - Add validation and consistent error responses.
4. public/script.js
   - Wire UI to API endpoints.
   - Implement UI updates, error rendering, and message clearing behavior.
5. todos.json
   - Apply any necessary schema updates or example entries if required by CAP-12.

## 6. QA Sequence
Manual QA (browser and API):
1. CAP-12 UI rendering
   - Load the app and verify all CAP-12 UI elements appear as expected.
   - Verify helper text is clear and matches CAP-12 behavior.
2. Happy path
   - Perform the primary CAP-12 workflow end-to-end.
   - Verify UI updates correctly and data persists across refresh.
3. Validation and error handling
   - Submit invalid inputs and verify inline error messages appear near the CAP-12 area.
   - Fix inputs and verify errors clear and the action succeeds.
4. Persistence
   - Perform CAP-12 actions, refresh the page, and verify the state matches what was saved in todos.json.
   - Restart the server and verify state remains correct.
5. Regression
   - Verify existing todo CRUD flows still work.
   - Verify existing filters/sorts and other UI flows are unchanged.

## 7. Risks and Mitigations
- Risk: Data shape change in todos.json breaks existing reads.
  - Mitigation: Add backward compatible defaults and handle missing fields on read.
- Risk: Client and server validation diverge and produce confusing UX.
  - Mitigation: Centralize validation rules in todoServer.js and mirror key constraints in public/script.js messaging.
- Risk: Inconsistent error response shapes cause client rendering issues.
  - Mitigation: Standardize JSON error response format from todoServer.js (for example, { error: "message" }).
- Risk: UI changes conflict with existing layout/styling.
  - Mitigation: Keep changes minimal and add isolated CSS selectors in public/styles.css.

## 8. Acceptance Criteria (Gherkin) mapping
- Given I open the app, when I view the relevant screen, then I can see the CAP-12 UI controls
  - index.html
  - public/styles.css
- Given I perform the CAP-12 primary action with valid input, when I submit, then the change is saved and reflected in the UI
  - public/script.js
  - todoServer.js
  - todos.json
- Given I perform the CAP-12 primary action with invalid input, when I submit, then I see an inline error message and no invalid data is persisted
  - public/script.js
  - todoServer.js
  - todos.json
- Given I refresh the page or restart the server, when I return to the app, then the CAP-12 state is loaded from persistence
  - todoServer.js
  - todos.json
- Given I use existing todo features, when I complete typical CRUD actions, then behavior remains unchanged
  - public/script.js
  - todoServer.js
  - index.html
  - public/styles.css

## 9. Handoff Summary
- How to run: npm install -> npm start -> http://localhost:3000
- Data contract:
  - Client requests for CAP-12 use JSON bodies and expect JSON responses.
  - Server persists CAP-12 related state to todos.json.
  - Error responses are JSON and include a stable error string field.
- Key files to review:
  - index.html (CAP-12 UI controls and message regions)
  - public/script.js (CAP-12 client behavior and inline errors)
  - todoServer.js (CAP-12 endpoints, validation, and persistence to todos.json)
  - public/styles.css (CAP-12 styling)
  - todos.json (data shape and persisted values)