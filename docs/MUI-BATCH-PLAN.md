# Material UI migration batches

The agreed nine-batch scope is recorded here so each checkpoint has a stable boundary. Each implementation batch includes focused checks and a report of files, mappings and gaps.

| Batch | Scope | Checkpoint |
| --- | --- | --- |
| 1 | Inventory and trace routes, definitions/callers, forms, overlays, styles, dependencies and tests. | [Inventory complete](UI-INVENTORY-BATCH-1.md). |
| 2 | Map actual MUI equivalents, supported APIs, React/Vite compatibility and package/licensing gaps. | [Validation complete](MUI-VALIDATION-BATCH-2.md). Also added the requested roadmap graph/list comparison. |
| 3 | Theme, shared UI and base app shell: navigation, search, account/notifications, shared dialogs, loading and feedback. Remove shared wrappers and obsolete shell styles. | [Base shell complete, with verification and remaining scope](UI-SHELL-BATCH-3.md). |
| 4 | Today, Plans, availability/sessions, analytics, coding/practice, interview preparation, revision/flashcards. Preserve scheduling, validation and saved progress. | [Learning/practice checkpoint complete](LEARNING-MUI-BATCH-4.md). Free daily-count Table implemented; CodeMirror retained and verified. |
| 5 | Library, roadmaps, projects and Vault; replace template UI rendering and verify resource/note editing, enrollment, milestones, import/export and sync. | [Workspace checkpoint complete](WORKSPACE-MUI-BATCH-5.md). Both authorized roadmap designs remain available for comparison. |
| 6 | Feed, Reels, article reading, contextual AI, Mentor, Orbit Intelligence and GitHub Explore. | [Reading/AI checkpoint complete](READING-AI-MUI-BATCH-6.md). Includes direct MUI rich-text rendering and focused desktop/phone verification. |
| 7 | Authentication, profiles, settings, billing previews, connectors, community and public views. | [Accounts/community checkpoint complete](ACCOUNTS-COMMUNITY-MUI-BATCH-7.md). Includes signed-in desktop/phone fixtures, dialog/radio keyboard checks and billing/account layout safeguards. |
| 8 | App-wide compliance/accessibility audit across routes, conditional states, responsive widths, focus, keyboard interaction, wrappers and remaining styling. | [Audit checkpoint complete](APP-UI-AUDIT-BATCH-8.md). Includes source/style tracing, corrective changes and a 144-visit route/width audit. Final broad verification remains batch 9. |
| 9 | Final build, available lint, unit tests, focused browser suites and broad smoke; final changed-file/mapping/results/blocker report. | [Final verification complete](MUI-FINAL-BATCH-9.md). Build, 111 unit tests, MongoDB integration, 21 browser suites and the 144-visit audit passed. Includes repeatable web verification and explicit limits/exceptions. |

When a gap appears in any batch, record the exact feature/files and ask before choosing an exception or another package. Identify MUI X package and free/paid status first. Preserve previously approved decisions. A passing batch does not imply the entire web app is fully migrated.
