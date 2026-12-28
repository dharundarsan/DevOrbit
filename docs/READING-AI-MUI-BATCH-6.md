# Batch 6 — Reading, AI and GitHub

This checkpoint covers batch 6 of the [migration plan](MUI-BATCH-PLAN.md). See [batch 5](WORKSPACE-MUI-BATCH-5.md) for shared build, unit and route verification and the approved exceptions.

## Changed files and component mapping

| Files | Previous UI → actual MUI components |
| --- | --- |
| `src/feed.jsx` | UI-only `HeapEvents`, `FeedTools` and action-label rendering helpers → direct MUI composition in the owning maps/screens. Uses `Card`, `Typography`, `Button`, `Link`, `Chip`, `ToggleButtonGroup`, `TextField`, `Accordion`, `Dialog`, `DialogTitle` and `DialogContent`. Dialog names no longer include their close controls. Reading timers, reaction batching, visibility tracking, filters and queue state remain in their business controllers. |
| `src/article-reader.jsx`, `src/reading-reels.jsx` | Custom `Prose` and recursive inline JSX renderer → direct `Typography`, `Link`, `List`/`ListItem`, code figures and MUI actions. The article source badge uses `Chip`. Practice fields use labeled `TextField`. Preserves internal back/scroll restoration, bookmarks, read state, practice submission, source links, deep links, Reels queue and text controls. |
| `shared/article-reader.js` | Added UI-free `articleTextRuns()` to flatten nested inline text/marks/link metadata for direct MUI composition. Existing parsing and safe URLs remain in use. |
| `src/markdown.js` | Maps Markdown elements directly to actual MUI exports: `Typography`, `Box`, `Link`, `List`, `ListItem`, `Divider` and the `Table` family. A content-only HAST transformation supplies semantic roots, heading levels, list markers, code metadata and external link attributes. Defines no custom UI component or render callback. |
| `src/contextual-ai.jsx` | Custom Markdown rendering callbacks → the actual MUI component map. Forms/actions use direct MUI controls. Preserves free/Pro gating, selected context, follow-ups, Stop, highlight/note saving and revision handoff. |
| `src/mentor-design.jsx` | Custom `CodeBlock` and Markdown callbacks → the MUI content map. Composer → `TextField`; consent/context → `Checkbox`/`FormControlLabel` and `ToggleButton`; actions → MUI `Button`/`IconButton`; history/deletion → `Dialog`, `DialogTitle`, `DialogActions`, `List` and `ListItemButton`. Preserves headings, emphasis, code blocks, comparison content, session persistence, retries, cancellation, consent and filtered HTML/images. |
| `src/intelligence.jsx` | Request field → `TextField`; confidence control → `Slider`; local/live settings → `Checkbox`/`FormControlLabel`; views/tasks → `ToggleButtonGroup`; results → `Chip`, `LinearProgress` and supported Router actions. Probability meters now declare their bounds. Existing allowed-choice logic, thresholds, local fallback and provider consent remain intact. |
| `src/github-design.jsx`, `src/save-repository.jsx` | `card()` factory → direct card maps; search/form fields → `TextField`; actions/filters → MUI buttons/toggles/chips; save flow → existing MUI dialog/form. Preserves saved repositories, collections, notes, Discover filtering and narrow layouts. |
| `src/ai-credits.jsx` | Deleted the unused duplicate credits UI after tracing imports. Active settings/contextual-AI credits behavior remains and was tested. |
| `src/tech-feed.css`, `src/article-reader.css`, `src/reading-reels.css`, `src/mentor-design.css`, `src/github-design.css` | Removed obsolete control skins and switched feature colors to theme variables. Across batches 5–6, removed 186 obsolete control-selector branches plus remaining reader button/input overrides. Retained content and responsive layout rules. Reader background now follows the selected theme. |
| `tests/contextual-ai.browser.js`, `tests/github-design.browser.js` | Added `WEB_ONLY=1` to existing combined native/web suites. |
| `tests/article-reader.browser.js` | Updated the light-theme assertion to expect the theme background instead of the previous fixed dark surface. |
| `tests/content-material.test.js` | Added tests for nested article formatting and Markdown semantic headings, safe external link attributes and code metadata. |
| `tests/workspace-material.browser.js` | Added Intelligence local routing, keyboard Slider adjustment and outage fallback at desktop/phone widths. Added consent-gated Mentor reply rendering with headings, bold list content, inline code, code blocks, Divider and HTML/image filtering. |
| `docs/READING-AI-MUI-BATCH-6.md`, `docs/MUI-BATCH-PLAN.md` | This checkpoint and batch status. |

Remaining functions such as `ArticleActions`, `Sprint`, `ReaderPractice`, `Reply` and `MentorExperience` retain per-item requests, timers, input state, cancellation or save lifecycle. They compose actual MUI components directly. React Markdown remains a content parser, rather than another UI component library.

## Supported APIs and verification

Checked official [Typography](https://mui.com/material-ui/react-typography/), [Dialog](https://mui.com/material-ui/react-dialog/), [TextField](https://mui.com/material-ui/react-text-field/) and [routing](https://mui.com/material-ui/integrations/routing/) documentation. Semantic roots use `component`; layout/typographic styling uses `sx`; native attributes use the documented slots. No new dependency or paid MUI X package was needed.

| Check | Result |
| --- | --- |
| Build, unit tests and shared MUI browser suite | Passed; see [batch 5 verification](WORKSPACE-MUI-BATCH-5.md#verification). 111 unit tests, 0 failures. |
| `WEB_ONLY=1 node tests/github-design.browser.js` | Passed Discover, saved notes, collections and narrow layout. |
| `WEB_ONLY=1 node tests/contextual-ai.browser.js` | Passed free lock/highlight saving, Pro Q&A/follow-ups, Vault/revision, context isolation and Stop on desktop/phone. |
| `node tests/credits.browser.js` | Passed balance, deduction, exhausted controls, reload and absence of gateway actions. |
| `node tests/article-reader.browser.js` | Passed feed restoration, bookmarks, read state, practice, source/deep links, safe content and responsive widths. It also verifies the light theme background. |
| `WEB_ONLY=1 node tests/reading-reels.browser.js` | Passed rendering, code blocks, text controls, queue advancement and responsive bounds. |
| `node tests/workspace-material.browser.js` | Passed Intelligence keyboard/local-fallback checks and consent-gated Mentor content rendering, without collected runtime/MUI errors or document overflow. Also verifies batch 5 workflows. |
| Static/visual review | Removed UI-only factory/helper callers; checked module imports/identifiers; reviewed phone Mentor and Vault screenshots. Generated tracked reference screenshots were restored after review. |

The reader suite still emits connection-refused messages for unstubbed config/article-access requests when no API server is running; its explicit workflow assertions pass. AI, credits and GitHub checks use deterministic fixtures rather than paid/live services. There is no root lint script. The existing large-chunk build warning remains. Broad smoke and the final cross-project audit belong to batches 8–9; these checkpoints do not establish full-app compliance.

No new MUI gap requires a decision. The authorized roadmap graph and CodeMirror exceptions remain as previously agreed. Authentication/settings/community work in batch 7 is still pending.
