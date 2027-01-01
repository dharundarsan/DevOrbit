# Mobile implementation status

Batch 0A prepared the local design references. The native app already contains screens. Batch 0C established a tested baseline without changing screens, navigation, themes or production behavior.

| Stage | Status |
| --- | --- |
| v3 inventory, supporting v2 selection, source cache and hashes | Verified at initial import |
| Light and dark file presence, v3 content and sizes | Verified at initial import |
| Navigation and component mapping | Native tab and screen routes updated through Batch 21. Component mapping remains a design reference. |
| [Batch 0B architecture and dependency audit](architecture-audit.md) | Complete. Recommendations addressed below. |
| Batch 0C dependency alignment and baseline | Complete. Ready for Batch 1. |
| Batch 1 native foundation | React Native primitives with existing StitchTheme, Page, Field and Sheet. No new dependencies. |
| Batch 1 Today and Daily Focus | Implemented in both appearances. Device QA pending. |
| Batch 2 Learning Plans, Calendar and Plan Sessions | Implemented in both appearances. Device and account QA pending. |
| Batch 3 Practice, tracking, problem details and solutions | Implemented in both appearances. Native and authenticated provider QA pending. |
| Batch 4 Daily Revision, review sessions and flashcards | Implemented in both appearances. Device and account QA pending. |
| Batch 5 Knowledge Vault and Learning Library | Implemented in both appearances. Device and account QA pending. |
| Batch 6 Tech Feed, Article Reader and Reading Shelf | Implemented in both appearances. Device and live service QA pending. |
| Batch 7 Reading Reels and Reading Queue | Implemented in both appearances. Device and live service QA pending. |
| Batch 8 Roadmaps, Syllabus and Topic Details | Implemented in both appearances. Device and account QA pending. |
| Batch 9 Projects, Project Details and Milestones | Implemented in both appearances. Device and account QA pending. |
| Batch 10 GitHub Explorer, Repository Details and Collections | Implemented in both appearances. Device and live service QA pending. |
| Batch 11 AI Mentor, conversations, credits and error states | Implemented in both appearances. Device and live account QA pending. |
| Batch 12 Growth Analytics and Analytics Details | Implemented in both appearances. Device and account QA pending. |
| Batch 13 Battle Arena, invitations, active battles, results and history | Implemented in both appearances. Live two-device QA pending. |
| Batch 14 Community, friend requests, public profiles and leaderboard | Implemented in both appearances. Live account and device QA pending. |
| Batch 15 Personal profile, editing, settings and privacy | Implemented in both appearances. Device and account QA pending. |
| Batch 16 Workspace search, notifications and inbox states | Implemented in both appearances. Device and live account QA pending. |
| Batch 17 Authentication, onboarding and account recovery | Implemented in both appearances. Native provider and device QA pending. |
| Batch 18 System states, offline feedback, permissions, session expiry and unsaved changes | Implemented in both appearances. Native permission and real session lifecycle QA pending. |
| Batch 19 Workspace Hub, More sheet and navigation | Implemented in both appearances. Device back gestures, insets and push links pending. |
| Batch 20 Orbit Intelligence and Orbit Command | Implemented in both appearances. Includes local matching and native destinations. |
| Batch 21 Decision Lab | Implemented in both appearances. Authenticated provider behavior verified with fixtures. |
| Batch 22 Mobile audit, accessibility and release readiness | Preview checks passed in both appearances. Store submission on hold pending device, dependency and signing checks. |
| Batch 23 Production hardening and Android permissions | Internal APK verified. Connected phone retained its older installation. Candidate device validation pending. |
| Momentum identity and startup | Implemented for web and mobile in light and dark modes. Native cold-launch review pending. |

## Momentum startup verification

- The web and Expo apps share the Momentum mark, palette and 1,050 ms timeline. Native OS launch screens use static light and dark assets. The app then applies its saved theme and respects reduced motion. The launcher and browser favicon use the new symbol.
- Both web exports and both native bundle exports passed. All eight startup checks in `tests/momentum.browser.js` passed. They cover light, dark, animated and reduced-motion states in the browser and Expo preview with delayed guest fixtures. The MUI browser suite and mobile smoke, navigation, accessibility, authentication, system, profile and Today suites passed. The design cache verified successfully.
- Android ARM64 assembly and artifact checks passed. Verified both launch backgrounds and logo resources in the APK. The internal APK uses the Android debug certificate. No installation or deployment was performed. Verify the native launch handoff on Android and iOS, including different OS and saved app appearances.

## Batch 23 verification

- Both npm audits returned zero findings after scoped overrides for Expo fingerprinting and SVG CSS selection. Dependency tree, lockfile dry run, Expo compatibility and all 20 Doctor checks passed. See [release readiness](release-readiness.md) for override maintenance.
- All 25 mobile suites passed, including the new dependency test. Web, Android and iOS Expo exports passed. Verified the 464-file design cache and checked the diff for whitespace errors.
- Windows Android ARM64 release assembly and vital lint passed with SDK CMake 3.31.6. The packaged APK passed signature, identity, backup, network policy and permission checks. The distribution guard correctly rejected the debug certificate.
- The attached Android 16 A142 had the old tabs. Verified cold launch, Search and system Back on that version only. Honored the install-only-if-absent constraint. No device data was cleared.

## Batch 22 verification

- Android ARM64 release assembly and vital lint passed. Verified the packaged manifest and Android Debug signature. This build is for internal testing only.

- [Release review and walkthrough](release-readiness.md) covers remaining gates. Checked 225 literal navigation calls across 48 mobile source files against the route inventory. Sampled pixel brightness, contrast range and dimensions for 176 paired preview captures. This checks for blank or unchanged captures, not text contrast compliance.
- Fixed the tab list, visible control names in Reels, Workspace and Settings, plan touch targets and reduced motion for stacks and sheets. The new `npm run test:accessibility` passed all 18 screen and theme combinations at 320 × 700, including keyboard opening, Escape dismissal and focus restoration.
- All 24 mobile suites passed on a fresh web export. Android and iOS Expo bundle exports, Expo Doctor (20/20), dependency compatibility and tree checks, 107 shared tests, local MongoDB integration and the 464-file design cache passed.
- Added axe-core 4.14.1 for tests only. The production dependency audit still reports two high and six moderate findings. No Android device was attached. Physical device, iOS archive, production signing and live account checks remain open.

## Batches 19–21 regression checks

Expo dependency check, fresh web export, Android and iOS bundle exports, all 23 mobile preview suites, 107 shared tests, local MongoDB integration and design cache verification passed. The cache contains 464 HTML files in 232 theme pairs. Native bundles were exported without launching on physical devices.

## Batch 21 verification

- The lab uses the corrected v3 consent, recommendation, clarification and fallback states. Its threshold and outage controls are interactive. The reference board is excluded from navigation.
- Live Clef requires configuration, sign-in and explicit consent for each request, including retries. Only the task, request text and consent are sent. Local matching and simulated outages make no provider calls. The lab keeps up to 12 decisions in memory and supports clearing them.
- `npm run test:intelligence` passed in both themes with isolated guest and signed-in fixtures. Checked opt-out, payload, threshold changes and equality, ambiguous results, malformed probabilities, provider failure, retry and history. Live credentials and a real provider were not used.

## Batch 20 verification

- More → Orbit Intelligence opens a native workspace summary with shortcuts to Mentor, topic suggestions, Orbit Command and Decision Lab. Local rules use shared decision definitions and workspace data.
- Tested time-based plan task selection, ambiguous requests, Mentor mode selection and Vault topic filters in both themes. Checked the narrow layout at 320 px. Checked all 19 supported destinations against the shared options and verified that unknown choices have no automatic destination.

## Batch 19 verification

- The corrected v3 tabs are Today, Plans, Practice, Reels and More. More opens the grouped sheet with a fixed Open workspace action. The hub and search share destination labels and routes. Profile and Daily Revision remain accessible through More.
- `npm run test:navigation` passed in both themes, including sheet dismissal, tab selection and retained drafts, theme switching, search, notifications, back navigation and narrow layouts. Preview captures are under `mobile app/.expo/navigation` and `mobile app/.expo/intelligence`.
- Verify native safe areas, large text, VoiceOver and TalkBack, system back, notification links and real account transitions on devices.

## Batch 18 verification

- The [seven cached system pairs](screens/system/index.json) are supporting v2 designs. Applied Direction B v3 tokens and adapted each state to existing APIs. No new dependencies or backend changes.
- Today and shared request errors distinguish connectivity failures from server responses. Guests can open local Vault notes and flashcards and retry the connection. Account writes still require a connection. No offline account queue or automatic upload was added.
- Practice sync shows indeterminate activity while the existing request runs. Notes and flashcards confirm successful saves. Problem bookmarks support Undo. Push registration in learning availability and daily revision now asks for confirmation before invoking the device permission API.
- A rejected authenticated session offers a retry while the account is still loaded. Starting a fresh sign-in closes the previous workspace. Unsaved edits are held in memory only. Explicit sign-out and password recovery remain separate.
- Navigation guards cover note editors and details, flashcards, resources, projects, profile editing and study availability. Plan and solution editors share the discard prompt. These guards cover route removal, not OS termination.
- Run `npm run build:web`, `npm run test:system` and `npm run test:practice-details` in `mobile app`. Isolated previews cover offline startup and retry, server errors, local access, unsaved edits, feedback, undo, push consent and cancellation, sync failure and retry, and routing from expiry to sign-in. Captures in `.expo/system/` cover both appearances at 390px and session expiry at 320px.
- All 21 mobile preview suites, web, Android and iOS exports, Expo compatibility, design cache verification, 104 shared tests, local MongoDB integration and Git whitespace checks passed. Check OS permission denial and re-enabling, push delivery, real token expiry, device back gestures, offline transitions and screen readers on hardware.

## Batch 17 verification

- The [authentication cache](screens/auth/index.json) contains 16 supporting v2 pairs only. The app uses their layouts with Direction B v3 tokens, including the React Native startup splash.
- Goal, experience, pace and focus create an editable copy of a curated plan. Experience sets the suggested difficulty label. Pace and focus redistribute task minutes. The optional 08:00 reminder is offered when no study windows exist and persists only on save. Skip goes to the guest workspace. The blank editor is still available.
- Sign-in keeps configured OAuth providers. Email registration retains consent and the ten-character password minimum. Changing an unverified address starts registration again. Verification and recovery support resending. Invalid callbacks have a retry route. Reset success requires local sign-out. Guest import shows eligible counts and preserves the device copy.
- Run `npm run build:web` and `npm run test:auth` from `mobile app`. The suite verifies guest onboarding and saved plan data on the web export. An isolated preview tests authentication screens, sign-out retry and guest transfer using local fixtures. Captures in `.expo/auth/` include 390px and 320px layouts.
- All 20 mobile preview suites, 104 shared tests, local MongoDB integration, Expo compatibility, design cache verification and web, Android and iOS exports passed. Device checks remain for OAuth, email delivery, cold and warm deep links, secure storage, autofill, keyboards, screen readers and reminder delivery.

## Batch 16 verification

- The cached [search](screens/search/index.json) and [notification](screens/notifications/index.json) layouts are supporting v2 pairs only. Both screens use Direction B v3 tokens and the existing native navigation.
- Search groups local results by feature. All and Articles can query the existing article API after a debounce. Other categories stay local. Up to six submitted or selected searches are stored on-device per workspace, with individual removal and Clear all.
- The inbox groups requests, accepted friendships and battle invites by workspace day. Read filters and Mark all read use existing notification data. Plan reminders keep their existing controls. Notification settings opens Preferences. No new event types or push delivery were added.
- From `mobile app`, run `npm run build:web` and `npm run test:inbox`. The suite uses a local guest export and isolated account fixtures. Captures in `.expo/inbox/` cover both appearances at 390px and the empty inbox at 320px.
- All 19 mobile preview suites, 104 shared tests, local MongoDB integration, Expo compatibility, cache verification and web, Android and iOS exports passed. Physical keyboard and touch behavior on devices, screen readers and live account delivery still need verification.

## Batch 15 verification

- Used the cached [profile](screens/profile/index.json) and [settings](screens/settings/index.json) designs. The personal hub uses the shared mobile theme and existing workspace metrics. Settings links to dedicated account, preference, connector, plan and About screens. Mentor opens Plan & AI Credits directly.
- Editing supports the stored profile fields, private or discoverable visibility, public preview and ranking consent. Saving a private profile disables ranking participation. No independent streak sharing, activity sharing or invite preference exists in the backend. Deletion retains the server's DELETE confirmation. Billing stays preview-only. About uses the Expo version and administrator guidance for support and legal documents.
- Appearance applies a 220 ms circular color transition. Either device or app reduced motion skips the transition. Preferences preserve existing study windows. Reminders open the existing digest controls.
- Run `npm run build:web` and `npm run test:profile` from `mobile app`. Guest checks cover preference persistence across reload, schedule preservation in JSON exports, motion and connectors. Isolated signed-in screens cover profile validation, privacy, credits and confirmation safeguards. Captures in `.expo/profile/` include 390px and 320px views.
- All 18 mobile preview suites, 104 focused shared tests and local MongoDB integration passed. Expo compatibility, design cache verification, Git whitespace checks and web, Android and iOS exports passed.
- Real sign-out and deletion were not executed. Device keyboard, screen reader, motion, reminder delivery and live account sync still need verification.

## Batch 14 verification

- Used the cached Direction B v3 [Community](screens/community/index.json), [public profile](screens/profile/index.json) and [Leaderboard](screens/leaderboard/index.json) pairs. The Inbox opens Requests. Discover supports search, friends can challenge each other, and incoming and outgoing requests have separate actions. Removal and blocking require confirmation.
- Private connections show their handle and permitted actions. Public profiles retain published plans and reporting. Weekly XP and rank appear only for profiles returned by the weekly leaderboard. The API omits streaks and relationship timestamps. Global standings can include a blocked public account, but the profile endpoint denies access. Friends standings use the existing weekly scope.
- Run `npm run build:web` and `npm run test:community` in `mobile app`. The guest export and isolated signed-in preview cover search, all seven relationship actions, failures, profile privacy, reporting, notification entry, plan route parameters, battle handoff and ranking scopes. Light and dark captures at 390px and 320px are in `.expo/community/`.
- All 17 mobile preview suites and 102 focused shared tests passed. Expo compatibility, design cache verification, Git whitespace checks and web, Android and iOS exports passed.
- Local MongoDB integration passed with simulated identities, including duplicate requests, acceptance, ranking XP, blocking and denied profile access. Real account sync, device keyboards and assistive technology still need verification.

## Batch 13 verification

- Used the [cached Direction B v3 Arena designs](screens/arena/index.json), including corrected waiting, expiry, incoming, active, completed, results, review and history states. Existing Profile, Community and notification entry points remain. Added BattleInvite, MatchHistory and AnswerReview routes.
- The API requires both players to ready up. The app stages choices locally and submits the three answers together. Countdown displays use creation time plus ten minutes for invitations and the server deadline for active rounds. The server decides expiry, final scores and outcomes. Coding duel remains locked.
- The API omits live scores, per-question times, awarded XP, opponent handles and historical choices. Results use final scores and elapsed times. Review shows the correct choices and explanations, with personal comparisons only when this screen retained the submission. Rematch opens the invite form with a known handle or asks the player to pick a friend.
- Run `npm run build:web` then `npm run test:arena` from `mobile app`. The regular export covers guest gating. The isolated signed-in preview uses local responses and real screen navigation for invitation retries, cancellation, acceptance, decline, lobby, timed answer editing, submission, timeout, victory, uncontested loss, rematch, review and history. Captures are in `.expo/arena/`.
- All 16 mobile preview suites and 102 focused shared tests passed. Expo compatibility, design cache verification, Git whitespace checks and web, Android and iOS exports passed.
- The local MongoDB integration suite passed with simulated identities, including a two-player battle and duplicate submission rejection. Real device timing, assistive technology, background/resume and live account notifications still need verification.

## Batch 12 verification

- Used the cached [Direction B v3 analytics home and details](screens/analytics/index.json) and the supporting history reference. Today and Profile open Growth Analytics. The range selector covers 7, 30 and 90 workspace calendar days. The current streak follows the shared summary and can exceed the selected range.
- Metric cards and Drill down open the selected range. Daily rows open one day. Select a module to filter history and logged minutes. Practice counts entries, including reflections. Recall uses Good and Easy ratings matched to recorded reviews, with the rated count shown separately. Missing ratings leave the original activity intact. Export preserves the full JSON event history.
- Run `npm run build:web` and `npm run test:analytics` in `mobile app`. Isolated guest tests cover both themes, both entry points, empty states, range and timezone boundaries, recall after card deletion, filters, history beyond 30 entries and exported file contents. Screenshots at 390px and 320px are in `.expo/analytics/`.
- All 15 mobile preview suites and 102 focused shared tests passed. Expo dependency compatibility, design cache verification, Git whitespace checks and web, Android and iOS exports passed.
- Native sharing, device accessibility and authenticated workspace sync still need hands-on verification.

## Batch 11 verification

- Used the cached [Direction B v3 Mentor home, chat and corrected states](screens/mentor/index.json). The examples board remains reference-only. The context sheet reflects fields supported by the shared prompt builder, including the current topic, plan and interview goal. Vault notes and practice attempts are never attached automatically.
- The credits sheet reads the assigned contextual allowance and reset time from `/article-ai/access`. Free or exhausted contextual credits do not disable standard Mentor requests. Plan management opens the existing Settings page.
- Run `npm run build:web` then `npm run test:mentor` in `mobile app`. Guest gating runs in the regular export. A separate test entry exercises signed-in UI with synthetic data, simulated responses and the shared workspace reducer. It covers six modes, consent, context, stop, edit and retry, code copying, follow-ups, saving to Vault, retrying sync without another AI call, conversation deletion and credit states. Preview captures are in `.expo/mentor/`.
- All 14 mobile preview suites and 102 focused shared tests passed. Expo dependency compatibility, design cache verification, Git whitespace checks and web, Android and iOS exports passed.
- Live Cloudflare responses, authenticated persistence, real credit balances, native keyboard and screen reader behavior still need device verification.

## Batch 10 verification

- Used the cached [Direction B v3 GitHub screens](screens/github/index.json). Learn opens GitHub Explore. Discover supports search, language, topic and sort filters. Saved & Collections supports filtering, pins, study notes and membership in multiple collections.
- Repository Details opens prefilled Library and project editors. Saving an existing project replaces its evidence URL only after review. Saved names can fetch public metadata on demand. The current search API omits fork counts, so the metric is hidden when unavailable.
- Run `npm run build:web` followed by `npm run test:github` inside `mobile app`. The guest suite uses isolated GitHub responses in light and dark modes. It tests search, empty and failure states, saving, reload, collection membership, removal, Library import and project handoffs. Preview captures at 390px and 320px are in `.expo/github/`.
- All 13 mobile preview suites and 94 focused shared tests passed. Expo compatibility, design cache verification, web export, Android and iOS bundle exports and the Git whitespace check passed.
- Live GitHub search, authenticated sync, external launches, hardware keyboards and native screen readers still need verification.

## Batch 9 verification

- Used the cached [Direction B v3 project home, form and details](screens/projects/index.json). Supporting milestone and task frames informed the editor. Projects use the existing single-level milestone model. Each step has a title, implementation notes, estimated hours and completion state.
- The mobile form supports project templates, suggested steps, custom technologies, plan selection and repository or evidence links. Project Details opens the linked plan by enrollment ID. Existing actions keep milestone completion independent of overall project status and retain matching build task history after project deletion.
- Run `npm run build:web` then `npm run test:projects` from `mobile app`. Local guest tests cover both themes, new and edited projects, validation, filtering, stable milestone IDs, links, notes, hours, completion, reopening and deletion. Preview captures including 320px views are in `.expo/projects/`.
- All 12 mobile preview suites and 92 focused shared tests passed. Expo compatibility, cache verification, web export, Android and iOS bundle exports and the Git whitespace check passed.
- Physical devices are still needed for screen reader, keyboard and sheet testing. The guest suite validates stored URLs and plan navigation. It does not contact GitHub, open external evidence or exercise authenticated sync.

## Batch 8 verification

- Used the cached [corrected Direction B v3 list, graph, paths and syllabus](screens/roadmaps/index.json). Supporting v2 topic and milestone frames informed details. The corrected list opens first. Both views use the same seven patterns, prerequisite edges and Practice records. The graph uses responsive node positions from the shared graph data.
- DSA Practice now applies the selected topic. Add to Learning Plan opens an editable draft with one catalog problem per day. The eight engineering paths keep their real modules, resources, levels and activity durations. The syllabus displays all activities and links to topic notes in the Vault.
- Progress comes from plan tasks. The active matching plan takes priority, otherwise the first matching enrollment is used. Tasks are matched by path source and activity title or module day. A renamed task on a combined day without a matching module title may only be identifiable in Plans. No separate completion records or backend rules were introduced.
- Run `npm run build:web` then `npm run test:roadmaps` from `mobile app`. Both themes and 320px screens are captured in `.expo/roadmaps/`. Tests cover list and graph selection, filtered practice, DSA draft contents, path search, topic notes, completion, reopening, reload, duplicate paths and schedule approval reset.
- All 11 mobile preview suites, 87 focused shared tests and both cross-platform engineering path and placement suites passed. Expo compatibility, design cache verification and web, Android and iOS exports passed.
- Physical device testing remains for graph targets at large font sizes, screen readers, hardware back and keyboards. Guest previews do not exercise signed-in synchronization or live external resources.

## Batch 7 verification

- Used both cached [Direction B v3 Reels designs](screens/reels/index.json). The full-screen queue stays inside the existing Reels route. The Reels footer has Today, Plans, Practice, Reels and More. More opens Feed, Reading Shelf, Vault and Library links without changing the main app tabs.
- Queue counts and time estimates cover the loaded page, excluding the current story and completed items. Jumping keeps skipped stories available. Mark read & Next returns to skipped items before fetching another page. Position, text size and timer are session-local. Bookmarks, read state and notes use the existing workspace actions.
- Save quote stores the key takeaway. Save to Vault opens an editable note draft. The bookmark toggles the Reading Shelf entry. The Article Reader and Reels share themed prose rendering.
- From `mobile app`, run `npm run build:web` followed by `npm run test:reels`. Captures in `.expo/reels/` cover both themes, queue navigation, controls, practice and narrow layouts. From the repository root, `node tests/reading-reels.browser.js` also checks the web and Expo previews using local fixtures.
- All ten mobile suites, the cross-platform Reels suite and 87 shared tests passed. Expo compatibility, cache verification and web export passed. Chromium and Hermes failed during concurrent runs. Affected suites passed individually and Android and iOS bundle exports passed with `--max-workers 1`.
- Device checks remain for background timing, screen readers, hardware back, keyboard behavior and authenticated article providers.

## Batch 6 verification

- Used the cached [Direction B v3 Feed, Reader and context actions](screens/feed/index.json) and supporting v2 shelf states. Kept Latest as the initial feed, retained plan ranking, topic tuning, source search, saved sprints and the existing navigation destinations.
- Reading position is a local scroll fraction per user and article, saved on exit or backgrounding. Progress stops at 99% until Mark read records completion. The shelf searches the loaded page. Reading history uses the existing Read view.
- Tap a paragraph or code block to open passage actions. Copy uses Expo SDK 58 compatible `expo-clipboard@58.0.4` and includes the entire block. Other actions use up to 3,000 characters. Quotes and notes are editable Vault drafts. AI access and credit checks remain server controlled.
- From `mobile app`, run `npm run build:web` then `npm run test:article-reader`. The local preview suite covers both themes, narrow layouts, feed modes, passage actions, mocked free and Pro access, drills, bookmarks, resume, completion, original links, practice and Library import. Screenshots are under `.expo/article-reader/`.
- All nine mobile preview suites and 87 focused shared tests passed. Expo compatibility, top-level dependency tree, design cache verification and web, Android and iOS exports passed. npm audit reported six moderate and two high findings in other packages. No forced dependency upgrades were applied.
- Device checks remain for clipboard, text selection, background resume, keyboard and screen readers. Live article providers, account sync and real AI billing were not exercised.

## Batch 5 verification

- Used local Direction B v3 [Vault](screens/vault/index.json) and [Library](screens/library/index.json) references. Both appearances use shared native tokens. The Resource route now opens the unified add and edit form. LibraryNotes keeps chapter notes on the navigation stack.
- Markdown import opens one editable draft per file. A leading H1 supplies the title, otherwise the filename does. Markdown remains plain text. The existing note details step keeps examples, use cases, trade-offs and a validated source URL together. New linked cards follow the shared scheduler and are due today.
- The Library stores a percentage such as `64%` or a text location in the existing bookmark field. Completed resources display 100%. Completion still uses the shared action that can finish linked plan tasks.
- Run `npm run build:web` and `npm run test:knowledge` from `mobile app`. The local guest suite covers Markdown drafts, tags, linked cards, saved repository import, progress validation, editing, synced highlights and persistence in both themes. Captures are in `.expo/knowledge/`.
- All nine mobile preview suites and 67 focused shared tests passed. Expo compatibility, design cache verification and web, Android and iOS exports passed.
- Physical device checks remain for keyboards, accessibility, file selection and sharing. Account sync, saved content imports from the server and live metadata fetching require connected QA.

## Batch 4 verification

- Used the [cached Revision designs](screens/revision/index.json), including the corrected Direction B v3 question and reveal pair. Supporting v2 screens informed the library, topic filtering, editor and history.
- Daily Revision combines problem and flashcard counts, daily reading and activity. The short round uses the shared selection rules. Full sessions include the rest of the due queue. A rating saves immediately. Resume rebuilds the queue from remaining due items.
- Kept the existing scheduling rules, JSON activity import and linked note examples. The app shows real due dates and reveals examples with the answer. Existing Practice, plan and reminder routes remain available.
- From `mobile app`, run `npm run build:web` before `npm run test:revision`. The suite covers both appearances, question privacy, due dates, resume, persistence after reload, history, filtering, editing and validation. Captures are in `.expo/revision/`.
- All eight mobile suites and 60 focused shared tests passed. Expo compatibility, design cache verification and web, Android and iOS exports passed.
- Guest preview checks do not verify native keyboards, gestures, screen readers, authenticated sync or push notification delivery. These still require device and account QA.

## Batch 3 verification

- Used [local Practice references](screens/practice/index.json), including corrected v3 quick log and sync states. Supporting v2 frames informed tracker, attempt history and solution editing. Kept the existing app tabs, shared drill content and provider rules.
- Updated `mobile app/src/practice-hub.js` and `practice.js`. Practice follows the same catch-up day as Today and Plans. Problem Log filters include pattern, difficulty and revision status. A duplicate provider log appends an attempt and keeps previous attempts. Editing a reflection alone does not create an attempt.
- The model accepts LeetCode and NeetCode attempts. Custom URLs, Codeforces and unmatched titles save personal reflections. Problem statements link to the provider. NeetCode import still expects the supported sanitized HAR format. Solution comparison highlights the changed region and restoring saves a new version. Unsaved editor changes prompt before leaving.
- From `mobile app`, run `npm run build:web`, `npm run test:practice` and `npm run test:practice-details`. Captures in `.expo/practice/` cover both appearances, including narrow views. The new suite checks validation, duplicates, revision, filtering, solution restore, persistence, provider totals, guest sync restrictions and plan navigation.
- All seven mobile suites and 60 focused shared tests passed. Expo compatibility, cache verification, web export and Android and iOS bundle exports passed.
- Device checks remain for native keyboard and sheet behavior, gestures, screen readers, sign-in, live provider sync and capture upload. Local fixtures do not verify the authenticated network path.

## Batch 2 verification

- Used the [Plans feature cache](screens/plans/index.json), including corrected empty, no-match, validation, invalid import, discard and created states. The examples board is excluded. Plans and Today use the same session focus for catch-up. View schedule opens the calendar day. Open workspace follows unfinished work.
- The workspace shares Today, Schedule, Suggestions and Settings across the existing PlanDetails and PlanSession routes. Switching views retains the selected day, time budget and optional review. The plan switcher, staged editor, JSON import, enrollment confirmation and availability use existing workspace actions.
- Preserved model rules where samples differ. Enrollment starts today. A plan uses its saved pace and activities. Daily effort is calculated from tasks. Study windows are shared, and the first enrollment pins automatically. Publishing remains available for completed plans. Task editing is inline and uses the stored source, link and shortcut fields. No automatic revision enqueue was introduced.
- From `mobile app`, run `npm run build:web` then `npm run test:plans`. Light and dark checks covered empty states, filters, invalid JSON, draft validation, unsaved changes, calendar and catch-up, session preview and controls, creating a second plan and switching the pinned plan across reload. Preview screenshots are in `.expo/plans/` at 390px and 320px.
- All six mobile suites passed after isolating the Plans tab sizing from Practice. The 45 focused shared tests, Expo compatibility, design verification and web, Android and iOS exports passed. Physical-device keyboard, screen reader, notification and signed-in community workflows remain unverified.

## Batch 1 verification

- Used the five paired `v3-b1-*` references in [Today](screens/today/index.json). The shared styles and controls in `mobile app/src/native-design.js` extend existing Stitch palettes and loaded fonts with native v3 sizes and semantic colors. The global theme preference and existing tab destinations remain intact.
- `today.js` follows the current session, supports day selection and pinned plan changes, and counts scheduled tasks independently of revision. The no-plan state links to actual catalog tracks. `interview-goal.js` saves workspace preferences and opens role-specific preparation, including the selected engineering syllabus.
- `daily-focus.js` uses the workspace day and catalog activities. The overview and immersive detail share the suggested problem. The countdown runs for the open activity. Save to Vault is explicit. Closing the task ends the timer and discards unsaved text.
- From `mobile app`, run `npm run build:web` then `npm run test:today`. Local Chromium checks passed for both appearances, session return, revision enrollment, independent focus completion and reopening, Vault note updates, goal validation, persistence and roadmap routing. Reviewed captures in `.expo/today/` at 390px and a narrow Today preview at 320px.
- Smoke, Planning, Practice, Article Reader and 45 shared tests passed. Expo compatibility, design cache verification and web, Android and iOS exports passed. Native bundles have not been run on devices. Verify safe areas, keyboard and sheet behavior, accessibility, timer backgrounding and signed-in sync on Android and iOS.

## Batch 0C verification

- Applied all 11 Expo recommendations within SDK 58, including Expo 58.1.5, React Native 0.88.2 and react-native-screens 4.31.0. All 33 direct dependencies matched the lockfile. No new direct packages. Expo compatibility, `npm ls --all --offline` and an offline `npm ci --dry-run` passed.
- Fresh Expo web export passed. Smoke, Planning, Practice and Article Reader passed in local Chromium. Smoke selected Documentation, saved a title and URL, verified a single persisted resource after reload and covered current project creation, detail and list states. Appearance checks covered light, dark and system changes.
- Article Reader uses a test-only HTTPS origin with loopback assets, API fixtures and a mocked original link. Unmatched external traffic is blocked. Production API and authentication rules are unchanged.
- All 37 focused shared tests passed across reader, Library, planning, practice and revision. Cache verification passed for 464 HTML files across 24 features with 130 primary, 97 supporting and 5 reference-only light/dark pairs.
- Android and iOS bundle exports passed. Native builds and device runs remain unverified, including authentication, notifications, safe areas, keyboard, screen readers and offline recovery. Browser fixtures do not validate live integrations.

**Recommended next batch** — Validate the hardened candidate on an approved test device, including TalkBack, VoiceOver, import/export, push and account recovery. Verify distribution signing before submission.

## Decisions to carry into implementation

- Count three scheduled Day 2 activities and queue revision separately. The Today tile and detail previously disagreed.
- Use one selected task across Daily Focus overview and detail. Do not hardcode sample titles, durations, counters or subscription limits.
- Keep standard Mentor separate from metered contextual AI. The Decision Lab board includes outage simulation and consent controls. Implement them independently of the examples below them.
- Keep the DSA graph and list on the same selection. Pair the v3 correction flashcard question with its matching revealed frame.
- Treat v2 as supporting content only. In particular, ignore its obsolete main navigation. Apply v3 tokens even when only v2 content exists.
- Keep the Library persistence check in the smoke suite. Record implementation and device checks by feature here.


## Orbit Radar phases 1 and 2 · 31 December 2026

- Native Tech Feed now uses dynamic publishers, categories, technology tags, region and content type. For You ranks the guest pool locally and honors account ordering from the API. Topic import, preferred publishers, muted topics, partial-source notices, reset and missing metadata states use the existing native components.
- Verified Expo web export followed by article-reader, Reels and smoke suites. Light and dark reader tests covered category and region selection, empty results, reset, guest topic persistence, bookmarks, practice and reader return. Both Reels themes passed. Mongo integration verified the web preference write and mobile bearer session read.
- Remaining checks include physical Android and iOS builds, screen readers, device offline recovery and live publisher rollout. No new publishers enabled. See [operations](../orbit-radar-operations.md).

## GitHub Open Source Radar · 31 December 2026

- Added Radar alongside Discover and Saved & Collections using the v3 GitHub screen and native theme components. For you, 24h growth, 7d growth and Following share the web ranking and observation rules. Native repository details, study notes, collections, Library and Project actions remain available.
- Expo web export, GitHub light/dark tests, combined browser workflows, guest smoke and reader regressions passed. Covered first observation, missing history, signed growth, release links, cached status, follow persistence after reload, unfollow, narrow layouts and search fallback. Mongo integration verified web-to-mobile account isolation.
- Physical iOS and Android builds, opening the external GitHub app and production scheduler cadence remain unverified. See [operations](../orbit-radar-operations.md#github-open-source-radar).

## Story intelligence and enrichment · 31 December 2026

- The native Tech Feed and reader now show local active-plan matches, expandable coverage and independent links to related articles. When policy permits, the reader shows an attributed AI-selected excerpt, why it matters and an optional learning action. The existing contextual AI action sheet remains separate.
- Expo web export and focused reader tests passed in light and dark modes. Verified opening related coverage, returning to the feed, reviewing a shared brief, saving highlights, Pro selection questions, Smart Revision, bookmarks and practice. Native Reels and guest smoke passed. Cross-client contextual AI and credit tests used fixtures.
- Physical iOS/Android, live model selection quality and production publisher rights remain unverified. Shared AI defaults off. See [operations](../orbit-radar-operations.md#story-intelligence-and-enrichment).

## Daily Briefing and enhanced Tech Reels · Phase 5

- Today and Tech Feed open the same local-day briefing. Settings → Preferences controls topic filtering and separate scheduled delivery consent. The offline fallback retains public link metadata for up to 24 hours. Reels support on-demand excerpts, sharing or copying a link, likes, bookmarks, topic muting, Smart Revision, Vault, practice and reader-based AI actions.
- The Expo web export passed. Light and dark preview checks covered briefing navigation, article saving, offline reopening, filtering, Today, profile preferences, Reels and Article Reader. Guest smoke, web layouts at 1280 and 390 pixels, simulated swipe, AI access and credits also passed. MongoDB checks used mocked Expo tickets and concurrent dispatches.
- Physical iOS and Android push, notification taps, native share sheets and touch gestures still require device verification. Scheduled delivery defaults off. The daily-only scheduler cannot support the local delivery window. See [delivery operations](../orbit-radar-operations.md#scheduled-delivery).

## React and PIB source activation · 1 January 2027

- The shared feed now defaults to five publishers. React retains its byline and CC BY 4.0 notice. English technology releases from the Press Information Bureau carry prominent attribution. Undated releases show when first seen.
- After the Expo web build, the light and dark publisher tests passed for source selection, reader navigation, saving, attribution and Reels. Article Reader, Reels, Daily Briefing and guest smoke regression checks passed. The local live server reported five healthy sources. Browser workflows used repeatable RSS fixtures.
- Physical iOS and Android and production deployment remain unverified. See [publisher review](../orbit-radar-operations.md#publisher-review--1-january-2027).
