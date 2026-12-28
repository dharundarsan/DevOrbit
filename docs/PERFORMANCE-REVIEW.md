# Web performance review and loading fixes

Reviewed the deployed guest page at `https://dev-orbit-three.vercel.app/app/today`, the production bundle and the source import graph. The deployed JavaScript hashes matched the local pre-change build. The previous migration checks established functional behavior, but did not measure these startup costs.

## Observed causes

1. **Large font transfer.** A fresh Today visit downloaded the complete Material Symbols font: 976,620 bytes decoded and about 449 KB transferred. It contains 4,326 icon ligatures, while the web app/shared sources reference 407. Text fonts also used TTF rather than WOFF2. Fonts accounted for most of the startup transfer in the controlled baseline.
2. **Large startup JavaScript and eager UI imports.** The entry chunk was about 1,032 KB decoded / 295 KB gzip. `main.jsx` imported a clock hook from `planning.jsx`, pulling planning/interview UI into the shell. Eight unrelated screens were loaded through the `learning.jsx` re-export module. Visiting one screen therefore created an unnecessarily broad loading boundary.
3. **A startup request waterfall.** React did not encounter the lazy Today route until session discovery finished. The plan-screen download started after that API response, adding a sequential network round trip. Live guest config/session responses in the measured visit took roughly 275–391 ms; they succeeded rather than repeatedly failing.
4. **Variable initial network delivery.** One first live visit took about 12 seconds, including 2.9 seconds before the document response and an 8.2-second entry-script request. A second visit under explicit phone throttling showed Today in about 4.1 seconds. These two observations do not establish a stable production percentile or a specific hosting fault.

Production MUI barrel imports are tree-shaken; changing their spelling alone would not explain or fix the measured production issue. The source/bundle evidence points to font delivery, loading boundaries and request ordering. MUI's [bundle guidance](https://mui.com/material-ui/guides/minimizing-bundle-size/) distinguishes development barrel-import overhead from production tree-shaking; Vite documents [async chunk loading](https://vite.dev/guide/features.html#async-chunk-loading-optimization).

## Changes made locally

| Files | Change |
| --- | --- |
| `src/main.jsx` | Loads practice, GitHub, Library, Mentor, projects, revision, roadmaps and Vault from their actual route modules. Starts fetching the known Today/Plans/analytics/public-plan landing module while session discovery is in flight. Keeps the existing authentication gate and business requests. |
| `src/planning-clock.js`, `src/planning.jsx`, `src/daily-revision.jsx` | Extracted the existing clock hook into a React-only module. The shell no longer imports the planning screens just to obtain a clock. Preserved its 15-second/focus update behavior. |
| `src/learning.jsx` | Removed the unrelated route re-exports that grouped eight screens together. Its practice/solution business components remain. |
| `src/main.jsx`, `src/plans.css`, `src/practice.css`, `src/style.css` | Made shared mobile-header and responsive-label layout independent of the Plans stylesheet. Isolated route loading exposed this pre-existing cross-screen CSS dependency; shared behavior now lives with the shell/common styles, and practice-specific behavior stays in Practice. |
| `src/design-fonts.css`, `src/mentor-design.css`, `src/projects-design.css`, `src/settings-design.css`, `src/vault-design.css` | Web font faces reference WOFF2 versions. Icon aliases share the same compact web font URL. |
| `shared/assets/fonts/web/` | Added full-content WOFF2 text fonts and a web-only Material Symbols subset of about 30 KB. Original TTF files and licenses remain for the separate native app/reference. |
| `scripts/build-web-fonts.py` | Reproducible maintenance tool for font conversion/subsetting. Keeps copyright/name metadata and every known icon name referenced in app/shared source. Python FontTools/Brotli are maintenance-only requirements; production builds do not require Python. |
| `shared/assets/fonts/web/icons.json`, `tests/web-assets.test.js` | Icon coverage manifest and regression checks. New known icon references fail the test until the subset is regenerated. The manifest is test/maintenance data, not imported into the runtime bundle. Also guards the corrected shell/clock loading boundary. |
| `tests/workspace-material.browser.js` | Groups the export click and download promise so a failed click reports its real cause rather than an unhandled download cancellation. This exposed the shared-header styling dependency during verification. |

No UI library was replaced, no custom UI wrapper was introduced, and no feature/API/persistence behavior was intentionally changed. No Vercel deployment was performed.

## Controlled comparison

Compared pre-change and final local **production builds**, each with gzip delivery, fresh browser contexts, 4× CPU throttling, 150 ms simulated network latency and 200,000 bytes/s download throughput. Used identical guest API fixtures to isolate frontend changes from server variability. Three samples per build; time-to-content means the Today heading becomes visible, not a production Web Vitals percentile.

| Measurement | Before | Final | Interpretation |
| --- | ---: | ---: | --- |
| Startup transfer | 894,528 bytes | 461,451 bytes | **48% less transfer** |
| Font transfer | 553,711 bytes | 114,672 bytes | **79% less font transfer** |
| Time to Today, median | 3,602 ms | 3,130 ms | **13% faster** under these conditions |
| First Library navigation, median | 932 ms | 947 ms | No material improvement; do not claim navigation is fixed |
| Startup JavaScript transfer | 322,573 bytes | 328,432 bytes | Slightly higher total across shared chunks, despite a smaller entry chunk |

The font reduction is substantial, but fonts were not the only critical path. The extra improvement in visible Today content came from fetching the landing route in parallel with session discovery. CPU long tasks remain, and the entry chunk is still roughly 971 KB decoded / 281 KB gzip; the build's existing chunk-size warning remains valid.

Local evidence: `tmp/performance/live-before.json`, `bundle-before.json`, `local-before.json`, `local-final.json`, `icon-comparison.json` and build/test logs. Live measurements were read-only guest visits. Controlled before/after results are local and should not be represented as measurements of a redeployed production site.

## Verification and remaining limits

- Production build passed.
- Unit suite: 113 tests passed, including icon coverage and loading-boundary regressions.
- No lint script is configured in this project's `package.json`; `git diff --check` passed.
- Browser font comparison: all 407 included icon ligatures have matching rendered advance widths between the original font and web subset.
- All 21 web browser suites passed across the initial run and the corrected continuation, covering broad smoke, route navigation, forms, saved state, planning, notifications and editor integration. The responsive/accessibility audit passed all 144 route/width visits with no findings. The initial run exposed the shared-header CSS dependency described above; Workspace passed after that fix. Results are recorded in `tmp/performance/browser.log`, `tmp/performance/browser-remaining.log` and `tmp/web-verification/`.

Further performance work should target the large shared business/model/catalog payload that still loads on Today, with an explicit bundle/performance budget. Signed-in workspace size, production provider latency and a user's existing saved-data volume were not reproduced. The isolated guest results do not establish the cause of every signed-in interaction delay. Re-measure the deployed build after these changes are published before attributing the remaining delay to infrastructure or MUI rendering.

For later icon additions: install FontTools and Brotli in a maintenance Python environment, run `python scripts/build-web-fonts.py`, then run `npm test`. The original font assets stay available; no runtime generator or network font service is used.

## Follow-up on navigation and motion

The web build now stores repeated practice problem slugs once and reconstructs the original rows at startup. A round-trip test compares every row with the source JSON. The entry script fell from about 971 KB to 908 KB, or 281 KB to 267 KB gzip. The catalog still loads at startup and Vite still flags the entry size.

Under the same throttling and three-sample guest test, median Today visibility was 3.05 seconds. The first immediate click into Library measured 930 ms versus 947 ms before, a small difference. Starting the download on pointer entry gave a median 262 ms from click to heading when the pointer had already hovered for 250 ms. That timing excludes the hover period. Keyboard focus and touch also initiate loading. The app skips speculative loads when the browser reports data saver mode.

The theme uses 60–120 ms transitions and disables touch ripples. The production account menu used a 100 ms fade with normal motion and zero duration with reduced motion. Visual review covered Today, Plans, Practice, Library and Vault at 390, 768 and 1280 pixels. Changes removed duplicate tablet actions, legacy borders on MUI search fields and uneven phone filter wrapping.
