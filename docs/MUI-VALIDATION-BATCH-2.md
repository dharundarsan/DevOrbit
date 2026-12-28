# Batch 2 — MUI mapping and compatibility

This checkpoint validates the [Batch 1 inventory](UI-INVENTORY-BATCH-1.md) against official Material UI documentation and installed package manifests. It covers all 82 inventoried component definitions, shared controls, dynamic templates, markdown and styling. The mappings below are implementation targets. Existing MUI imports do not establish compliance.

The user requested one implementation during this batch: retain the roadmap graph and add an MUI list design with a toggle for comparison. That change is limited to `src/roadmap-design.jsx` and its focused browser assertions in `tests/material-ui.browser.js`. Remaining migration implementation stays in later batches.

## Version compatibility

| Package | Installed | Compatibility evidence |
| --- | --- | --- |
| `@mui/material` | 9.6.0 | Official API pages inspected identify Material UI 9.6.0. Installed peer declarations accept React and React DOM 17, 18 or 19. |
| `react`, `react-dom` | 19.3.1 each | Both satisfy MUI's declared React 19 range. React DOM's React peer matches the installed version. |
| `@emotion/react` | 11.14.0 | Satisfies MUI's `^11.5.0` peer. |
| `@emotion/styled` | 11.14.1 | Satisfies MUI's `^11.3.0` peer and the installed Emotion React peer. |
| `vite` | 8.4.0 | MUI publishes an official Vite integration example. MUI declares no Vite peer range. |
| `@vitejs/plugin-react` | 6.3.0 | Its installed Vite peer is `^8.0.0`, satisfied by 8.4.0. |
| Node | 22.23.1 | Satisfies project `22.x` and Vite/plugin engine requirement `^20.19.0 \|\| >=22.12.0`. |

Sources: [MUI installation](https://mui.com/material-ui/getting-started/installation/), [supported platforms](https://mui.com/material-ui/getting-started/supported-platforms/), [official integration examples](https://mui.com/material-ui/getting-started/example-projects/), and each installed package's `package.json`. The React 18-and-earlier `react-is` override does not apply to this React 19 installation. The default Emotion setup requires no Pigment CSS migration. This establishes dependency compatibility. Runtime correctness still requires application checks.

## Shared control mapping and supported APIs

These targets apply at every caller, including generated template content and signed-in branches. Compose the named exports directly. Preserve handlers, state, validation, accessible names and navigation targets.

| Existing UI/control | Actual MUI replacement | Supported usage and obligations |
| --- | --- | --- |
| Brand, headings, body text, empty state and metric labels | `Link`, `Typography`, `Box`, `Paper`, `Button`, `Icon` | Use semantic `component` values for document structure. Compose content directly at its owning route. |
| Buttons, external actions, icon controls | `Button`, `IconButton`, `Link` | Set `type="button"` for non-submit form actions. Preserve disabled/pending state, href safety and icon-only accessible names. |
| Router navigation | `Link`, `Button`, `ListItemButton`, `BottomNavigationAction` | Use `component={RouterLink}` and `to` directly. React Router remains framework navigation. |
| Sidebar and mobile navigation | `List`, `ListItem`, `ListItemButton`, `ListItemText`, `BottomNavigation`, `BottomNavigationAction` | Keep current destination, selected state and keyboard focus visible. |
| Inputs, search and multiline text | `TextField`, or `FormControl` + `InputLabel`/`FormLabel` + `InputBase` + `FormHelperText` | `InputBase` supports `value`, `onChange`, `required`, `multiline` and `slotProps.input`. `TextField` uses `slotProps.htmlInput` for native attributes. Associate labels and errors explicitly. |
| Date/time, number and file inputs | `InputBase` or `TextField` with the relevant `type` | InputBase documents valid HTML5 input types. Retain native constraints in its input slot. File selection uses the input's `files`; never control a file input with a filename value. Current browser date/time entry requires no MUI X picker. |
| Selects | `NativeSelect`, or `Select` + `MenuItem` | `NativeSelect` officially accepts native `option` children. Preserve native selection where appropriate and associate label `htmlFor` with the actual input id. |
| Checkboxes and binary preferences | `Checkbox`, `Switch`, `FormControlLabel` | Preserve checked state and label association. Avoid wrapping unrelated controls in one label. |
| Single-choice answers | `RadioGroup`, `Radio`, `FormControlLabel` | Preserve group name, selected value, required validation and arrow-key interaction. |
| View tabs | `Tabs`, `Tab`, semantic panel via `Box` | Controlled `value`/`onChange`, optional `selectionFollowsFocus`, unique tab/panel ids and ARIA relationships. The core API supports manual activation by default. |
| Filter chips and billing cycles | `ToggleButtonGroup`, `ToggleButton` | `exclusive` models one selection. Ignore `null` when deselection would violate the current behavior. These retain pressed-button semantics. |
| Status badges and unread counts | `Chip`, `Badge` | Chip represents a label/status. Badge attaches a count or dot to a child. |
| Lists, cards and panels | `List`, `ListItem`, `Card`, `CardContent`, `CardActions`, `Paper` | Use actual action controls inside cards and avoid nested interactive targets. |
| Tables and rankings | `TableContainer`, `Table`, `TableHead`, `TableBody`, `TableRow`, `TableCell` | Header cells retain column/row scope. No advanced Data Grid behavior is required by the current tables. |
| Expanders | `Accordion`, `AccordionSummary`, `AccordionDetails` | Controlled `expanded`/`onChange` can retain existing state. Use ids/ARIA for the summary and region. |
| Modal sheets, confirmations and forms | `Dialog`, `DialogTitle`, `DialogContent`, `DialogActions` | Controlled `open`/`onClose`; inspect Escape/backdrop reasons when dismissal is restricted. Use `slotProps.paper` for the form/paper slot. Preserve focus containment and restoration. |
| Notification/account panels and action menus | `Popover`; `Menu` + `MenuItem` for true action menus | Popover supports anchor positioning and inherits Modal props. A Popover containing arbitrary controls does not acquire Menu arrow-key behavior automatically. |
| Selection toolbar and reading companion | `Toolbar`, `Paper`, `IconButton`, `Tabs`, `Tab`, `Box` | Keep text selection and anchoring logic. Use supported MUI surfaces and layout for the nonmodal companion. |
| Loading, errors and feedback | `Skeleton`, `CircularProgress`, `Alert`, `Snackbar` | Preserve live messages, retry actions and async completion. |
| Percent bars, circular completion and confidence adjustment | `LinearProgress`, `CircularProgress`, `Slider` | Determinate progress takes numeric values. Slider supports bounds, labels and a numeric/array callback value. Replace the custom conic-gradient Today ring with determinate CircularProgress. |
| Icons | `Icon`, `SvgIcon` | `Icon.baseClassName` supports the bundled Material Symbols font. SvgIcon accepts SVG children and viewBox for icon artwork. Arbitrary dependency diagrams require the separate decision below. |
| Layout, spacing, color and responsive rules | `Box`, `Stack`, `Grid`, `Container`, theme tokens, `sx` | Theme supports palette, typography, shape, component defaults/overrides and breakpoints. Transfer current responsive behavior explicitly. |

Official references: [component catalog](https://mui.com/material-ui/all-components/), [routing](https://mui.com/material-ui/integrations/routing/), [Button](https://mui.com/material-ui/react-button/), [InputBase API](https://mui.com/material-ui/api/input-base/), [TextField](https://mui.com/material-ui/react-text-field/), [Select and native options](https://mui.com/material-ui/react-select/), [Tabs and accessibility](https://mui.com/material-ui/react-tabs/), [ToggleButtonGroup API](https://mui.com/material-ui/api/toggle-button-group/), [Dialog API](https://mui.com/material-ui/api/dialog/), [Popover API](https://mui.com/material-ui/api/popover/), [Menu API](https://mui.com/material-ui/api/menu/), [Accordion API](https://mui.com/material-ui/api/accordion/), [Table API](https://mui.com/material-ui/api/table/), [ListItemButton API](https://mui.com/material-ui/api/list-item-button/), [LinearProgress API](https://mui.com/material-ui/api/linear-progress/), [CircularProgress API](https://mui.com/material-ui/api/circular-progress/), [Slider API](https://mui.com/material-ui/api/slider/), [Icon API](https://mui.com/material-ui/api/icon/), [SvgIcon API](https://mui.com/material-ui/api/svg-icon/), [Box API](https://mui.com/material-ui/api/box/), [composition](https://mui.com/material-ui/guides/composition/), [theming](https://mui.com/material-ui/customization/theming/) and [breakpoints](https://mui.com/material-ui/customization/breakpoints/).

## File-by-file mapping of all current component definitions

MUI supplies controls and surfaces. Domain features such as plan enrollment, practice sessions and billing require the existing business logic. Route/state containers can retain that necessary logic while their UI is composed directly from MUI. UI-only functions and wrappers must be inlined; renaming a wrapper or changing it into a lowercase JSX factory does not resolve the strict requirement. Each name below is included in the Batch 1 inventory with definitions and callers.

| File | Current definitions → direct MUI composition |
| --- | --- |
| `src/main.jsx` | `App` → framework routes/providers and state, with `Box`, `List`, `ListItemButton`, `BottomNavigation`, `Avatar`, `Badge`, `Dialog`, `Popover`, `Snackbar`. |
| `src/ai-credits.jsx` | `AICredits` → `Paper`, `Typography`, `Chip`, `Button`. No production caller found; resolve usage before removal. |
| `src/article-reader.jsx` | `Prose` → `Typography`, `Link`, `List`/`ListItem`, semantic `Box`; `ReaderPractice` → `Dialog`, labeled `InputBase`, `Button`, `Alert`; `ArticleReader` → `Box`, `Typography`, `Button`, `IconButton`, `Paper`. |
| `src/code-editor.jsx` | `CodeEditor` → user-approved CodeMirror exception. Preserve language support, selection, undo and keyboard behavior. |
| `src/community.jsx` | `Friends` → `Paper`, labeled inputs, `List`, `Button`; `ActiveBattle` → `RadioGroup`, `Radio`, `Paper`, `Button`; `Battles` → `Card`, `Button`, input/select controls; `Leaderboard` → `Table` family, `Chip`. |
| `src/contextual-ai.jsx` | `ContextualAI` → `Toolbar`, `Paper`, `Tabs`, `Tab`, `InputBase`, `Button`, `IconButton`, `Alert`, MUI content rendering. |
| `src/daily-revision.jsx` | `Revision`, `RevisionPage` → necessary route/state switching with `Box`; `DailyOverview` → `Paper`, `Typography`, `Button`; `Reading` → `Paper`, `Button`, `Typography`. |
| `src/engineering-paths.jsx` | `EngineeringPaths` → `Card`, labeled inputs/selects, `Checkbox`, `Button`, `Alert`. No production caller found; active screen is roadmap-design.jsx. |
| `src/feed.jsx` | `ArticleActions` → `IconButton`, `Button`, `Chip`; `HeapEvents` → `Paper`, `List`, `Button`; `FeedTools` → `Dialog`, labeled inputs, `Button`; `Sprint` → `Paper`, `Button`; `Feed` → `Card`, `Link`, `Typography`, filter toggles, `Dialog`. |
| `src/github-design.jsx` | `GithubDesign` → `Card`/`Paper`, `Button`, `ToggleButtonGroup`, `InputBase`, `Dialog`. |
| `src/intelligence.jsx` | `Intelligence` → `Paper`, `Slider`, `Checkbox`, `InputBase`, `Button`, `Chip`, `LinearProgress`. Verify ARIA meter minimum/maximum/value and labels for confidence display. |
| `src/interview-prep.jsx` | `InterviewSetup` → labeled input/select controls, `Button`; `RolePreparation` → `Paper`, `Button`; `LearningFlow` → `List`, `ListItem`, `Button`; `MockInterview` → `Paper`, `Typography`, `InputBase`, `Button`, `Alert`. |
| `src/learning.jsx` | `NeetCodeCollectionPicker` → `NativeSelect`/`Select`; `PracticeSync` → labeled file/text inputs, `Button`, `Alert`; `SolutionPanel` → `Tabs`/toggle filters, `InputBase`, `Button`, approved editor; `ProblemDetail` → `Paper`, `Typography`, `Chip`, `Accordion`; `CodingTracker` → `Table` family, input/select filters, `Button`. |
| `src/library-add.jsx` | `AddLibraryResource` → form via semantic `Box`, labeled inputs/selects, `Button`, `Alert`. |
| `src/library-design.jsx` | `LibraryDesign` → direct `Paper`/`Card`, labeled inputs/selects, `Checkbox`, `Button`, `Dialog`; replace its generic template UI renderer and JSX factories. |
| `src/mentor-design.jsx` | `CodeBlock` → semantic `Box` and `Typography` code display; `Reply` → `Paper`, `Typography`, `Chip`, `Button`, `Alert`; `MentorExperience` → `Tabs`, `Tab`, `List`, `ListItemButton`, `InputBase`, `Dialog`; `MentorDesign` → required context wiring with direct feature composition. |
| `src/planning.jsx` | `RoutineFields` → labeled date/time/number inputs; `AvailabilityPanel` → form controls, `Checkbox`, `Button`; `PlanningOverview` → `Paper`, `Typography`; `PlanDayEditor` → labeled inputs, `Button`; `SuggestionsPanel` → `Alert`, `Button`; `PlanSession` → `Paper`, `List`, `Button`; `PlanReminderCard` → `Paper`, `Typography`, `Button`. |
| `src/plans.jsx` | `Today` → `Paper`, `List`, `Checkbox`, `CircularProgress`; `UpNext` → `List`, `ListItem`, `Link`; `Builder` → labeled inputs/selects, `Button`; `PlanSchedule` → `List`, `Accordion`, `Checkbox`; `PlanDetail` → `Paper`, `Chip`, `LinearProgress`, `Popover`; `Plans` → `Card`, filter toggles, search input; `PublicPlan` → `Paper`, `Button`; `Analytics` → `Paper`, `Table` family, filter toggles, `Typography`. |
| `src/practice-hub.jsx` | `Reflection` → `Paper`, multiline `InputBase`, `Button`; `Drill` → `Paper`, `Button`, `Alert`; `PracticeHub` → `Tabs`/filters, `Card`, `Button`, direct practice composition. |
| `src/projects-design.jsx` | `TemplatePicker` → `Dialog`, `Button`; `ProjectBoard` → `Card`, `Chip`, `LinearProgress`; `ProjectForm` → labeled inputs/selects, `Button`, `Alert`; `ProjectDetail` → `Paper`, `Accordion`, `Checkbox`, inputs, `Button`; `ProjectsDesign` → route/state switching and direct board/form/detail composition. |
| `src/reading-reels.jsx` | `ReadingReels` → `Paper`, `Typography`, `IconButton`, `Button`, `Dialog` and direct article/practice MUI content. |
| `src/revision.jsx` | `SmartRevision` → `Paper`, toggles, labeled inputs, `Button`; `DigestSettings` → form controls and `Button`; `Ratings` → `ButtonGroup`/`Button` for named recall outcomes, preserving labels; `RecallQuestion` → `Paper`, inputs, `Button`; `ReviewSession` → `Paper`, `Button`, progress; `FlashcardRevision` → `Card`, inputs, `Button`, `Alert`. |
| `src/roadmap-design.jsx` | `RoadmapDesign` → `Tabs`, `Tab`, `Card`/`Paper`, `Dialog`, `Checkbox`, labeled inputs, `Accordion`, `Button`; graph comparison uses `ToggleButtonGroup` and `List`/`ListItemButton` with the existing graph retained by explicit request. |
| `src/save-repository.jsx` | `SaveRepository` → `Dialog`, `DialogTitle`, labeled inputs/selects, `Checkbox`, `Button`, `Alert`. |
| `src/settings-design.jsx` | `Connector` → `Paper`, inputs, `Button`, `Alert`; `Preferences` → input/select controls, `Checkbox`/`Switch`; `GuestProgressTransfer` → `Paper`, file input, `Button`; `Account` → inputs, `Dialog`, `Button`; `Plans` → `Card`, `ToggleButtonGroup`, `Button`; `Checkout` → `Dialog`, `Button`; `About` → `Paper`, `Typography`, `Link`; `SettingsDesign` → `Tabs`, `Tab`, direct state-driven content. |
| `src/settings.jsx` | `AccountScreen` → `TextField`, `InputAdornment`, `IconButton`, `Button`, `Alert`; `MyProfile` → labeled inputs, `Paper`, `Button`; `PublicProfile` → `Avatar`, `Paper`, `Typography`, `Chip`, `Link`. |
| `src/vault-design.jsx` | `VaultDesign` → `Paper`, `Accordion`, labeled inputs/selects, `Dialog`, `IconButton`, `Button`. |

`src/ui.jsx` has no JSX-producing components in the current inventory. Retain its state/network/download helpers as business logic. `src/theme.js` remains the theme configuration owner.

Previously removed shared names, recorded in the historical migration document, map as follows. `Brand` → Link/Typography; `ThemeToggle` → IconButton/Icon; `Button`/`External`/`Action` → Button/Link; `Page`/`SectionTitle` → Box/Typography; `Panel`/`Card`/`Metric` → Paper/Card/Typography; `Empty`/`SignInPrompt` → Paper/Typography/Button; `Badge`/`PlanTags` → Chip; `Progress` → LinearProgress; `Tabs`/`BillingCycle` → Tabs/Tab or ToggleButtonGroup according to interaction; `ErrorBox`/`Remote` → Alert/Skeleton; `Field`/`Input` → labeled MUI input composition; `SettingsDialog`/`ReelSheet` → Dialog family; `TaskRow` → ListItem/Checkbox; `PlanCard`/`ProjectCard`/`FeedArticle` → Card family; `History` → List/ListItemButton/Dialog; `RequiresProfile` → inline Alert/Button in its owning state container. These historical definitions are not counted as current components.

## Dynamic renderers and remaining implementation work

| Affected files | Finding and required treatment |
| --- | --- |
| `src/library-design.jsx`, `shared/library-templates.json` | Generic `render()`, `resourceCard()` and `progress()` still produce UI. Templates contain inputs, selects, forms, textareas and cards. Replace UI interpretation with explicit MUI composition; retain resource/filter/note logic and useful content data. |
| `src/roadmap-design.jsx`, `shared/roadmap-templates.json`, `shared/roadmap-design-meta.json` | Generic tag rendering and class-based behavior remain. Templates contain 81 button nodes, 9 input nodes and two SVG diagrams with 26 paths across desktop/mobile variants. An SvgIcon root does not make a custom dependency diagram a standard MUI control. The graph is now explicitly authorized for comparison; other UI still needs direct composition. |
| `src/mentor-design.jsx`, `src/contextual-ai.jsx` | Markdown defaults still emit ordinary HTML, and Mentor maps headings to raw strings. Replace visual rendering with explicit MUI output for headings, paragraphs, lists, quotes, code, links and comparison surfaces. Parsing/content transformation can remain nonvisual logic. Do not hide a UI wrapper in markdown callbacks. |
| `src/article-reader.jsx`, `src/plans.jsx`, `src/projects-design.jsx`, `src/github-design.jsx`, `src/practice-hub.jsx`, `src/revision.jsx` | Prose and row/card JSX helpers remain. Inline presentation with the mapped MUI components while preserving data transformations and event handlers. |
| `src/home.css`, `src/plans.jsx` | Today completion uses a custom conic-gradient ring. Use determinate CircularProgress and preserve the displayed completion meaning. |
| `src/style.css`, `src/mobile.css`, `src/plans.jsx` | Activity cells currently implement a custom heatmap. User selected a free MUI Table with daily counts for the implementation batch. Preserve range filtering, date/count data, export and empty states. |
| All 25 CSS files listed in Batch 1, plus `src/theme.js` | Move component appearance/layout to theme tokens, supported component overrides and responsive sx. Remove obsolete class rules after usage tracing. Preserve bundled font loading and approved editor styles. Wrapping raw controls in Box is insufficient. |

MUI's supported `component` prop can provide structural elements such as `main`, `section`, `form`, `pre` and `code`. It must not recreate buttons, tabs, dialogs or other controls with Box and custom CSS. Native `option` children are part of the documented NativeSelect pattern. SVG path data is supported inside SvgIcon for artwork; the dependency graph has a separately recorded exception. The document mount in `index.html`, nonvisual download DOM and approved CodeMirror host serve framework/integration purposes.

## Gaps, MUI X and user decisions

| Requirement | Supported option, package and cost | Decision |
| --- | --- | --- |
| Editable syntax-aware solution editor in `src/code-editor.jsx`, called from `src/learning.jsx` | Material UI has no equivalent editor. MUI X ChatCodeBlock documents display/copy behavior, which does not replace editing/gutters/shortcuts. | Existing user approval preserves CodeMirror. |
| Roadmap dependency graph in `src/roadmap-design.jsx` and `shared/roadmap-templates.json` | Material UI has no matching dependency-graph control. MUI X Tree View represents hierarchical lists; Charts does not document an equivalent preserving this arbitrary positioned graph and its interactions. Core List/Stepper can present the learning sequence with changed visuals. | User requested both designs and a toggle to compare. Existing graph is an explicit exception for this comparison. Added a core MUI List design and ToggleButtonGroup, retaining selection and details. No X package. |
| Activity heatmap in `src/plans.jsx` | The documented `Heatmap` import is `@mui/x-charts-pro`, commercially licensed. Community `@mui/x-charts` being MIT does not make Heatmap free. | User selected a free core MUI Table with daily counts. Implementation pending. No paid package authorized or installed. |
| Existing date/time fields and tabular data | Core InputBase/TextField native types and Table cover current needs. `@mui/x-date-pickers` and `@mui/x-data-grid` have free Community editions, but adding them is unnecessary for these current behaviors. | Keep core MUI. Re-evaluate only if a feature requires advanced picker/grid behavior. |

Sources: [MUI X licensing](https://mui.com/x/introduction/licensing/), [Heatmap API import](https://mui.com/x/api/charts/heatmap/), [Tree View scope](https://mui.com/x/react-tree-view/), [Charts catalog](https://mui.com/x/react-charts/) and [ChatCodeBlock behavior](https://mui.com/x/react-chat/material/examples/code-block/). No additional guidance is pending after the user's two decisions in this batch.

## Verification and batch boundary

Dependency versions, peer ranges, engine ranges, all inventoried definition names and both template tag sets were inspected. Official documentation was checked for supported APIs and licensing.

| Check | Result |
| --- | --- |
| Mapping coverage against Batch 1 scan | All 82 definition names represented; no missing names. |
| `npm run build` | Passed. Vite reports chunks above 500 kB. |
| `npm run test:mui:browser` | Passed across 19 workspace routes at 1440px and 390px, including new list selection and return-to-graph assertions, responsive bounds and existing focused interactions. This suite uses fixtures and does not verify every authenticated integration. |
| Compact CLI roadmap checks | Graph visible; MUI list visible after toggling on desktop/mobile; route remained `/app/roadmaps`; overflow was 0px. One exploratory click used an incorrect full accessible name and timed out; the corrected list assertion passed and the focused suite separately verified pattern selection. |
| Visual review | Inspected desktop graph/list and mobile list screenshots. Strengthened toggle selected styling and preserved SVG `fill="none"` through SvgIcon styling so graph connections remain strokes. The mobile Engineering paths tab label is clipped by existing styling; retain this finding for the responsive cleanup batch. |
| `git diff --check` | Passed. |
| Lint | No root lint script is available. |

Files changed in this batch are `docs/MUI-VALIDATION-BATCH-2.md`, `src/roadmap-design.jsx` and `tests/material-ui.browser.js`. Earlier working-tree modifications remain separate from this batch's contribution. The roadmap change uses direct MUI components and adds no custom component or UI package. Screenshots are local review artifacts in `tmp/ui/`.

Later implementation checks must exercise all routes, query-driven views and signed-in branches; preserve form constraints and persistence; verify pending/error/disabled states, Escape and focus restoration, tab/arrow-key behavior, responsive overflow, and all dialogs/menus. Use the focused Playwright suites and compact CLI described in AGENTS.md. Run build and relevant tests after code changes. The root manifest has no lint script. No complete migration/compliance claim is made by this checkpoint.
