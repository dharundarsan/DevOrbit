# Interview preparation changes

The website keeps Today, plans, coding drills, revision and the engineering paths. Its default next step now follows the same unfinished activities as the plan session.

- **Day mismatch:** sessions intentionally catch up in prerequisite order. Today now follows that same day, while a separate note explains the calendar day. Selecting the calendar day opens its schedule without silently starting a different day's session. Paused sessions retain their focus across reloads and midnight.
- **Resource:** new and already-enrolled Hash map counting tasks link directly to [Hello Algorithms: Hash tables](https://www.hello-algo.com/en/chapter_hashing/hash_map/). Saved task IDs, positions and completion timestamps are retained; custom resource URLs are respected.
- **Duration:** the starter DSA sprint has exactly 21 days. An extended copy displays its actual length, such as “DSA Pattern Sprint · 26 days,” and explains the five additional days. No scheduled work is removed.
- **Learning flow:** Concept → Problem → Explanation → Revision. The explanation opens the matching reflection form, defaults to queuing revision, and completes the linked plan explanation task when saved. Future and read-only plan tasks retain their completion guards.
- **Interview goal:** role, interview date and daily minutes persist in workspace preferences. Today shows the countdown and one next session; the session budget uses the chosen daily time.
- **Role preparation:** DSA, backend/frontend engineering, system design and a self-guided role-specific mock. Mock reflections save to Knowledge Vault. Mocks do not claim automated evaluation.
- **Navigation:** Daily preparation, Learn & build, Discover, Community, Progress & settings. All existing destinations remain available, including in the mobile More menu.
- **Drills:** immediate textual and visual correct/incorrect feedback for all four modes, separate complexity feedback, retry, and the existing explanation and revision promotion.

## Validation

Passed:

```sh
npm run build
node --test tests/*.test.js
node tests/interview-prep.browser.js
node tests/planning.browser.js
node tests/practice.browser.js
git diff --check
```

87 model/API tests passed. Browser checks cover legacy enrolled data, catch-up, a 26-day extended copy, persisted role/date/time, session pause/reload, the linked explanation and revision flow, backend/system paths, a frontend mock reflection, correct and incorrect answers in all drill modes, retry, existing revision promotion, and responsive widths of 320, 390 and 768 pixels. The production build retains its large-chunk warning.

The broader `node tests/browser.smoke.js` run stops in the Reels check: `tests/browser.smoke.js:61` expects an article named “Article viewer”; `src/reading-reels.jsx` currently labels that article “Reel reader.” This separate selector mismatch was left unchanged.

Screenshots use the regression fixture (calendar Day 11, unfinished Day 2, a 26-day extended copy):

- [Today, desktop](today-desktop.png)
- [Today, mobile](today-mobile.png)
- [Paused session](session-desktop.png)
- [Immediate drill feedback](drills-desktop.png)
