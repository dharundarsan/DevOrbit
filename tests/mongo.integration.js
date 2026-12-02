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
  const rows = Array.from({ length: 53 }, (_, index) => ({
    id: String(200 + index), slug: '3sum', title: '3Sum', at: new Date(Date.UTC(2024, 0, 11, 0, 0, index)).toISOString(),
    status: index === 0 ? 'Accepted' : 'Wrong Answer', language: 'Java', runtime: index === 0 ? '534 ms' : '',
  }));
  const batch = { owner: a.id, handle: 'alex-demo', submissions: rows.slice(1) };
  await call('guest', history, batch, 'POST', 401);
  await call('b', history, batch, 'POST', 409);
  await call('a', history, { ...batch, handle: 'mismatched' }, 'POST', 409);
  await call('a', history, batch);
  assert.equal((await call('a', '/workspace')).practice['3sum'].status, 'Practicing');
  await call('a', history, { ...batch, submissions: rows.slice(0, 3) });
  const newestHistory = await call('a', history + '/3sum');
  const oldestHistory = await call('a', history + '/3sum?page=1');
  assert.equal(newestHistory.items.length, 50);
  assert.equal(newestHistory.hasMore, true);
  assert.equal(oldestHistory.items.length, 3);
  assert.equal(oldestHistory.hasMore, false);
  assert.equal(oldestHistory.items.at(-1).status, 'Accepted');
  assert.equal(oldestHistory.items.at(-1).runtime, '534 ms');
  assert.equal((await call('a', '/workspace')).practice['3sum'].status, 'Solved');
  assert.deepEqual((await call('b', history + '/3sum')).items, []);
  const importedSolution = { id: rows[0].id, slug: '3sum', language: 'Java', code: '  class Solution { }\n' };
  const codeBatch = { owner: a.id, handle: 'alex-demo', solutions: [importedSolution] };
  await call('b', history + '/solutions', codeBatch, 'POST', 409);
  await call('a', history + '/solutions', { ...codeBatch, solutions: [{ ...importedSolution, id: rows[1].id }] }, 'POST', 409);
  assert.equal((await call('a', history + '/solutions', codeBatch)).received, 1);
  assert.deepEqual((await call('a', history, { ...batch, submissions: [rows[0]] })).withCode, [rows[0].id]);
  const source = (await call('a', history + '/3sum/solution')).solution;
  assert.deepEqual(source, { code: importedSolution.code, language: 'Java', submissionId: rows[0].id, at: rows[0].at });
  assert.equal((await call('b', history + '/3sum/solution')).solution, null);
  assert.equal((await call('a', history + '/3sum?page=1')).items.at(-1).solution, undefined);
  const savedEdit = await call('a', '/workspace/actions', {
    type: 'solution', id: '3sum', requestId: randomUUID(), item: { language: 'Java', code: '  class Solution { int result = 3; }\n' },
  });
  assert.equal(savedEdit.state.practice['3sum'].solutions[0].code, '  class Solution { int result = 3; }\n');
  assert.deepEqual((await call('a', history + '/3sum/solution')).solution, source);
  {
    const { database } = await import('../server/store.js');
    const db = await database();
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
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async (url, options) => {
    if (url !== 'https://leetcode.com/graphql/') return originalFetch(url, options);
    const { query, variables } = JSON.parse(options.body);
    assert.equal(variables.username, 'alex-demo');
    assert.match(query, /numAcceptedQuestions\s*\{ count difficulty \}/);
    assert.equal(options.headers.Cookie, undefined);
    return Response.json({ data: {
      matchedUser: { username: 'alex-demo' }, canSeeOtherSubmissionHistory: true,
      userProfileUserQuestionProgressV2: {
        numAcceptedQuestions: [{ count: 1, difficulty: 'EASY' }, { count: 1, difficulty: 'MEDIUM' }, { count: 0, difficulty: 'HARD' }],
        numFailedQuestions: [{ count: 1 }],
      },
      recentAcSubmissionList: [{ id: '123', title: 'Example Problem', titleSlug: 'example-problem', timestamp: '1764547200' }],
    } });
  };
  try {
    const sync = { type: 'leetcode-sync' };
    await call('guest', '/workspace/actions', sync, 'POST', 401);
    await call('b', '/workspace/actions', sync, 'POST', 409);
    const results = await Promise.all([call('a', '/workspace/actions', sync), call('a', '/workspace/actions', sync)]);
    assert.equal(results.reduce((total, result) => total + result.sync.addedSubmissions, 0), 1);
    const capture = {
      handle: 'alex-demo', questions: [{ slug: '3sum', status: 'Solved' }, { slug: 'captured-attempt', title: 'Captured Attempt', status: 'Practicing', difficulty: 'Easy', topics: ['Array'] }],
      submissions: [{ id: '123', slug: 'example-problem', title: 'Example Problem', at: '2025-12-01T00:00:00.000Z', solution: { language: 'JavaScript', code: '  return 1;\n' } }],
    };
    const acceptedCode = await call('a', '/workspace/actions', { ...sync, capture });
    assert.equal(acceptedCode.sync.addedSubmissions, 0);
    assert.equal(acceptedCode.sync.updatedSolutions, 1);
    const neetcode = { type: 'neetcode-sync', capture: [{ slug: 'example-problem', topic: 'Array', solved: true, saved: true }] };
    await call('guest', '/workspace/actions', neetcode, 'POST', 401);
    await call('a', '/workspace/actions', neetcode);
    const stored = await call('a', '/workspace');
    assert.deepEqual(stored.practice['example-problem'].leetcode.submissions, { 123: '2025-12-01T00:00:00.000Z' });
    assert.deepEqual(stored.practice['example-problem'].leetcode.solution, { submissionId: '123', at: '2025-12-01T00:00:00.000Z', language: 'JavaScript', code: '  return 1;\n' });
    assert.equal(stored.practice['example-problem'].neetcode.solved, true);
    assert.equal(stored.practice['example-problem'].saved, true);
    assert.equal(stored.practice['captured-attempt'].status, 'Practicing');
    assert.equal(stored.practice['3sum'].status, 'Solved');
    assert.deepEqual(stored.connectors.leetcode.progressTotals, { solved: 2, attempted: 1, solvedByDifficulty: { Easy: 1, Medium: 1, Hard: 0 } });
    assert.deepEqual((await call('b', '/workspace')).practice, {});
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
  console.log('MongoDB integration passed: server-side Supabase session contract, two-account isolation, concurrent writes, publication, friendship, notifications, battle answers, rankings and blocking.');
} finally {
  await Promise.all([new Promise(resolve => server.close(resolve)), new Promise(resolve => auth.close(resolve))]);
  const { database } = await import('../server/store.js');
  const db = await database();
  assert.equal(db.databaseName, testDatabase);
  try { await db.dropDatabase(); }
  finally { await db.client.close(); }
}
