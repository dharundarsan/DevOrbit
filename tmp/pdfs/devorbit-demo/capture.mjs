import { chromium } from 'playwright';
import express from 'express';
import { randomUUID } from 'node:crypto';
import { writeFile } from 'node:fs/promises';
import path from 'node:path';
import { applyAction, newWorkspace } from '../../../shared/model.js';

const output = new URL('./screens/', import.meta.url);
const now = new Date('2026-12-02T10:30:00.000Z');
const day = new Date('2026-12-01T10:15:00.000Z');
const app = express();
app.use(express.static(path.resolve('dist')));
app.use((_, res) => res.sendFile(path.resolve('dist/index.html')));
const server = app.listen(0, '127.0.0.1');
await new Promise(resolve => server.once('listening', resolve));
const origin = 'http://127.0.0.1:' + server.address().port;

const viewer = { id: '49345328-723d-43a0-ae83-9366b9a1f831', email: 'priya.rao@example.com', profile: {
  handle: 'priya-rao', displayName: 'Priya Rao', role: 'Backend engineer', stack: 'TypeScript, Node.js, PostgreSQL',
  bio: 'Building a habit of writing down what I learn and sharing practical schedules with other developers.', visibility: 'public', ranked: true,
} };
const person = (displayName, handle, role, stack, bio, more = {}) => ({ displayName, handle, role, stack, bio, visibility: 'public', ...more });
const daniel = person('Daniel Cho', 'daniel-cho', 'Platform engineer', 'Go, Kubernetes', 'Learning how to design reliable services, one small lab at a time.', { status: 'accepted' });
const maya = person('Maya Sen', 'maya-sen', 'Full-stack engineer', 'React, TypeScript', 'Interested in testing patterns and accessible developer tools.');
const elena = person('Elena Garcia', 'elena-garcia', 'Data engineer', 'Python, PostgreSQL', 'Exploring query planning and practical data modeling.', { status: 'pending', direction: 'incoming' });
const sam = person('Sam Idris', 'sam-idris', 'Software engineer', 'Java, SQL', 'Practices algorithms and distributed systems.', { status: 'pending', direction: 'outgoing' });
const jules = person('Jules Park', 'jules-park', 'Developer', '', '');
const learningPlan = { title: 'Reliable APIs in a week', desc: 'Build a small API and make its retries, timeouts, and logs easy to reason about.', goal: 'Ship a working API with safe retries and useful diagnostics.', category: 'Backend', level: 'Intermediate', mode: 'flexible',
  sources: [{ name: 'MDN HTTP reference', url: 'https://developer.mozilla.org/en-US/docs/Web/HTTP' }], days: [
    { topic: 'Design stable endpoints', tasks: [{ kind: 'Study', title: 'Write request and response contracts', minutes: 25, page: 'vault' }, { kind: 'Build', title: 'Build a small endpoint with input validation', minutes: 35, page: 'projects' }] },
    { topic: 'Test failures and retries', tasks: [{ kind: 'Practice', title: 'Simulate a retry with the same request ID', minutes: 30, page: 'coding' }, { kind: 'Review', title: 'Record a timeout trade-off in a flashcard', minutes: 15, page: 'revision' }] },
    { topic: 'Observe and document behavior', tasks: [{ kind: 'Build', title: 'Add structured request logs', minutes: 30, page: 'projects' }] },
  ] };
const workshop = { ...learningPlan, title: 'Queue reliability workshop', desc: 'Understand at-least-once delivery with a short hands-on lab.', days: [{ topic: 'Queue delivery', tasks: [{ kind: 'Study', title: 'Explain why a message may be delivered twice', minutes: 15, page: 'vault' }] }] };
const publishedPlan = { ...learningPlan, id: 'reliable-api-lab', origin: 'community', version: 1, title: 'Practical API reliability', author: daniel.displayName,
  reflection: 'Testing retries with a stable request ID made the failure modes tangible. Start with one endpoint and write down what should happen if the response gets lost.' };
const secondPlan = { ...workshop, id: 'queue-workshop-share', origin: 'community', version: 1, author: viewer.profile.displayName, visible: true, reflection: 'A quick queue exercise made the difference between acknowledgement and processing clear.' };
const thirdPlan = { ...learningPlan, id: 'frontend-testing-routine', origin: 'community', version: 1, author: maya.displayName, title: 'Frontend testing routine', category: 'Custom', reflection: 'I started with one critical journey and added a test at each useful boundary.' };

const stories = [
  ['Queues, retries, and the cost of duplicate work', 'DEV Community', 'Amara Lane', ['backend', 'architecture'], 'A short guide to treating retries as a normal part of distributed work.', 'https://dev.to/'],
  ['What a query plan tells you about a slow API', 'Hacker News', 'Engineering discussion', ['databases', 'performance'], 'Start with the database evidence before adding an index or a cache.', 'https://news.ycombinator.com/'],
  ['This week in engineering: practical reliability', 'Heap Heap Hurray', 'Heap Heap Hurray', ['engineering', 'community'], 'Hands-on reading about service diagnostics, test design, and event-driven systems.', 'https://www.heapheaphurray.com/'],
  ['Small interfaces make large codebases easier to change', 'DEV Community', 'Nikhil Blair', ['design', 'testing'], 'How teams use stable boundaries to make testing and refactoring less expensive.', 'https://dev.to/'],
  ['Making latency investigations repeatable', 'Hacker News', 'Engineering discussion', ['observability', 'backend'], 'Collect measurements at the point where a request waits.', 'https://news.ycombinator.com/'],
].map(([title, source, author, topics, description, url], i) => ({ id: String(i + 1).repeat(28), title, source, sources: [source], author, topics, description, url, timestamp: new Date(+now - 3_600_000 * (i + 2)).toISOString(), timestampKind: 'published', minutes: i + 4 }));
const feedSources = ['Hacker News', 'DEV Community', 'Heap Heap Hurray'].map((name, index) => ({ name, status: index === 1 ? 'cached' : 'live', updatedAt: now.toISOString() }));
const eventList = { status: 'live', items: [
  { title: 'Engineering meetup: reliable by design', url: 'https://events.heapheaphurray.com/', start: '2026-12-12T12:00:00.000Z', end: '2026-12-12T14:00:00.000Z', location: 'Online' },
  { title: 'Developer community lightning talks', url: 'https://events.heapheaphurray.com/', start: '2026-12-18T12:00:00.000Z', end: '2026-12-18T13:00:00.000Z', location: 'Bengaluru' },
] };

function seed() {
  let state = newWorkspace('Asia/Kolkata');
  const act = (action, when = day, opts = {}) => {
    const result = applyAction(state, action, { ...opts, now: when });
    state = result.state;
    return result.id;
  };
  act({ type: 'preferences', values: { ...state.preferences, dailyMinutes: 60, goals: 'Build practical backend and system design skills.', stack: 'TypeScript, Node.js, PostgreSQL', experience: 'Intermediate' } });
  const active = act({ type: 'adopt', id: 'balanced30' });
  act({ type: 'plan-task', id: active, day: 0, task: 0, completed: true });
  act({ type: 'plan-task', id: active, day: 0, task: 1, completed: true });
  act({ type: 'plan-task', id: active, day: 1, task: 0, completed: true }, now);
  const draftId = act({ type: 'draft', plan: learningPlan });
  const secondDraft = act({ type: 'draft', plan: workshop });
  const completed = act({ type: 'adopt', id: secondDraft });
  act({ type: 'plan-task', id: completed, day: 0, task: 0, completed: true });
  for (const [slug, status, minutes, notes] of [
    ['two-sum', 'Practicing', 18, 'The nested scan worked, but compared many pairs twice.'],
    ['two-sum', 'Solved', 12, 'Tracked each earlier value in a map and checked the complement first.'],
    ['valid-anagram', 'Solved', 11, 'Counted characters, then compared the totals.'],
    ['contains-duplicate', 'Solved', 9, 'A set expresses the uniqueness check clearly.'],
    ['group-anagrams', 'Practicing', 20, 'Compared sorting keys with frequency-based keys.'],
  ]) act({ type: 'attempt', requestId: randomUUID(), item: { id: slug, status, provider: 'leetcode', minutes, notes } }, status === 'Solved' ? now : day);
  for (const slug of ['two-sum', 'group-anagrams', 'valid-parentheses']) act({ type: 'problem-save', id: slug, saved: true });
  act({ type: 'solution', id: 'two-sum', requestId: randomUUID(), item: { language: 'JavaScript', code: 'function twoSum(nums, target) {\n  for (let i = 0; i < nums.length; i++) {\n    for (let j = i + 1; j < nums.length; j++) {\n      if (nums[i] + nums[j] === target) return [i, j];\n    }\n  }\n}', complexity: 'O(n²) time, O(1) auxiliary space', explanation: 'Check every pair once.' } }, day);
  act({ type: 'solution', id: 'two-sum', requestId: randomUUID(), item: { language: 'JavaScript', code: 'function twoSum(nums, target) {\n  const seen = new Map();\n  for (let i = 0; i < nums.length; i++) {\n    const complement = target - nums[i];\n    if (seen.has(complement)) return [seen.get(complement), i];\n    seen.set(nums[i], i);\n  }\n}', complexity: 'O(n) time, O(n) auxiliary space', explanation: 'Use a complement lookup to avoid revisiting earlier pairs.', mistakes: 'Check the complement before storing the current index.' } }, now);
  act({ type: 'connector', provider: 'leetcode', value: 'priya-demo' });
  act({ type: 'connector', provider: 'neetcode', value: 'priya-demo' });
  state.connectors.leetcode.lastSync = { at: now.toISOString(), source: 'capture', problems: 4, updatedSolutions: 1 };
  state.connectors.leetcode.progressTotals = { solved: 38, attempted: 47, solvedByDifficulty: { Easy: 24, Medium: 13, Hard: 1 } };
  state.neetcodeSync = { at: now.toISOString(), solved: 3, saved: 2 };
  const noteId = act({ type: 'note', item: { title: 'Why idempotency matters', tag: 'Backend', body: 'When the caller retries the same action, one logical operation should produce the same outcome. A stable request ID lets the API recognize a repeated operation.', example: 'requestId = "order-1042:create"\nreturn existingResult(requestId) ?? createOrder(requestId)', why: 'Use it when clients can retry writes after uncertain responses.', url: 'https://developer.mozilla.org/en-US/docs/Glossary/Idempotent' } }, now);
  act({ type: 'note', item: { title: 'Reading an EXPLAIN plan', tag: 'Databases', body: 'Compare estimates with actual rows, then check where the database scanned or sorted more data than expected.' } });
  act({ type: 'card', item: { front: 'Why should a retried write use the same request ID?', back: 'A stable ID ties repeated requests to one logical operation. The server can return the existing result and avoid writing twice.', topic: 'Backend', noteId } });
  const flash = act({ type: 'card', item: { front: 'What does a SQL query plan show?', back: 'Scan types, joins, sort steps and row estimates.', topic: 'Databases' } });
  act({ type: 'review', id: flash, rating: 'Good', requestId: randomUUID() }, now, { rankable: true });
  act({ type: 'card', item: { front: 'When is a hash map useful in a search problem?', back: 'When a lookup can replace a repeated scan.', topic: 'Algorithms' } }, now);
  for (const [title, status, goal] of [
    ['Query plan notebook', 'Backlog', 'Compare index choices with small reproducible SQL examples.'],
    ['Reliable task queue', 'In progress', 'Add a retry policy and deduplication keys to a small job worker.'],
    ['HTTP contract lab', 'Completed', 'Document status codes and validate API responses in tests.'],
  ]) act({ type: 'project', item: { title, status, goal, reflection: status === 'Completed' ? 'Watch for contract changes at the application boundary.' : '' } }, now);
  act({ type: 'resource', item: { title: 'HTTP Semantics', type: 'Reference', url: 'https://www.rfc-editor.org/rfc/rfc9110', status: 'In progress', notes: 'Start with method semantics and conditional requests.' } });
  act({ type: 'repo', name: 'donnemartin/system-design-primer', saved: true, addCollections: ['System design'], pinned: true });
  act({ type: 'repo', name: 'TheAlgorithms/JavaScript', saved: true, addCollections: ['Algorithms'] });
  act({ type: 'repo', name: 'microsoft/Web-Dev-For-Beginners', saved: true, addCollections: ['Study references'] });
  act({ type: 'article', id: stories[0].id, value: 'saved', enabled: true });
  act({ type: 'article', id: stories[0].id, value: 'liked', enabled: true });
  act({ type: 'article', id: stories[1].id, value: 'read', enabled: true }, now, { articleTitle: stories[1].title });
  return { state, active, draftId, completed };
}

let guest = newWorkspace('Asia/Kolkata');
let guestResult = applyAction(guest, { type: 'adopt', id: 'balanced30' }, { now });
guest = applyAction(guestResult.state, { type: 'plan-task', id: guestResult.id, day: 0, task: 0, completed: true }, { now }).state;
guest = applyAction(guest, { type: 'note', item: { title: 'First learning note', body: 'A guest note for the account transfer demo.' } }, { now }).state;
guest = applyAction(guest, { type: 'attempt', requestId: randomUUID(), item: { id: 'two-sum', provider: 'leetcode', status: 'Practicing', minutes: 15 } }, { now }).state;

const questions = [
  { prompt: 'What makes a write safe to retry?', choices: ['A stable idempotency key', 'A longer timeout', 'A new request ID for each retry'], correct: 0, explanation: 'It lets the service associate repeated requests with the same logical operation.' },
  { prompt: 'Which measurement helps reveal a slow tail?', choices: ['Total request count', 'The 95th percentile latency', 'The number of endpoints'], correct: 1, explanation: 'A percentile shows latency toward the slower end of the distribution.' },
];
const modeConfig = [{ name: 'Tech quiz', minutes: 3 }, { name: 'Bug hunt', minutes: 5 }, { name: 'System design', minutes: 8 }];
const allCaps = { auth: true, database: true, oauth: ['google', 'github'], mentor: true, battleModes: modeConfig, accountDeletion: true };
const battle = { mode: 'Tech quiz', opponent: daniel.displayName };
const matchById = {
  invite: { ...battle, state: 'invited', incoming: true },
  lobby: { ...battle, state: 'lobby', opponentReady: true, ready: false },
  active: { ...battle, state: 'active', deadline: '2026-12-02T10:32:42.000Z', submitted: false, questions: questions.map(({ prompt, choices }) => ({ prompt, choices })) },
  result: { ...battle, state: 'finalized', questions, result: { winner: viewer.profile.displayName, won: true, contested: true, scores: [{ name: viewer.profile.displayName, score: 2, elapsed: 34900 }, { name: daniel.displayName, score: 1, elapsed: 31200 }] } },
};
const rank = [{ rank: 1, displayName: 'Maya Sen', handle: 'maya-sen', xp: 205, wins: 4 }, { rank: 2, displayName: 'Priya Rao', handle: 'priya-rao', xp: 175, wins: 3 }, { rank: 3, displayName: 'Daniel Cho', handle: 'daniel-cho', xp: 145, wins: 2 }, { rank: 4, displayName: 'Elena Garcia', handle: 'elena-garcia', xp: 95, wins: 1 }];
const acceptedCode = { submissionId: '200896', language: 'JavaScript', at: '2026-12-02T10:00:00.000Z', code: 'const twoSum = (nums, target) => {\n  const index = new Map();\n  for (const [i, num] of nums.entries()) {\n    if (index.has(target - num)) return [index.get(target - num), i];\n    index.set(num, i);\n  }\n};' };
const repos = [{ name: 'nodejs/node', description: 'JavaScript runtime environment for writing server tools, web applications, and command-line programs.', language: 'JavaScript', license: 'MIT', stars: 100120 }, { name: 'fastify/fastify', description: 'A low-overhead web framework for Node.js services.', language: 'JavaScript', license: 'MIT', stars: 35140 }].map(repo => ({ ...repo, url: 'https://github.com/' + repo.name, updatedAt: now.toISOString() }));

const browser = await chromium.launch({ headless: true, args: ['--disable-gpu'] });
async function view({ mobile = false, signed = true, transfer = false, light = false } = {}) {
  const page = await browser.newPage({ viewport: mobile ? { width: 393, height: 852 } : { width: 1440, height: 960 },
    deviceScaleFactor: 1.5, hasTouch: mobile, isMobile: mobile, timezoneId: 'Asia/Kolkata', locale: 'en-IN' });
  page.setDefaultTimeout(4200);
  await page.clock.setFixedTime(now);
  if (transfer || light) await page.addInitScript(({ data, light }) => {
    if (data) localStorage.setItem('devgrowth-guest-v1', JSON.stringify(data));
    if (light) localStorage.setItem('devgrowth-theme', 'light');
  }, { data: transfer ? guest : null, light });
  const seeded = seed();
  let state = seeded.state;
  await page.route('**/api/v1/**', async route => {
    const url = new URL(route.request().url());
    const hit = url.pathname.replace('/api/v1', '');
    let json;
    if (hit === '/config') json = allCaps;
    else if (hit === '/session') json = { user: signed ? viewer : null };
    else if (hit === '/workspace') json = state;
    else if (hit === '/workspace/actions') {
      const result = applyAction(state, route.request().postDataJSON(), { now, account: signed });
      state = result.state;
      json = result;
    } else if (hit === '/notifications') json = [{ id: 'nt1', text: 'Elena Garcia sent you a friend request.', path: '/app/friends', unread: true }, { id: 'nt2', text: 'Your quiz with Daniel Cho is complete.', path: '/app/battles/result', unread: false }];
    else if (hit === '/articles') {
      const source = url.searchParams.get('source');
      const mode = url.searchParams.get('mode');
      const q = (url.searchParams.get('q') || '').toLowerCase();
      let items = stories.filter(item => (!source || item.source === source) && (!q || item.title.toLowerCase().includes(q)));
      if (mode === 'saved' || mode === 'read') items = items.filter(item => state.articles[item.id]?.[mode]);
      json = { items, sources: feedSources, cursor: null, ...(source === 'Heap Heap Hurray' && { events: eventList }) };
    } else if (/^\/articles\/.+\/preview$/.test(hit)) {
      const story = stories.find(item => hit.includes(item.id)) ?? stories[0];
      json = { html: `<p>${story.description}</p><p>Start with a failure you can reproduce and write down what should happen when the caller tries again. Trace the request across the database, service, and response to see where the assumptions break.</p><p>Compare the observed outcome with the expected behavior, then keep a short explanation or follow the source for more detail.</p>` };
    } else if (hit === '/publications') json = [publishedPlan, secondPlan, thirdPlan];
    else if (hit === '/my-publications') json = [secondPlan];
    else if (hit.startsWith('/publications/')) json = [publishedPlan, secondPlan, thirdPlan].find(plan => hit.endsWith(plan.id)) ?? publishedPlan;
    else if (hit.startsWith('/profiles/')) json = { ...daniel, plans: [{ id: publishedPlan.id, title: publishedPlan.title }] };
    else if (hit === '/developers') json = { people: [daniel, maya, elena, sam], connections: [daniel, elena, sam], blocked: [jules] };
    else if (hit === '/battles') json = ['result', 'active', 'lobby', 'invite'].map((id, index) => ({ id, ...matchById[id], createdAt: new Date(+now - 180000 * (index + 1)).toISOString() }));
    else if (hit.startsWith('/battles/')) json = matchById[hit.split('/').at(-1)];
    else if (hit === '/leaderboard') {
      const friend = url.searchParams.get('scope') === 'friends';
      const weekly = url.searchParams.get('period') === 'weekly';
      const items = friend ? rank.slice(1, 3).map((row, i) => ({ ...row, rank: i + 1 })) : rank;
      json = { items, startsAt: weekly ? '2026-11-30T00:00:00.000Z' : null, mine: { ...items.find(row => row.handle === viewer.profile.handle), breakdown: { Reading: 25, Review: 20, 'Tech quiz': 90, 'System design': 40 } } };
    } else if (hit === '/github') json = { items: repos };
    else if (hit === '/mentor') json = { answer: '### Start with the invariant\nBefore reading index `i`, the map holds the values at earlier indices. Check `target - nums[i]` before adding the current value.\n\n### A small trace\nFor `[3, 2, 4]` and target `6`, the earlier `2` matches the `4` at index 2.\n\n```javascript\nconst complement = target - nums[i];\nif (seen.has(complement)) return [seen.get(complement), i];\n```\n\n**Complexity.** One pass gives O(n) time with O(n) auxiliary space.' };
    else if (hit.endsWith('/solution')) json = { solution: hit.includes('/two-sum/') ? acceptedCode : null };
    else if (hit.startsWith('/practice/leetcode/history/')) json = hit.endsWith('/two-sum') ? { hasMore: Number(url.searchParams.get('page')) === 0, items: [
      { id: '200896', status: 'Accepted', language: 'JavaScript', runtime: '48 ms', memory: '49 MB', at: '2026-12-02T10:00:00.000Z' },
      { id: '200842', status: 'Wrong Answer', language: 'JavaScript', runtime: '52 ms', memory: '48 MB', at: '2026-12-01T10:30:00.000Z' },
      { id: '199208', status: 'Time Limit Exceeded', language: 'JavaScript', at: '2026-11-30T10:00:00.000Z' },
    ] } : { hasMore: false, items: [] };
    else json = { ok: true };
    await route.fulfill({ json });
  });
  return { page, ...seeded };
}

const captured = [];
const failures = [];
const requested = new Set(process.argv.slice(2));
async function open(page, url, heading) {
  await page.goto(origin + url, { waitUntil: 'domcontentloaded' });
  if (heading) await page.getByRole('heading', { name: heading, exact: typeof heading === 'string' }).first().waitFor();
}
const button = (page, name) => page.getByRole('button', { name, exact: typeof name === 'string' }).first();
const title = (page, name) => page.getByRole('heading', { name, exact: typeof name === 'string' }).first();
const scrollTo = async locator => locator.evaluate(el => el.scrollIntoView({ block: 'start', behavior: 'instant' }));
const scrollTop = async page => page.evaluate(() => window.scrollTo(0, 0));
async function shot(name, page, setup, clip) {
  if (requested.size && !requested.has(name)) return;
  try {
    await setup();
    await page.mouse.move(4, 4);
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(150);
    const options = { path: new URL(`${name}.png`, output).pathname.slice(1), animations: 'disabled', caret: 'hide' };
    if (typeof clip === 'function') await clip().screenshot(options);
    else {
      if (clip) options.clip = clip;
      await page.screenshot(options);
    }
    captured.push(name);
    console.log('Captured ' + name);
  } catch (error) {
    failures.push({ name, error: error.message.split('\n')[0] });
    console.error('Failed ' + name + ': ' + error.message);
  }
}

try {
  const desktop = await view();
  const p = desktop.page;
  const s = (name, setup, clip) => shot(name, p, setup, clip);
  const at = (route, heading) => () => open(p, route, heading);
  const today = at('/app/today', 'Good to see you, Priya');
  await s('today', today);
  await s('search', async () => { await today(); await button(p, 'Search workspace').click(); await p.getByRole('textbox', { name: 'Search workspace' }).fill('plan'); });
  await s('notifications', async () => { await today(); await button(p, /Notifications/).click(); await p.getByText('Elena Garcia sent you a friend request.').waitFor(); });
  await s('account-menu', async () => { await today(); await button(p, 'Account menu').click(); await button(p, 'Sign out').waitFor(); });

  await s('plans-mine', at('/app/plans', 'Learning plans'));
  await s('plans-discover', at('/app/plans?tab=Discover%20plans', 'Learning plans'));
  await s('plan-preview', at('/app/plans?plan=balanced30', /Developer Edge/));
  await s('plan-active', at('/app/plans?run=' + desktop.active + '&day=1', /Developer Edge/));
  await s('plan-options', async () => { await open(p, '/app/plans?run=' + desktop.active, /Developer Edge/); await p.locator('.plan-options > summary').click(); await button(p, 'Export schedule').waitFor(); });
  await s('plan-builder', at('/app/plans?edit=' + desktop.draftId, 'Edit plan draft'));
  await s('plan-builder-schedule', async () => { await open(p, '/app/plans?edit=' + desktop.draftId, 'Edit plan draft'); await scrollTo(title(p, 'Schedule')); });
  await s('plan-drafts', async () => { await open(p, '/app/plans?tab=Created%20by%20me', 'Learning plans'); await title(p, 'Your publications').waitFor(); });
  await s('plan-import', async () => {
    await open(p, '/app/plans?tab=Created%20by%20me', 'Learning plans');
    await p.getByLabel('Import a DevOrbit plan').setInputFiles({ name: 'reliability-lab.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify({ format: 'devgrowth-plan-v1', plan: { ...workshop, title: 'Imported reliability lab' } })) });
    await button(p, 'Preview import').click(); await title(p, 'Review imported plan').waitFor();
  });
  await s('plan-community', async () => { await open(p, '/app/plans?tab=Community', 'Learning plans'); await title(p, publishedPlan.title).waitFor(); });
  await s('plan-public', async () => { await open(p, '/plans/' + publishedPlan.id, publishedPlan.title); await p.locator('.plan-options > summary').click(); await p.getByText(/Creator-completed/).waitFor(); });
  await s('plan-publish', async () => { await open(p, '/app/plans?run=' + desktop.completed, workshop.title); await p.locator('.plan-options > summary').click(); await button(p, 'Publish completed plan').click(); await p.getByLabel('Public reflection').fill(secondPlan.reflection); });
  await s('plan-report', async () => { await open(p, '/plans/' + publishedPlan.id, publishedPlan.title); const report = p.locator('summary').filter({ hasText: 'Report plan' }); await report.click(); await scrollTo(report); });

  await s('feed', async () => { await open(p, '/app/feed', 'Tech Feed'); await button(p, stories[0].title).click(); await p.locator('.article-card.expanded .article-preview').getByText(/Start with a failure/).waitFor(); });
  await s('feed-events', async () => { await open(p, '/app/feed', 'Tech Feed'); await p.getByLabel('Sources').selectOption('Heap Heap Hurray'); await p.getByText('Upcoming events from Heap Heap Hurray', { exact: true }).click(); await p.getByText(eventList.items[0].title, { exact: true }).waitFor(); });
  await s('feed-saved', async () => { await open(p, '/app/feed', 'Tech Feed'); await button(p, 'Saved').click(); await button(p, stories[0].title).waitFor(); });
  await s('feed-read', async () => { await open(p, '/app/feed', 'Tech Feed'); await p.getByRole('button', { name: 'Read', exact: true }).first().click(); await button(p, stories[1].title).waitFor(); });
  await s('feed-latest', async () => { await open(p, '/app/feed', 'Tech Feed'); await button(p, 'Latest').click(); await button(p, stories[0].title).waitFor(); });
  await s('feed-trending', async () => { await open(p, '/app/feed', 'Tech Feed'); await button(p, 'Trending').click(); await button(p, stories[0].title).waitFor(); });
  await s('reels', async () => { await open(p, '/app/reels', 'Tech Reels'); await title(p, stories[0].title).waitFor(); await p.getByText(/Start with a failure/).first().waitFor(); });

  const collapseSync = async () => {
    const tools = p.locator('details.practice-tools');
    if (await tools.getAttribute('open') !== null) await tools.locator(':scope > summary').click();
  };
  await s('coding', async () => { await open(p, '/app/coding', 'Coding Practice'); await collapseSync(); await p.getByText('Two Sum', { exact: true }).first().waitFor(); });
  await s('coding-neetcode', async () => { await open(p, '/app/coding?view=neetcode&collection=neetcode150', 'Coding Practice'); await collapseSync(); await p.getByLabel('NeetCode collection').waitFor(); });
  await s('coding-saved', async () => { await open(p, '/app/coding?view=saved', 'Coding Practice'); await collapseSync(); await p.getByText('Group Anagrams', { exact: true }).first().waitFor(); });
  await s('coding-sync', async () => { await open(p, '/app/coding?sync=1', 'Coding Practice'); await p.getByText('Sync full LeetCode history', { exact: true }).click(); await p.getByText('Add LeetCode or NeetCode captures', { exact: true }).click(); await p.getByLabel('LeetCode HAR file').waitFor(); await p.evaluate(() => window.scrollTo(0, 280)); });
  await s('coding-sync-complete', async () => {
    await open(p, '/app/coding?sync=1', 'Coding Practice');
    await button(p, 'Sync practice').waitFor();
    await p.evaluate(() => document.dispatchEvent(new CustomEvent('devorbit:leetcode-history', { detail: { status: 'complete', count: 56, codes: 21, missing: 3 } })));
    await p.getByText('Full LeetCode history synced. 56 submissions processed.').waitFor();
  });
  const problem = at('/app/coding?problem=two-sum', 'Two Sum');
  await s('coding-problem', async () => { await problem(); await p.locator('.cm-editor').waitFor(); });
  await s('coding-editor', async () => { await problem(); await p.locator('.cm-editor').waitFor(); await button(p, 'Edit').click(); await p.getByRole('button', { name: 'Save solution version' }).waitFor(); await scrollTo(title(p, 'Log an attempt')); });
  await s('coding-history', async () => { await problem(); await p.getByText('Wrong Answer · LeetCode', { exact: true }).waitFor(); await p.locator('.cm-editor').waitFor(); },
    () => p.locator('.panel').filter({ has: title(p, 'Attempt history') }));
  await s('coding-accepted', async () => { await problem(); await p.locator('.cm-editor').waitFor(); await p.getByLabel('View version').selectOption('leetcode-200896'); await p.getByRole('link', { name: 'View accepted submission' }).waitFor(); },
    () => p.locator('.solution-panel'));
  await s('roadmap-neetcode', at('/app/roadmaps?collection=neetcode150', 'Learning roadmaps'));
  await s('roadmap-core', async () => { await open(p, '/app/roadmaps?collection=coreSkills', 'Learning roadmaps'); await title(p, 'Core Skills').waitFor(); });
  await s('roadmap-dsa', async () => { await open(p, '/app/roadmaps', 'Learning roadmaps'); await button(p, 'DSA patterns').click(); await title(p, 'DSA topic map').waitFor(); });
  await s('roadmap-engineering', async () => { await open(p, '/app/roadmaps', 'Learning roadmaps'); await button(p, 'Engineering paths').click(); });

  await s('vault', at('/app/vault', 'Knowledge vault'));
  await s('vault-editor', async () => { await open(p, '/app/vault', 'Knowledge vault'); await p.locator('.note-card').filter({ has: title(p, 'Why idempotency matters') }).getByRole('button', { name: 'Edit note' }).click(); await title(p, 'Edit note').waitFor(); });
  const revision = at('/app/revision', 'Daily revision');
  await s('revision-due', revision);
  await s('revision-rating', async () => { await revision(); await button(p, /Reveal answer/).click(); await button(p, 'Good').waitFor(); });
  await s('revision-all', async () => { await revision(); await button(p, 'All flashcards').click(); await p.getByText('What does a SQL query plan show?', { exact: true }).waitFor(); });
  await s('revision-history', async () => { await revision(); await button(p, 'Review history').click(); await p.getByText(/Rated Good/).waitFor(); });
  await s('revision-editor', async () => { await revision(); await button(p, 'New flashcard').click(); await p.getByLabel('Question').fill('What does a retry budget protect?'); await p.getByLabel('Answer', { exact: true }).fill('It limits how much extra traffic transient failures can trigger.'); await p.getByLabel('Topic').fill('Reliability'); });
  await s('analytics', async () => { await open(p, '/app/analytics', 'Growth analytics'); await button(p, '30 days').click(); });
  await s('mentor', async () => { await open(p, '/app/mentor', 'AI mentor'); await p.getByLabel('Teaching mode').selectOption('DSA hints'); await p.getByLabel('Question or selected context').fill('Give me a hint for recognizing when a hash map helps with Two Sum.'); await button(p, 'Ask mentor').click(); await title(p, 'Start with the invariant').waitFor(); });

  await s('github', async () => { await open(p, '/app/github', 'GitHub Explore'); await p.getByLabel('Search GitHub repositories').fill('node javascript'); await p.getByLabel('Language', { exact: true }).fill('JavaScript'); await button(p, 'Search GitHub').click(); await title(p, 'nodejs/node').waitFor(); });
  await s('github-collections', async () => { await open(p, '/app/github', 'GitHub Explore'); await button(p, 'Edit collections for donnemartin/system-design-primer').click(); await p.getByRole('dialog', { name: 'Edit saved repository' }).waitFor(); });
  await s('library', at('/app/library', 'Learning library'));
  await s('library-edit', async () => { await open(p, '/app/library', 'Learning library'); await button(p, 'Add resource').click(); await p.getByLabel('Title', { exact: true }).fill('PostgreSQL query planning guide'); await p.getByLabel('Type', { exact: true }).fill('Documentation'); await p.getByLabel('URL', { exact: true }).fill('https://www.postgresql.org/docs/'); });
  await s('projects', at('/app/projects', 'Build projects'));
  await s('projects-edit', async () => { await open(p, '/app/projects', 'Build projects'); await p.locator('.board-card').filter({ hasText: 'Reliable task queue' }).getByRole('button', { name: 'Edit' }).click(); await title(p, 'Edit project').waitFor(); });

  const friends = at('/app/friends', 'Friends & developers');
  await s('friends-discover', async () => { await friends(); await title(p, maya.displayName).waitFor(); });
  await s('friends-list', async () => { await friends(); await button(p, 'Friends').click(); await title(p, daniel.displayName).waitFor(); });
  await s('friends-requests', async () => { await friends(); await button(p, 'Requests').click(); await title(p, elena.displayName).waitFor(); });
  await s('friends-blocked', async () => { await friends(); await button(p, 'Blocked').click(); await title(p, jules.displayName).waitFor(); });
  await s('profile-own', at('/app/profile', 'Your profile'));
  await s('profile-public', at('/developers/daniel-cho', daniel.displayName));
  await s('battle-arena', async () => { await open(p, '/app/battles?invite=daniel-cho', 'Battle arena'); await title(p, 'Match history').waitFor(); await p.getByText('Tech quiz · Daniel Cho', { exact: true }).first().waitFor(); });
  await s('battle-invite', async () => { await open(p, '/app/battles/invite', 'Tech quiz'); await button(p, 'Accept invitation').waitFor(); });
  await s('battle-lobby', async () => { await open(p, '/app/battles/lobby', 'Tech quiz'); await button(p, /ready/).waitFor(); });
  await s('battle-active', async () => { await open(p, '/app/battles/active', 'Tech quiz'); await p.getByRole('radio', { name: 'A stable idempotency key' }).check(); await p.getByRole('radio', { name: 'The 95th percentile latency' }).check(); });
  await s('battle-result', async () => { await open(p, '/app/battles/result', 'Tech quiz'); await title(p, 'Answer review').waitFor(); });
  await s('leaderboard', async () => { await open(p, '/app/leaderboard', 'Leaderboard'); await title(p, 'Rankings').waitFor(); });
  await s('leaderboard-weekly', async () => { await open(p, '/app/leaderboard', 'Leaderboard'); await button(p, 'Weekly').click(); await p.getByText(/Week of/).waitFor(); });
  await s('leaderboard-friends', async () => { await open(p, '/app/leaderboard', 'Leaderboard'); await button(p, 'Friends').click(); await p.getByText(/Week of/).waitFor(); });

  await s('settings-connectors', at('/app/settings', 'Settings & Integrations'));
  await s('settings-preferences', at('/app/settings?tab=Preferences', 'Settings & Integrations'));
  await s('settings-about', at('/app/settings?tab=About', 'Settings & Integrations'));
  const transfer = (await view({ transfer: true })).page;
  await shot('settings-account', transfer, async () => { await open(transfer, '/app/settings?tab=Account', 'Settings & Integrations'); await title(transfer, 'Review guest progress').waitFor(); });
  await shot('settings-account-after', transfer, async () => {
    await open(transfer, '/app/settings?tab=Account', 'Settings & Integrations');
    await button(transfer, 'Copy to my account').click();
    await transfer.getByText('Guest progress copied to your account.', { exact: true }).waitFor();
  });
  const signedOut = (await view({ signed: false, transfer: true })).page;
  await shot('login', signedOut, () => open(signedOut, '/login', 'Sign in to DevOrbit'));
  await shot('register', signedOut, () => open(signedOut, '/register', 'Create your account'));
  await shot('forgot', signedOut, () => open(signedOut, '/forgot-password', 'Reset your password'));
  await shot('reset', signedOut, () => open(signedOut, '/reset-password', 'Set a new password'));
  await shot('verify', signedOut, () => open(signedOut, '/verify-email', 'Check your email'));
  const light = (await view({ signed: false, light: true })).page;
  await shot('guest-light', light, () => open(light, '/app/today', 'Your daily workspace'));

  const mobileView = await view({ mobile: true });
  const m = mobileView.page;
  const mob = (name, fn) => shot(name, m, fn);
  await mob('mobile-today', () => open(m, '/app/today', 'Good to see you, Priya'));
  await mob('mobile-more', async () => { await open(m, '/app/today', 'Good to see you, Priya'); await m.getByRole('navigation', { name: 'Mobile workspace' }).getByRole('button', { name: 'More' }).click(); await m.getByRole('dialog', { name: 'More' }).waitFor(); });
  await mob('mobile-plans', () => open(m, '/app/plans?run=' + mobileView.active + '&day=1', /Developer Edge/));
  await mob('mobile-coding', () => open(m, '/app/coding', 'Coding Practice'));
  await mob('mobile-reels', async () => { await open(m, '/app/reels', 'Tech Reels'); await title(m, stories[0].title).waitFor(); });
  await mob('mobile-reel-preview', async () => { await open(m, '/app/reels', 'Tech Reels'); await button(m, /Read preview/).click(); await m.getByRole('dialog', { name: stories[0].title }).waitFor(); });
  await mob('mobile-reel-actions', async () => { await open(m, '/app/reels', 'Tech Reels'); await button(m, 'More story actions').click(); await m.getByRole('dialog', { name: 'Story actions' }).waitFor(); });
  await mob('mobile-reel-browse', async () => { await open(m, '/app/reels', 'Tech Reels'); await button(m, 'Browse reels').click(); await m.getByRole('dialog', { name: 'Browse reels' }).waitFor(); });
  await mob('mobile-revision', async () => { await open(m, '/app/revision', 'Daily revision'); await button(m, /Reveal answer/).click(); });
} finally {
  await writeFile(new URL('./capture-result.json', import.meta.url), JSON.stringify({ captured, failures }, null, 2));
  await browser.close();
  server.close();
  console.log(`${captured.length} screenshots captured, ${failures.length} failed.`);
}
