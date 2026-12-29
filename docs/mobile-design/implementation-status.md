# Mobile implementation status

Batch 0A prepared the local design references. The native app already contains screens. Batch 0C established a tested baseline without changing screens, navigation, themes or production behavior.

| Stage | Status |
| --- | --- |
| v3 inventory, supporting v2 selection, source cache and hashes | Verified at initial import |
| Light and dark file presence, v3 content and sizes | Verified at initial import |
| Navigation and component mapping | Draft for engineering review |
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

**Recommended next batch** — Workspace search, notifications and inbox states using the cached supporting references in both appearances.

## Decisions to carry into implementation

- Count three scheduled Day 2 activities and queue revision separately. The Today tile and detail previously disagreed.
- Use one selected task across Daily Focus overview and detail. Do not hardcode sample titles, durations, counters or subscription limits.
- Keep standard Mentor separate from metered contextual AI. The Decision Lab board includes outage simulation and consent controls. Implement them independently of the examples below them.
- Keep the DSA graph and list on the same selection. Pair the v3 correction flashcard question with its matching revealed frame.
- Treat v2 as supporting content only. In particular, ignore its obsolete main navigation. Apply v3 tokens even when only v2 content exists.
- Keep the Library persistence check in the smoke suite. Record implementation and device checks by feature here.

