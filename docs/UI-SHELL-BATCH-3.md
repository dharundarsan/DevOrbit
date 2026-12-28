# Batch 3 — Theme, shared UI and app shell

This batch implements the base shell portion of the [migration plan](MUI-BATCH-PLAN.md), building on the [inventory](UI-INVENTORY-BATCH-1.md) and [MUI validation](MUI-VALIDATION-BATCH-2.md). Existing migration changes were already present in the working tree. The files below describe this batch's contribution.

## Files and component mapping

| File | Changes and old-to-MUI mapping |
| --- | --- |
| `src/main.jsx` | Desktop navigation groups/rows → direct `List`, `ListSubheader`, `ListItem`, `ListItemButton`, `ListItemText`. Accessible page names remain available when the rail is collapsed. The header uses `AppBar` and `Breadcrumbs`. |
| `src/main.jsx` | Account Popover and hand-styled action links → `Menu`, `MenuItem`, `ListItemIcon`, `Divider`. MUI now provides menu focus and Arrow/Home/End keyboard behavior. Theme switching remains available inside the menu on desktop and mobile. |
| `src/main.jsx` | Notifications → `Popover` with direct `Stack`, `List`, `ListItemButton`, `Skeleton`, `Alert` and `Button`. Kept dialog semantics because this panel contains status, retry/read controls and reminders. |
| `src/main.jsx` | Workspace search → `Dialog`, `DialogTitle`, `DialogContent`, labeled `TextField`, `InputAdornment`, `ListItemButton`. Preserved filtering, empty results, Ctrl/Cmd+K, navigation, Escape and focus restoration. |
| `src/main.jsx` | Mobile directory sheet and custom link grid → `Dialog` with direct title/content/list components. `BottomNavigation` and `BottomNavigationAction` retain route-specific destinations and safe-area spacing through `sx`. |
| `src/main.jsx` | Startup loading/error → `Stack`, `Skeleton`, `Alert`, retry `Button`; guest/profile notices → `Alert`; plan reminder wrapper → inline `Alert` with direct text/actions. Shared confirmations retain `DialogTitle`/`DialogActions`, and feedback remains `Snackbar`. Public-page frame → `Container` and `Stack`. |
| `src/theme.js` | Enabled `CssBaseline` in the app. Moved root light/dark tokens into `MuiCssBaseline` and added palette tokens for shell surfaces, status colors and selection backgrounds. Dialog, Popover, Alert and navigation styling uses supported component overrides. Prevented basic InputBase styling from adding another border inside standard TextField inputs. |
| `src/style.css`, `src/mobile.css` | Removed 96 matched base shell/reset rules, plus obsolete public-shell rules. Layout and interaction appearance now use MUI `sx`, palette tokens and supported component styles. Kept rules still used by feature screens for their later batches. |
| `src/planning.jsx`, `src/planning.css` | Removed the now-unused `PlanReminderCard` definition, its imports and reminder-specific CSS. Its two shell call sites compose MUI directly and retain reminder actions, pending state and error feedback. |
| `tests/material-ui.browser.js` | Added startup retry, account-menu keyboard navigation, appearance persistence across reload, collapsed-rail navigation, search empty/results/navigation, and confirmation cancel/confirm/focus checks at desktop/mobile widths. Updated account menu roles. |
| `tests/notifications.browser.js` | Added inbox error/retry/focus recovery and account sign-out checks to existing request/reminder/read tests. Advance the mocked clock for focus containment and exit transitions. All requests use test fixtures. |
| `tests/article-reader.browser.js` | Updated the removed navigation-label selector and set persisted appearance before reload, exercising the ThemeProvider rather than only changing a DOM attribute. |
| `tests/browser.smoke.js` | Updated the mobile account appearance interaction to actual `menu`/`menuitem` semantics and Escape dismissal. The broad smoke suite was not run in this batch. |
| `docs/UI-SHELL-BATCH-3.md`, `docs/MUI-BATCH-PLAN.md` | This checkpoint and the durable nine-batch plan. |

`src/ui.jsx` was inspected and already contains state/network utilities without JSX components. No new user-defined UI component, wrapper or JSX-producing helper was introduced. `App` remains the necessary framework/state container. Route screens and their business logic remain in their own implementation batches.

## Supported APIs

Checked the installed MUI 9.6.0 declarations and official [CssBaseline](https://mui.com/material-ui/react-css-baseline/), [theming](https://mui.com/material-ui/customization/theming/), [Menu](https://mui.com/material-ui/api/menu/), [Dialog](https://mui.com/material-ui/api/dialog/), [Stack](https://mui.com/material-ui/api/stack/) and [Typography](https://mui.com/material-ui/api/typography/) documentation. Layout/font styles use `sx`; menu/dialog internals use supported `slotProps`. Dialog label text has a distinct id from the title containing the close button so the close button does not change the dialog's accessible name. Custom surface colors live under the palette for supported `sx` color resolution. Existing React 19.3.1 / Vite 8.4.0 compatibility remains as recorded in Batch 2.

No dependency or MUI X package was added. CodeMirror and the roadmap graph/list comparison remain the previously approved exceptions/choices. The approved daily-count MUI Table belongs to Batch 4's analytics migration.

## Verification

| Check | Result |
| --- | --- |
| `npm run build` | Passed. Vite still reports chunks exceeding 500 kB. |
| `npm test` | 109 passed, 0 failed. |
| `npm run test:mui:browser` | Passed. All 19 workspace routes checked at 1440px and 390px, with no horizontal document overflow or collected MUI/React runtime errors. Added shell, startup retry and confirmation interactions passed. Existing tab/library/reader/password checks passed too. |
| `node tests/notifications.browser.js` against an isolated Vite test server | Passed. Verified closed inbox causes no requests, no polling, reminder dismissal, refresh/read/reopen, error retry with focus recovery, and account sign-out. Uses fixture responses; no production/account data is changed. |
| `node tests/article-reader.browser.js` | Passed navigation, state, source links, reading practice, reload/theme and responsive checks. Its existing unstubbed config/article-AI requests logged connection-refused proxy messages without a local API; this is not verification of those integrations. |
| Visual review | Inspected desktop shell/search and mobile directory/account menu, including light appearance. Local artifacts are in `tmp/batch3/`. Final desktop/mobile captures reported 0px document overflow. |
| `git diff --check` | Passed. |
| Lint | No root lint script is defined. |

The focused shell suite initially caught unsupported system props and dialog names that included close controls. Both were corrected before its passing run. Notification checks advance the mocked focus-containment clock after focused Mark all read/Retry controls unmount, then assert that focus is inside the inbox before sending Escape.

## Remaining scope

This checkpoint establishes the base MUI shell and shared controls. Feature-specific CSS still customizes shell presentation on some routes; those styles must be reviewed with their feature migrations. Shared legacy styling still used by feature forms/cards remains until those consumers migrate. The roadmap's clipped mobile tab label identified in Batch 2 also remains in Batch 5.

The route audit covers guest fixtures and specific interactions. Notification/account tests use signed-in fixtures. Real authentication, billing, connected integrations, every signed-in branch and the final broad smoke suite remain later verification work. No full-app compliance claim is made.
