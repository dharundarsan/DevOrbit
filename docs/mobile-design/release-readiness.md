# DevOrbit mobile release review

**Decision — hold store submission.** The preview and bundle checks support device testing. Production signing, candidate device testing and live integrations still need verification.

## Accessibility walkthrough

From `mobile app`, run `npm run build:web`, then `npm run test:accessibility`. The local guest flow uses Chromium, touch input, reduced motion and a 320 × 700 viewport. The test saves numbered PNGs and `findings.json` under `.expo/audit`. It fails on reported axe violations, page errors, viewport overflow or failed keyboard and route assertions. The scan covers selected WCAG A and AA rules. A clean result cannot establish native accessibility conformance.

| Step | Result in light and dark | Observation |
|---|---|---|
| 01 Welcome | Passed | Guest, goal and account actions fit. |
| 02 Today | Passed | The empty state offers a plan or Daily Focus. The bottom tabs now share a named tab list. |
| 03 Plans | Passed | The empty state includes both plan creation and discovery. Plan selectors and task headings have a 44-unit minimum height. |
| 04 Practice | Passed | Quick log starts disabled with an empty field. Progress cards fit side by side. |
| 05 Reels | Passed | Empty content offers refresh and filter actions. Accessible names include the visible text and size symbols. |
| 06 More | Passed | Enter opens the sheet. Escape closes it and restores focus to More. The workspace action stays visible. |
| 07 Workspace | Passed | Revision and Library rows expose their visible counts. |
| 08 Search | Passed | The named input and filter rows fit. Check keyboard occlusion on a phone. |
| 09 Settings | Passed | Accessible names include row descriptions. App and system motion preferences now govern native stack transitions, sheets and the reading queue. |

## Release gates

### Batch 23 changes

- **Dependencies.** The Expo SDK remains at 58. Scoped npm overrides move `@expo/fingerprint@0.22.0` to `minimatch@11.0.31` and `react-native-svg@15.16.0` to `css-select@7.0.0`. The latter resolves `domutils@4.1.2` and `css-what@8.1.0`. Both overrides cross upstream major-version ranges. Reassess them whenever the parent package changes. Run `npm run test:dependencies` to exercise fingerprint generation and SVG CSS selection through the actual libraries. Full and production npm audits fell from eight reported packages to zero at verification time.
- **Permissions and privacy.** The [Expo Android configuration](https://docs.expo.dev/versions/latest/config/app/#blockedpermissions) blocks overlays, legacy storage and both biometric permissions. Imports use the system picker and exports use the app cache. The current SecureStore integration does not request biometric authentication. The app sets `allowBackup` to false to limit backup of private workspace data. Export guest data before clearing local storage. Device transfer behavior still requires testing.
- **Connected phone.** The authorized A142 running Android 16 already had DevOrbit 1.0.0 (1). The installed version still showed Learn and Review. ADB measured a 598 ms cold activity launch. The accessibility hierarchy exposed the Search field and Android Back returned to the selected Today tab. No installation, replacement, sign-in, data entry or settings change was performed. The launch timing is a single observation of that older build.
- **Distribution.** The local build uses a debug certificate. Follow the [Windows build and APK checks](../../mobile%20app/README.md#android-release-checks-on-windows). Verify release credentials and version increments, a signed Android App Bundle and an iOS archive separately.

### Outstanding validation

- **Physical devices.** Test cold start, rotation policy, cutouts, keyboard avoidance, app resume, system back and iOS edge swipe. Use VoiceOver and TalkBack for heading order, selected tabs, counts, timer announcements, modal entry and return, validation and error recovery. Check large text and reduced motion across both appearances, including a theme change with a form open.
- **Test account.** Exercise OAuth, recovery links, session expiry, guest transfer, offline edits and reconnect. Confirm notification permission denial and re-enable, plan and revision push delivery, deep links, and sign-out isolation. Verify configured live Clef consent, cancellation, failure and retry with non-sensitive input. The local previews use fixtures.
- **Scope.** The nine-screen walkthrough is a subset of the feature regressions. Runtime state captures and cached design frames have different coverage. Route-name checks do not verify dynamic parameters or platform link delivery.
