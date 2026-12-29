# Batch 0B · Native architecture audit

**Recommendation** — Keep Expo, React Navigation, the workspace provider and shared domain modules. Align the existing Expo dependencies in a separate change. Validate one Today journey with existing native controls before committing to a new UI library. Paper is a candidate if its controls reduce duplication and match the approved designs.

This is a source and dependency audit of [mobile app](../../mobile%20app/). Paths below are relative to that directory unless stated otherwise. No packages were installed, screens changed or devices tested.

## Baseline

Node 22.23.1. All 33 direct production dependencies matched the lockfile. The installed tree passed `npm ls --depth=0 --offline --omit=dev`. Babel parsed `index.js` and all 30 modules under `src/`. React and React DOM are 19.3.0, React Native Web is 0.21.4.

The online `npm run check` exited 1 with the following Expo recommendations. The offline result used bundled metadata and missed these differences. These are version differences, not confirmed runtime faults.

| Package | Installed | Expo target |
| --- | --- | --- |
| expo | 58.1.1 | ~58.1.5 |
| react-native | 0.88.1 | 0.88.2 |
| react-native-screens | 4.30.1 | ~4.31.0 |
| @expo/metro-runtime | 58.0.18 | ~58.0.19 |
| expo-file-system | 58.0.16 | ~58.0.18 |
| expo-linking | 58.0.17 | ~58.0.18 |
| expo-notifications | 58.1.11 | ~58.1.12 |
| expo-secure-store | 58.0.3 | ~58.0.4 |
| expo-sharing | 58.0.24 | ~58.0.25 |
| expo-splash-screen | 58.0.15 | ~58.0.16 |
| expo-status-bar | 58.0.5 | ~58.0.6 |

Recheck online immediately before alignment. Review the mobile lockfile diff and repeat the check before measuring any UI change.

## Library decisions

- **Navigation** — Keep native 7.5.2, bottom-tabs 7.22.0 and native-stack 7.21.1. The [React Navigation setup](https://reactnavigation.org/docs/getting-started/) requires screens and safe-area-context, both present. Safe-area-context is 5.11.1. Retain a single navigation container and avoid double bottom insets.
- **Controls** — [Paper 5.15.5](https://registry.npmjs.org/react-native-paper/5.15.5) declares unrestricted React, React Native and safe-area-context peers. All resolve. This cannot establish rendering or Metro compatibility. Paper is absent. Its [icon loader](https://github.com/callstack/react-native-paper/blob/v5.15.5/src/components/MaterialCommunityIcon.tsx) tries three packages, none locally resolvable. Test a provider icon resolver using Lucide and explicit mappings for internal icon names, including clear, close, checkbox and dropdown. Verify Metro bundles and icons in both themes on native and web before adoption. If coverage fails, review a supported icon package separately.
- **Motion** — Start with native-stack transitions and React Native Animated. Preserve reduced-motion handling in `src/startup.js`. No existing screen requires an animation dependency just to change theme. If a swipe or drag prototype needs one, [Expo Reanimated](https://docs.expo.dev/versions/latest/sdk/reanimated/) recommends 4.7.1, which [supports RN 0.88](https://docs.swmansion.com/react-native-reanimated/docs/guides/compatibility/) and [requires Worklets 0.13.x](https://registry.npmjs.org/react-native-reanimated/4.7.1). [Worklets 0.13.0](https://registry.npmjs.org/react-native-worklets/0.13.0) lists Babel core, which resolves, and @react-native/metro-config, which does not. Verify peer resolution with Expo before adoption. Keep the existing Expo Metro configuration.
- **Gestures** — [Expo Gesture Handler](https://docs.expo.dev/versions/latest/sdk/gesture-handler/) recommends ~3.3.0. Defer it until a specific gesture requires it. Then check the [root view setup](https://docs.swmansion.com/react-native-gesture-handler/docs/fundamentals/installation/) and native back gestures. None of these three motion packages are installed.

## Route migration risks

[Navigation inventory](navigation.json) records the proposed Today, Plans, Practice, Reels and More tabs. The existing Today, Learn, Practice, Review and Profile stacks register the same work screens under each tab. Changing labels alone leaves the old destinations active.

| Source | Behavior to preserve or resolve |
| --- | --- |
| `src/App.js` · WorkspaceBar | Feed, Reels and Roadmaps use a second fixed dark bar. Reels selects Feed. Article hides the bar. Use one tab model and test the reader separately. |
| `src/App.js` · notification handler | Learning reminders open Learn → PlanSession, including a retry. Revision reminders open Review destinations. Preserve enrollment parameters, account checks and cold-start handling. |
| `src/account.js` | Onboarding resets into Learn → PlanEditor. Check back behavior after plan creation. |
| `src/learning.js`, `src/practice-hub.js`, `src/practice.js`, `src/revision.js` | ReviewHome links and fallback navigation depend on the current parent. Route revision through More and preserve return to the originating task. |
| `src/api.js`, `src/App.js`, `app.json` | Preserve devorbit auth callbacks, recovery, guest transfer and account gating outside tab changes. |

Keep old route names available until all callers and notification paths are covered. Distinguish the new Plans tab from the existing Plans stack screen. Verify previously available Learn and Profile actions remain reachable through the new structure.

## Reuse and verification

1. Keep `index.js` polyfills, `metro.config.js` shared-folder resolution and `app.json` plugins. The web preview proxy cannot establish native connectivity.
2. Keep `src/state.js` WorkspaceProvider, useWorkspace and useRemote, plus `src/api.js` session and request behavior. Static imports include 22 references to state and 18 to api. Use repository `shared/home.js`, `shared/planning.js`, `shared/daily-revision.js` and `shared/practice-experience.js` for real Today data.
3. Reconcile `src/theme.js` palettes and stitchPalettes against [tokens](design-tokens.json). Preserve stored appearance, system preference and font loading. Derive navigation and any Paper theme from the same selection. Inspect `src/ui.js` Page, DesignPage, Sheet, Confirm, Select, Remote and useAction before changing shared behavior. There are 22 imports of ui. Preserve loading, error, retry and submission behavior.
4. Repair the baseline Library smoke flow before using it as a gate. `tests/smoke.mjs` expects “Add a resource” and free text “Resource type”. `src/LibraryDesign.js` exposes “+ Add” and `src/LibraryAdd.js` uses selectable formats. Verify accessible labels and saved resource contents. Rerun smoke, planning, practice and article-reader suites after changes.
5. Test Today → plan session → back, practice → revision, Reels → Article → back, onboarding, signed-out recovery and notification launches. Check both themes, relaunch persistence, offline/retry, keyboard and sheet focus, screen readers, large text, reduced motion and safe areas on Android and iOS. Browser checks alone cannot close these items.

**Exit status** — Source audit complete. Dependency alignment, library selection, runtime tests and device sign-off remain open.
