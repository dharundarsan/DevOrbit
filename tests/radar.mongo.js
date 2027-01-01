// Run using node --test --test-force-exit tests/radar.mongo.js
import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { acquire } from '../server/feed/sync.js';
import { database } from '../server/store.js';
import { activeSources } from '../server/feed-sources.js';
import { parseFeed } from '../server/feed/rss.js';
import { normalize, feedSnapshot, articlePreview, listArticles } from '../server/content.js';

// This suite stubs the three legacy providers. Keep RSS network requests out of fixtures.
process.env.RADAR_SOURCE_IDS = '';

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

  // Seed a fresh five-provider snapshot, then remove RSS from discovery.
  delete process.env.RADAR_SOURCE_IDS;
  const sources = activeSources();
  const groups = sources.map(({id:key})=>({key,status:'live',nextDue:now+60000,items:[]}));
  for (const source of sources.filter(s => s.type==='rss')) {
    const link = source.id==='react' ? 'https://react.dev/blog/fixture' : 'https://www.pib.gov.in/PressReleasePage.aspx?PRID=222';
    const xml = '<rss><channel><item><title>IndiaAI launches developer tools</title><link>'+link+
      '</link><author>Example author</author><description>Excluded</description></item></channel></rss>';
    const row = normalize(parseFeed(xml,source).items[0]);
    groups.find(g=>g.key===source.id).items.push(row);
    await articles.insertOne({_id:row.id,...row});
  }
  await c.updateOne({_id:'public-news'},{$set:{groups,checkedAt:now+1,events:{items:[],nextDue:now+60000}}});
  const latest = await listArticles({mode:'latest'});
  assert.equal(latest.sources.length,5);
  assert.equal(latest.items.length,2);
  for (const row of latest.items) {
    assert.equal((await articlePreview(row.id)).html,'');
    assert.equal((await listArticles({source:row.source})).items.length,1);
    assert.equal(row.description,'');
  }
  process.env.RADAR_SOURCE_IDS = '';
  assert.equal((await listArticles({mode:'latest'})).items.length,0);
  const archived = await listArticles({mode:'saved'},latest.items.map(row=>row.id));
  assert.equal(archived.items.length,2);
  assert.equal(archived.items.find(row=>row.source==='React').author,'Example author');
  assert.equal(requests.mock.callCount(),before);
});
