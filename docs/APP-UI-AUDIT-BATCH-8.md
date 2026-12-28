# Batch 8 — Web UI compliance and accessibility audit

This checkpoint audits the web entry point, all 26 JSX modules, the two supporting JavaScript modules (`theme.js`, `markdown.js`), their imports and all feature/shared styles. It follows the [batch plan](MUI-BATCH-PLAN.md). Earlier batch edits remain in the working tree; this report describes the additional batch 8 work.

## Scope and tracing

Traced `index.html` → `src/main.jsx`, all workspace route definitions and lazy exports, public/account routes, feature imports, Markdown mappings, the approved CodeMirror integration, and the approved roadmap graph data. Checked component definitions, JSX factories/callbacks, raw controls, `component` overrides, handlers, form attributes, dialogs/popovers/menus, selection state, tab relationships and styling overrides.

The final source inventory contains 69 named functions that compose UI. They are route/framework owners or own hooks, input state, async requests, timers, polling, form submission, persistence or per-item business lifecycle. They compose actual MUI exports; no UI-only wrapper was introduced. `src/ui.jsx` contains context/hooks and non-UI utilities. The last immediately invoked JSX factory in Feed was removed. Native `option` children of MUI native selects, simple line breaks and framework routing remain structural markup. The editor host and roadmap SVG paths remain within the two explicitly approved exceptions.

Inspected every module: `main.jsx`, `ui.jsx`, `code-editor.jsx`, `learning.jsx`, `practice-hub.jsx`, `interview-prep.jsx`, `planning.jsx`, `plans.jsx`, `revision.jsx`, `daily-revision.jsx`, `library-design.jsx`, `library-add.jsx`, `roadmap-design.jsx`, `projects-design.jsx`, `vault-design.jsx`, `feed.jsx`, `reading-reels.jsx`, `article-reader.jsx`, `contextual-ai.jsx`, `mentor-design.jsx`, `intelligence.jsx`, `github-design.jsx`, `save-repository.jsx`, `settings.jsx`, `settings-design.jsx`, `community.jsx`, `theme.js` and `markdown.js`.

## Findings fixed and component mapping

| Files | Finding and resulting MUI implementation |
| --- | --- |
| `src/feed.jsx` | Removed the remaining immediately invoked JSX render callback. The owner now composes the list and conditional content directly. The action-sheet click listener remains event delegation around actual MUI actions, rather than an interactive raw control. |
| `src/feed.jsx`, `src/github-design.jsx`, `src/interview-prep.jsx`, `src/learning.jsx`, `src/library-add.jsx`, `src/mentor-design.jsx`, `src/planning.jsx`, `src/plans.jsx`, `src/practice-hub.jsx`, `src/projects-design.jsx`, `src/reading-reels.jsx`, `src/roadmap-design.jsx`, `src/vault-design.jsx` | Standardized 46 remaining low-level/label-wrapped controls as direct labeled `TextField` compositions. Selects use supported `select` plus `slotProps.select.native`; native constraints and accessible names use `slotProps.htmlInput`. Hidden values/file integrations remain MUI InputBase. Retains handlers, values, form names and native options. |
| `src/library-add.jsx`, `src/planning.jsx`, `src/plans.jsx` | Structural fieldsets/legends now use actual `FormControl`/`FormLabel` with semantic roots. Removed layout props that would turn TextField into a grid and interfere with its supported internal composition. |
| `src/theme.js` | Removed class-dependent legacy button/tab/badge/input skins and low-level input geometry. MUI variants, palette colors and supported component overrides now supply control appearance. Set minimum action bounds and phone target sizes through MUI theme overrides; retained MUI focus-visible styling. |
| `src/github-design.jsx` | CSS-only selected actions → actual `ToggleButtonGroup`/`ToggleButton` states for repository views, filters, collection choice and pins. New-collection dialog has an explicit title reference. |
| `src/intelligence.jsx`, `src/plans.jsx`, `src/vault-design.jsx` | CSS-only selected capability/day/note actions → `ToggleButton` or `ListItemButton.selected`. Feature business selection and navigation remain intact. |
| `src/contextual-ai.jsx` | Tabs now reference semantic tab panels. Opening the nonmodal MUI Paper companion moves focus into it; closing restores focus to Ask AI. Keeps Escape, selection isolation, cancellation and Stop behavior. Focus is not trapped in this nonmodal companion. |
| `src/mentor-design.jsx` | Teaching tabs now label the active mode panel. Additional teaching-mode select gets usable width inside the horizontal mode row. Existing history/deletion use MUI Dialog focus handling. |
| `src/roadmap-design.jsx` | Enrollment dialog now explicitly references its title. Both authorized graph/list designs remain available. |
| `src/daily-revision.jsx`, `src/practice-hub.jsx` | Answer state and disabled feedback colors use supported ToggleButton colors and `sx`. Corrected complexity-choice color to depend on the complexity answer. Practice title/list action presentation moved to supported `sx`. |
| `src/main.jsx`, `src/settings.jsx`, `src/library-add.jsx` | Added main landmarks for account/public views, removed nested main from resource addition, and preserved a semantic level-one heading on phone screens whose desktop header is hidden. Uses MUI Typography with heading semantics. Shared actions no longer depend on `.button` skins. |
| `src/article-reader.css`, `src/contextual-ai.css` | Phone text-hiding selectors now preserve MUI icon/ripple spans, preventing icon-only actions from collapsing. The narrow reader remains within the viewport. |
| All 21 `src/*.css` files audited | Removed 185 legacy control-selector branches, universal sizing overrides and additional obsolete progress/selected-state rules. Kept content layout, typography, responsive visibility, reduced-motion rules and the two approved integrations. Library/contextual-AI colors now use theme variables. All CSS files were inspected; files without obsolete rules did not require edits. |
| `tests/ui-audit.browser.js` | New repeatable route/width audit described below. Writes detailed findings to `tmp/batch8/audit-results.json`. Optional `UI_AUDIT_WIDTHS` and route arguments support focused reproduction. |
| `tests/contextual-ai.browser.js` | Added web assertions for focus entering/returning from the companion and arrow-key tab selection with a matching tab panel. Separate native assertions remain unchanged. |
| `tests/interview-prep.browser.js` | Replaced the stale `.rd-context` assertion with the active MUI Engineering paths panel and heading. Preserves the original role-path behavior assertion. |
| `docs/APP-UI-AUDIT-BATCH-8.md`, `docs/MUI-BATCH-PLAN.md` | This report and checkpoint status. |

Formatting/import cleanup also touched the audited JSX modules. No business API contract, dependency or package-lock change was needed. No new MUI X package or paid feature is required.

## Supported APIs

Rechecked official MUI 9.6.0 [TextField](https://mui.com/material-ui/react-text-field/), [Select](https://mui.com/material-ui/react-select/), [Dialog](https://mui.com/material-ui/react-dialog/), [Menu](https://mui.com/material-ui/react-menu/) and [customization](https://mui.com/material-ui/customization/how-to-customize/) documentation. Native selects use actual supported MUI slots; state uses component APIs rather than imitation CSS; one-off appearance uses `sx` and shared control behavior uses the theme. The [batch 2 compatibility results](MUI-VALIDATION-BATCH-2.md) still apply to React 19.3.1, Vite 8.4.0, MUI 9.6.0 and Emotion 11.

## Browser audit coverage

The audit visits 36 routes/states at **1440, 820, 390 and 320 pixels**: 19 workspace sections; five account routes; public profile and plan; an article reader; Library addition; new project; plan builder/availability; and Preferences, Account, Connectors, About and checkout states.

Each visit waits for route content, then checks accessible names for actions/links/fields/selects/checkboxes/radios/sliders, MUI ownership of visible controls, minimum control geometry, duplicate IDs, the selected tab's panel target, a main landmark, a semantic page heading, document overflow and collected React/MUI runtime warnings. These are explicit checks, not a successful-load-only test. The final audit completed **144 visits with zero recorded findings**.

Conditional and signed-in states are covered by the focused fixture suites below: forms/validation, saved state/reload, overlays, destructive confirmations, radio/tab/slider keyboard actions, free/Pro AI, stopped requests, project milestones, linked flashcards, connector save/sync, public reporting, roadmap enrollment and CodeMirror persistence. Static tracing additionally inspected overlay definitions and conditional render paths not reached by the guest route matrix.

## Verification results

| Check | Result |
| --- | --- |
| `node tests/ui-audit.browser.js` | Passed 144 route/width visits with zero findings. |
| `npm run test:mui:browser` | Passed shared routes, shell menus/search, theme persistence, confirmations/focus, keyboard tabs and existing form/reader checks. |
| `node tests/accounts-material.browser.js` | Passed signed-in account/community flows at desktop/phone widths. |
| `node tests/workspace-material.browser.js` | Passed project/Vault persistence, import/export, card linking, Intelligence and consent-gated Mentor rendering. |
| `node tests/learning-material.browser.js` | Passed analytics counts/export, flashcard validation/reload/rating and approved CodeMirror editing/persistence. |
| `WEB_ONLY=1` contextual-AI/GitHub/Library-add/path-placement suites | All passed. Includes new companion focus/tab-panel assertions, collections, metadata imports, enrollment placement and midnight re-review. |
| Existing planning/practice/interview-prep suites against isolated Vite | Passed scheduling/session/editing, reflection/revision, drill feedback, role paths, mock reflection and responsive layouts. Interview's stale selector was corrected before its passing rerun. |
| Article-reader and web Reels suites | Passed reader navigation/restored scroll, bookmark/read/practice/source/deep links, safe content, code blocks, text controls, queue advancement and responsive bounds. |
| Compact CLI and visual review | Phone Library addition reached the expected Add resource heading with zero overflow. Reviewed its screenshot and the focused workflow artifacts. |
| `npm run build` | Passed; existing large-chunk warning remains. |
| `npm test` | 111 passed, 0 failed. |
| `git diff --check` | Passed; Git reports line-ending conversion notices. |
| Lint | No root lint script exists. |

## Exceptions and verification limits

The user-approved CodeMirror editor and original roadmap graph remain the only identified component-equivalence exceptions. The graph retains its MUI list comparison. Remaining app functions are framework/business state owners composing MUI, rather than UI-only wrappers. No new unsupported requirement or package/license decision was found.

The automated matrix and focused fixtures do not prove every possible data combination, screen-reader experience or live integration. They test deterministic web behavior, not production OAuth/email/payment/AI credentials, real multiplayer timing or the separate native app. Some older suites emit API connection-refused messages for unstubbed config/access requests without a local API; their workflow assertions pass. Final broad smoke, final source diff review and consolidated release verification remain **batch 9**. This checkpoint does not claim unconditional full-project compliance.
