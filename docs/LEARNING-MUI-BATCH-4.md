# Batch 4 — Learning and practice UI

This batch covers Today, Plans and analytics, learning availability/sessions, coding and practice, interview preparation, Daily Revision and flashcards. It builds on the [Batch 3 shell](UI-SHELL-BATCH-3.md) and the [agreed batch plan](MUI-BATCH-PLAN.md). Earlier changes were already present in the working tree; this report describes this batch's contribution.

## Changed files and mappings

| Files | Existing UI → direct MUI composition |
| --- | --- |
| `src/plans.jsx` | Today’s hand-built path and conic-gradient completion rings → `Stepper`, `Step`, `StepButton`, `CircularProgress`. Stepper selection retains the selected plan day and moves focus to the task heading. Its tabs have names and control the task panel through ARIA ids. |
| `src/plans.jsx` | Activity heatmap → free core `TableContainer`, `Table`, `TableHead`, `TableBody`, `TableRow`, `TableCell`. Preserves daily counts, date range controls, summary metrics, activity history and JSON export. A bounded scrolling table with a sticky header handles longer ranges. No MUI X package or license is needed. |
| `src/plans.jsx` | `renderPlan()` and `catalogCard()` JSX factories → direct `Card`, `Chip`, `LinearProgress` and MUI actions in the owning data maps. Card calculations remain local to each map item. Builder fields → labeled `TextField` with native constraints in `slotProps.htmlInput`. |
| `src/planning.jsx`, `src/plans.jsx` | Removed `RoutineFields` and `PlanningOverview` UI components. Their callers now compose the fields and overview directly. Window editing retains its scoped start time/duration/day/reminder controls. Existing window creation, preset calculations, schedule and save actions are preserved. |
| `src/planning.jsx` | Availability and day-edit inputs → `TextField`; checkbox labels → `FormControlLabel`. Session actions retain pending/error handling and plan progress rules. |
| `src/learning.jsx` | Removed the input-only `NeetCodeCollectionPicker`; uses labeled MUI select composition directly. Practice import, attempt and solution metadata fields → `TextField`. Existing `Table`, filters, expanders and solution version state remain MUI compositions. |
| `src/practice-hub.jsx` | `logRows()` and `planCard()` render helpers → direct MUI content in their data maps. Reflection inputs → `TextField`; revision enrollment/promote controls → `FormControlLabel`. Drill choices retain `ToggleButton` with supported success/error colors, selected state and live feedback. |
| `src/interview-prep.jsx`, `src/plans.jsx`, `src/planning.jsx` | Removed `RolePreparation` and inlined its content. `LearningFlow` becomes the UI-free `learningSequence(state, entry, dayIndex)` data calculation. Callers compose `List`, `ListItem`, `ListItemIcon`, `ListItemText`, `Link` and completion `Chip` directly for concept → problem → explanation → revision. Interview goal/mock inputs → `TextField`. |
| `src/revision.jsx` | Removed the JSX `row()` helper in favor of inline data maps. Recall outcomes → `ButtonGroup`/`Button`, retaining the existing idempotent rating request controller. Flashcard, digest, problem and recall fields → `TextField`; checkbox labeling → `FormControlLabel`. |
| `src/daily-revision.jsx` | Shared panels, layout, navigation controls and actions use direct MUI components with `sx` and palette tokens. Existing reading/day/session switching and save state remain intact. |
| All seven JSX files above | Converted 45 label/input pairs to standard MUI TextFields and eight checkbox label compositions to FormControlLabel. Retained input names, values, handlers, required/min/max/length constraints and meaningful accessible labels. Non-submit actions explicitly use `type="button"`. Status Chip colors use MUI palette colors. |
| `src/plans.css`, `src/home.css`, `src/planning.css`, `src/practice.css`, `src/interview-prep.css`, `src/daily-revision.css` | Removed 136 obsolete selector branches for legacy control skins and replaced widgets. Moved common panel/form/row/grid/tab appearance to direct `sx` using theme tokens. Retained content-specific layout rules still in use. |
| `src/style.css`, `src/mobile.css` | Removed the unused analytics heatmap rules. Other feature/shared styles remain for their migration/audit batches. |
| `tests/learning-material.browser.js` | New focused desktop/mobile coverage for analytics ranges/counts/export, flashcard validation/reload/rating, and CodeMirror solution editing/save/reload. |
| `tests/interview-prep.browser.js` | Updated path selection to the actual MUI Stepper tab semantics and added useful Stepper failure diagnostics. |
| `docs/LEARNING-MUI-BATCH-4.md`, `docs/MUI-BATCH-PLAN.md` | This checkpoint and batch status. |

No UI-only wrapper was introduced to replace the removed components. Pure helpers such as `learningSequence` and `dayNames` return data/text. Existing domain state containers remain where they own routing, timers, form state, validation, asynchronous submissions, version history, rating request identities or session lifecycle. They compose MUI directly. This includes the editor’s existing approved CodeMirror integration.

## Supported APIs and decisions

Checked official [Table](https://mui.com/material-ui/api/table/), [Stepper](https://mui.com/material-ui/react-stepper/), [StepButton](https://mui.com/material-ui/api/step-button/), [CircularProgress](https://mui.com/material-ui/api/circular-progress/), [TextField](https://mui.com/material-ui/react-text-field/) and [FormControlLabel](https://mui.com/material-ui/api/form-control-label/) documentation against installed MUI 9.6.0.

Installed Stepper/StepButton implementations and the browser accessibility tree expose interactive steps as a tablist/tabs, with roving focus. The Today path uses those supported semantics and associates the selected step with its task panel. The noninteractive concept sequence uses List and ordinary links. Form attributes belong on TextField’s HTML input slot, while date/time labels use the supported input-label slot.

The approved free daily-count Table replaces the heatmap. CodeMirror remains unchanged under the earlier explicit exception. No new dependency, MUI X package or paid feature was added. No additional gap required user guidance in this batch.

## Verification

| Check | Result |
| --- | --- |
| `npm run build` | Passed. Existing Vite warning remains for chunks over 500 kB. |
| `npm test` | 109 passed, 0 failed. |
| `npm run test:mui:browser` | Passed all 19 workspace routes at desktop/phone widths, responsive bounds, startup retry, shell focus/menu/search, theme persistence, confirmations, keyboard tabs and existing reader/library/password checks. |
| `tests/planning.browser.js` against an isolated Vite server | Passed custom durations, reload, session resume, original progress preservation, today/future editing and mobile layout. |
| `tests/practice.browser.js` against the same isolated server | Passed reflection persistence, revision enrollment, drill feedback, quick windows and responsive screens. |
| `tests/interview-prep.browser.js` against the same isolated server | Passed catch-up, legacy resource links, a 26-day enrolled copy, persisted interview goal/budget, explanation → revision, role paths, mock reflection, all drill modes and responsive layouts. |
| `node tests/learning-material.browser.js` | Passed at 1440px and 390px. Verified 30/7/90 daily rows and counts, JSON export, required flashcard answer validation, saved card after reload, Good rating/next due date, and CodeMirror solution persistence after reload. No collected page errors or document overflow. |
| Static tracing | Removed named wrappers/render functions have no remaining production references. The affected modules’ MUI imports and external identifier references were checked. Input conversion keeps the native form names and constraints used by existing submission handlers. |
| Visual review | Reviewed Today’s enrolled path/session presentation and desktop/mobile analytics artifacts. Tests also produce practice/interview screenshots. Generated tracked reference screenshots were restored; current review artifacts remain under `tmp/batch4/`. |
| `git diff --check` | Passed. |
| Lint | No root lint script exists. |

The existing planning/practice/interview suites stub workspace/session behavior but leave config requests unstubbed. Without a local API they log config proxy connection failures while their workflow assertions pass. They do not establish live integration correctness. The new learning suite uses explicit guest/config fixtures.

Checks caught card calculations moved outside their owning data maps during inlining; those calculations were returned to map scope. Required-field accessible names were made explicit on native input slots. The interview path selector was updated to MUI 9’s observed tab role rather than assuming the old button role.

## Remaining project scope

This batch does not claim full-app compliance. Library/roadmap/project/Vault migration, reading/AI/GitHub, account/community screens, global style cleanup, all authenticated/integration branches and the final accessibility/compliance audit remain in Batches 5–9. Existing content layout CSS and necessary domain state containers remain visible to that audit. The roadmap graph/list comparison and its mobile tab-label issue remain in Batch 5.
