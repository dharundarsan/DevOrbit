# Orbit Radar delivery plan

Planning baseline · 30 December 2026 · local checkout `bf07a8d` including in-progress web and native work. This is a proposal. No publisher, deployment, data migration or product change is enabled by this document.

## Product decision

Keep **Tech Feed** as the place to browse, **Today** as the place to decide what to learn, **Reels** as the short format and **GitHub Explore** as the place to follow projects. Use Orbit Radar as the name for the discovery capability across those screens. Keep Orbit Intelligence for explanations and next steps. No new navigation tab, standalone app or separate account.

The first useful release is phases 1–2. A developer following React and .NET can filter official updates alongside community discussion, see where a story came from, open the original and find a saved story again after the publisher goes offline. Ship this with two approved feeds if available. The engineering release can run against fixtures until permissions are established. Keep existing learning actions available throughout.

For example, a developer enrolled in a frontend plan sees a React release once even when Hacker News links to it. The card explains “Matches your frontend plan”, links to both references and keeps the original article ID. The reader offers a takeaway. Only a confirmed action creates a revision card. A later briefing can include the release without marking it read.

## What the checkout already does

| Area | Reuse | Change required |
|---|---|---|
| Ingestion | `server/content.js` handles HN, DEV, Heap Heap Hurray editions and a separate events result. It shares an in-process refresh, uses allSettled, and caches the public-news snapshot for 15 minutes healthy or 3 degraded. | A stale read can refetch every provider. Separate source freshness from the aggregate cache, keep events independent and coordinate across instances. |
| Identity and archive | URL normalization strips tracking keys, sorts queries and produces a 28-hex ID. Mongo bulk upserts add source names. Saved/read queries recover up to 300 IDs from the archive. | Keep this ID algorithm. Preserve provider-specific identifiers and permissions through merging. The 300-ID lookup cap is a retrieval limitation, not a retention rule. |
| Reader | Existing preview and open routes, safe original links and workspace interactions. | Preview currently falls through to HN for numeric IDs after special cases. Explicitly dispatch by provider before adding RSS. |
| Ranking | `shared/feed.js` supplies five modes, suggestions, guest snapshots and client ranking. `server/app.js` loads workspace data for Saved/Read. | Server slices 20 items before client ranking. Topic choices live separately in browser and native storage. Saved account records may only have IDs. Join permitted topic metadata server-side. |
| Learning | `studyCard`, `practiceNote`, reader takeaways, Vault, Smart Revision and daily reading already exist. | Keep daily reading exercises separate from dated news. Existing linked-card comparison includes note ID and exact fields, so it cannot alone prevent repeated concepts across stories. |
| Reels and AI | Both Reels implementations request a focused preview. `server/article-ai.js` checks access, selection and credits for interactive questions. | Avoid upstream preview fetches on swipe. Shared enrichment needs a separate processing budget and permission check. Preserve interactive entitlements. |
| Delivery | `api/feed-sync.js` requires GET, bearer CRON_SECRET and MongoDB. `vercel.json` declares daily-feed-sync at 02:00 UTC. Revision dispatch already has an authenticated route. | Confirm deployed schedule, plan limits, run history and function duration before promising intervals. No briefing dispatcher is configured here. |

## Source integration matrix

For current decisions see the [publisher review](orbit-radar-operations.md#publisher-review--1-january-2027). The following matrix records the initial one-off public GET checks on 30 December 2026. Counts are XML channel items observed in one response, not daily volumes. No external content was imported. These checks establish basic reachability and XML shape only. Terms, attribution, storage, permitted fields, AI rights, reliability and production-network access remain unverified. All new sources were disabled at this stage. Existing providers retain current behavior during the migration, with no expanded permissions.

| Candidate | Result | Decision |
|---|---|---|
| [Microsoft .NET](https://devblogs.microsoft.com/dotnet/feed/) | 200 RSS, 10 | First pilot, backend |
| [React](https://react.dev/rss.xml) | Proposed /blog/rss.xml returned 404. [Blog](https://react.dev/blog) advertises /rss.xml, 200 RSS, 24 | First pilot, frontend |
| [Cloudflare](https://blog.cloudflare.com/rss/) | 200 RSS, 20 | Alternate pilot, one feed for cloud and security |
| [InfoQ](https://feed.infoq.com/) | 200 RSS, 15 | Engineering coverage after syndication review |
| [OpenAI](https://openai.com/news/rss.xml) | 200 RSS, 1,492 | Measure byte and parse budgets before onboarding |
| [Google AI](https://blog.google/technology/ai/rss/) | Redirect to [new path](https://blog.google/innovation-and-ai/technology/ai/rss/), 200 RSS, 20 | Validate final path directly |
| [DeepMind](https://deepmind.google/blog/rss.xml) | 200 RSS, 100 | AI research |
| [Hugging Face](https://huggingface.co/blog/feed.xml) | 200 RSS, 100 | Blog only initially |
| [GitHub Blog](https://github.blog/feed/) | Redirect to [different host](https://blog.github.com/feed/), 200 RSS, 10 | Verify target ownership and allowlist |
| [GitHub repository search](https://api.github.com/search/repositories?q=react&per_page=1) | 200 JSON with total_count | Existing search. Check quota and storage terms before snapshots |
| [AWS News](https://aws.amazon.com/blogs/aws/feed/) | 200 RSS, 20 | Cloud coverage |
| [PIB](https://pib.gov.in/RssMain.aspx?ModId=6&Lang=1&Regid=1) | Redirect changed Lang=1 to Lang=2 and added reg=48. 200 RSS, 1 | Hold for language, region, freshness and relevance checks |

For each source, record the official discovery and terms links, review date, reviewer, permitted display/storage duration, excerpts, images, AI use, request limits, redirects and removal procedure. Require explicit metadata permission even for title and link display. Record failures with reasons. Add a manual `scripts/check-feed-sources.js` command using the same safe fetcher as production. Report status, final host, format, usable count, dates, validators and limits without logging bodies or credentials. Keep it outside CI and never turn a passing probe into automatic activation.

Later batches remain untested and disabled. Prioritize framework releases and engineering blogs, then research APIs and selected security advisories, then Indian technology, hardware and business coverage. Use official links for publishers without supported feeds. Keep TechCrunch on hold for restrictions review. Treat OSV as an explicit package lookup. Filter advisories by relevant stack and avoid bulk CVE ingestion. For India, require a technology topic and primary reference, label consultation, proposal, confirmed policy or enacted regulation only with evidence, otherwise show status unknown. Avoid inferring region from reader location.

## Implementation sequence and release gates

Each numbered phase depends on the preceding gate. Keep changes small enough to disable independently.

### 1. Make existing ingestion extensible

1. **Compatibility PR.** Add fixture coverage in `tests/feed.test.js` for current IDs, merged attribution, legacy Saved/Read, Heap events and archived preview. Refactor `server/content.js` to select HN and DEV explicitly, return metadata and original links for unknown or restricted sources. Test a numeric RSS GUID with zero HN calls. Keep existing `feedSnapshot()`, `listArticles()` and exports.
2. **Provider PR.** Add `server/feed-sources.js` with stable key, legacy name, type, exact endpoint, allowed hosts, categories, region, provenance, cadence, limits, authentication reference, rights and validation state. Register current adapters first. Add `server/feed/rss.js` for RSS 2.0 and Atom. Evaluate maintained namespace-aware XML parsers against fixtures before choosing one. Enforce HTTPS allowlists, public address validation at connection and every redirect, no credential forwarding, bounded redirects, decompressed bytes, time and item limits. Reject DTDs and external entities. Sanitize allowed excerpts, discard disallowed fields before persistence.
3. **Sync PR.** Add `server/feed/sync.js` using `server/store.js` database access. Start with a single expiring, owner-checked Mongo lease for aggregate refresh, bounded provider batches and allSettled. Fence late writers after lease expiry. Store validators, last success, attempt, next due, errors and last good items per source. 304 keeps items and advances check time. 429 respects Retry-After. Apply capped jittered backoff on failures. Never replace good data with a malformed or unexpectedly empty response. Limit nested HN requests too. Readers use cached data during refresh. Without Mongo, retain local in-process guest behavior and reject scheduled writes.
4. **Pilot PR.** Extend `api/feed-sync.js` so healthy no-op and 304 runs succeed. Report aggregate outcome and per-source status. Keep the daily job and bounded due-only refresh on demand. Target 30 minutes for HN, 1–3 hours for news/blogs and 6 hours for government/GitHub only when execution capacity allows. No timers. Pilot one approved source, then two.

**Gate** — Replay identical inputs twice, race two instances, expire a lease, fail one source and check saved originals after cache rotation. Test malformed XML, missing fields, unsafe redirects, private addresses, oversized data, injected HTML, 304/429, invalid cron auth and missing Mongo. No modified IDs, duplicate writes creating extra records or failure of independent sources.

### 2. Ship the improved Tech Feed

- Extend `shared/feed.js`, `shared/model.js` and a shared taxonomy module. Use deterministic topic rules with explicit aliases for C#, .NET, React Native and Node.js. Separate broad category, technology tags, region and content type. Keep existing fields, add providerId, provider references, categories, contentType, region and fetchedAt. Keep unknown metrics null. For undated items sort by first observation with a visible label and exclude from publication-based briefings. Update string date sorts, readMinutes and both clients’ zero-reaction fallbacks first.
- Extend workspace preferences with bounded topic/source choices and muted topics. Offer one-time import of local choices when the account has none. Preserve guest-local state and account isolation. Resolve archived interests using bounded article projections. Keep hidden items out of discovery and preserve read activity order.
- Rank the filtered candidate pool **before** slicing. Start For You with 35% interest/stack, 25% freshness, 15% within-provider engagement, 15% source quality and 10% active plan. Renormalize missing signals. Apply read downweighting and diversity. Use a fixed scoring time and stable ID tie-break. For guests use a bounded shared candidate batch ranked locally before display pagination. Keep Latest chronological and Trending independent of individual preferences. Avoid double ranking in clients.
- Update `src/feed.jsx`, `src/tech-feed.css`, `mobile app/src/reading.js`, `FeedView.js` and both article readers. Retain the five modes, search and Heap events. Put publisher, category, tags, region and type in a filter dialog or native sheet. Show active filters, last good sync, cached/partial states, retry and reset. Use current native v3 feed home, context actions and reader light/dark references with centralized tokens. Preserve legacy guest stories through `articleOptions()`.

**Gate** — A matching story originally beyond position 20 reaches page one. Test paging without duplicates, missing engagement, source aliases, cleared filters, offline archive, guest persistence and cross-device account preferences. Verify both clients with AI and GitHub credentials absent.

### 3. Add measured Open Source Radar

Extend `searchGitHub()`, `shared/github-explore.js`, `src/github-design.jsx` and native `GitHubDesign.js`. Keep interactive search. Schedule bounded shared searches for recently created and recently active older projects. Collect numeric repo ID, name, stars, forks, language, license, topics, pushedAt and observedAt. Deduplicate followed public repos before checking releases. Reuse optional GITHUB_TOKEN server-side and respect quota resets.

**Gate** — First observation says “Recently discovered”. Calculate signed 24-hour and seven-day differences only with observations near those boundaries, disclose actual intervals and omit percentages for zero baselines. Test gaps, renamed projects, lost stars, quota failure and repeat releases. Never mix raw stars with votes.

### 4. Group coverage and explain impact

Add `server/feed/clustering.js` using time, title, entity, version and event type. Retain individual articles and distinguish commentary from confirmation. Split conflicting versions and unrelated incidents. Add optional enrichment beside `server/article-ai.js` using the existing Workers AI client. Validate structured output with Zod, require permitted evidence and known source IDs, preserve uncertainty, prohibit tools and discard unsupported results. Cache by article/content version, policy, model and prompt version. Reserve a shared daily budget atomically. Never cache personal context in shared results.

**Gate** — Related references open separately. Denied, insufficient, adversarial or changed content cannot yield stale summaries. Concurrent requests produce at most one shared job per key. AI-off still shows deterministic plan matches.

### 5. Deliver Daily Briefing and Reels

Add `server/feed/briefing.js` for shared recent candidates and local-day selection using workspace timezone. Favor the last 24 hours, label older context, omit empty sections and choose one lead per event. Show source, date, reason, original and a learning action. Link from Today in `src/plans.jsx` and native `today.js` to `/app/feed?view=briefing` and its native equivalent. Avoid the existing article-detail path matcher. Keep `shared/daily-reading.js` independent.

Update `src/reading-reels.jsx` and native `ReadingReels.js` to use cached permitted summaries or metadata, neutral visuals and explicit reader actions. Keep like, save, share, skip, hide similar, eligible Ask AI and learning actions accessible. No provider requests on swipe.

Reuse device registration in `server/revision-push.js` and settings on both clients. Separate briefing consent, topics and delivery records from revision reminders. Default off. Offer 09:00 local after opt-in only when scheduling supports it. Respect quiet hours, DST, cancellation, empty editions and deep links. Defer urgent alerts until relevance and delivery reliability are demonstrated.

**Gate** — Test day boundaries, stale stories, no updates, duplicate sends, opt-out and offline reopen. Verify actual Expo delivery on devices before enabling push. Daily-only scheduling can ship the in-app briefing by itself.

### 6. Close the learning loop

Connect `src/article-reader.jsx`, native `ArticleReader.js`, Vault and revision screens to shared reader, contextual AI, flashcard identity and revision helpers. Offer an editable takeaway, linked note, optional card, plan link or practice task. Compare normalized concept and existing linked cards before confirmation. Offer to reuse an existing note. Keep source ID and original URL. Surface relevant actions via `shared/intelligence.js`, `server/intelligence.js`, `src/intelligence.jsx` and native `OrbitIntelligence.js`.

**Gate** — Saving or dismissing a suggestion creates no card. Repeating a confirmed action produces one card and preserves its due date, history and confidence. Verify the source opens after feed rotation.

### 7. Release progressively

Measure per-source attempts, successes, HTTP status, received/new/duplicate/invalid counts, latency, failures, backoff and next due from phase 1. Before expansion, load-test concurrent reads, database size, upstream requests and inference spend. Compare briefing opens, useful saves and confirmed learning actions against hides and repeated stories. Update README, environment examples, OpenAPI, operations notes and native implementation status. Recheck publisher policies before each activation.

## Contract, storage and rollback

- Keep `api/handler.js` routing and extend `GET /api/v1/articles` in `server/app.js` and `openapi.json`. Accept existing mode, source name, q, order and cursor plus category, tag, region and contentType. Return existing items, cursor, sources and conditional events. Add stable source keys, safe freshness details and optional facets. Distinguish rate limiting from availability of cached items. Keep disabled-source diagnostics internal. Bound inputs and rate-limit expensive paths.
- Keep old ID cursors working. Opt new clients into opaque cursors bound to filters, snapshot version, ranking time and last sort key. Return an explicit restart signal on expiry. Use private caching for account results. Keep preview, open and GitHub search contracts. Add briefing and GitHub discovery reads only in their respective phases. Inline related references until detail pagination is necessary.
- Reuse `articles` and `feed_cache`. Keep public-news readable during migration. Use prefixed source and lease records with existing _id uniqueness. Cap aggregate size and switch to a manifest of source records before approaching document limits. No TTL on the article archive. Add provider/date or category/date indexes only for measured archive queries. Use unique repo ID + UTC bucket for snapshots with proposed 30-day retention, unique version keys for enrichments and unique recipient + edition + local day for delivery. Start with derived clusters and briefing IDs in cache.
- Deploy tolerant readers before new writers. Test against a backup copy. Seed source records from public-news, compare old/new output in shadow mode and activate by server allowlist. Keep old clients on compatible fields. Reuse existing credentials. Proposed controls are `RADAR_SOURCE_IDS` (empty), `RADAR_AI_DAILY_LIMIT` (0) and `RADAR_BRIEFING_PUSH` (off). No new required secret.
- Roll back by disabling new sources, enrichment and dispatch, restoring the legacy snapshot and ranking path, then reverting code if needed. Keep user data, IDs and references. For revoked permission, block serving immediately, invalidate cached derivatives and remove affected fields under the removal policy. Preserve a minimal unavailable reference where permitted.

## Verification record

Baseline command run against the working tree on 30 December 2026

```powershell
node --test tests/feed.test.js tests/feed-ui.test.js tests/article-reader.test.js tests/article-ai.test.js tests/intelligence.test.js
```

19 passed, 0 failed. These cover existing behavior only. Endpoint probes above were separate. No deployment, Mongo integration, browser, native build or device checks performed for this planning change.

For implementation, extend those suites with mocked fixtures and run Mongo tests against an isolated database. Use focused reader, Reels, GitHub and Intelligence browser suites with data fixtures. Use the repository UI CLI for guest navigation with explicit assertions, desktop and 390px overflow checks. From `mobile app`, run `npm run build:web` before focused smoke, article-reader, Reels, GitHub and revision tests. Verify light/dark, accessibility and real-device gaps in `docs/mobile-design/implementation-status.md` after each UI batch. Record activation evidence and rollback rehearsal before production rollout.
