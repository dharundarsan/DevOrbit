<div align="center">
  <img src="public/devorbit.svg" alt="" width="64" height="64">
  <h1>DevOrbit</h1>
  <p><strong>Your entire developer universe.</strong></p>
  <p>Learn, practice, build, and connect with other developers in one workspace.</p>
  <p>
    <img alt="Learning plans: 8" src="https://img.shields.io/badge/learning%20plans-8-16A34A?style=flat-square">
    <img alt="Learning tasks: 519" src="https://img.shields.io/badge/learning%20tasks-519-16A34A?style=flat-square">
  </p>
  <p><a href="#run-locally">Run locally</a> · <a href="#what-you-can-do">Features</a> · <a href="#architecture">Architecture</a> · <a href="#development-roadmap">Roadmap</a> · <a href="#contributing">Contribute</a></p>
  <img src="artifacts/DevGrowth-dashboard.png" alt="DevOrbit's desktop learning dashboard" width="100%">
</div>

## Run locally

Use Node.js 22 and npm. Guest mode runs without a database or API keys.

```sh
npm ci
npm run dev
```

Open [DevOrbit on port 5173](http://127.0.0.1:5173). Vite serves the web app and proxies `/api` to Express on port 3001. Guest progress stays in this browser.

### Enable accounts

1. Copy [.env.example](.env.example) to `.env`.
2. Set `APP_ORIGIN=http://127.0.0.1:5173`, `SUPABASE_URL`, and `SUPABASE_PUBLISHABLE_KEY`.
3. Set `MONGODB_URI` to a running MongoDB instance. For local development, run `docker compose up -d mongo` and use `MONGODB_URI=mongodb://127.0.0.1:27017`. `MONGODB_DB` defaults to `devgrowth`.
4. In Supabase Auth, allow `http://127.0.0.1:5173/api/v1/auth/callback` and `http://127.0.0.1:5173/api/v1/auth/callback?flow=recovery` as redirect URLs. Enable the Google or GitHub providers you want to offer and list them in `AUTH_OAUTH_PROVIDERS`. Leave that variable empty for email-only sign-in.
5. Restart `npm run dev` and open **Sign in** at the same origin.

`SUPABASE_SERVICE_ROLE_KEY` enables account deletion. `GITHUB_TOKEN` is optional for GitHub Explore, and `CLOUDFLARE_ACCOUNT_ID` and `CLOUDFLARE_AI_TOKEN` enable AI Mentor. Keep these values in server-side configuration.

The first visit to an account workspace sets its timezone from the browser. You can change it under **Settings & Integrations → Preferences**. To bring guest progress into your account, open **Review guest progress** on Today or go to **Settings & Integrations → Account**. The preview includes plan runs, plan drafts, notes, practice attempts, solution versions, and saved problems. Confirm the copy to add the items to your account. Your browser copy stays available in guest mode.

## Mission and vision

**Our mission** is to help developers build lasting skills by bringing learning plans, coding practice, revision, and community together in one workspace.

**Our vision** is to become the all-in-one ecosystem where developers can learn, build, and grow together at every stage of their careers.

## Why DevOrbit?

Software engineers are expected to keep up with rapidly changing technology, master fundamentals, write better code, prepare for interviews and build real projects. Yet the tools for doing these things live in completely separate places: newsletters, technical blogs, LeetCode, NeetCode, documentation, GitHub, note-taking apps and developer communities.

The problem isn't a shortage of information. It's the difficulty of turning information into a consistent, measurable learning habit.

**DevOrbit brings the entire developer growth journey into one workspace.** Instead of spending the first twenty minutes deciding what to learn, open DevOrbit, follow a focused plan, read something useful, solve a problem, and retain what you learned.

```mermaid
flowchart LR
    D[Discover] --> L[Learn]
    L --> P[Practice]
    P --> B[Build]
    B --> R[Retain]
    R --> G[Reflect and grow]
    G --> D
    P --> C[Compete with peers]
    C --> G
```

The goal is not to replace the platforms developers already love. It is to connect them into a meaningful learning workflow.

## What makes it different?

| Instead of | DevOrbit's approach |
| --- | --- |
| Scrolling through unrelated content | A personalized technical feed and bite-sized, attributed Tech Reels |
| A list of problems solved | Coding patterns, solution history, confidence and revision |
| An isolated learning roadmap | Daily plans connecting reading, coding, projects and knowledge retention |
| Saving bookmarks you never revisit | Notes and scheduled active recall |
| Comparing arbitrary points | An explainable XP ledger and verified competition results |
| Keeping a successful routine to yourself | Publish a completed plan with an honest reflection for other developers |

## What you can do

### 01. Today — a personal engineering workspace

Start your day with your active learning plan, recommended technical reading, coding practice, due flashcards, learning streak and progress. Choose a daily time budget and work through a focused set of tasks. When you adopt a plan, its next unfinished day becomes your daily focus.

### 02. Tech Feed & Tech Reels — stay ahead without the noise

Discover technology news, engineering blogs, newsletters, framework releases and useful technical discussions in a single feed. Tech Reels adds an Instagram-inspired vertical reading experience: swipe or scroll through short, attributed tech updates, save interesting stories and open the original articles for depth.

<p align="center"><img src="artifacts/mobile-screens/reels.png" alt="Vertical Tech Reels screen" width="35%"></p>

- Filter by interests such as backend engineering, AI, databases, system design and frontend.
- Browse recent or trending items; like, save and share content.
- Connect articles to your learning plans, notes and revision queue.
- Prefer public APIs and authorized RSS/Atom feeds; show publication dates, source links and cached-content status.
- Keep the reading experience usable when a provider is unavailable.

The feed combines Heap Heap Hurray, [React](https://react.dev/blog), technology releases from the [Press Information Bureau](https://www.pib.gov.in/), the [Hacker News API](https://github.com/HackerNews/API) and [Forem / DEV API](https://developers.forem.com/api/v1). Curated reading sources include [The Pragmatic Engineer](https://blog.pragmaticengineer.com/), [ByteByteGo](https://blog.bytebytego.com/), [Martin Fowler](https://martinfowler.com/), [Microsoft .NET Blog](https://devblogs.microsoft.com/dotnet/) and [Cloudflare Blog](https://blog.cloudflare.com/). Availability, quotas and content-use permissions must be checked before enabling each source.

### 03. Coding Practice & Roadmaps — learn the pattern, not just the answer

Keep track of [LeetCode](https://leetcode.com/) and [NeetCode](https://neetcode.io/roadmap) practice in a single place. Organize problems by patterns, difficulty and topic; record attempts and compare your own solutions and their time/space complexity. Use hints and a revision queue to strengthen independent problem-solving.

The engineering roadmaps extend beyond DSA into backend, databases, distributed systems, cloud, frontend, operating systems, networking, AI and software quality.

**Integration principle:** one canonical problem can link to both providers without counting twice. The initial experience uses links and personal progress tracking. Automatic external account synchronization is conditional on a supported, authorized integration; no scraping or shared credentials are required.

In **Learning Roadmaps → NeetCode** and **Coding Practice → NeetCode**, select Blind 75, NeetCode 150, NeetCode 250, NeetCode All, or Core Skills. Core Skills includes SQL, machine learning, and design patterns. DevOrbit matches synced LeetCode and imported NeetCode progress by problem ID across overlapping collections. The roadmap also links to NeetCode’s courses, cheat sheets, and company-tagged problems.

Link your LeetCode username under **Settings & Integrations → Connectors**, then select **Sync practice** in Coding Practice. DevOrbit saves your public profile, progress totals, recent attempts and acceptances, 2024 activity calendar, language and topic counts, badges, and contests. Recent acceptances mark their matching problems solved. For an older solve, open the problem in DevOrbit and select **Mark solved**. To keep your own accepted code, open **View LeetCode submissions**, then paste the code into the **Solution editor** and save a version.

### 04. Plan Mode — the heart of DevOrbit

Adopt a structured plan, customize it for your goals, or build one from scratch. Each day combines actionable reading, study, coding, building, review and quiz tasks. Progress is tracked task by task, and the next unfinished day is reflected on Today.

<table>
  <tr>
    <td width="50%"><img src="artifacts/mobile-screens/discover-plans.png" alt="Plan discovery gallery"><br><strong>Discover a learning plan</strong></td>
    <td width="50%"><img src="artifacts/mobile-screens/plan-workspace.png" alt="Day-by-day active learning plan"><br><strong>Follow a daily schedule</strong></td>
  </tr>
</table>

- Adopt, pause, switch and resume plans without losing progress.
- Build or clone a plan with 1–90 days, daily tasks, time estimates and resource links.
- Track required task completion separately from the underlying learning activity.
- Complete a plan and publish it with a reflection on what worked, its prerequisites and limitations.
- Import/export portable JSON schedules without exposing private notes, code or personal progress.
- Preserve adopted plan versions when the original creator edits a template.

#### Learning availability and Flexible plan editing

Plans now bring the goal, day-by-day activities, learning windows, reminders and session suggestions together. Open **Plans → Edit availability** to choose selected days, a start time and a custom duration in hours/minutes. Presets include 1, 2, 3 and 5 hours. Windows are shared across plans; the plan pinned to Today uses the next window. Quiet hours and reminders are optional.

Open an enrolled plan's **Today** tab to prepare a session from its original unfinished activities. Choose a shorter or custom duration, preview relevant due review suggestions, and start, pause or end a session. Completing a session activity updates the same plan task. Breaks and review records are separate from the plan's task count. **Schedule** retains the day browser and task checklist.

For **Flexible** plans, select any day in Schedule and choose **Edit this day** to change its topic, add/remove/reorder activities, update time estimates or resource links. This includes today and future days. **Add plan day** extends the schedule. Stable task identities and edit-version checks protect saved progress. Completed activities must be reopened before changing or removing them. Future tasks can be edited immediately; their completion still opens on the scheduled date. Drip keeps its existing daily completion and read-only history rules.

The **Suggestions** tab is the extension point for future AI recommendations. Current suggestions use relevant due reviews from actual learning history and require a preview; no model-generated plan changes are applied automatically.

In-app reminders work in guest and account workspaces. Background mobile notifications reuse the existing Expo push device registration and authenticated `/api/v1/revision/dispatch` scheduler. Run it every minute for learning-window reminders; quiet hours, started sessions, completed plans, snooze and skip are respected. Only one device receives each plan reminder. Configure the API's `CRON_SECRET` and native Expo credentials as described in [the mobile setup guide](mobile%20app/README.md#daily-revision-push). No background web push is configured by this change.

Run `npm run test:planning` and `npm run test:planning:browser` for model and web interaction checks. In `mobile app`, run `npm run build:web` followed by `npm run test:planning` for the native UI's browser export checks.

#### Eight curated starter plans

The repository includes the original seed catalog: **8 plans, 163 learning days and 519 tasks**. These are original DevOrbit schedules inspired by publicly available learning resources, not official courses or guaranteed outcomes.

| Plan | Duration | Daily effort | Focus |
| --- | ---: | ---: | --- |
| Developer Edge | 30 days | 60 min | Balanced engineering growth |
| DSA Pattern Sprint | 21 days | 60 min | Interview problem-solving |
| Backend Engineering Lab | 28 days | 60 min | ASP.NET Core APIs and persistence |
| System Design Lab | 28 days | 60 min | Architecture and distributed systems |
| SQL & Database Performance | 14 days | 60 min | Indexes, query plans and transactions |
| Applied AI Engineering | 21 days | 60 min | LLMs, retrieval, tools and evaluation |
| Open Source Starter | 14 days | 60 min | Understanding codebases and preparing a contribution |
| Tech Radar | 7 days | 30 min | A sustainable daily reading habit |

**Example: Day 1 of Developer Edge**

| Activity | Time |
| --- | ---: |
| Read two recent tech headlines | 10 min |
| Study hash maps and frequency counting | 15 min |
| Attempt Two Sum | 25 min |
| Record your reasoning and review the concept | 10 min |

Learning plans connect to established references such as [NeetCode](https://neetcode.io/roadmap), [Microsoft Learn](https://learn.microsoft.com/en-us/training/modules/build-web-api-aspnet-core/), [System Design Primer](https://github.com/donnemartin/system-design-primer), [PostgreSQL documentation](https://www.postgresql.org/docs/current/tutorial.html), [Hugging Face Learn](https://huggingface.co/learn) and [GitHub Docs](https://docs.github.com/en/get-started/exploring-projects-on-github/contributing-to-open-source).

### 05. Knowledge Vault, Daily Revision & AI Mentor

Turn what you consume into knowledge you can recall. Save technical notes, code snippets, trade-offs and mistakes; turn them into flashcards and review them at scheduled intervals. Keep a personal library of books, documentation, papers and talks, and connect practical projects to the topics you study.

In **Revision → Problems**, add a LeetCode URL or pick suggestions from your DevOrbit attempts, the LeetCode **Sync practice** action, or a JSON activity import. Download the example from Revision for the file format. Review using Quick Recall, Deep Revision, Flashcards, or Re-solve. Your confidence rating sets the next due date, and **Reviewed** shows recall by topic. The mobile app has the same tools in **Review**.

AI Mentor offers concept explanations, progressive DSA hints, solution feedback, and revision prompts when Cloudflare Workers AI is configured.

### 06. Developer Community — grow together

Find developers with similar interests, send friend requests, share successful plans, explore profiles and challenge friends to improve together. Profiles and competitive rankings respect explicit privacy and visibility settings.

### 07. Battle Arena — turn learning into competition

Challenge a friend in a timed technical contest. Both players receive the same challenge version and rules. The server manages deadlines and scores answers.

| Mode | Challenge | Initial target duration |
| --- | --- | ---: |
| Tech Quiz | Answer technical questions | 3 min |
| Bug Hunt | Identify defects in code | 5 min |
| System Design | Evaluate architectural choices | 8 min |

Timed Tech Quiz, Bug Hunt, and System Design matches are available between accounts. Coding duels are planned.

### 08. Leaderboards & Growth Analytics

Measure consistency, completed plans, coding attempts, revisions, learning time and competitive results. The leaderboard supports overall, weekly and friends-only rankings, with a transparent score breakdown. Personal learning history is valuable even when it does not earn competitive XP.

The server applies daily XP caps and derives competitive rankings from workspace activity and eligible battle results.

### 09. GitHub Explore, Learning Library & Build Projects

Discover useful open-source repositories, explore engineering resources and record practical projects. The GitHub integration uses the GitHub API for public repository data, subject to rate limits. Project tasks and links provide evidence of applied learning, not just reading activity.

### 10. Authentication & personalization

Supabase Auth supports email registration, account recovery, and configured Google and GitHub sign-in. A verified account is required for protected community actions.

## Architecture

| Area | Implementation |
| --- | --- |
| Web app | React, React Router, and Vite in `src/` |
| HTTP API | Express in `server/`, mounted at `/api/v1`; Vercel uses `api/handler.js` |
| Sign-in | Supabase Auth verifies identities and manages server-side session cookies |
| Persistence | Guests use browser storage. Signed-in workspaces and community records use MongoDB. |
| Learning rules | `shared/model.js` validates and applies workspace actions in the browser and on the server. The starter curriculum is in `shared/plans.json`. |
| External data | The server fetches and caches Tech Feed sources, queries GitHub, and calls Cloudflare Workers AI when configured. |

See the [OpenAPI contract](openapi.json) for routes and request formats. Vercel rewrites for the API and web routes are in [vercel.json](vercel.json).

## Verify changes

```sh
npm run build
npm test
```

For the browser smoke suite, install Chromium with `npx playwright install chromium`, keep `npm run dev` running, and execute `npm run test:browser` from another terminal.

For the integration suite, start local MongoDB with `docker compose up -d mongo` and run `npm run test:mongo`. The suite uses a temporary database and a local Supabase test double. Set `MONGODB_TEST_URI` if your test database server uses a different address.

The [Verify DevOrbit workflow](.github/workflows/verify.yml) runs the build and all three suites on pull requests.

## Development roadmap

- Improve production observability, accessibility coverage, and service resilience.
- Explore real-time battle updates and isolated code execution for programming duels.
- Explore group plans and additional practice integrations.

## Contributing

This project is intended to welcome feedback from developers who care about continuous learning and practical engineering. If the repository is published for contributions, useful starting points include:

- Suggest a high-quality public technical source or an original learning plan, with attribution.
- Improve accessibility, keyboard navigation, responsive layouts or the reader experience.
- Propose tests for plan versioning, idempotency, battle reconnects and data ownership.
- Build original coding or quiz challenges with clear explanations and appropriately licensed content.
- Review the architecture and raise specific reliability or security concerns.

Before making a substantial change, discuss its scope with the maintainer. Keep pull requests focused, document trade-offs, include tests for behavior changes and never commit secrets, scraped proprietary content or personal learning data. A formal contribution policy and issue templates can be added when the production repository is ready.

## Acknowledgements & content policy

DevOrbit draws inspiration from the developer learning ecosystem, including Hacker News, DEV Community, LeetCode, NeetCode, roadmap.sh, Microsoft Learn, GitHub Docs, PostgreSQL documentation, Hugging Face and the System Design Primer. These are independent services and resources; DevOrbit is not affiliated with or endorsed by them. External content remains subject to its original provider's terms and rights. The application is designed to link to authorized material, not bypass paywalls or reproduce proprietary courses.

## License

A repository license has not been selected yet. Until a license is added, do not assume the code is open-source licensed. Select and include the appropriate license before inviting public code contributions or distributing a production version.

---

<div align="center">
  <strong>DevOrbit</strong><br>
  Read. Learn. Practice. Build. Compete. Evolve.<br><br>
  <em>Small, consistent learning habits. Stronger engineering skills.</em>
</div>

## Daily Tech Briefing and Tech Reels

Open **Daily Tech Briefing** from Today or Tech Feed on either client. The web route is `/app/feed?view=briefing`. Choose briefing topics under Settings → Preferences. Recent stories and public GitHub releases share one edition. Reels open with metadata or a permitted cached excerpt. Choose **Load excerpt** for a preview or open the reader for passage questions.

Scheduled notifications default off. See [delivery prerequisites and verification](docs/orbit-radar-operations.md#daily-briefing-and-tech-reels).

## Story intelligence

Tech Feed groups related coverage within the current snapshot. Expand a story to open each publisher’s article or community discussion independently. Saved and Read keep individual entries. Plan matches run locally on web and mobile, even with AI switched off.

Shared AI excerpts require a separate publisher review and daily budget. Interactive reader questions retain their existing Pro and credit checks. See [story intelligence operations](docs/orbit-radar-operations.md#story-intelligence-and-enrichment).

## GitHub Open Source Radar

In **GitHub Explore → Radar**, browse public projects matched to your stack and learning interests, compare observed star gains and losses, or view followed releases. Use **Follow releases** on live search results or Radar cards. Saving a study note or pinning a collection stays independent. Guests follow locally within the shared pool. Sign in to request background checks for other public projects.

The existing daily job also refreshes Radar. GitHub credentials are optional. See the [operations guide](docs/orbit-radar-operations.md#github-open-source-radar) for observation timing, quotas, retention and validation.

## Daily Tech Feed sync

The default RSS selection is `react,pib`. An explicit server-side `RADAR_SOURCE_IDS` value overrides it, including an empty value. See the [publisher review](docs/orbit-radar-operations.md#publisher-review--1-january-2027) for terms, attribution and rollback.

Set production MONGODB_URI and CRON_SECRET (a long random secret) in Vercel and redeploy. The daily job calls GET /api/feed-sync at 02:00 UTC with the Vercel bearer token. In Observability → Schedules, run daily-feed-sync and check the execution history. Verify each source in /api/v1/articles?mode=latest. The job needs MongoDB so web and mobile readers can share the snapshot even after a cold start.

Tech Feed checks the first page every 15 minutes. Only due providers refresh. Failed requests keep the previous stories and retry on a later check after backoff. A MongoDB lease coordinates instances. Local development without MongoDB uses a process cache. See [Orbit Radar operations](docs/orbit-radar-operations.md) for the source review gate, configuration, tests and rollback.
