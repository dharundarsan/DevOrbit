# Batch 5 — Library, roadmaps, projects and Vault

This checkpoint covers batch 5 of the [migration plan](MUI-BATCH-PLAN.md). Earlier batch changes remain in the working tree. This report describes the workspace feature changes, rather than claiming app-wide compliance.

## Changed files and component mapping

| Files | Previous UI → actual MUI components |
| --- | --- |
| `src/library-design.jsx` | Recursive JSON-template renderer, `resourceCard()` and `progress()` UI factories → direct `Card`, `CardContent`, `CardActions`, `Stack`, `Typography`, `Chip`, `TextField`, `ToggleButtonGroup`, `ToggleButton`, `Dialog`, `DialogTitle`, `DialogContent` and `DialogActions`. Resource status, sorting, chapters, bookmarks and highlight actions stay connected to their existing workspace actions. |
| `src/library-add.jsx` | `field()` factory and labeled low-level inputs → direct `TextField`. Checkboxes use `FormControlLabel`. Import lookup, cancellation, validation, resource metadata and submission remain in the existing business controller. |
| `src/roadmap-design.jsx` | Recursive template renderer → explicit `Tabs`/`Tab`, `Card`, `Accordion`, `List`, `ListItemButton`, `ListItemText`, `ToggleButtonGroup` and `Dialog`. Enrollment target selection uses actual `ToggleButton` selection. Preserves pace, personal copy, placement, split/review, scheduling preview and midnight revalidation. Phone route tabs wrap their labels. |
| `shared/roadmap-graph.json` | Extracted the original desktop/phone graph coordinates, labels and connections as data. The authorized graph exception remains alongside the free core MUI list, with the Graph/MUI list toggle and shared selection state. |
| `src/projects-design.jsx` | `cards()` and UI-only `TemplatePicker` → direct card/suggestion maps in their owners. Project fields and milestone inputs → `TextField`; actions → `Button`/`IconButton`; status and stack selection → `ToggleButton`; milestones → `Checkbox`/`FormControlLabel`; completion → `LinearProgress`. Project board, form and detail controllers retain their business state, validation and persistence. Phone content now leaves clearance above the bottom navigation. |
| `src/vault-design.jsx` | `field()` factory → direct labeled `TextField`; category filters → exclusive `ToggleButtonGroup`; note actions → MUI buttons; note and flashcard forms → `Dialog`, `DialogTitle`, `TextField`, `Accordion` and MUI actions. Dialog titles have explicit accessible naming independent of subtitles and close controls. Retains Markdown import, JSON export, note editing, linked flashcards and revision navigation. |
| `src/projects-design.css`, `src/vault-design.css` | Removed obsolete native control/button/chip skins. MUI props now provide action variants and selection states. Retained feature layouts use theme-provided color variables. Phone category filters scroll horizontally without breaking words. |
| `src/library-design.css`, `src/library-utilities.css`, `src/roadmap-design.css`, `src/roadmap-utilities.css` | Deleted obsolete template appearance and utility styles after replacing their callers. |
| `src/engineering-paths.jsx`, `src/engineering-paths.css` | Deleted the inactive duplicate web implementation after tracing imports. The active roadmap implementation supplies this feature. |
| `design/roadmaps/README.md` | Updated the web implementation/data boundary. The old roadmap templates remain because the separate native app still imports them. |
| `tests/library-design.browser.js`, `tests/library-progress.browser.js`, `tests/library-add.browser.js`, `tests/engineering-paths.browser.js`, `tests/path-placement.browser.js` | Added a `WEB_ONLY=1` mode to existing suites so web changes can be verified without rebuilding the separate Expo app. Engineering paths now has a self-contained guest fixture. |
| `tests/workspace-material.browser.js` | Added desktop/phone project creation, milestone reload, build notes, Vault required-field validation, Markdown import/cancel, dialog keyboard focus, note editing, linked flashcard creation, persistence and exported JSON content checks. Also covers batch 6 features. |
| `docs/WORKSPACE-MUI-BATCH-5.md`, `docs/MUI-BATCH-PLAN.md` | This checkpoint and batch status. |

No replacement UI wrapper or runtime template renderer was introduced. Remaining feature functions own routing, hooks, form state, request lifecycle or workspace actions and compose MUI directly. Internal navigation uses MUI's supported React Router integration.

## Supported APIs and decisions

Rechecked the official [Dialog](https://mui.com/material-ui/react-dialog/), [TextField](https://mui.com/material-ui/react-text-field/), [ToggleButton](https://mui.com/material-ui/react-toggle-button/) and [routing](https://mui.com/material-ui/integrations/routing/) documentation against installed MUI 9.6.0. TextField native constraints use `slotProps.htmlInput`; read-only state belongs to its input slot. Dialog accessible names use explicit `aria-labelledby` references. Existing dependency compatibility remains as recorded in [batch 2](MUI-VALIDATION-BATCH-2.md): React/React DOM 19.3.1, Vite 8.4.0 and Emotion 11 satisfy the installed requirements.

The existing custom roadmap graph is the user's explicit exception. Both designs remain available for a later choice. No new package, MUI X dependency or paid feature was added. CodeMirror's previously approved exception is unchanged.

## Verification

| Check | Result |
| --- | --- |
| `npm run build` | Passed; Vite still warns about chunks over 500 kB. |
| `npm test` | 111 passed, 0 failed, including the two new content-formatting tests from batch 6. |
| `npm run test:mui:browser` | Passed 19 workspace routes at desktop/phone widths, raw-control and overflow checks, graph/list selection, shell focus/menus/search, confirmations, keyboard tabs, theme persistence and existing form/reader checks. |
| `WEB_ONLY=1 node tests/library-design.browser.js` | Passed desktop/phone library browsing, note capture and Vault sync. |
| `WEB_ONLY=1 node tests/library-progress.browser.js` | Passed status updates, saved completion, bookmark editing and conditional highlights on desktop/phone. |
| `WEB_ONLY=1 node tests/library-add.browser.js` | Passed addition, persistence, metadata imports and cancellation on desktop/phone. |
| `WEB_ONLY=1 node tests/engineering-paths.browser.js` | Passed path selection, syllabus, pace warning, explicit split/review and personal enrollment, including the narrow web layout. |
| `WEB_ONLY=1 node tests/path-placement.browser.js` | Passed after/together placement, edited title, progress preservation and midnight re-review on desktop/phone. |
| `node tests/workspace-material.browser.js` | Passed the project/Vault workflows above at 1440px and 390px, no collected runtime/MUI errors or document overflow. |
| Static/visual review | Traced removed imports and renderer/helper definitions; checked remaining identifiers; reviewed the phone Vault and desktop/phone workflow screenshots. |
| `git diff --check` | Passed. Git emits existing line-ending conversion notices. |
| Lint | No root lint script is available. |

These checks use guest persistence and deterministic API fixtures. They verify the UI's requests and state transitions, not live provider credentials or production services. The separate React Native app was not migrated or reverified. Batch 7 and the app-wide audit/final verification in batches 8–9 remain outstanding; no new implementation blocker was identified in this batch.
