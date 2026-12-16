# DevOrbit Mobile

An Expo React Native app for Android and iOS. The mobile design uses purple accents and orbital artwork in both themes. Dark is the default. Open **Profile → Settings → Appearance** to switch to Light or Match system. The choice is stored on the device. Today, Learn, Practice, Review, and Profile keep separate navigation stacks.

See [screen coverage](SCREEN-COVERAGE.md) for the app path to each of the 83 designs in the mobile PDF.

## Run it

Use Node.js 22.13 or later and run the following from the `mobile app` folder.

```sh
npm ci
npm start
```

Open the project in an Expo Go build compatible with the SDK version in `package.json`, or build the app locally with `npx expo run:android` or `npx expo run:ios`. Local Android builds need the Android SDK and a device or emulator. Local iOS builds need macOS and Xcode.

The guest workspace stores plans, attempts, notes, flashcards, projects, and preferences on the device. The native app connects to the existing DevOrbit deployment by default. `npm run web` previews guest flows and proxies public feed, plan catalog, leaderboard, and GitHub reads through Metro. A static web export needs a same-origin API deployment to serve public data.

## Connect accounts and services

1. Deploy the API from this repository with the existing Supabase and MongoDB environment settings. The app uses `https://dev-orbit-three.vercel.app` by default. Set `EXPO_PUBLIC_API_URL` in `mobile app/.env` when using another deployment.
2. Use the HTTPS DevOrbit website as the Supabase Auth Site URL. The app sends OAuth, verification, and recovery callbacks through that site and back into DevOrbit. When using a different auth Site URL, allow the API's exact `/api/v1/auth/mobile/callback` and `/api/v1/auth/mobile/recovery` HTTPS URLs in Supabase. Configure Google and GitHub in Supabase and in the API's `AUTH_OAUTH_PROVIDERS` setting to show those sign-in buttons.
3. Use a native development build with the `devorbit` scheme for provider sign-in, email verification, and password recovery. Open the verification or recovery link on the device that requested it.

The app discovers the Supabase project and publishable key from `/api/v1/config`. The API verifies the native Supabase access token independently of the website session. Native sessions use the device’s secure storage. MongoDB, Supabase admin, GitHub, and AI provider credentials stay on the API host. AI Mentor needs Cloudflare credentials on the host. Account deletion appears when the API has a Supabase admin key configured.

Link a LeetCode username to sync the public profile, statistics, recent submissions and the 2024 activity calendar. For NeetCode progress, import a sanitized NeetCode HAR from Practice sync.

In **Review**, use **Today’s smart revision** to queue practice suggestions or add problems. **Import activity** accepts an array of submissions, or an object wrapping the array in `submissions`. Each entry can use `slug`, `title`, `at` (ISO date-time), `accepted` (boolean), and an optional numeric `id`. LeetCode-shaped entries with `titleSlug`, `title`, `timestamp` (Unix seconds), `statusDisplay`, and optional `id` also work.

### Daily revision push

1. Configure Android FCM and iOS APNs credentials on the Expo project and create a native build. For Android, set `GOOGLE_SERVICES_JSON` to the path of the Firebase services file locally, or upload the file to the matching EAS environment under that name. [Expo push setup](https://docs.expo.dev/push-notifications/push-notifications-setup/) · [EAS file variables](https://docs.expo.dev/eas/environment-variables/manage/)
2. Set `CRON_SECRET` on the API host. Set `EXPO_ACCESS_TOKEN` if the Expo project requires authenticated push requests.
3. Configure your scheduler to send `GET /api/v1/revision/dispatch` with `Authorization: Bearer <CRON_SECRET>` every minute for learning-window reminders (every 15 minutes is sufficient for the standalone revision digest). The endpoint handles both plan reminders and revision digests and checks delivery receipts.
4. In the native app, sign in and select **Review → Daily reminder → Enable push on this device**. The digest defaults to 9:00 p.m. in the workspace timezone.

### Plans, availability and Flexible editing

In **Plans → Time & reminders**, choose weekdays, a start time and an editable duration in hours/minutes. Presets include 1, 2, 3 and 5 hours. Multiple windows, quiet hours and revision suggestions are supported. Availability is shared across enrolled plans; the pinned plan uses the next window. Reminders are opt-in per window.

**Open plan session** fits eligible original plan tasks into a custom time budget, preserving order and allowing breaks. Pause or end the session without completing unfinished work. Completions update the same plan records. Optional review suggestions can be previewed before adding to a session; no AI service is required.

Flexible enrollments allow editing today's and future days: open a day and select **Edit this day** to change its topic, add/remove or reorder activities, edit durations and resource links. **Add plan day** extends the schedule. Completed activities are protected until explicitly reopened, and stable identities preserve completion after reordering. Future progress still opens on its date. Drip retains today's completion and read-only earlier days.

For background plan reminders, enable **Mobile push** in Time & reminders. This reuses the existing device registration; the plan channel is separate from the revision channel. The dispatcher selects the most recently registered device and claims each window once, with an optional snoozed follow-up. The native notification's actions open the app to apply the change with authentication. A plan with enabled review reminders suppresses its competing standalone revision digest. Expo/OS delivery may be delayed; in-app reminders also work for guests. Push requires a configured native build and the server scheduler above. See [Expo notification categories](https://docs.expo.dev/versions/latest/sdk/notifications/#setnotificationcategoryasyncidentifier-actions-options).

Battle Arena uses the API's Tech Quiz, Bug Hunt, and System Design modes. A judged coding duel requires a separate code-execution service.

## Verify changes

### Startup experience

The native launch screen uses DevOrbit's existing icon on the dark plum background. It hands off to an orbit animation while appearance preferences and workspace/account state load, then fades into the app. Reduced-motion preferences disable the looping animation. Startup errors show the existing retry controls. The native splash is configured through `expo-splash-screen` in `app.json`; rebuild the Android/iOS app to include that native configuration. Expo Go does not reproduce the full standalone launch screen; verify cold launches on a release build. [Expo splash screen guidance](https://docs.expo.dev/develop/user-interface/splash-screen-and-app-icon/).

```sh
npm run check
npm run build:web
npm run test:smoke
npx expo export --platform android --platform ios --output-dir .expo/native-export
```

The browser smoke suite uses the repository's Playwright and Express dependencies. Install those from the repository root and run `npx playwright install chromium` before running the suite. Run `npm test` and `npm run test:mongo` from the repository root to check shared workspace behavior and the account API. The mobile app imports the root `shared` directory for plans, problem catalogs, and validated workspace actions.
