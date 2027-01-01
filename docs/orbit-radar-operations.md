# Orbit Radar · Tech Feed operations

Phases 1 and 2 extend the existing articles API, reader, workspace and scheduled job. No new database or AI service is required. The default feed includes Hacker News, DEV Community, Heap Heap Hurray, React and PIB. Heap events remain available.

## Source review and rollout

1. Define the exact HTTPS URL, stable ID, publisher, cadence and category defaults in `server/feed-sources.js`. The built-in candidates use public endpoints. Review redirect hosts individually. Do not put credentials in URLs. Reject feeds that require unsupported licensing, authentication or attribution.
2. Run `node scripts/check-feed-sources.js dotnet react cloudflare` for a public network probe, or omit IDs to check every candidate. This command never imports articles or changes permissions. Inspect redirects, dates, allowed request frequency and size. The parser caps responses at 2 MiB, 30 entries and 48 nesting levels. It accepts RSS and Atom, excludes images and full bodies, and drops descriptions unless excerpt use is approved.
3. Record a publisher decision in the registry permissions map only after review. Require metadata rights, terms link, reviewer, review date and retention terms. Only onboard publishers compatible with the permanent saved archive and original-source attribution. Leave excerpts off unless specifically permitted. Publisher images stay disabled. Shared AI use requires the separate review below. Sources needing custom notices or removal rules require an implementation review first.
4. When the server-only `RADAR_SOURCE_IDS` is unset, it defaults to `react,pib`. An explicit list replaces these defaults. An empty string disables both RSS sources. Check deployment overrides before rollout. Unknown or unreviewed IDs have no effect. Verify the public articles API, web and Expo before expanding. New activations require no client allowlist.
5. Monitor the existing authenticated GET /api/feed-sync job and inspect the public source status in GET /api/v1/articles. The schedule remains daily at 02:00 UTC. Reads trigger due-only checks, with no guarantee of a specific polling frequency. A healthy no-op is successful. The authenticated response exposes counts, last attempt, HTTP status, duration in milliseconds and next due in epoch milliseconds. Added and duplicate counts compare against the previous provider snapshot, not lifetime archive totals. A 304 retains entries. An HTTP 429 defers checks until at least Retry-After and the failure backoff have passed.

### Publisher review · 1 January 2027

We checked the eleven candidate feeds against the requirement to display attributed metadata on both clients and preserve saved headlines indefinitely. These are engineering decisions based on public terms. A hold means we could not verify a compatible grant. Neither successful HTTP responses nor the availability of a feed alone establish archive rights.

| Candidate | Decision and evidence |
| --- | --- |
| React | Enabled. The [site repository](https://github.com/reactjs/react.dev#license) covers submitted content under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Preserve author credits, original link and license notice. |
| PIB | Enabled for the [English national release channel](https://www.pib.gov.in/ViewRss.aspx?lang=1&reg=1). The [copyright policy](https://www.pib.gov.in/ContentPage.aspx?lang=2&menuid=754&reg=48) permits accurate, prominently credited reproduction of PIB material and excludes third-party work. Accept only official release URLs and unchanged technology headlines. |
| Microsoft .NET | Hold. [Microsoft terms](https://www.microsoft.com/en-us/legal/terms-of-use/) include personal and noncommercial restrictions. No applicable developer blog exception verified. |
| Cloudflare | Hold. [Website terms](https://www.cloudflare.com/website-terms/) do not establish a perpetual blog syndication grant for this use. |
| InfoQ | Hold. The [publisher's distribution notice](https://www.infoq.com/terms-and-conditions) addresses unauthorized copying. Obtain syndication terms. |
| OpenAI | Hold. [Terms of use](https://openai.com/policies/terms-of-use/) restrict automated extraction. No applicable archive grant verified. |
| Google AI | Hold. [Google terms](https://policies.google.com/terms?hl=en-US) and [The Keyword](https://blog.google/) did not establish a blog redistribution license. |
| Google DeepMind | Hold. No separate [publisher grant](https://deepmind.google/) for archived redistribution verified under [Google terms](https://policies.google.com/terms?hl=en-US). |
| Hugging Face | Hold. The [public blog repository](https://github.com/huggingface/blog) and [service terms](https://huggingface.co/terms-of-service) did not establish an external blog archive license. |
| GitHub Blog | Hold. The [blog](https://github.blog/) and [GitHub terms](https://docs.github.com/en/site-policy/github-terms/github-terms-of-service) did not establish reuse rights for blog posts. GitHub API repository data is a separate integration. |
| AWS News | Hold. [AWS site terms](https://aws.amazon.com/terms/) limit commercial reproduction and downloading. |

All eleven endpoints returned parsable XML in at least one probe. OpenAI and DeepMind required retries. Local live discovery returned five healthy sources. React returned 24 dated items. PIB returned 20 releases and three passed the relevance filter. Counts are snapshots and can vary. The explicit English edition and region prevent PIB's language redirect. A valid channel with no matching technology releases can produce an empty result. Undated releases keep their first observation time and stay out of date-based briefings.

Both new integrations exclude excerpts, images, full text and AI processing. The React poll interval is three hours and PIB is six hours. Neither client needs a separate feed override.

## Persistence and recovery

The first refresh reads the existing public-news document in feed_cache. It adds group polling metadata and a 45-second owner lease in place. Article identity and the Mongo _id indexes are unchanged. The article archive has no TTL. Saved and Read retain the existing 300-ID archive retrieval limit. Guest stories remain local. Account choices are stored in preferences.feed via the feed-preferences workspace action. Existing local topics can be imported from Tune when no account choices exist.

To stop ingestion, remove the affected IDs from RADAR_SOURCE_IDS and redeploy all instances. This removes the source from discovery after refresh and preserves archived references. For a rights withdrawal also remove restricted fields from archived and cached records and review any exported copies. Disabling ingestion alone does not recall previously saved data. Before reverting to a legacy reader, restore a backed-up legacy public-news snapshot or regenerate it with the original providers only. Keep articles and workspaces. Never pass numeric RSS GUIDs to a legacy preview implementation.

## Verification

Use a local test MongoDB on loopback or set MONGODB_TEST_URI to a dedicated test deployment. Integration suites create isolated random databases and drop them after testing.

```powershell
npm test
node --test --test-force-exit tests/radar.mongo.js
node tests/mongo.integration.js
npm run build
npm --prefix "mobile app" run build:web
node tests/publishers.browser.js
node tests/radar.browser.js
node tests/article-reader.browser.js
node tests/reading-reels.browser.js
npm --prefix "mobile app" run test:article-reader
npm --prefix "mobile app" run test:reels
npm --prefix "mobile app" run test:smoke
```

The default UI CLI guest fixture omits articles. Use the focused suites above or connected mode with test data. Do not require live feeds for CI.

## GitHub Open Source Radar

The GitHub Explore Radar tab uses GET /api/v1/github/radar. GET /api/v1/github still provides interactive search. The workspace action repo-follow accepts a public numeric repoId, owner/repo name and enabled boolean. Follow up to 20 projects per workspace. Saving, pinning, unfollowing and removing study notes remain independent. The API returns shared public discoveries and the requesting account’s additional observations with private, no-store headers. Guest choices stay on device. An unobserved follow displays as pending.

### Refresh and data

- The protected feed-sync job and Radar reads share one MongoDB lease under feed_cache / github-radar. A successful refresh is due again after six hours. The configured schedule remains daily at 02:00 UTC so actual observations can be farther apart. Refresh in the UI rechecks the server cache. It cannot force GitHub polling.
- Each run requests up to 30 new projects from the last 30 days with over 50 stars, plus 30 older projects pushed within seven days with over 500 stars. Public, non-fork and non-archived search qualifiers restrict discovery. Numeric IDs deduplicate the results. React, ASP.NET Core, Node.js and TypeScript are monitored separately.
- Each run rotates through at most six additional distinct account follows and six discovery candidates for stable release checks. Actual intervals depend on the queue, upstream responses and available quota. The latest stable release is shown once with its publication and check dates. No push alerts are sent. Search and core API cooldowns are separate. A failed source can leave cached observations visible with their original dates.
- Optional GITHUB_TOKEN stays server-side. Use a public-read-only token. No token is necessary for guest use. See [GitHub REST rate limits](https://docs.github.com/en/rest/using-the-rest-api/rate-limits-for-the-rest-api) and [latest releases](https://docs.github.com/en/rest/releases/releases#get-the-latest-release).
- MongoDB creates repository_snapshots with a unique repoId + UTC six-hour bucket index and a 30-day TTL on observedAt. Each row records the observed star and fork counts, primary language, license, topics, last push and release metadata. Without MongoDB the discovery cache and comparison history last only for this server process.
- Growth compares the closest observation within two hours of 24 hours and four hours of seven days. Cards disclose the actual interval. Missing comparisons stay empty. A zero baseline has no percentage. The For you view scores stack, plan and feed interests, follows, push recency and observed growth. Growth views order by signed change. No generated baselines or historical star imports are used.

### Deployment and rollback

Deploy the server and indexes before updating clients. Test on an isolated MongoDB deployment, inspect the radar result in the authenticated sync response and confirm a second read does not trigger another refresh. Allow observation windows to accumulate before assessing growth. A Radar failure is isolated from article sync. On rollback deploy the previous clients and server together, leaving repository observations to expire and preserving workspace repoFollows, saved repositories and collections. There is no separate scheduled function to remove.

### Verification on 31 December 2026

Run the main unit and Mongo integration suites, then the focused checks below. The browser suite exercises web and Expo and writes its captures under tmp. No live GitHub credentials are required for automated tests.

```powershell
node --test --test-force-exit tests/github-radar.mongo.js
npm --prefix "mobile app" run build:web
node tests/github-design.browser.js
npm --prefix "mobile app" run test:github
npm --prefix "mobile app" run test:smoke
```

A separate unauthenticated live check in a temporary process returned 64 distinct repositories, eight stable releases and no fabricated comparisons. A preceding single request timed out. Live results vary. Production scheduling and physical device behavior remain unverified.

## Story intelligence and enrichment

### Discovery

Tech Feed requests coverage=grouped on web and native. The server compares normalized headlines, release or incident type, entity names, important terms, version numbers and publication time. A candidate has to match every current member of the group. The window is 72 hours with a maximum of eight articles per group. Undated articles and newsletters stay separate. This is a conservative heuristic. It can miss paraphrases or group similarly worded reports. Multiple reports are not independent confirmation.

The first matching result in feed order represents the group. Filtering precedes collapse, so a filtered publisher can lead its own story. Related references can include publishers outside the filter. Each reference keeps its own article ID, source URL, date and reader. Saved and Read never collapse. The article preview returns related coverage when the article is in the current snapshot. The storyId describes membership in that snapshot and can change as coverage evolves. Durable references always use article IDs. No story migration is required.

Clients can request coverage=all for every result with context or omit coverage for legacy listing. Reels keeps its existing independent queue. Plan matches use workspace data locally and never enter the shared model prompt.

### Publisher review and AI controls

Shared enrichment is off by default. No source in this checkout has been granted AI processing rights. Do not enable a publisher merely because an endpoint responds. Verify rights to send the excerpt to Cloudflare, store the derived selection and display attributed text. Require all review fields from the source activation guide plus excerpt and ai set to true and an aiReview evidence reference. Recheck every contributing provider for a merged URL. A restricted, unreviewed, ambiguous or sparse source is excluded. No additional article bodies are fetched.

After permission review set server-only CLOUDFLARE_ACCOUNT_ID, CLOUDFLARE_AI_TOKEN and RADAR_AI_DAILY_LIMIT. The limit counts inference attempts per UTC day, including invalid answers and transport failures. Zero disables generation and display. The authenticated feed-sync handler runs a maximum of five attempts under a 12-second inference deadline. It reports status and counts without returning source text. Article requests never generate shared summaries. Existing interactive Ask AI authorization and credit accounting remain separate.

The model selects a supplied source ID, one complete sentence, category, tags and a learning action. Validation checks those choices against permitted inputs. The UI displays the original sentence with attribution and a reviewed impact and practice prompt. This extractive design keeps free-form model claims out of the news feed. Read the original for qualifications and context. No tools or private workspace data are sent with this task.

MongoDB collection article_enrichments uses a unique version key for evidence, source policy, model and prompt. A one-minute job lease prevents duplicate processing. Invalid selections are withheld with a six-hour retry delay. Selections are revalidated on read and expire after 30 days. The radar_ai_usage collection holds the daily atomic counter. To roll back AI, set RADAR_AI_DAILY_LIMIT to zero and redeploy. Revoke the source policy and purge affected cached selections for removal requests. Existing links and revision references remain valid when grouping or AI is disabled.

### Verification on 31 December 2026

Use a dedicated test MongoDB. The following additions cover clustering, evidence validation, concurrent reservations, policy revocation, AI-off fallback, navigation, Pro access and credit regressions.

```powershell
npm test
node --test --test-force-exit tests/story.mongo.js tests/radar.mongo.js tests/github-radar.mongo.js
node tests/mongo.integration.js
npm run build
npm --prefix "mobile app" run build:web
node tests/radar.browser.js
node tests/article-reader.browser.js
node tests/contextual-ai.browser.js
node tests/credits.browser.js
npm --prefix "mobile app" run test:article-reader
```

The shared inference checks mock Workers AI and use synthetic publisher permissions. No live publisher text was submitted to a model. Production model quality, scheduling and physical device behavior require separate validation.

## Daily Briefing and Tech Reels

The in-app edition is available independently of push. Today and Tech Feed open `/app/feed?view=briefing` on web and the Briefing screen on mobile. `GET /api/v1/feed/briefing` returns shared public candidates from the ordinary feed snapshot and cached public GitHub releases. Clients select locally with the workspace timezone, plan and feed preferences. A briefing topic list narrows the edition. Each edition has up to six leads, two per publisher and three per section. At most one relevant unread item from 24–72 hours ago appears under an Earlier label. Observed-only dates and future items are excluded. Empty editions stay empty.

On a failed fetch, the running client can reopen a public headline cache less than 24 hours old. The copy excludes excerpts, related text, personalized rankings and account activity. The normal age and visibility checks still apply. Full article text and a cold offline app launch are outside this fallback. Reels request a preview only after **Load excerpt** or reader navigation. Passage questions use the current access and credit checks.

### Scheduled delivery

Keep `RADAR_BRIEFING_PUSH=false` on the daily-only deployment. To validate on staging, configure MongoDB, `CRON_SECRET`, Expo credentials and an authorized scheduler that calls `GET /api/v1/revision/dispatch` with the existing bearer secret every five minutes. Set the flag to true on staging. Enable device push and save separate briefing consent in Settings → Preferences. Test permission denial, Android channel creation, iOS delivery, locked and unlocked taps, owner changes, cancellation and receipt processing on physical devices before production rollout.

The dispatcher reads stored candidates only, skips empty or already-read editions, and claims one delivery per account and local date for the most recently registered active device. The default time is 09:00 with quiet hours from 22:00 through 07:00. Matching quiet boundaries disable quiet hours. Dispatch closes after 15 minutes or at local midnight. A skipped DST hour is missed and a repeated hour shares the same delivery key. Disabling consent suppresses future dispatches. In-flight Expo messages cannot be recalled. To roll back, set the flag to false and redeploy. Revision and learning reminders keep their own settings and records.

### Focused verification

Build both clients before the browser suite. Use a local test MongoDB and run the Vite suites sequentially.

```powershell
npm test
node --test --test-force-exit tests/briefing.mongo.js
node tests/mongo.integration.js
npm run build
npm --prefix "mobile app" run build:web
node tests/briefing.browser.js
node tests/reading-reels.browser.js
npm --prefix "mobile app" run test:reels
```
