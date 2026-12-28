# Web Material UI migration

This document retains the original inventory for historical comparison. The completed migration and current verification results are consolidated in [the batch 9 report](MUI-FINAL-BATCH-9.md); the [batch plan](MUI-BATCH-PLAN.md) links each implementation checkpoint.

## Scope and compatibility

The Vite entry points are `index.html`, `vite.config.js` and `src/main.jsx`. The workspace routes come from `groups` in `src/main.jsx`. The same file defines the auth, published plan and developer profile routes. The layout includes desktop navigation, mobile navigation, the workspace directory, the account and notifications popovers, workspace search and feedback messages.

The root app uses React and React DOM 19.3.1, Vite 8.4.0 and Node 22. Material UI 9.6.0 declares React and React DOM 19 support. Material UI documents Vite as a supported integration example. The root package uses Material UI with its default Emotion engine and does not use an MUI X package. The Expo app has its own package and entry point under `mobile app/`. Historical designs and QA artifacts live under `artifacts/`, `design/`, `output/` and `tmp/`. The web app consumes the actual library and roadmap template data from `shared/`.

- [Material UI installation and peer dependencies](https://mui.com/material-ui/getting-started/installation/)
- [Official Vite integration example](https://mui.com/material-ui/getting-started/example-projects/)
- [Material UI component catalog](https://mui.com/material-ui/all-components/)
- [MUI X component catalog and licensing](https://mui.com/x/introduction/licensing/)

## Shared component inventory

| Original definition | Replacement at the call sites |
| --- | --- |
| `src/ui.jsx` · `Brand`, `ThemeToggle` | `Link` with React Router and `Typography` for the brand. `IconButton` and `Icon` for the theme control. |
| `src/ui.jsx` · `Button`, `External` | `Button` with router or href integration. |
| `src/ui.jsx` · `Page`, `SectionTitle`, `Panel`, `Metric`, `Empty`, `SignInPrompt` | Direct `Box`, `Typography`, `Paper`, `Icon` and `Button` composition. |
| `src/ui.jsx` · `Badge`, `Progress`, `Tabs` | `Chip`, determinate `LinearProgress` and exclusive `ToggleButtonGroup` with `ToggleButton`. Filter buttons preserve the pressed-button interaction. |
| `src/ui.jsx` · `ErrorBox`, `Remote`, `Field` | `Alert` with a retry action, `Skeleton`, and `FormControl` with labeled inputs. The network and submit hooks stay in `ui.jsx`. |
| `src/plans.jsx` · `PlanPage` | Inlined `Box` and `Typography` page header. |
| `src/projects-design.jsx` · `Icon`, `Action`, `Field`, `Chip`, `Card`, `Progress` | `Icon`, `Button`, `FormControl`, `Chip`, `Paper` and determinate `LinearProgress`. |
| `src/settings-design.jsx` · `SettingIcon`, `Action`, `Input`, `Card`, `SettingsDialog` | `Icon`, `Button`, `FormControl` with `InputBase`, `Paper`, and `Dialog` with `DialogTitle`. |
| `src/mentor-design.jsx` · `Icon`, `Button` | Direct `Icon` and `Button`. Teaching modes use `Tabs` and `Tab`. |
| `src/vault-design.jsx` · `Icon`, `Button`, `Dialog` | Direct `Icon`, `Button`, `Dialog` and `DialogTitle`. |
| `src/feed.jsx` · `ReelSheet` | Direct `Dialog`, `DialogTitle`, `DialogContent` and `IconButton`. |
| Web Lucide components and existing icon font spans | Material UI `Icon` with the repository’s bundled Material Symbols font. Roadmap SVG artwork uses `SvgIcon`. |

The route inventory below records original names so callers can be compared with the pre-migration tree. In particular:

- `src/plans.jsx` now renders the tasks directly with `List`, `ListItem` and `ToggleButton`. Plan summaries use `Card`, `Chip` and `LinearProgress`. The plan page owns task actions, scheduling and enrollment state.
- `src/projects-design.jsx` maps the filtered project data directly to `Card` and milestone progress to `LinearProgress`.
- `src/mentor-design.jsx` uses `List`, `ListItem`, `ListItemButton`, `IconButton`, `Paper` and `Dialog` for session management.
- `src/feed.jsx` now maps ranked articles to `Card`, `Chip`, `Typography` and router-aware `Link` elements. The same route reads the Reels path and passes its query state to `src/reading-reels.jsx`. The former story preview, topic and inactive Reel layouts have been removed.
- `src/library-design.jsx` and `src/roadmap-design.jsx` now compose MUI directly; their recursive web template renderers were removed in batch 5. Shared roadmap templates remain for the separate native app. The user-approved original graph is data-driven alongside a core MUI list with a comparison toggle.

## Route inventory before migration

| Route or feature | Definitions traced | Material UI components used for the feature |
| --- | --- | --- |
| Workspace shell and navigation | `src/main.jsx` | `ListItemButton`, `BottomNavigation`, `BottomNavigationAction`, `Avatar`, `Badge`, `Popover`, `Dialog`, `Snackbar`, `Skeleton` |
| Today, plans, public plans and analytics | `src/plans.jsx` · `PlanTags`, `TaskRow`, `Today`, `PlanCard`, `UpNext`, `Builder`, `PlanSchedule`, `PlanDetail`, `Plans`, `PublicPlan`, `Analytics` | `Paper`, `Chip`, `Button`, `Checkbox`, `LinearProgress`, `Popover`, `Accordion`, `InputBase`, `NativeSelect` |
| Availability, sessions and reminders | `src/planning.jsx` · `RoutineFields`, `AvailabilityPanel`, `PlanningOverview`, `PlanDayEditor`, `SuggestionsPanel`, `PlanSession`, `PlanReminderCard` | `FormLabel`, `InputBase`, `NativeSelect`, `Checkbox`, `Button`, `ToggleButton`, `Accordion`, `Alert` |
| Coding, practice and interview prep | `src/learning.jsx` · `NeetCodeCollectionPicker`, `PracticeSync`, `SolutionPanel`, `ProblemDetail`, `CodingTracker`, `NeetCodeRoadmapView`. `src/practice-hub.jsx` · `Reflection`, `Drill`, `PracticeHub`. `src/interview-prep.jsx` · `InterviewSetup`, `RolePreparation`, `LearningFlow`, `MockInterview` | `Table` and its subcomponents, `NativeSelect`, `InputBase`, `Accordion`, `Chip`, `Paper`, `Button` |
| Daily Revision, smart review and flashcards | `src/daily-revision.jsx` · `Revision`, `RevisionPage`, `DailyOverview`, `Reading`. `src/revision.jsx` · `SmartRevision`, `DigestSettings`, `Ratings`, `RecallQuestion`, `ReviewSession`, `FlashcardRevision` | `ToggleButtonGroup`, `Button`, `InputBase`, `Accordion`, `Paper`, `Alert` |
| Roadmaps and path scheduling | `src/learning.jsx` · `Roadmaps`. `src/roadmap-design.jsx` · `RoadmapDesign` and the renderer for `shared/roadmap-templates.json`. `src/engineering-paths.jsx` · `EngineeringPaths` | `Paper`, `ToggleButton`, `Button`, `Dialog`, `Checkbox`, `NativeSelect`, `SvgIcon`, `Accordion` |
| Library and resource capture | `src/learning.jsx` · `Library`. `src/library-design.jsx` · `LibraryDesign` and the renderer for `shared/library-templates.json`. `src/library-add.jsx` · `AddLibraryResource` | `Paper`, `Button`, `Checkbox`, `NativeSelect`, `InputBase`, `Dialog`, `Alert` |
| Projects and Vault | `src/learning.jsx` · `Projects`, `Vault`. `src/projects-design.jsx` · `ProjectCard`, `TemplatePicker`, `ProjectBoard`, `ProjectForm`, `ProjectDetail`, `ProjectsDesign`. `src/vault-design.jsx` · `VaultDesign` | `Paper`, `Chip`, `LinearProgress`, `InputBase`, `NativeSelect`, `Dialog`, `IconButton`, `Accordion` |
| Feed, Reels, article reader and contextual AI | `src/feed.jsx` · `ArticleActions`, `StoryPreview`, `ArticleTopics`, `FeedArticle`, `Reel`, `HeapEvents`, `FeedTools`, `Sprint`, `Feed`, `Reels`. `src/reading-reels.jsx` · `ReadingReels`. `src/article-reader.jsx` · `Inline`, `Prose`, `ReaderPractice`, `ArticleReader`. `src/contextual-ai.jsx` · `ContextualAI` | `Button`, `IconButton`, `ToggleButtonGroup`, `Toolbar` patterns, `Dialog`, `Paper`, `InputBase`, `Typography` |
| GitHub and repository collections | `src/learning.jsx` · `GithubExplore`. `src/github-design.jsx` · `GithubDesign`. `src/save-repository.jsx` · `SaveRepository` | `Button`, `ToggleButton`, `Paper`, `Dialog`, `Checkbox`, `InputBase`, `NativeSelect` |
| Mentor, AI credits and Orbit Intelligence | `src/learning.jsx` · `Mentor`. `src/mentor-design.jsx` · `CodeBlock`, `Reply`, `History`, `MentorExperience`, `MentorDesign`. `src/ai-credits.jsx` · `CreditBalance`, `AICredits`. `src/intelligence.jsx` · `Intelligence` | `Tabs`, `Tab`, `Dialog`, `Paper`, `InputBase`, `LinearProgress`, `Slider` |
| Friends, battles and leaderboard | `src/community.jsx` · `RequiresProfile`, `Friends`, `ActiveBattle`, `Battles`, `Leaderboard` | `Dialog`, `Button`, `ToggleButtonGroup`, `Table` and its subcomponents, `Radio`, `Chip`, `Alert` |
| Auth, profiles, settings and billing | `src/settings.jsx` · `AccountScreen`, `GuestProgressTransfer`, `Settings`, `MyProfile`, `PublicProfile`. `src/settings-design.jsx` · `Connector`, `Preferences`, `Account`, `BillingCycle`, `Plans`, `Checkout`, `About`, `SettingsDesign` | `Tabs`, `Tab`, `TextField`, `InputAdornment`, `InputBase`, `NativeSelect`, `Checkbox`, `Dialog`, `Alert` |

The input migration uses Material UI’s native input slots for constraints, date and time entry, and file selection. The browser file picker is still used through the file input. Dialogs use controlled open state and the Material UI dialog paper slot for accessible names. `src/theme.js` uses the existing light and dark token values. Route styles continue to carry layout, responsive rules and feature-specific presentation.

- [InputBase API](https://mui.com/material-ui/api/input-base/)
- [Native Select](https://mui.com/material-ui/react-select/#native-select)
- [Dialog API](https://mui.com/material-ui/api/dialog/)
- [Tabs](https://mui.com/material-ui/react-tabs/)
- [Accordion](https://mui.com/material-ui/react-accordion/)
- [Icon API](https://mui.com/material-ui/api/icon/)

## Approved exceptions

`src/code-editor.jsx` and its caller in `src/learning.jsx` retain CodeMirror by request. Material UI and MUI X do not provide an editable code control with the current syntax highlighting, gutter and keyboard behavior. The MUI X chat code block is a display surface. No MUI X dependency or license was added for this migration.

`src/roadmap-design.jsx` retains the original SVG dependency graph using `shared/roadmap-graph.json`, by explicit request, alongside an MUI List design. The Graph/MUI list toggle shares the selected pattern between both presentations. The daily activity heatmap was replaced with the requested free core MUI Table.

- [Material UI component catalog](https://mui.com/material-ui/all-components/)
- [MUI X Chat code block](https://mui.com/x/react-chat/material/examples/code-block/)
