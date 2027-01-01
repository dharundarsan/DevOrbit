process.env.RADAR_SOURCE_IDS = '';
import assert from 'node:assert/strict';
import http from 'node:http';
import { randomUUID } from 'node:crypto';
const starter = date => new Promise((resolve, reject) => date.listen(0, '127.0.0.1').once('listening', () => resolve('http://127.0.0.1:' + date.address().port)).once('error', reject));
const command = (username) => ({ id: randomUUID(), aud: 'authenticated', role: 'authenticated', email: username.toLowerCase() + '@example.test', email_confirmed_at: new Date().toISOString(), user_metadata: { display_name: username }, app_metadata: { provider: 'email' }, created_at: new Date().toISOString() });
const a = command('Alex');
const b = command('Bella');
const users = [a,b];
const tokens = new Map();
const auth = http.createServer(async (req, res) => {
  res.setHeader('Content-Type', 'application/json');
  if (req.url.startsWith('/auth/v1/token?grant_type=password')) {
    const body = JSON.parse(await new Promise(resolve => { let s = ''; req.on('data', chunk => s += chunk); req.on('end', () => resolve(s)); }));
    const user = users.find(item => item.email === body.email);
    if (user) {
      const jwt = ['{"alg":"HS256"}', JSON.stringify({ sub: user.id, exp: Math.floor(Date.now()/1000)+3600, role: 'authenticated' }), 'signature'].map(value => Buffer.from(value).toString('base64url')).join('.');
      tokens.set(jwt, user);
      return res.end(JSON.stringify({ access_token: jwt, refresh_token: 'refresh-' + user.id, token_type: 'bearer', expires_in: 3600, user }));
    }
  }
  const user = tokens.get(req.headers.authorization?.split(' ')[1]);
  if (req.url === '/auth/v1/user' && user) return res.end(JSON.stringify(user));
  res.statusCode = 401;
  res.end(JSON.stringify({ message: 'Invalid test identity', code: 'bad_jwt' }));
});
process.env.MONGODB_URI = process.env.MONGODB_TEST_URI || 'mongodb://127.0.0.1:27017';
const testDatabase = 'devgrowth_test_' + randomUUID().replaceAll('-', '');
process.env.MONGODB_DB = testDatabase;
process.env.SUPABASE_URL = await starter(auth);
process.env.SUPABASE_PUBLISHABLE_KEY = 'test-publishable';
const { default: app } = await import('../server/app.js');
const server = http.createServer(app);
const base = await starter(server);
process.env.APP_ORIGIN = base;
const cookies = { a: new Map(), b: new Map(), guest: new Map() };
const call = async (key, path, data, method = data === undefined ? 'GET' : 'POST', status = 200) => {
  const jar = cookies[key];
  const response = await fetch(base + '/api/v1' + path, {
    method, redirect: 'manual', headers: { Origin: base, 'X-DevGrowth-Request': '1', 'Content-Type': 'application/json', Cookie: [...jar].map(([key, value]) => key + '=' + value).join('; ') },
    ...(data === undefined ? {} : { body: JSON.stringify(data) }),
  });
  const body = response.status === 303 ? null : await response.json();
  assert.equal(response.status, status, path + ' ' + JSON.stringify(body));
  for (const cookie of response.headers.getSetCookie()) {
    assert.match(cookie, /HttpOnly/i);
    const [entry] = cookie.split(';');
    const split = entry.indexOf('=');
    if (entry.slice(split + 1)) jar.set(entry.slice(0, split), entry.slice(split + 1)); else jar.delete(entry.slice(0, split));
  }
  return body ?? response;
};
try {
  assert.equal((await call('guest', '/health')).storageConfigured, true);
  const testIssuer = process.env.SUPABASE_URL;
  const testPublishable = process.env.SUPABASE_PUBLISHABLE_KEY;
  const testAppOrigin = process.env.APP_ORIGIN;
  const configuredIssuer = 'https://mobile-auth-test.example/';
  const hostedApp = 'https://mobile-app-test.example';
  const legacyKey = role => ['jwt', Buffer.from(JSON.stringify({ role })).toString('base64url'), 'signature'].join('.');
  try {
    process.env.SUPABASE_URL = configuredIssuer;
    process.env.APP_ORIGIN = hostedApp;
    for (const key of ['sb_publishable_fixture', legacyKey('anon')]) {
      process.env.SUPABASE_PUBLISHABLE_KEY = key;
      assert.deepEqual((await call('guest', '/config')).nativeAuth, { url: configuredIssuer, publishableKey: key, redirectOrigin: hostedApp });
    }
    for (const key of ['sb_secret_fixture', legacyKey('service_role')]) {
      process.env.SUPABASE_PUBLISHABLE_KEY = key;
      assert.equal((await call('guest', '/config')).nativeAuth, null);
    }
  } finally {
    process.env.SUPABASE_URL = testIssuer;
    process.env.SUPABASE_PUBLISHABLE_KEY = testPublishable;
    process.env.APP_ORIGIN = testAppOrigin;
  }
  const oauth = await call('guest', '/auth/oauth/google', undefined, 'GET', 303);
  assert.match(oauth.headers.get('location'), /provider=google/);
  assert.match(oauth.headers.get('location'), /code_challenge=/);
  const callback = await call('guest', '/auth/mobile/callback?code=valid-pkce-code&next=https%3A%2F%2Fexample.com', undefined, 'GET', 303);
  assert.equal(callback.headers.get('location'), 'devorbit://auth/callback?code=valid-pkce-code');
  assert.equal(callback.headers.get('referrer-policy'), 'no-referrer');
  const recovery = await call('guest', '/auth/mobile/recovery?code=valid-recovery-code', undefined, 'GET', 303);
  assert.equal(recovery.headers.get('location'), 'devorbit://auth/recovery?code=valid-recovery-code');
  const badCallback = await call('guest', '/auth/mobile/callback?code=%3Cbad%3E', undefined, 'GET', 303);
  assert.equal(badCallback.headers.get('location'), 'devorbit://auth/callback');
  await call('guest', '/workspace', undefined, 'GET', 401);
  await call('guest', '/workspace', { timezone: 'Asia/Kolkata' }, 'PUT', 401);
  await call('a', '/auth/login', { email: a.email, password: 'test' });
  await call('b', '/auth/login', { email: b.email, password: 'test' });
  assert.equal((await call('a', '/session')).user.email, a.email);
  const mobileToken = [...tokens].find(([, user]) => user.id === a.id)[0];
  const mobileHeaders = { Authorization: `Bearer ${mobileToken}`, 'Content-Type': 'application/json' };
  const mobile = (path, method = 'GET', data, headers = mobileHeaders) => fetch(base + '/api/v1' + path, {
    method, headers, ...(data !== undefined && { body: JSON.stringify(data) }),
  });
  const mobileSession = await mobile('/session');
  assert.equal(mobileSession.status, 200);
  assert.equal((await mobileSession.json()).user.id, a.id);
  const mobileWorkspace = await mobile('/workspace', 'PUT', { timezone: 'UTC' });
  assert.equal(mobileWorkspace.status, 200);
  assert.equal((await mobileWorkspace.json()).preferences.timezone, 'UTC');
  const cookie = [...cookies.a].map(([key, value]) => key + '=' + value).join('; ');
  assert.equal((await mobile('/workspace', 'PUT', { timezone: 'UTC' }, { ...mobileHeaders, Authorization: 'Bearer invalid.token.value', Cookie: cookie })).status, 401);
  assert.equal((await mobile('/auth/logout', 'POST', {})).status, 403);
  await call('b', '/workspace', { timezone: 'Not/A_Timezone' }, 'PUT', 400);
  assert.equal((await call('b', '/workspace', { timezone: 'Asia/Kolkata' }, 'PUT')).preferences.timezone, 'Asia/Kolkata');
  assert.equal((await call('b', '/workspace', { timezone: 'UTC' }, 'PUT')).preferences.timezone, 'Asia/Kolkata');
  await call('a', '/profile', { handle: 'alex', displayName: 'Alex', visibility: 'public', ranked: true }, 'PUT');
  await call('b', '/profile', { handle: 'bella', displayName: 'Bella', visibility: 'public', ranked: true }, 'PUT');
  await call('b', '/profile', { handle: 'ALEX', displayName: 'Conflicting', visibility: 'public', ranked: true }, 'PUT', 409);
  await call('a', '/workspace/actions', { type: 'connector', provider: 'leetcode', value: 'alex-demo' });
  assert.deepEqual((await call('b', '/workspace')).connectors, {});
  const history = '/practice/leetcode/history';
  const legacySource = { code: '  class Solution { }\n', language: 'Java' };
  const legacyAt = new Date('2024-01-11T00:00:00.000Z');
  const { database } = await import('../server/store.js');
  await (await database()).collection('leetcode_history').insertOne({
    owner: a.id, handle: 'alex-demo', id: '200', slug: '3sum', title: '3Sum', status: 'Accepted',
    at: legacyAt, language: 'Java', solution: legacySource,
  });
  assert.equal((await call('a', history + '/3sum')).items[0].id, '200');
  assert.equal((await call('a', history + '/3sum')).items[0].solution, undefined);
  assert.deepEqual((await call('a', history + '/3sum/solution')).solution, { ...legacySource, submissionId: '200', at: legacyAt.toISOString() });
  assert.equal((await call('b', history + '/3sum/solution')).solution, null);
  await call('a', history, {}, 'POST', 404);
  await call('a', history + '/solutions', {}, 'POST', 404);
  {
    const { database } = await import('../server/store.js');
    const db = await database();
    const now = Date.now();
    const candidates = Array.from({ length: 30 }, (_, index) => ({
      id: (index + 1).toString(16).padStart(28, '0'), source: 'DEV Community', sources: ['DEV Community'],
      title: index === 29 ? 'React Native for IndiaAI' : 'Notes ' + index, topics: [], popularity: null,
      timestamp: new Date(now - index * 60000).toISOString(), url: 'https://example.test/' + index
    }));
    candidates[0].title = 'Example releases version 8.0 with faster queries';
    candidates[1].title = 'Example ships version 8.0 with faster queries';
    await db.collection('feed_cache').insertOne({ _id: 'public-news', checkedAt: now,
      events: { status: 'live', nextDue: now + 900000, items: [] }, groups: ['hn','dev','heap'].map(key => ({
        key, status: 'live', nextDue: now + 900000, items: key === 'dev' ? candidates : []
      })) });
    const repoFollow = { type: 'repo-follow', repoId: 72, name: 'sample/engine', enabled: true };
    await call('a', '/workspace/actions', repoFollow);
    await db.collection('feed_cache').insertOne({ _id: 'github-radar', status: 'live', nextDue: now + 900000, items: [] });
    await db.collection('repository_snapshots').insertOne({ repoId: 72, id: 72, bucket: 1, observedAt: new Date(now), name: repoFollow.name });
    const edition = await mobile('/feed/briefing');
    assert.equal(edition.headers.get('cache-control'), 'private, no-store');
    assert.equal((await edition.json()).items.length, candidates.length);
    const briefing = { enabled: false, topics: ['React'], time: '09:00', quietStart: '22:00', quietEnd: '07:00' };
    await call('a', '/workspace/actions', { type: 'briefing-preferences', ...briefing });
    assert.deepEqual((await call('a','/workspace')).preferences.briefing, briefing);
    assert.equal((await call('b','/workspace')).preferences.briefing, undefined);
    const following = await mobile('/github/radar');
    assert.equal(following.headers.get('cache-control'), 'private, no-store');
    assert.equal((await following.json()).items[0].name, repoFollow.name);
    assert.deepEqual((await call('guest', '/github/radar')).items, []);
    assert.deepEqual((await call('b', '/github/radar')).items, []);
    await call('a', '/workspace/actions', { ...repoFollow, enabled: false });
    assert.deepEqual((await call('a', '/github/radar')).items, []);
    const choices = { topics: ['React Native'], muted: [], sources: [] };
    await call('a', '/workspace/actions', { type: 'feed-preferences', ...choices });
    assert.deepEqual((await (await mobile('/workspace')).json()).preferences.feed, choices);
    assert.equal((await call('b', '/workspace')).preferences.feed, undefined);
    const path = '/articles?mode=for-you&pagination=stable';
    const ranked = await (await mobile(path)).json();
    assert.equal(ranked.items[0].id, candidates.at(-1).id);
    assert.equal(ranked.items.length, 20);
    const next = await call('a', path + '&cursor=' + ranked.cursor);
    assert.equal(new Set([...ranked.items, ...next.items].map(item => item.id)).size, 30);
    assert.equal(next.cursor, null);
    assert.equal((await call('a', path + '&region=india&cursor=' + ranked.cursor)).restarted, true);
    const guest = await call('guest', '/articles?mode=for-you&pagination=pool');
    assert.equal(guest.ranked, false);
    assert.equal(guest.items.length, 30);
    const grouped = await call('guest', '/articles?mode=for-you&pagination=pool&coverage=grouped');
    assert.equal(grouped.items.length, 29);
    assert.equal(grouped.items[0].related[0].id, candidates[1].id);
    assert.equal(grouped.items[0].brief, undefined);
    const preview = await call('guest', '/articles/' + candidates[1].id + '/preview');
    assert.equal(preview.article.related[0].id, candidates[0].id);
    const { listArticles } = await import('../server/content.js');
    for (const mode of ['read','saved']) {
      const result = await listArticles({ mode, coverage: 'grouped' }, [candidates[0].id, candidates[1].id]);
      assert.equal(result.items.length, 2);
      assert.equal(result.items[0].storyId, result.items[1].storyId);
    }
    const filtered = await call('guest', '/articles?category=Mobile%20Development&source=dev&region=india&tag=React%20Native&contentType=article');
    assert.equal(filtered.items.length, 1);
    await call('guest', '/articles?region=unknown', undefined, 'GET', 400);
    const id = 'a'.repeat(28);
    await db.collection('articles').insertOne({ _id: id, title: 'Reaction test', url: 'https://example.test/story' });
    const batch = { type: 'article-reactions', owner: a.id, changes: [
      { id, value: 'liked', enabled: true }, { id, value: 'saved', enabled: true },
    ] };
    await call('b', '/workspace/actions', batch, 'POST', 409);
    await call('a', '/workspace/actions', { ...batch, changes: [...batch.changes, { id: 'b'.repeat(28), value: 'saved', enabled: true }] }, 'POST', 404);
    assert.deepEqual((await call('a', '/workspace')).articles, {});
    const updated = await call('a', '/workspace/actions', batch);
    assert.deepEqual(updated.state.articles[id], { liked: true, saved: true });
    assert.deepEqual((await call('b', '/workspace')).articles, {});
    const original = await mobile(`/articles/${id}/open?format=json`);
    assert.equal(original.status, 200);
    assert.deepEqual(await original.json(), { url: 'https://example.test/story' });
    assert.ok((await call('a', '/workspace')).articles[id].openedAt);
    const browserRedirect = await call('b', `/articles/${id}/open`, undefined, 'GET', 303);
    assert.equal(browserRedirect.headers.get('location'), 'https://example.test/story');
  }
  const publicProfile = {
    matchedUser: {
      username: 'alex-demo', profile: { realName: 'Alex', ranking: 10 }, badges: [{ id: '1', displayName: 'Starter' }],
      submitStatsGlobal: { acSubmissionNum: [{ difficulty: 'All', count: 2, submissions: 3 }] },
      userCalendar: { submissionCalendar: '{"1704585600":2}' }, languageProblemCount: [{ languageName: 'Java', problemsSolved: 2 }],
      tagProblemCounts: { fundamental: [{ tagName: 'Array', problemsSolved: 2 }], intermediate: [], advanced: [] },
    },
    recentSubmissionList: [
      { title: '3Sum', titleSlug: '3sum', statusDisplay: 'Wrong Answer', timestamp: '1764547300', lang: 'java' },
      { title: 'Group Anagrams', titleSlug: 'group-anagrams', statusDisplay: 'Time Limit Exceeded', timestamp: '1764547400', lang: 'java' },
    ],
    recentAcSubmissionList: [{ id: '123', title: '3Sum', titleSlug: '3sum', timestamp: '1764547200', statusDisplay: 'Accepted', lang: 'java' }],
    userProfileUserQuestionProgressV2: {
      numAcceptedQuestions: [{ count: 1, difficulty: 'EASY' }, { count: 1, difficulty: 'MEDIUM' }, { count: 0, difficulty: 'HARD' }],
      numFailedQuestions: [{ count: 1 }], numUntouchedQuestions: [{ count: 10 }],
    },
    userContestRanking: { rating: 1500 },
    userContestRankingHistory: [{ attended: true, ranking: 100, contest: { title: 'Sample Contest' } }],
  };
  const originalFetch = globalThis.fetch;
  let restricted = false;
  globalThis.fetch = async (url, options) => {
    if (url !== 'https://leetcode.com/graphql') return originalFetch(url, options);
    const { query, operationName, variables } = JSON.parse(options.body);
    assert.equal(operationName, 'PublicLeetCodeProfile');
    assert.deepEqual(variables, { username: 'alex-demo', year: 2024, limit: 20 });
    for (const field of Object.keys(publicProfile)) assert.ok(query.includes(field));
    const headers = new Headers(options.headers);
    assert.equal(headers.has('Cookie'), false);
    assert.equal(headers.has('Authorization'), false);
    assert.equal(options.credentials, 'omit');
    const data = { ...publicProfile, canSeeOtherSubmissionHistory: !restricted };
    if (!restricted) return Response.json({ data });
    data.recentAcSubmissionList = data.recentSubmissionList = null;
    return Response.json({ data, errors: [{ path: ['recentSubmissionList'], message: 'Private' }] });
  };
  try {
    const sync = { type: 'leetcode-sync' };
    await call('guest', '/workspace/actions', sync, 'POST', 401);
    await call('b', '/workspace/actions', sync, 'POST', 409);
    await call('a', '/workspace/actions', { ...sync, capture: {} }, 'POST', 400);
    assert.equal((await call('a', '/workspace')).practice['3sum'], undefined);
    const results = await Promise.all([call('a', '/workspace/actions', sync), call('a', '/workspace/actions', sync)]);
    assert.equal(results.reduce((total, result) => total + result.sync.addedSubmissions, 0), 1);
    const neetcode = { type: 'neetcode-sync', capture: [{ slug: '3sum', topic: 'Two Pointers', solved: true, saved: true }] };
    await call('guest', '/workspace/actions', neetcode, 'POST', 401);
    const synced = await call('a', '/workspace');
    assert.equal(synced.practice['3sum'].status, 'Solved');
    assert.deepEqual(synced.practice['3sum'].leetcode.submissions, { 123: '2025-12-01T00:00:00.000Z' });
    assert.equal(synced.practice['group-anagrams'].status, 'Practicing');
    assert.deepEqual(synced.connectors.leetcode.progressTotals, { solved: 2, attempted: 1, solvedByDifficulty: { Easy: 1, Medium: 1, Hard: 0 } });
    assert.deepEqual(synced.connectors.leetcode.publicData, { calendarYear: 2024, ...publicProfile });
    assert.deepEqual((await call('b', '/workspace')).practice, {});
    await call('a', '/workspace/actions', neetcode);
    restricted = true;
    assert.equal((await call('a', '/workspace/actions', sync)).sync.historyVisible, false);
    const stored = await call('a', '/workspace');
    assert.equal(stored.practice['3sum'].status, 'Solved');
    assert.equal(stored.practice['3sum'].neetcode.solved, true);
    assert.deepEqual(stored.connectors.leetcode.publicData.recentAcSubmissionList, []);
  } finally { globalThis.fetch = originalFetch; }
  const writes = await Promise.all([
    call('a', '/workspace/actions', { type: 'note', item: { title: 'Private note', body: 'Only Alex should see this.' } }),
    call('a', '/workspace/actions', { type: 'adopt', id: 'balanced30' }),
  ]);
  const enrollment = writes[1].id;
  assert.equal((await call('a', '/workspace')).notes.length, 1);
  assert.equal((await call('a', '/workspace')).enrollments.length, 1);
  const guestNote = { id: randomUUID(), title: 'Guest note', body: 'Review before copying.', updatedAt: new Date().toISOString() };
  const transfer = { type: 'guest-import', owner: b.id, progress: { timezone: 'UTC', activePlan: null, notes: [guestNote], practice: {} } };
  await call('guest', '/workspace/actions', transfer, 'POST', 401);
  await call('a', '/workspace/actions', transfer, 'POST', 409);
  await Promise.all([call('b', '/workspace/actions', transfer), call('b', '/workspace/actions', transfer)]);
  const copied = await call('b', '/workspace');
  assert.equal(copied.preferences.timezone, 'Asia/Kolkata');
  assert.deepEqual(copied.notes.map(note => note.id), [guestNote.id]);
  assert.equal((await call('a', '/workspace')).notes.length, 1);
  await call('b', '/workspace/actions', { type: 'plan-task', id: enrollment, day: 0, task: 0, completed: true }, 'POST', 404);
  await call('a', '/workspace/actions', { type: 'plan-task', id: enrollment, day: 29, task: 0, completed: true }, 'POST', 409);
  const practice = await call('a', '/workspace/actions', { type: 'attempt', requestId: randomUUID(), item: { id: 'two-sum', status: 'Solved', provider: 'leetcode' } });
  assert.ok(practice.state.enrollments.find(item => item.id === enrollment).done['0:2']);
  const template = await call('a', '/workspace/actions', { type: 'draft', plan: { title: 'One-day plan', level: 'All levels', category: 'Custom', days: [{ topic: 'Test topic', tasks: [{ title: 'Study plan isolation', kind: 'Study', minutes: 10 }] }] } });
  const run = await call('a', '/workspace/actions', { type: 'adopt', id: template.id });
  assert.equal(run.state.enrollments.length, 2);
  assert.equal(run.state.activePlan, enrollment);
  const reflection = 'This day taught me how to keep separate MongoDB workspaces.';
  await call('a', '/publications', { id: run.id, reflection }, 'POST', 409);
  await call('a', '/workspace/actions', { type: 'plan-task', id: run.id, day: 0, task: 0, completed: true });
  const pub = await call('a', '/publications', { id: run.id, reflection });
  assert.equal((await call('a', '/publications', { id: run.id, reflection })).id, pub.id);
  assert.equal((await call('guest', '/publications/' + pub.id)).title, 'One-day plan');
  assert.ok(!(await call('guest', '/profiles/alex')).email);
  assert.ok((await call('b', '/workspace/actions', { type: 'adopt', id: pub.id })).id);
  await call('a', '/relationships', { handle: 'bella', action: 'request' });
  await call('a', '/relationships', { handle: 'bella', action: 'request' }, 'POST', 409);
  assert.equal((await call('b', '/notifications')).length, 1);
  await call('b', '/relationships', { handle: 'alex', action: 'accept' });
  const match = await call('a', '/battles/actions', { action: 'invite', handle: 'bella', mode: 'Tech quiz', id: randomUUID() });
  await call('guest', '/battles/' + match.id, undefined, 'GET', 401);
  await call('b', '/battles/actions', { id: match.id, action: 'accept' });
  await call('a', '/battles/actions', { id: match.id, action: 'ready' });
  const active = await call('b', '/battles/actions', { id: match.id, action: 'ready' });
  assert.equal(active.state, 'active');
  assert.ok(active.questions.every(item => !Object.hasOwn(item, 'correct')));
  await call('a', '/battles/actions', { id: match.id, action: 'submit', choices: [0,0,0] });
  const final = await call('b', '/battles/actions', { id: match.id, action: 'submit', choices: [1,1,1] });
  assert.equal(final.state, 'finalized');
  assert.ok(final.questions.every(item => Object.hasOwn(item, 'correct')));
  await call('a', '/battles/actions', { id: match.id, action: 'submit', choices: [0,0,0] }, 'POST', 409);
  const rankings = await call('guest', '/leaderboard');
  assert.equal(rankings.items[0].xp, 30);
  await call('b', '/relationships', { handle: 'alex', action: 'block' });
  assert.equal((await call('b', '/developers')).blocked[0].handle, 'alex');
  await call('a', '/profiles/bella', undefined, 'GET', 404);
  await call('a', '/battles/actions', { action: 'invite', handle: 'bella', mode: 'Tech quiz', id: randomUUID() }, 'POST', 403);

  process.env.CRON_SECRET = 'local-revision-integration';
  const pushToken = 'ExpoPushToken[local-test-device-1]';
  const devices = (await database()).collection('revision_devices');
  const deliveries = (await database()).collection('revision_deliveries');
  await call('a', '/workspace/actions', { type: 'revision-add', id: 'two-sum' });
  assert.equal((await call('b', '/workspace')).revision.items.some(item => item.id === 'two-sum'), false);
  await call('a', '/workspace/actions', { type: 'revision-digest', enabled: true, time: '00:00' });
  assert.equal((await mobile('/revision/device', 'PUT', { token: pushToken })).status, 200);
  await call('b', '/revision/device', { token: pushToken }, 'DELETE');
  assert.equal((await devices.findOne({ _id: pushToken })).owner, a.id);
  await call('guest', '/revision/dispatch', undefined, 'GET', 401);
  const pushes = [];
  globalThis.fetch = async (url, init) => {
    if (url === 'https://exp.host/--/api/v2/push/send') {
      pushes.push(...JSON.parse(init.body));
      return Response.json({ data: [{ status: 'ok', id: 'ticket-1' }] });
    }
    if (url === 'https://exp.host/--/api/v2/push/getReceipts') {
      return Response.json({ data: { 'ticket-1': { status: 'error', details: { error: 'DeviceNotRegistered' } } } });
    }
    return originalFetch(url, init);
  };
  try {
    const dispatch = () => mobile('/revision/dispatch', 'GET', undefined, { Authorization: `Bearer ${process.env.CRON_SECRET}` });
    const responses = await Promise.all([dispatch(), dispatch()]);
    assert.ok(responses.every(response => response.ok));
    assert.equal(pushes.length, 1);
    assert.deepEqual(pushes[0].data, { kind: 'smart-revision', destination: 'session', owner: a.id });
    await deliveries.updateOne({ ticket: 'ticket-1' }, { $set: { checkAt: new Date(0) } });
    assert.equal((await dispatch()).status, 200);
    assert.equal(await devices.findOne({ _id: pushToken }), null);
    assert.equal((await deliveries.findOne({ ticket: 'ticket-1' })).error, 'DeviceNotRegistered');
  } finally { globalThis.fetch = originalFetch; }

  console.log('MongoDB integration passed: LeetCode sync, account isolation, concurrent writes, community flows and daily revision dispatch.');
} finally {
  await Promise.all([new Promise(resolve => server.close(resolve)), new Promise(resolve => auth.close(resolve))]);
  const { database } = await import('../server/store.js');
  const db = await database();
  assert.equal(db.databaseName, testDatabase);
  try { await db.dropDatabase(); }
  finally { await db.client.close(); }
}
