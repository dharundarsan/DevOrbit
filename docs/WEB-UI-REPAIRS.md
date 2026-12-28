# Web UI repairs

These are the repair batches following the original [Material UI migration](MUI-FINAL-BATCH-9.md). The original migration audit could pass even when a label covered its value or a button clipped its contents.

| Batch | Changes | Main files |
| --- | --- | --- |
| 1 | Matched theme typography to the 14 px root, constrained icon line height, kept native select labels above empty values and removed conflicting label styles. | `src/theme.js`, `src/github-design.css`, `src/tech-feed.css` and the screens using MUI TextField selects |
| 2 | Used compact navigation from 801 through 1050 px, independent desktop and tablet collapse settings, and a smaller tablet search control. | `src/main.jsx` |
| 3 | Added padding and wrapping to plan cards, moved Save availability into the form, and kept builder actions above mobile navigation. | `src/plans.jsx`, `src/plans.css`, `src/planning.jsx`, `src/interview-prep.css` |
| 4 | Adjusted the practice banner, mobile revision controls and solution editor sizing. | `src/practice-hub.jsx`, `src/practice.css`, `src/daily-revision.jsx`, `src/daily-revision.css`, `src/learning.jsx` |
| 5 | Aligned graph positions with the SVG view box and gave resource fields more space on phones and tablets. | `src/roadmap-design.jsx`, `src/library-add.jsx`, `src/library-add.css` |
| 6 | Reflowed project filters, milestone fields, Vault actions, Mentor tabs and starter prompts. | `src/projects-design.jsx`, `src/vault-design.jsx`, `src/mentor-design.jsx`, `src/mentor-design.css` |
| 7 | Wrapped GitHub filters, used MUI Button links for reading actions, and matched code samples, navigation and the reader toolbar to the active theme. | JSX and CSS in `src/github-design.*`, `src/article-reader.*`, `src/reading-reels.*`, plus `src/feed.jsx` and `src/tech-feed.css` |
| 8 | Used responsive analytics cards, stacked narrow Intelligence controls and consistent spacing in community empty states. | `src/plans.jsx`, `src/intelligence.jsx`, `src/community.jsx` |
| 9 | Added scroll controls to Settings tabs, adjusted profile and login spacing, and made billing choices and plan details readable on phones. | `src/settings.jsx`, `src/settings-design.jsx`, `src/settings-design.css` |
| 10 | Added regression checks for control clipping, floating labels, icon sizing, navigation, graph selection, small-screen actions and light-mode contrast. | `tests/ui-audit.browser.js`, `tests/material-ui.browser.js`, `tests/article-reader.browser.js` |

## Repeating the checks

Use `npm run build`, `npm test` and `npm run test:web:browser`. The last command includes the responsive audit. Run `npm run test:ui:audit` with `UI_AUDIT_THEME=light` to check the alternate theme. Set `UI_AUDIT_WIDTHS` to a comma-separated list of viewport widths to focus the audit. The audit writes results to `tmp/batch8/audit-results.json`.

The matrix uses guest fixtures. Focused browser suites exercise simulated account and integration workflows. Checkout uses a preview. These checks do not measure live provider performance or process real payments.

## Verification results

The production build, 114 unit tests and all 21 web browser suites passed. The responsive suite covered 36 routes and states at 1440, 820, 390 and 320 px. An additional light-mode run covered the same states at 1280 and 390 px. The project has no lint script. Vite still reports a large entry chunk of about 910 KB before compression.

Using the [previous performance review](PERFORMANCE-REVIEW.md) settings, the repaired local production build transferred 447,929 bytes at startup. Median time to Today was 3.051 seconds across three fresh guest visits, close to the earlier 3.047 seconds. Library took 479–918 ms after an immediate click, with a median of 497 ms. Three clicks preceded by a 250 ms hover took 261–264 ms after the click. The immediate-click results varied too much to establish a consistent speed increase.
