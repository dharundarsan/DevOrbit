import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { registry } from '../server/feed-sources.js';
import { articlePreview, enrichSnapshot, listArticles } from '../server/content.js';
import { database } from '../server/store.js';
import { readEnrichment, runEnrichment } from '../server/feed/enrichment.js';
import { source, item, other, selection } from './story-fixtures.js';

// This suite stubs the three legacy providers. Keep RSS network requests out of fixtures.
process.env.RADAR_SOURCE_IDS = '';

test('shared Cloudflare selection, concurrency, policy changes, invalid output and daily cap', async t => {
  process.env.MONGODB_URI = process.env.MONGODB_TEST_URI || 'mongodb://127.0.0.1:27017';
  process.env.MONGODB_DB = 'story_test_' + randomUUID().replaceAll('-', '');
  process.env.CLOUDFLARE_ACCOUNT_ID = 'fixture';
  process.env.CLOUDFLARE_AI_TOKEN = 'fixture';
  const db = await database();
  t.after(() => db.dropDatabase());
  const settings = { limit: 2, enabled: true, sources: [source] };
  const rows = [item, other];
  const requests = [];
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    requests.push({ url, payload: JSON.parse(options.body) });
    return Response.json({ success: true, result: { response: JSON.stringify(selection) } });
  });
  await Promise.all(Array.from({ length: 5 }, () => runEnrichment(db, rows, settings)));
  assert.equal(requests.length, 1);
  assert.match(requests[0].url, /cloudflare.com.*ai\/run/);
  assert.equal(requests[0].payload.store, false);
  assert.equal(requests[0].payload.tools, undefined);
  assert.equal(requests[0].payload.messages.length, 2);
  assert.doesNotMatch(requests[0].payload.messages[1].content, /workspace|userId|profile/);
  const cached = await readEnrichment(db, rows, settings);
  assert.equal(cached.get(other.id).publisher, 'Example');
  assert.equal(cached.get(item.id).summary, cached.get(other.id).summary);
  assert.equal((await runEnrichment(db, rows, settings)).attempts, 0);
  assert.equal((await readEnrichment(db, rows, { ...settings, sources: [] })).size, 0);
  const changed = [{ ...item, description: item.description + ' Correction.' }, other];
  assert.equal((await readEnrichment(db, changed, settings)).size, 0);
  const invalid = await runEnrichment(db, changed, { ...settings, answer: async () => ({ answer: '{}' }) });
  assert.equal(invalid.rejected, 1);
  assert.equal((await readEnrichment(db, changed, settings)).size, 0);
  const blocked = await runEnrichment(db, [item], settings);
  assert.equal(blocked.status, 'budget-exhausted');
  assert.equal(requests.length, 1);
  assert.equal((await db.collection('radar_ai_usage').findOne()).used, 2);
  // Simulate a completed publisher review in this isolated process only.
  const dev = registry.find(entry => entry.id === 'dev');
  const prior = dev.policy;
  t.after(() => { dev.policy = prior; });
  dev.policy = source.policy;
  process.env.RADAR_AI_DAILY_LIMIT = '3';
  const now = Date.now();
  const snapshot = { _id: 'public-news', checkedAt: now, events: { status: 'live', nextDue: now + 60000, items: [] },
    groups: ['hn','dev','heap'].map(key => ({ key, status: 'live', nextDue: now + 60000, items: key === 'dev'
      ? rows.map(row => ({ ...row, providerId: 'dev', source: dev.name, sources: [dev.name] })) : [] })) };
  await db.collection('feed_cache').insertOne(snapshot);
  assert.equal((await enrichSnapshot(snapshot)).completed, 1);
  const feed = await listArticles({ coverage: 'grouped' });
  assert.equal(feed.items.length, 1);
  assert.equal(feed.items[0].brief.publisher, dev.name);
  assert.equal((await articlePreview(other.id)).article.brief.summary, feed.items[0].brief.summary);
  dev.policy = prior;
  assert.equal((await articlePreview(item.id)).article.brief, undefined);
  assert.equal((await listArticles({ coverage: 'grouped' })).items[0].brief, undefined);
  assert.equal(requests.length, 2);
  const attempts = await Promise.all(Array.from({ length: 6 }, (_, i) => runEnrichment(db,
    [{ ...item, id: String(i).repeat(28), url: 'https://example.test/' + i }], { ...settings, limit: 4,
      answer: async () => ({ answer: '{}' }) })));
  assert.equal(attempts.reduce((sum, row) => sum + row.attempts, 0), 1);
  assert.equal((await db.collection('radar_ai_usage').findOne()).used, 4);
});
