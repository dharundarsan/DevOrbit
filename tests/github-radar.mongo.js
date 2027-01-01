import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import syncFeed from '../api/feed-sync.js';
import { database } from '../server/store.js';
import { radarSnapshot, readRadar } from '../server/github-radar.js';

// This suite stubs the three legacy providers. Keep RSS network requests out of fixtures.
process.env.RADAR_SOURCE_IDS = '';

test('MongoDB deduplicates follows, keeps private lists separate, and measures renamed projects', async t => {
  process.env.MONGODB_URI = process.env.MONGODB_TEST_URI || 'mongodb://127.0.0.1:27017';
  process.env.MONGODB_DB = 'github_test_' + randomUUID().replaceAll('-', '');
  const db = await database();
  t.after(() => db.dropDatabase());
  const data = { repoFollows: [{ repoId: 44, name: 'extra/watch' }] };
  await db.collection('workspaces').insertMany([{ _id: 'a', data }, { _id: 'b', data }]);
  const calls = [];
  let stars = 100;
  const get = async path => {
    calls.push(path);
    const item = { id: 13, full_name: stars === 100 ? 'old/name' : 'org/name', private: false, stargazers_count: stars };
    if (path.startsWith('/search/')) return { items: [item] };
    if (path.endsWith('/releases/latest')) return { id: 1, tag_name: 'v1', published_at: '2026-12-01T10:00:00Z' };
    if (path === '/repos/extra/watch') return { ...item, id: 44, full_name: 'extra/watch' };
    return item;
  };
  let now = Date.now();
  t.mock.method(Date, 'now', () => now);
  for (const [days, count] of [[0, 100], [6, 140], [1, 137]]) {
    now += days * 86400000;
    stars = count;
    await radarSnapshot({ db, now, get });
    await radarSnapshot({ db, now, get });
  }
  assert.equal(calls.filter(path => path === '/repos/extra/watch').length, 3);
  assert.equal(await db.collection('repository_snapshots').countDocuments(), 6);
  const guest = await readRadar();
  assert.equal(guest.items.length, 1);
  assert.equal(guest.items[0].name, 'org/name');
  assert.equal(guest.items[0].day.delta, -3);
  assert.equal(guest.items[0].week.delta, 37);
  const mine = await readRadar(data);
  assert.equal(mine.items.length, 2);
  assert.equal(mine.items[1].release.tag, 'v1');
  assert.equal((await readRadar({})).items.length, 1);
  const snapshot = await db.collection('feed_cache').findOne({ _id: 'github-radar' });
  assert.equal(snapshot.items.length, 1);
  assert.equal(snapshot.items[0].release.id, 1);
  await db.collection('feed_cache').insertOne({ _id: 'public-news', checkedAt: now,
    events: { status: 'live', items: [], nextDue: now + 60000 }, groups: ['hn', 'dev', 'heap'].map(key =>
      ({ key, status: 'live', items: [], nextDue: now + 60000 })) });
  process.env.CRON_SECRET = randomUUID();
  const response = { setHeader() {}, status(code) { this.code = code; return this; }, json(body) { this.body = body; } };
  await syncFeed({ method: 'GET', headers: { authorization: 'Bearer ' + process.env.CRON_SECRET } }, response);
  assert.equal(response.code, 200);
  assert.equal(response.body.radar.count, 1);
  assert.equal(response.body.radar.status, 'live');
  assert.equal(response.body.sources.length, 3);
});
