process.env.RADAR_SOURCE_IDS = '';
import assert from 'node:assert/strict';
import http from 'node:http';
import { randomUUID } from 'node:crypto';
const starter = (date) =>
  new Promise((resolve, reject) =>
    date
      .listen(0, '127.0.0.1')
      .once('listening', () => resolve('http://127.0.0.1:' + date.address().port))
      .once('error', reject),
  );
const command = (username) => ({
  id: randomUUID(),
  aud: 'authenticated',
  role: 'authenticated',
  email: username.toLowerCase() + '@example.test',
  email_confirmed_at: new Date().toISOString(),
  user_metadata: { display_name: username },
  app_metadata: { provider: 'email' },
  created_at: new Date().toISOString(),
});
const a = command('Alex');
const b = command('Bella');
const users = [a, b];
const tokens = new Map();
const auth = http.createServer(async (req, res) => {
  res.setHeader('Content-Type', 'application/json');
  if (req.url.startsWith('/auth/v1/token?grant_type=password')) {
    const body = JSON.parse(
      await new Promise((resolve) => {
        let s = '';
        req.on('data', (chunk) => (s += chunk));
        req.on('end', () => resolve(s));
      }),
    );
    const user = users.find((item) => item.email === body.email);
    if (user) {
      const jwt = [
        '{"alg":"HS256"}',
        JSON.stringify({ sub: user.id, exp: Math.floor(Date.now() / 1000) + 3600, role: 'authenticated' }),
        'signature',
      ]
        .map((value) => Buffer.from(value).toString('base64url'))
        .join('.');
      tokens.set(jwt, user);
      return res.end(
        JSON.stringify({
          access_token: jwt,
          refresh_token: 'refresh-' + user.id,
          token_type: 'bearer',
          expires_in: 3600,
          user,
        }),
      );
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
    method,
    redirect: 'manual',
    headers: {
      Origin: base,
      'X-DevGrowth-Request': '1',
      'Content-Type': 'application/json',
      Cookie: [...jar].map(([key, value]) => key + '=' + value).join('; '),
    },
    ...(data === undefined ? {} : { body: JSON.stringify(data) }),
  });
  const body = response.status === 303 ? null : await response.json();
  assert.equal(response.status, status, path + ' ' + JSON.stringify(body));
  for (const cookie of response.headers.getSetCookie()) {
    assert.match(cookie, /HttpOnly/i);
    const [entry] = cookie.split(';');
    const split = entry.indexOf('=');
    if (entry.slice(split + 1)) jar.set(entry.slice(0, split), entry.slice(split + 1));
    else jar.delete(entry.slice(0, split));
  }
  return body ?? response;
};
delete process.env.SUPABASE_SERVICE_ROLE_KEY;
delete process.env.DEVORBIT_ADMIN_ID;
process.env.DEVORBIT_ADMIN_EMAIL = a.email;
try {
  await call('a', '/auth/login', { email: a.email, password: 'test' });
  await call('b', '/auth/login', { email: b.email, password: 'test' });
  await call('guest', '/admin', undefined, 'GET', 401);
  await call('b', '/admin', undefined, 'GET', 403);
  assert.equal((await call('a', '/session')).user.admin, true);
  await call('b', '/workspace', { timezone: 'UTC' }, 'PUT');
  const details = () => call('a', '/admin/users/' + b.id);
  const list = await call('a', '/admin');
  assert.equal(list.users.length, 2);
  assert.equal((await details()).plan, 'Unknown');
  await call('b', '/session');
  const row = await details();
  assert.equal(row.email, b.email);
  assert.equal(row.plan, 'Free');
  const change = {
    kind: 'access',
    id: b.id,
    requestId: randomUUID(),
    reason: 'Support',
    updated: row.updated,
    plan: 'Pro',
    expires: null,
    allowance: 75,
  };
  await call('a', '/admin', change);
  await call('a', '/admin', { ...change, requestId: randomUUID() }, 'POST', 409);
  const access = () => call('b', '/article-ai/access');
  assert.equal((await access()).credits.remaining, 75);
  const grant = {
    kind: 'credits',
    id: b.id,
    requestId: randomUUID(),
    period: list.period,
    before: 75,
    delta: 25,
    reason: 'Bonus',
  };
  await call('b', '/admin', grant, 'POST', 403);
  await call('a', '/admin', grant);
  await call('b', '/session');
  assert.equal((await access()).credits.remaining, 100);
  assert.equal((await details()).remaining, 100);
  assert.equal((await call('a', '/admin')).events.length, 2);
  await call('b', '/admin/analytics', undefined, 'GET', 403);
  const { database } = await import('../server/store.js');
  const db = await database();
  const { reserveAICredit } = await import('../server/article-ai.js');
  const learner = { ...b, app_metadata: { plan: 'pro' } };
  const hold = await reserveAICredit(learner, { db, feature: 'quiz' });
  await hold.refund();
  await reserveAICredit(learner, { db, feature: 'explain' });
  const report = await call('a', '/admin/analytics');
  assert.equal(report.stats.total, 2);
  assert.equal(report.plans.Pro, 1);
  assert.equal(report.days.at(-1).grants, 25);
  assert.equal(report.days.at(-1).quiz, 0);
  assert.equal(report.days.at(-1).explain, 1);
  assert.equal(report.months.at(-1).refunded, 1);
  assert.equal(report.months.at(-1).used, 1);
  assert.equal(report.stats.remaining, 99);
  assert.ok(!JSON.stringify(report).includes(b.email));
  await call('a', '/admin', {
    ...change,
    requestId: randomUUID(),
    updated: (await details()).updated,
    plan: 'Free',
  });
  assert.equal((await access()).pro, false);
  console.log('Owner access, workspace directory, Pro, credits, audit and downgrade passed.');
} finally {
  await Promise.all([
    new Promise((resolve) => server.close(resolve)),
    new Promise((resolve) => auth.close(resolve)),
  ]);
  const { database } = await import('../server/store.js');
  const db = await database();
  assert.equal(db.databaseName, testDatabase);
  try {
    await db.dropDatabase();
  } finally {
    await db.client.close();
  }
}
