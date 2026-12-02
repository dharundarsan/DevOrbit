<div align="center">
  <img src="public/devorbit.svg" alt="" width="64" height="64">
  <h1>DevOrbit</h1>
  <p><strong>Your entire developer universe.</strong></p>
  <p>Learn, practice, build, and connect with other developers in one workspace.</p>
  <p>
    <img alt="Status: Interactive prototype" src="https://img.shields.io/badge/status-interactive%20prototype-8B5CF6?style=flat-square">
    <img alt="Product specification: complete" src="https://img.shields.io/badge/specification-available-64748B?style=flat-square">
    <img alt="Learning plans: 8" src="https://img.shields.io/badge/learning%20plans-8-16A34A?style=flat-square">
    <img alt="Learning tasks: 519" src="https://img.shields.io/badge/learning%20tasks-519-16A34A?style=flat-square">
  </p>
  <p><a href="#try-the-prototype">Explore the demo</a> · <a href="#what-you-can-do">Features</a> · <a href="#architecture">Architecture</a> · <a href="#development-roadmap">Roadmap</a> · <a href="#contributing">Contribute</a></p>
  <img src="reference/screens/devgrowth-preview.png" alt="DevOrbit's desktop learning dashboard, shown in the original DevGrowth prototype" width="100%">
</div>

> **Project status:** DevOrbit is currently an interactive web prototype backed by a detailed product and engineering specification. The production React/.NET application, real authentication, shared multiplayer services and server-side persistence are planned, not yet shipped. Screenshots retain the original working name, DevGrowth. Sample activity and leaderboard values are illustrative.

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

The following describes the intended product experience. See [Implementation status](#implementation-status) for the distinction between the current demo and production features.

### 01. Today — a personal engineering workspace

Start your day with your active learning plan, recommended technical reading, coding practice, due flashcards, learning streak and progress. Choose a daily time budget and work through a focused set of tasks. When you adopt a plan, its next unfinished day becomes your daily focus.

### 02. Tech Feed & Tech Reels — stay ahead without the noise

Discover technology news, engineering blogs, newsletters, framework releases and useful technical discussions in a single feed. Tech Reels adds an Instagram-inspired vertical reading experience: swipe or scroll through short, attributed tech updates, save interesting stories and open the original articles for depth.

<p align="center"><img src="reference/screens/devgrowth-v2-reels.png" alt="Vertical Tech Reels screen" width="85%"></p>

- Filter by interests such as backend engineering, AI, databases, system design and frontend.
- Browse recent or trending items; like, save and share content.
- Connect articles to your learning plans, notes and revision queue.
- Prefer public APIs and authorized RSS/Atom feeds; show publication dates, source links and cached-content status.
- Keep the reading experience usable when a provider is unavailable.

Initial content integrations are the [Hacker News API](https://github.com/HackerNews/API) and [Forem / DEV API](https://developers.forem.com/api/v1). Curated reading sources include [The Pragmatic Engineer](https://blog.pragmaticengineer.com/), [ByteByteGo](https://blog.bytebytego.com/), [Martin Fowler](https://martinfowler.com/), [Microsoft .NET Blog](https://devblogs.microsoft.com/dotnet/) and [Cloudflare Blog](https://blog.cloudflare.com/). Availability, quotas and content-use permissions must be checked before enabling each source.

### 03. Coding Practice & Roadmaps — learn the pattern, not just the answer

Keep track of [LeetCode](https://leetcode.com/) and [NeetCode](https://neetcode.io/roadmap) practice in a single place. Organize problems by patterns, difficulty and topic; record attempts and compare your own solutions and their time/space complexity. Use hints and a revision queue to strengthen independent problem-solving.

The engineering roadmaps extend beyond DSA into backend, databases, distributed systems, cloud, frontend, operating systems, networking, AI and software quality.

**Integration principle:** one canonical problem can link to both providers without counting twice. The initial experience uses links and personal progress tracking. Automatic external account synchronization is conditional on a supported, authorized integration; no scraping or shared credentials are required.

In **Learning Roadmaps → NeetCode** and **Coding Practice → NeetCode**, select Blind 75, NeetCode 150, NeetCode 250, NeetCode All, or Core Skills. Core Skills includes SQL, machine learning, and design patterns. DevOrbit matches synced LeetCode and imported NeetCode progress by problem ID across overlapping collections. The roadmap also links to NeetCode’s courses, cheat sheets, and company-tagged problems.

To recover older LeetCode solves, record a Network capture while signed in and visit the solved progress pages or a problem’s Submissions tab. Open an Accepted submission to include its code. Export a sanitized HAR with response content. Use **Solution versions → Sync LeetCode status or code** on the problem page or add the HAR under **Platform links and sync** and choose **Sync practice** to import multiple problems.

### 04. Plan Mode — the heart of DevOrbit

Adopt a structured plan, customize it for your goals, or build one from scratch. Each day combines actionable reading, study, coding, building, review and quiz tasks. Progress is tracked task by task, and the next unfinished day is reflected on Today.

<table>
  <tr>
    <td width="50%"><img src="reference/screens/devgrowth-v3-plans.png" alt="Plan discovery gallery"><br><strong>Discover a learning plan</strong></td>
    <td width="50%"><img src="reference/screens/devgrowth-v3-active-plan.png" alt="Day-by-day active learning plan"><br><strong>Follow a daily schedule</strong></td>
  </tr>
  <tr>
    <td><img src="reference/screens/devgrowth-v3-builder.png" alt="Custom plan builder"><br><strong>Design your own plan</strong></td>
    <td><img src="reference/screens/devgrowth-v3-community.png" alt="Community plan sharing gallery"><br><strong>Share what worked</strong></td>
  </tr>
</table>

- Adopt, pause, switch and resume plans without losing progress.
- Build or clone a plan with 1–90 days, daily tasks, time estimates and resource links.
- Track required task completion separately from the underlying learning activity.
- Complete a plan and publish it with a reflection on what worked, its prerequisites and limitations.
- Import/export portable JSON schedules without exposing private notes, code or personal progress.
- Preserve adopted plan versions when the original creator edits a template.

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

The planned AI Mentor is contextual: explain concepts with code, offer progressive DSA hints, review user-authored solutions and generate revision questions. AI is an aid to independent thinking, not an answer button or a prerequisite for basic learning features.

### 06. Developer Community — grow together

Find developers with similar interests, send friend requests, share successful plans, explore profiles and challenge friends to improve together. Profiles and competitive rankings respect explicit privacy and visibility settings.

<p align="center"><img src="reference/screens/devgrowth-v2-friends.png" alt="Developer discovery and friend requests" width="85%"></p>

### 07. Battle Arena — turn learning into competition

Challenge a friend in a timed technical contest. Both players receive the same challenge version and rules. The production design uses server-authoritative deadlines and judging rather than trusting client timers or claimed scores.

<p align="center"><img src="reference/screens/devgrowth-v2-battles.png" alt="Battle Arena with different technical challenge types" width="85%"></p>

| Mode | Challenge | Initial target duration |
| --- | --- | ---: |
| Coding Duel | Solve an original programming problem against hidden tests | 15 min |
| Tech Quiz | Answer technical questions | 3 min |
| Bug Hunt | Identify defects in code | 5 min |
| System Design | Evaluate architectural choices | 8 min |
| SQL, optimization & AI battles | Additional planned competition formats | Later |

Solo practice is separate from competitive matches. Real coding duels require an isolated execution service; the current prototype does not run untrusted code or connect two real players.

### 08. Leaderboards & Growth Analytics

Measure consistency, completed plans, coding attempts, revisions, learning time and competitive results. The proposed leaderboard supports overall, weekly and friends-only rankings, with a transparent score breakdown. Personal learning history is valuable even when it does not earn competitive XP.

<p align="center"><img src="reference/screens/devgrowth-v2-leaderboard.png" alt="Overall leaderboard and XP rankings" width="85%"></p>

The production scoring policy is designed to prevent farming points through repeated clicks. See the [PRD](DevGrowth-PRD.md) for event eligibility, daily caps, tie-breaking and abuse controls.

### 09. GitHub Explore, Learning Library & Build Projects

Discover useful open-source repositories, explore engineering resources and record practical projects. The planned GitHub adapter uses the official API for available public repository data, subject to rate limits. Project tasks and links provide evidence of applied learning, not just reading activity.

### 10. Authentication & personalization

The reference interface includes sign-in, registration, Google sign-in, password visibility and account recovery. The production design uses ASP.NET Core Identity and Google OpenID Connect with verified identities, secure server-managed sessions and account-level data isolation. Guests can explore the product without accessing protected social actions.

<p align="center"><img src="reference/screens/devgrowth-v2-login.png" alt="Login and Google sign-in interface prototype" width="85%"></p>

## Architecture

The production architecture is designed as a **modular monolith with isolated background and execution workloads**. This keeps deployment and transactions manageable while maintaining explicit domain boundaries. It avoids prematurely splitting the product into microservices.

```mermaid
flowchart TB
    U[Developer web browser] --> W[React and TypeScript SPA]
    W -->|HTTPS REST| API[ASP.NET Core API]
    W <-->|SignalR| RT[Realtime hubs]
    RT --> API
    subgraph Core[Modular monolith]
        API --> ID[Identity and profiles]
        API --> CT[Content and reading]
        API --> LP[Learning and plans]
        API --> CB[Community and battles]
        API --> XP[XP and analytics]
        API --> AI[AI mentor]
    end
    ID --> DB[(PostgreSQL)]
    CT --> DB
    LP --> DB
    CB --> DB
    XP --> DB
    AI --> DB
    DB <-->|Durable jobs and outbox| WK[Background worker]
    WK --> FEED[Authorized RSS and public APIs]
    WK --> J[Isolated code judge]
    ID <-->|OpenID Connect| GO[Google Identity]
    AI --> LLM[Optional LLM provider]
```

*Target design, not a diagram of an already deployed system.*

### Proposed technology stack

| Layer | Technology | Why |
| --- | --- | --- |
| Frontend | React, TypeScript, Vite | Typed, responsive component-based workspace |
| UI & visualizations | Tailwind CSS, shadcn-style components, React Flow, charts | Consistent UI and interactive learning graphs |
| Code editor | Monaco or equivalent | Familiar code authoring experience |
| API | ASP.NET Core Web API | Modular backend, typed contracts and authorization |
| Data access | EF Core + PostgreSQL | Transactions, relational integrity, migrations and full-text search |
| Identity | ASP.NET Core Identity + Google OIDC | Email/password and federated identity |
| Realtime | SignalR | Match state, friend requests and notifications |
| Background work | Durable .NET jobs or Hangfire | Ingestion, retries, grading dispatch and email |
| Execution | Dedicated, strongly isolated judge | Safely evaluate untrusted submissions |
| AI | Configurable LLM provider | Optional contextual explanation and hints |
| Infrastructure | Docker Compose for development; managed deployment | Reproducible environment with observable services |

Redis and a separate search system are optional scaling steps, not prerequisites for launch. Choose supported runtime versions and pin dependencies during implementation.

## Engineering decisions worth exploring

DevOrbit is intended to exercise the same kinds of engineering problems encountered in production systems. The following are design requirements and planned implementation approaches, not claims of completed benchmarks or deployed services.

### Versioned learning plans and reproducible progress

Publishing should not change another developer's ongoing learning schedule. A plan version is immutable once adopted or published. An enrollment points to a specific version, and completions are keyed to stable task IDs. A database constraint enforces at most one active enrollment per user; paused enrollments retain their progress.

```mermaid
erDiagram
    USER ||--o{ ENROLLMENT : adopts
    PLAN ||--o{ PLAN_VERSION : has
    PLAN_VERSION ||--o{ PLAN_DAY : contains
    PLAN_DAY ||--o{ PLAN_TASK : contains
    PLAN_VERSION ||--o{ ENROLLMENT : snapshots
    ENROLLMENT ||--o{ TASK_COMPLETION : tracks
    PLAN_TASK ||--o{ TASK_COMPLETION : references
    ENROLLMENT ||--o| PUBLICATION : can_publish
```

The trade-off is extra versioned data in exchange for deterministic progress, safe editing and reproducible schedules. Completion is computed from required tasks, not a mutable client-supplied percentage.

### Resilient content ingestion

Feed adapters fetch content asynchronously and normalize timestamps, canonical URLs, source attribution and permitted text. Deduplication uses stable provider IDs and canonical URLs with database constraints. Retries, bounded fetches, conditional requests and a last-good cache prevent a failed publisher from taking down the reading experience. AI summaries must never block ingestion or be presented as original reporting.

### Real-time battle lifecycle and reconnects

```mermaid
stateDiagram-v2
    [*] --> Invited
    Invited --> Accepted
    Invited --> Declined
    Invited --> Expired
    Accepted --> Lobby
    Lobby --> Running: Both players ready
    Lobby --> Canceled: Ready timeout
    Running --> Judging: Submit or deadline
    Running --> Forfeited
    Judging --> Completed
    Judging --> Canceled: Infrastructure failure
    Completed --> [*]
    Declined --> [*]
    Expired --> [*]
    Canceled --> [*]
    Forfeited --> [*]
```

SignalR delivers events to authorized participants; HTTP snapshots reconcile the state after reconnect. The server owns timestamps, challenge version, transition validation and final score. Submissions received after the deadline are rejected. Competing clients do not receive hidden test data or each other's private code.

### Idempotent XP and consistent leaderboards

A finalized result and its eligible XP events are written transactionally. Each ledger event has a unique `(user_id, event_type, event_key, rule_version)` key. Duplicate requests or retried messages cannot create another reward. An outbox or durable equivalent propagates updates; rankings are derived from the ledger, with auditable correction entries rather than destructive score edits.

| Proposed eligible action | XP |
| --- | ---: |
| Qualified distinct reading | +5 |
| Due flashcard review | +10 |
| Original judged DSA solve | +30 |
| Contested coding duel win | +50 |
| Contested technical quiz win | +30 |
| Contested bug hunt or design win | +40 |

These are proposed rules, with caps and eligibility checks. Manual external problem completion remains personal progress rather than verified global XP. Plan checkboxes do not award the same XP as their underlying activity.

### Security, privacy and trust

- Server-side authorization and resource ownership checks; secure cookies, CSRF defenses and email verification.
- Validated Google identity tokens and explicit account linking; no credentials or long-lived tokens in browser local storage.
- SSRF defenses, restricted outbound requests, sanitized upstream content and preserved source attribution.
- Private notes, code and attempts remain private; publishing exports schedules and reflections, not private evidence.
- Isolated code runner with no network or host secrets, non-root execution, restricted resources, ephemeral storage and enforced timeouts. Ordinary API containers are not a security boundary for executing arbitrary user code.
- Rate limits, moderation, audit logs, replay protection and abuse-aware scoring.

The execution sandbox is a release gate: if safe judging is unavailable, disable real coding duels rather than pretending to grade submissions.

### Quality and observability

The production plan includes unit tests for progress, XP and ranking rules; PostgreSQL integration tests for concurrency and constraints; two-account browser tests for friendships and battles; and adversarial sandbox tests. Structured logs, tracing, job lag, queue age, ingestion freshness, health checks and tested backups will support operations. Initial targets include p95 below 500 ms for ordinary internal API requests under a defined early-load workload and accessible responsive core flows. These are targets to measure, not achieved performance figures.

## Try the prototype

The repository bundle contains a self-contained HTML demo. No Node.js, .NET runtime, database or API key is necessary to explore its UI.

1. Extract the repository bundle or download the repository files.
2. Open [`reference/devgrowth-v3.html`](reference/devgrowth-v3.html) in Chrome or Edge.
3. Explore Today, Tech Reels, Coding Practice, Plans, Friends, Battle Arena and the leaderboard.
4. Adopt a plan, complete tasks, create a custom schedule, publish locally or try JSON import/export.

Alternatively, if Python 3 is installed, serve the repository directory locally:

```bash
python -m http.server 8080
```

Open `http://localhost:8080/reference/devgrowth-v3.html`. Use `python3` or `py` if that is how Python is installed on your machine.

The prototype uses browser-local data and may request public news APIs when network access allows. It has labeled fallback content and demonstration accounts, not a production authentication service. Do not enter real credentials or sensitive code into it. No live hosted URL is currently supplied.

### Repository contents

```text
README.md                         # Product overview and engineering design
DevGrowth-PRD.md                  # Complete build requirements and acceptance criteria
DevGrowth-PRD.docx                # Formatted editable specification
devgrowth-plan-seeds.json          # Canonical learning plan seed data
reference/
  devgrowth-v3.html                # Interactive UI prototype
  screens/                        # Screen design references
```

The existing PRD and assets retain their original `DevGrowth` filenames. A future production monorepo can separate `apps/web`, `services/api`, `services/worker`, `services/judge`, `tests`, and deployment configuration. Those production directories, migrations and commands are not present in this bundle.

### Production setup requirements

Once the backend is implemented, development will require a supported .NET SDK, Node.js, PostgreSQL and Docker. Provide `.env.example`, Docker Compose, migrations, seed commands, OpenAPI documentation and automated test commands as part of the implementation. Secrets such as Google OAuth client credentials, the database connection, mail provider keys and optional LLM keys must stay server-side. The demo does not require them.

## Implementation status

| Capability | Current prototype | Production target |
| --- | --- | --- |
| Dashboard, notes, coding tracker and revision | Interactive local flows | Persistent per-user data |
| Tech Feed and Reels | Public API requests with fallback; live service not verified | Background ingestion, freshness and attribution |
| Plans, builder and sharing | 8 templates, local progress, JSON exchange | Versioned persistence, moderation and shared publications |
| Friends and profiles | Simulated locally | Real account discovery, requests and privacy |
| Battle Arena | Local graded quiz-style practice and editor preview | Multi-user matches and secure judging |
| XP and leaderboards | Local demonstration | Transactional, server-authoritative ledger |
| Email and Google sign-in | UI demo | Actual verified authentication and sessions |
| LeetCode and NeetCode | Links and personal tracking | Same supported fallback; sync only if authorized |
| AI Mentor | Interface and example behavior | Configured AI provider with safeguards |
| Deployment and production tests | Not provided | CI, security checks, monitoring and deployment |

## Development roadmap

- [ ] **Foundation:** production app shell, PostgreSQL schema, account authentication, onboarding, profile settings and local development environment.
- [ ] **Learning core:** durable content adapters, reading and coding history, roadmaps, knowledge vault, review scheduling and Today dashboard.
- [ ] **Plan engine:** exact seed import, versioned enrollments, completion invariants, builder, publishing and portable exchange.
- [ ] **Community:** friend lifecycle, profiles, notifications, privacy, blocking and moderation.
- [ ] **Competition:** original challenges, SignalR state machine, isolated code judging, XP ledger and rankings.
- [ ] **AI and hardening:** configurable mentor, accessibility, security and load tests, CI/CD, backups, observability and deployment.
- [ ] **Later exploration:** group plans, creator ratings, adaptive schedules, authorized external sync, matchmaking and new battle formats.

The full [Product Requirements Document](DevGrowth-PRD.md) specifies the module boundaries, database entities, API endpoints, real-time events, requirements and release acceptance criteria. It is the implementation source of truth.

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
