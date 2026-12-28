# Batch 7 — Accounts, settings, community and public views

This checkpoint covers batch 7 of the [migration plan](MUI-BATCH-PLAN.md). Earlier batch changes were already present in the working tree and remain intact. This report describes the batch 7 changes; it does not establish full-app compliance.

## Inspected routes, definitions and callers

`src/main.jsx` loads account and profile exports from `src/settings.jsx`, which re-exports the active Settings screen from `src/settings-design.jsx`. It loads community exports from `src/community.jsx` and the public-plan view from `src/plans.jsx`. The public routes use the existing MUI Container/Router structure.

| Routes | Definitions and relevant dependencies |
| --- | --- |
| `/login`, `/register`, `/forgot-password`, `/reset-password`, `/verify-email` | `settings.jsx` → `AccountScreen`; `ui.jsx` API/submission hooks; existing `/auth/*` requests and session refresh. |
| `/app/profile`, `/developers/:handle` | `settings.jsx` → `MyProfile`, `PublicProfile`; profile visibility, ranking consent, `/profile`, `/profiles/:handle` and published-plan links. |
| `/app/settings` and its tab/checkout query states | `settings-design.jsx` → `SettingsDesign`, `Connector`, `Preferences`, `Account`, `GuestProgressTransfer`, `Plans`, `Checkout`, `About`; `shared/settings.js`, `shared/model.js`, account/session/workspace requests and browser downloads. |
| `/app/friends` | `community.jsx` → `Friends`; developer search, relationship states/actions, confirmation dialog and profile/challenge navigation. |
| `/app/battles`, `/app/battles/:id` | `community.jsx` → `Battles`, `ActiveBattle`; invitation identity, polling, timer, answer state, submission, leave confirmation and result review. |
| `/app/leaderboard` | `community.jsx` → `Leaderboard`; period/scope queries, public rankings, opt-in profile navigation and guest gating. |
| `/plans/:id` | `plans.jsx` → `PublicPlan` → existing `PlanDetail`; publication loading, public schedule, adoption/navigation and signed-in reporting. |

Inspected the corresponding styles in `settings-design.css`, `style.css`, `mobile.css` and `plans.css`, the existing credits/shared MUI browser suites, relevant account/community smoke assertions and shared model/settings tests. No dependency or API contract change was required.

## Changed files and old-to-MUI mapping

| Files | Previous UI → actual MUI composition |
| --- | --- |
| `src/settings.jsx` | Label-wrapped `InputBase`/`NativeSelect` controls → nine labeled `TextField` controls, including supported native-select mode for visibility. Password visibility retains `TextField`, `InputAdornment` and `IconButton`. Terms and ranking consent → `FormControlLabel`/`Checkbox`. Notices → `Alert`. Public-profile publication rows → `List`, `ListItem` and Router-backed `ListItemButton`. Existing actions, cards and feedback use direct MUI components with `sx` and palette colors. |
| `src/settings.jsx` | Removed the public-profile JSX render callback; the remote data is referenced directly. Ranking consent now uses controlled checkbox state, synchronized with the saved profile, avoiding an uncontrolled-state warning after session refresh. Retains form names, native constraints, autocomplete, privacy options, error feedback and API submissions. |
| `src/settings-design.jsx` | Sixteen custom label/control compositions → labeled `TextField`, including timezone/experience selects and read-only/disabled billing fields. Native constraints use `slotProps.htmlInput`; read-only state uses `slotProps.input`. Connector status/current-plan badges → `Chip`; decorative icon tiles → `Avatar`; feature/release lists → `List`/`ListItem`; notices → `Alert`; feature links use actual `Paper` with Router integration. |
| `src/settings-design.jsx` | Legacy action skins → supported MUI `Button` variants/colors. Existing billing selection uses MUI toggles; section navigation uses `Tabs`/`Tab` with the MUI indicator. Account/about overlays use actual `Dialog`, `DialogTitle`, MUI fields/actions and explicit accessible title IDs, independent of close-button text. Connector sections now have accessible names. |
| `src/settings-design.jsx` | Moved common card/form/grid appearance into `sx` and theme tokens. Preserved route/tab state, billing cycle, credit-pack selection, preview-only payment behavior, account export/deletion safeguards, guest transfer, connector save/sync/disconnect, preferences and feedback copying. Phone account fields span their grid, and its save action spans a usable row. |
| `src/community.jsx` | Developer search and invitation fields → labeled `TextField`. Battle question fieldsets → `FormControl`/`FormLabel` with `RadioGroup`, `Radio` and `FormControlLabel`, preserving numeric answer state and submission payloads while supporting radio keyboard navigation. Battle scores/history → MUI lists; ranking table retains the core MUI Table family and gains an accessible name. Filters, cards, avatars, badges and actions use actual MUI exports. |
| `src/community.jsx` | Removed the developer, match, history and ranking JSX render callbacks. Data aliases and the visible-person calculation remain plain business/data logic. Preserved submitter action values, confirmation guards, invitation IDs, polling, deadlines, answer locking, result review, search and privacy gates. |
| `src/plans.jsx` | Removed the public-plan JSX render callback. Retained the existing MUI plan detail/report form and all publication behavior. The detail header now wraps its action group and gives the title usable width, fixing the squeezed phone public-plan heading. |
| `src/settings-design.css` | Removed 101 legacy control-selector branches plus the universal sizing override that compressed MUI outlined inputs. Retained feature layouts now use theme-provided color variables. Standard MUI components supply their own control geometry, focus and selected/disabled states. Phone settings content leaves clearance above bottom navigation. |
| `src/style.css`, `src/mobile.css`, `src/settings-design.css` | Removed 27 additional obsolete settings/connector/question/preview selector branches after tracing their former callers. Other features' styles remain for the app-wide audit. |
| `tests/accounts-material.browser.js` | New focused desktop/phone fixture suite covering the workflows below. Includes meaningful checks for native validation, checkbox state, radio keyboard selection, dialog focus/return, account field/action widths and billing control height. |
| `docs/ACCOUNTS-COMMUNITY-MUI-BATCH-7.md`, `docs/MUI-BATCH-PLAN.md` | This report and batch checkpoint. |

No UI-only wrapper or component factory was introduced. The remaining named feature functions own routing, hooks, form state, request lifecycle, polling, timers or workspace actions and compose MUI directly. Six inline JSX render callbacks were removed across the profile, community and public-plan views. Static checks found no unbound identifiers or remaining immediately invoked UI render callbacks in the three account/community modules.

## Supported APIs and compatibility

Checked official MUI 9.6.0 [TextField](https://mui.com/material-ui/react-text-field/), [RadioGroup](https://mui.com/material-ui/react-radio-button/), [Dialog](https://mui.com/material-ui/react-dialog/) and [Chip](https://mui.com/material-ui/react-chip/) documentation. The fields use documented input/select slots, radio groups have labels/names/values, and dialogs use explicit `aria-labelledby` references with MUI focus handling. The existing [batch 2 compatibility checks](MUI-VALIDATION-BATCH-2.md) still apply to installed React/React DOM 19.3.1, Vite 8.4.0, MUI 9.6.0 and Emotion 11.

All required controls in this batch use free core Material UI. No MUI X package, new dependency or new exception is needed. The earlier CodeMirror and roadmap graph exceptions remain unchanged.

## Verification

| Check | Result |
| --- | --- |
| `npm run build` | Passed. Existing Vite warning remains for chunks over 500 kB. |
| `npm test` | 111 passed, 0 failed. |
| `node tests/accounts-material.browser.js` | Passed at 1440px and 390px, with no collected runtime/MUI warnings. |
| Authentication | Required terms prevent registration submission; password reveal preserves the entered value; registration payload retains consent and reaches email verification. Login errors are visible. OAuth destination is preserved. Password recovery/reset requests and navigation succeed against fixtures. |
| Settings/connectors | Preferences survive reload. GitHub profile linking normalizes, survives reload and disconnects. LeetCode linking and public-progress sync use the existing workspace actions. Account profile refresh succeeds; export starts the expected JSON download. |
| Deletion/dialogs | Permanent deletion stays disabled until the exact confirmation text. A fixture rejection remains visible in the dialog. About/feedback dialogs have exact accessible names, contain keyboard focus, close with Escape and return focus to their trigger. No real account was deleted. |
| Billing preview | Monthly selection reaches the matching checkout preview. Card/UPI controls remain disabled as designed; activating the preview displays its existing notice. The fixture rejects any billing/payment/trial API request. Billing input height is asserted to prevent the former sizing override from returning. |
| Community/public views | Profile visibility/ranking consent persist through refresh; developer search, friend request, incoming acceptance and unblock succeed. Arrow-key radio selection submits the expected numeric answer, followed by results and explanations. Overall/weekly rankings render. Public profile → plan navigation and signed-in reporting succeed. |
| `npm run test:mui:browser` | Passed 19 workspace routes at desktop/phone widths, raw-control/overflow checks, shell menus/search, theme persistence, confirmations, keyboard navigation and existing reader/library/password checks. |
| `node tests/credits.browser.js` | Passed balance, deduction, exhausted controls, reload and absence of gateway actions. |
| Static and visual review | Traced route/import/caller boundaries and retained form/API behavior. Reviewed desktop checkout and phone account/checkout screenshots. Added width/height assertions for the layout issues found in review. |
| `git diff --check` | Passed; Git emits line-ending conversion notices. |
| Lint | No root lint script is available. |

Screenshots and local verification logs are under `tmp/batch7/`. Browser tests use deterministic API fixtures. They verify UI submissions, state changes, safeguards and navigation; they do not exercise real OAuth/email recovery, production deletion, live LeetCode services, payment processing or a multiplayer backend. The separate native app was not changed. Broad smoke, exhaustive conditional-state/accessibility review and final app-wide compliance remain in batches 8–9. No new blocker was identified for this batch.
