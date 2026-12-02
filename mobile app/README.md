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

Full LeetCode history uses the existing desktop extension. After sync, the native app can read submissions and accepted solutions from the account. Mobile also supports public progress sync and the existing sanitized HAR import flow.

Battle Arena uses the API's Tech Quiz, Bug Hunt, and System Design modes. A judged coding duel requires a separate code-execution service.

## Verify changes

```sh
npm run check
npm run build:web
npm run test:smoke
npx expo export --platform android --platform ios --output-dir .expo/native-export
```

The browser smoke suite uses the repository's Playwright and Express dependencies. Install those from the repository root and run `npx playwright install chromium` before running the suite. Run `npm test` and `npm run test:mongo` from the repository root to check shared workspace behavior and the account API. The mobile app imports the root `shared` directory for plans, problem catalogs, and validated workspace actions.
