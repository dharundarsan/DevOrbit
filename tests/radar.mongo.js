// Run using node --test --test-force-exit tests/radar.mongo.js
import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { acquire } from '../server/feed/sync.js';
import { database } from '../server/store.js';
import { feedSnapshot, articlePreview, listArticles } from '../server/content.js';

test('lease fencing, duplicate sync, attribution, archive and numeric RSS previews', async t => {
  process.env.MONGODB_URI = process.env.MONGODB_TEST_URI || 'mongodb://127.0.0.1:27017';
  process.env.MONGODB_DB = 'radar_test_' + randomUUID().replaceAll('-', '');
  const db = await database();
  t.after(() => db.dropDatabase());
  const c = db.collection('feed_cache');
  const locks = await Promise.all([acquire(c, 1), acquire(c, 1)]);
  assert.equal(locks.filter(Boolean).length, 1);
  const replacement = await acquire(c, 50000);
  assert.notEqual(replacement.lease.owner, locks.find(Boolean).lease.owner);
  assert.equal((await c.updateOne({ 'lease.owner': locks.find(Boolean).lease.owner }, { $set: { bad: true } })).matchedCount, 0);
  let now = Date.now();
  t.mock.method(Date, 'now', () => now);
  const url = 'https://example.org/news';
  const requests = t.mock.method(globalThis, 'fetch', async path => {
    if (path.includes('stories.json')) return Response.json([1]);
    if (path.endsWith('item/1.json')) return Response.json({ type: 'story', title: 'Release', time: 1720000000, url });
    if (path.includes('articles/latest')) return Response.json([{ id: 3, title: 'Release', url, published_at: '2025-01-01' }]);
    return new Response(null, { status: 503 });
  });
  await feedSnapshot();
  const initial = requests.mock.callCount();
  await feedSnapshot({ scheduled: true });
  assert.equal(requests.mock.callCount(), initial);
  now += 7200000;
  await feedSnapshot();
  const articles = db.collection('articles');
  assert.equal(await articles.countDocuments(), 1);
  assert.equal((await articles.findOne()).sources.length, 2);
  const id = 'a'.repeat(28);
  await articles.insertOne({ _id: id, id, source: 'React', providerId: 'react', sourceId: '123', title: 'Saved', url, topics: [], sources: ['React'] });
  const before = requests.mock.callCount();
  assert.equal((await articlePreview(id)).html, '');
  assert.equal(requests.mock.callCount(), before);
  assert.equal((await listArticles({ mode: 'saved' }, [id])).items[0].title, 'Saved');
});
