# Material UI migration batches

The agreed nine-batch scope is recorded here so each checkpoint has a stable boundary. Each implementation batch includes focused checks and a report of files, mappings and gaps.

| Batch | Scope | Checkpoint |
| --- | --- | --- |
| 1 | Inventory and trace routes, definitions/callers, forms, overlays, styles, dependencies and tests. | [Inventory complete](UI-INVENTORY-BATCH-1.md). |
| 2 | Map actual MUI equivalents, supported APIs, React/Vite compatibility and package/licensing gaps. | [Validation complete](MUI-VALIDATION-BATCH-2.md). Also added the requested roadmap graph/list comparison. |
| 3 | Theme, shared UI and base app shell: navigation, search, account/notifications, shared dialogs, loading and feedback. Remove shared wrappers and obsolete shell styles. | [Base shell complete, with verification and remaining scope](UI-SHELL-BATCH-3.md). |
| 4 | Today, Plans, availability/sessions, analytics, coding/practice, interview preparation, revision/flashcards. Preserve scheduling, validation and saved progress. | Pending. Use free MUI Table daily counts for analytics. CodeMirror remains approved. |
| 5 | Library, roadmaps, projects and Vault; replace template UI rendering and verify resource/note editing, enrollment, milestones, import/export and sync. | Pending. Retain both authorized roadmap designs for comparison. |
| 6 | Feed, Reels, article reading, contextual AI, Mentor, Orbit Intelligence and GitHub Explore. | Pending. |
| 7 | Authentication, profiles, settings, billing previews, connectors, community and public views. | Pending. |
| 8 | App-wide compliance/accessibility audit across routes, conditional states, responsive widths, focus, keyboard interaction, wrappers and remaining styling. | Pending. |
| 9 | Final build, available lint, unit tests, focused browser suites and broad smoke; final changed-file/mapping/results/blocker report. | Pending. |

When a gap appears in any batch, record the exact feature/files and ask before choosing an exception or another package. Identify MUI X package and free/paid status first. Preserve previously approved decisions. A passing batch does not imply the entire web app is fully migrated.
