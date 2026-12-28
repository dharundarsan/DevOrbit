# Batch 1 web UI inventory

This inventory describes the current working tree at the Batch 1 checkpoint. Earlier migration edits are already present, including uncommitted changes. The older MATERIAL-UI-MIGRATION.md includes historical definitions that have since been removed. Paths and line references below describe files as inspected for this inventory.

Batch 1 covers source discovery, route tracing, component definitions and callers, forms, overlays, styling, dependencies and test entry points. The findings come from static UI source parsing, import and caller tracing, file discovery, manifest inspection and test entry-point inspection. Server, mobile and reference directories are indexed as project boundaries. Their complete implementations were outside this web UI inventory. Runtime behavior and complete MUI compliance require later verification.

## Project boundaries

| Area | Entry points and scope |
| --- | --- |
| Web entry and build | index.html → src/main.jsx, vite.config.js, package.json, package-lock.json |
| Web UI | All 28 JSX modules in src/, including src/ui.jsx, plus src/theme.js |
| Styles | All CSS files in src/, including imported utility CSS and local font declarations |
| Shared data and logic | shared/model.js, catalog.js, planning.js, learning-flow.js, home.js, practice*.js, revision.js, daily-*.js, article-reader.js, feed.js, contextual-ai.js, mentor.js, projects.js, learning-library.js, github-explore.js, engineering-paths.js, settings.js, intelligence.js, neetcode.js and JSON catalogs/templates |
| API and integrations | server/, api/, openapi.json, .env.example, compose.yaml, vercel.json. UI requests pass through api() in src/ui.jsx and use /api/v1 |
| Verification | scripts/ui.js, tests/, .github/workflows/verify.yml |
| Separate mobile app | mobile app/package.json → mobile app/index.js and mobile app/src/App.js. React Native/Expo has its own UI and package tree |
| Reference material | docs/, design/, artifacts/, output/, tmp/, work/, README.md, ORBIT-INTELLIGENCE.md and design-qa.md contain documentation, references or generated evidence. The root Vite HTML loads src/main.jsx |
| Static assets | public/devorbit.svg and shared/assets/fonts/ |

## Route definitions and screen resolution

src/main.jsx constructs the workspace routes from groups and sections. Every workspace section uses /app/<section>/*.

| Route | Current resolution |
| --- | --- |
| /app/today | plans.jsx → Today |
| /app/plans/* | plans.jsx → Plans → Builder, PlanDetail, PlanSchedule and planning.jsx features |
| /app/coding/* | learning.jsx re-export → practice-hub.jsx PracticeHub → CodingTracker, Reflection, Drill and MockInterview |
| /app/revision/* | learning.jsx re-export → daily-revision.jsx Revision → RevisionPage → Reading, SmartRevision, FlashcardRevision and ReviewSession |
| /app/roadmaps/* | learning.jsx re-export → roadmap-design.jsx default RoadmapDesign |
| /app/library/* | learning.jsx re-export → library-design.jsx default LibraryDesign → AddLibraryResource |
| /app/projects/* | learning.jsx re-export → projects-design.jsx default ProjectsDesign → ProjectBoard, ProjectForm, ProjectDetail and TemplatePicker |
| /app/vault/* | learning.jsx re-export → vault-design.jsx default VaultDesign |
| /app/mentor/* | learning.jsx re-export → mentor-design.jsx default MentorDesign → MentorExperience → Reply and markdown CodeBlock |
| /app/feed/* | feed.jsx Feed → ArticleReader for /app/feed/:articleId → Prose, ReaderPractice and ContextualAI |
| /app/reels/* | feed.jsx Feed detects the Reels path → reading-reels.jsx ReadingReels → Prose and ReaderPractice |
| /app/github/* | learning.jsx re-export → github-design.jsx GithubDesign → SaveRepository |
| /app/friends/* | community.jsx Friends |
| /app/battles/* | community.jsx Battles → ActiveBattle for a match path |
| /app/leaderboard/* | community.jsx Leaderboard |
| /app/analytics/* | plans.jsx Analytics |
| /app/profile/* | settings.jsx MyProfile |
| /app/intelligence/* | intelligence.jsx Intelligence |
| /app/settings/* | settings.jsx re-export → settings-design.jsx SettingsDesign |
| /login, /register, /forgot-password, /reset-password, /verify-email | settings.jsx AccountScreen with mode |
| /plans/:id | plans.jsx PublicPlan |
| /developers/:handle | settings.jsx PublicProfile |
| / and /app, unmatched routes | Navigate redirects to /app/today |

The route loader in src/main.jsx uses selectPage() and lazy imports. src/learning.jsx is also a re-export hub. Component references through those exports and generated route elements are recorded in the route table even when they have no literal JSX caller.

Query-controlled screens include plans with availability, new, edit, clone, plan, run, day and view. PracticeHub uses section, drill, reflect, run and day, and dispatches problem/view/sync to CodingTracker. CodingTracker also uses collection and topic. Revision uses view and session. Settings uses tab, view=checkout and pack. Roadmaps, library, projects, Vault and Mentor read selection/edit state through their own useSearchParams calls.

## Current app-defined components

Each row lists actual JSX-producing definitions in the file, followed by their direct JSX call sites. Framework lazy bindings and route exports resolve through the route table. These are still user-defined React components, even where their rendered controls already come from MUI. Keeping or inlining them needs an explicit decision against the original strict requirement in later batches.

| Definition file | Definitions and direct callers |
| --- | --- |
| `src/ai-credits.jsx` | `AICredits` at 4 → route/export or callback entry. See route and special-rendering notes |
| `src/article-reader.jsx` | `Prose` at 23 → `src/article-reader.jsx:134`, `src/reading-reels.jsx:58`, `src/reading-reels.jsx:60`<br>`ReaderPractice` at 37 → `src/article-reader.jsx:151`, `src/reading-reels.jsx:63`<br>`ArticleReader` at 62 → `src/feed.jsx:279` |
| `src/code-editor.jsx` | `CodeEditor` at 24 → route/export or callback entry. See route and special-rendering notes |
| `src/community.jsx` | `Friends` at 7 → route/export or callback entry. See route and special-rendering notes<br>`ActiveBattle` at 46 → `src/community.jsx:100`<br>`Battles` at 86 → route/export or callback entry. See route and special-rendering notes<br>`Leaderboard` at 111 → route/export or callback entry. See route and special-rendering notes |
| `src/contextual-ai.jsx` | `ContextualAI` at 13 → `src/article-reader.jsx:150` |
| `src/daily-revision.jsx` | `Revision` at 15 → route/export or callback entry. See route and special-rendering notes<br>`RevisionPage` at 21 → `src/daily-revision.jsx:18`<br>`DailyOverview` at 46 → `src/daily-revision.jsx:40`<br>`Reading` at 96 → `src/daily-revision.jsx:58` |
| `src/engineering-paths.jsx` | `EngineeringPaths` at 9 → route/export or callback entry. See route and special-rendering notes |
| `src/feed.jsx` | `ArticleActions` at 16 → `src/feed.jsx:320`<br>`HeapEvents` at 147 → `src/feed.jsx:307`<br>`FeedTools` at 166 → `src/feed.jsx:325`<br>`Sprint` at 199 → `src/feed.jsx:305`<br>`Feed` at 212 → route/export or callback entry. See route and special-rendering notes |
| `src/github-design.jsx` | `GithubDesign` at 9 → route/export or callback entry. See route and special-rendering notes |
| `src/intelligence.jsx` | `Intelligence` at 9 → route/export or callback entry. See route and special-rendering notes |
| `src/interview-prep.jsx` | `InterviewSetup` at 11 → `src/plans.jsx:81`<br>`RolePreparation` at 41 → `src/plans.jsx:127`<br>`LearningFlow` at 50 → `src/planning.jsx:118`, `src/plans.jsx:108`<br>`MockInterview` at 71 → `src/practice-hub.jsx:110` |
| `src/learning.jsx` | `NeetCodeCollectionPicker` at 29 → `src/learning.jsx:287`<br>`PracticeSync` at 42 → `src/learning.jsx:279`, `src/practice-hub.jsx:126`<br>`SolutionPanel` at 98 → `src/learning.jsx:193`<br>`ProblemDetail` at 158 → `src/learning.jsx:260`<br>`CodingTracker` at 210 → `src/practice-hub.jsx:109` |
| `src/library-add.jsx` | `AddLibraryResource` at 8 → `src/library-design.jsx:131` |
| `src/library-design.jsx` | `LibraryDesign` at 12 → route/export or callback entry. See route and special-rendering notes |
| `src/main.jsx` | `App` at 77 → `src/main.jsx:407` |
| `src/mentor-design.jsx` | `CodeBlock` at 17 → route/export or callback entry. See route and special-rendering notes<br>`Reply` at 45 → `src/mentor-design.jsx:156`<br>`MentorExperience` at 69 → `src/mentor-design.jsx:187`<br>`MentorDesign` at 185 → route/export or callback entry. See route and special-rendering notes |
| `src/planning.jsx` | `RoutineFields` at 19 → `src/planning.jsx:54`, `src/plans.jsx:208`<br>`AvailabilityPanel` at 45 → `src/plans.jsx:361`, `src/plans.jsx:398`<br>`PlanningOverview` at 58 → `src/plans.jsx:447`<br>`PlanDayEditor` at 70 → `src/plans.jsx:250`, `src/plans.jsx:293`<br>`SuggestionsPanel` at 93 → `src/plans.jsx:360`<br>`PlanSession` at 101 → `src/plans.jsx:358`<br>`PlanReminderCard` at 148 → `src/main.jsx:332`, `src/main.jsx:346` |
| `src/plans.jsx` | `Today` at 37 → route/export or callback entry. See route and special-rendering notes<br>`UpNext` at 148 → `src/plans.jsx:432`<br>`Builder` at 170 → `src/plans.jsx:401`<br>`PlanSchedule` at 215 → `src/plans.jsx:358`, `src/plans.jsx:359`, `src/plans.jsx:362`<br>`PlanDetail` at 299 → `src/plans.jsx:399`, `src/plans.jsx:467`<br>`Plans` at 367 → route/export or callback entry. See route and special-rendering notes<br>`PublicPlan` at 457 → route/export or callback entry. See route and special-rendering notes<br>`Analytics` at 470 → route/export or callback entry. See route and special-rendering notes |
| `src/practice-hub.jsx` | `Reflection` at 17 → `src/practice-hub.jsx:123`<br>`Drill` at 34 → `src/practice-hub.jsx:124`<br>`PracticeHub` at 62 → route/export or callback entry. See route and special-rendering notes |
| `src/projects-design.jsx` | `TemplatePicker` at 11 → `src/projects-design.jsx:164`<br>`ProjectBoard` at 20 → `src/projects-design.jsx:163`<br>`ProjectForm` at 77 → `src/projects-design.jsx:163`<br>`ProjectDetail` at 117 → `src/projects-design.jsx:163`<br>`ProjectsDesign` at 157 → route/export or callback entry. See route and special-rendering notes |
| `src/reading-reels.jsx` | `ReadingReels` at 10 → `src/feed.jsx:275` |
| `src/revision.jsx` | `SmartRevision` at 12 → `src/daily-revision.jsx:41`<br>`DigestSettings` at 117 → `src/daily-revision.jsx:91`, `src/revision.jsx:113`<br>`Ratings` at 132 → `src/revision.jsx:185`<br>`RecallQuestion` at 155 → `src/revision.jsx:215`, `src/revision.jsx:251`<br>`ReviewSession` at 189 → `src/daily-revision.jsx:39`, `src/revision.jsx:60`<br>`FlashcardRevision` at 221 → `src/daily-revision.jsx:42` |
| `src/roadmap-design.jsx` | `RoadmapDesign` at 20 → route/export or callback entry. See route and special-rendering notes |
| `src/save-repository.jsx` | `SaveRepository` at 4 → `src/github-design.jsx:22` |
| `src/settings-design.jsx` | `Connector` at 9 → `src/settings-design.jsx:162`, `src/settings-design.jsx:162`<br>`Preferences` at 37 → `src/settings-design.jsx:162`<br>`GuestProgressTransfer` at 61 → `src/settings-design.jsx:93`<br>`Account` at 78 → `src/settings-design.jsx:162`<br>`Plans` at 102 → `src/settings-design.jsx:162`<br>`Checkout` at 121 → `src/settings-design.jsx:155`<br>`About` at 128 → `src/settings-design.jsx:162`<br>`SettingsDesign` at 144 → route/export or callback entry. See route and special-rendering notes |
| `src/settings.jsx` | `AccountScreen` at 17 → route/export or callback entry. See route and special-rendering notes<br>`MyProfile` at 75 → route/export or callback entry. See route and special-rendering notes<br>`PublicProfile` at 98 → route/export or callback entry. See route and special-rendering notes |
| `src/vault-design.jsx` | `VaultDesign` at 14 → route/export or callback entry. See route and special-rendering notes |

Special rendering paths need inspection beyond JSX tag searches.

- src/mentor-design.jsx assigns CodeBlock to the react-markdown pre renderer. Both mentor-design.jsx and contextual-ai.jsx define markdown renderer callbacks. Their output includes MUI elements alongside react-markdown defaults.
- src/library-design.jsx recursively interprets shared/library-templates.json. It has render(), resourceCard() and progress() functions that produce UI and attach resource, composer, filter and note actions.
- src/roadmap-design.jsx recursively interprets shared/roadmap-templates.json and joins roadmap-design-meta.json. Its render() function selects MUI components from template tags and adds syllabus/module selection behavior.
- src/plans.jsx has renderPlan() and catalogCard() JSX render functions. src/projects-design.jsx has a cards() render function. github-design.jsx, practice-hub.jsx and revision.jsx also keep JSX-producing row/card functions.
- src/code-editor.jsx mounts CodeMirror into a raw div. src/learning.jsx loads it lazily for SolutionPanel. The user approved retaining this editor.
- src/engineering-paths.jsx defines EngineeringPaths but has no production import found in the current src/ graph. The active roadmaps route uses roadmap-design.jsx.
- src/ai-credits.jsx defines a default AICredits component but has no current src/ caller found. Active credit UI also exists directly in settings-design.jsx and contextual-ai.jsx.
- src/ui.jsx currently exports AppContext, useApp, cls, brandTagline, api, useRemote, useSubmit, downloadJSON, readJSON and dateText. It currently defines no JSX-producing component.
- src/theme.js defines workspaceThemes and theme construction. src/main.jsx supplies ThemeProvider and StyledEngineProvider.

## Forms and overlays

Line numbers identify current direct form and overlay declarations. The template files can contribute additional controls and forms at runtime.

| Source | Form declarations | Overlay declarations |
| --- | --- | --- |
| `src/article-reader.jsx` | 43 | Dialog@43 |
| `src/community.jsx` | 23, 30, 69, 105 | — |
| `src/contextual-ai.jsx` | 92 | — |
| `src/engineering-paths.jsx` | 41 | — |
| `src/feed.jsx` | 113, 291 | Dialog@108, Dialog@135, Dialog@329 |
| `src/github-design.jsx` | 20, 23 | MuiDialog@23 |
| `src/intelligence.jsx` | 54 | — |
| `src/interview-prep.jsx` | 28, 86 | — |
| `src/learning.jsx` | 71, 130, 187, 283 | — |
| `src/library-add.jsx` | 24 | — |
| `src/library-design.jsx` | 132 | MuiDialog@132 |
| `src/main.jsx` | — | Popover@328, Popover@338, Dialog@364, Dialog@384, Dialog@390 |
| `src/mentor-design.jsx` | 157 | MuiDialog@165, MuiDialog@175 |
| `src/planning.jsx` | 53, 81 | — |
| `src/plans.jsx` | 186, 356, 427, 467 | Popover@332 |
| `src/practice-hub.jsx` | 28, 115, 123 | — |
| `src/projects-design.jsx` | 94, 147, 151 | MuiDialog@13 |
| `src/revision.jsx` | 94, 99, 124, 240 | — |
| `src/roadmap-design.jsx` | — | MuiDialog@137 |
| `src/save-repository.jsx` | 27 | MuiDialog@24 |
| `src/settings-design.jsx` | 29, 46, 69, 90, 97 | MuiDialog@95, MuiDialog@137 |
| `src/settings.jsx` | 45, 86 | — |
| `src/vault-design.jsx` | 34 | MuiDialog@28 |

Forms span auth/profile, connector/preferences, plans and day editing, practice imports and solution versions, interview setup, revision/card editing, library capture, project detail, Vault, repository collections and community actions. Validation combines native constraints passed to MUI input slots, local state and shared schemas. Submit state and error handling use useSubmit() and app actions.

The shell owns search, directory and confirmation dialogs, notification/account popovers and Snackbar feedback. Feature files own repository, practice, library-progress, path-enrollment, project-template, mentor-session and account-deletion dialogs. ContextualAI also has a positioned selection toolbar and reading companion panel. Reviewing focus, dismissal, nested overlays and keyboard behavior belongs to later verification.

## Style inventory and ownership

| Module | Direct CSS imports |
| --- | --- |
| `src/article-reader.jsx` | `./article-reader.css` |
| `src/contextual-ai.jsx` | `./contextual-ai.css` |
| `src/daily-revision.jsx` | `./daily-revision.css` |
| `src/engineering-paths.jsx` | `./engineering-paths.css` |
| `src/feed.jsx` | `./tech-feed.css` |
| `src/github-design.jsx` | `./github-design.css` |
| `src/intelligence.jsx` | `./intelligence.css` |
| `src/interview-prep.jsx` | `./interview-prep.css` |
| `src/library-add.jsx` | `./library-add.css` |
| `src/library-design.jsx` | `./library-utilities.css`, `./library-design.css` |
| `src/main.jsx` | `./style.css`, `./mobile.css`, `./design-fonts.css` |
| `src/mentor-design.jsx` | `./mentor-design.css` |
| `src/planning.jsx` | `./planning.css`, `./practice.css` |
| `src/plans.jsx` | `./plans.css`, `./home.css` |
| `src/practice-hub.jsx` | `./plans.css`, `./practice.css` |
| `src/projects-design.jsx` | `./projects-design.css` |
| `src/reading-reels.jsx` | `./reading-reels.css` |
| `src/roadmap-design.jsx` | `./roadmap-utilities.css`, `./roadmap-design.css` |
| `src/settings-design.jsx` | `./settings-design.css` |
| `src/vault-design.jsx` | `./vault-design.css` |

Complete CSS file set indexed

`src/article-reader.css`, `src/contextual-ai.css`, `src/daily-revision.css`, `src/design-fonts.css`, `src/engineering-paths.css`, `src/github-design.css`, `src/home.css`, `src/intelligence.css`, `src/interview-prep.css`, `src/library-add.css`, `src/library-design.css`, `src/library-utilities.css`, `src/mentor-design.css`, `src/mobile.css`, `src/planning.css`, `src/plans.css`, `src/practice.css`, `src/projects-design.css`, `src/reading-reels.css`, `src/roadmap-design.css`, `src/roadmap-utilities.css`, `src/settings-design.css`, `src/style.css`, `src/tech-feed.css`, `src/vault-design.css`.

Theme overrides and sx props coexist with global resets, CSS variables, media queries, feature classes and template utility classes. Styling therefore requires an app-wide audit as well as a component import check. design-fonts.css loads bundled fonts, including Material Symbols. The roadmap and library utility CSS is used by the template renderers. CodeMirror selectors and syntax classes live in style.css.

## Dependencies and state to preserve

The root package declares @mui/material ^9.6.0, @emotion/react ^11.14.0, @emotion/styled ^11.14.1, React/React DOM ^19.0.0, react-router-dom ^7.0.0, react-markdown ^10.1.0 and Vite ^8.4.0. CodeMirror and its language/state packages remain installed. package.json declares Node 22.x. No MUI X dependency appears in the root manifest. Supported API and version compatibility checking belongs to Batch 2.

src/main.jsx owns session initialization, workspace state, theme, notifications, queued mutations and reel reactions. Guest workspace data uses devgrowth-guest-v1, appearance uses devgrowth-theme, and reel reactions use session storage. Shared state actions and validation flow through shared/model.js. Feature modules call api()/useRemote() for integrations and load shared feature logic. Preserving those contracts requires checking both guest and account workflows.

## Verification inventory

| Area | Existing test files |
| --- | --- |
| Whole web and controls | tests/browser.smoke.js, tests/material-ui.browser.js, scripts/ui.js |
| Plans and availability | tests/planning.test.js, tests/planning.browser.js |
| Practice and interview | tests/practice-experience.test.js, tests/practice.browser.js, tests/interview-prep.test.js, tests/interview-prep.browser.js |
| Revision and flashcard identity | tests/revision.test.js, tests/daily-revision.test.js, tests/flashcard-identity.test.js |
| Library | tests/learning-library.test.js, tests/library-add.test.js, tests/library-design.browser.js, tests/library-progress.browser.js, tests/library-add.browser.js |
| Roadmaps | tests/engineering-paths.test.js, tests/engineering-paths.browser.js, tests/path-placement.browser.js |
| Feed and reading | tests/feed.test.js, tests/feed-ui.test.js, tests/article-reader.test.js, tests/article-reader.browser.js, tests/reading-reels.browser.js |
| AI and Mentor | tests/article-ai.test.js, tests/ai-credits.test.js, tests/mentor.test.js, tests/mentor-experience.test.js, tests/intelligence.test.js, tests/contextual-ai.browser.js, tests/credits.browser.js, tests/intelligence.browser.js |
| Projects, GitHub and settings | tests/projects.test.js, tests/github-collections.test.js, tests/github-design.browser.js, tests/settings.test.js, tests/notifications.browser.js |
| Product and persistence | tests/product.test.js, tests/mongo.integration.js |

package.json exposes build, test, browser smoke, focused browser commands and the compact ui CLI. It contains no lint script. Several browser commands build or exercise the separate mobile app too. .github/workflows/verify.yml runs npm ci, build, unit tests, Mongo integration and browser smoke with the API. The compact CLI uses guest session/config fixtures unless DEVGROWTH_TEST_ORIGIN points at a running service.

This Batch 1 checkpoint runs source scans only. Earlier test logs belong to earlier migration work and provide no new runtime verification for this inventory.

## Findings carried to Batch 2

- Existing MUI imports establish that migration work is already present. They do not establish full compliance.
- App-defined components, JSX render functions, markdown callbacks and recursive template renderers remain. The definitions and call sites above are candidates for the strict component policy review.
- Dynamic templates, query-driven views and signed-in conditional branches increase the surface beyond the 19 workspace routes.
- EngineeringPaths and AICredits have no production src/ import found. Confirm their intended use before removal.
- CodeMirror is the approved exception. Native option elements, SVG path data, document entry markup and download helper DOM creation also need their purpose recorded during compliance review.
- Full official MUI equivalence/API validation, implementation edits, accessibility checks, builds and runtime tests are subsequent batches.

