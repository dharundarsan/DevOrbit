import assert from 'node:assert/strict';
import test from 'node:test';
import { articlePreview, listArticles } from '../server/content.js';

// This suite stubs the three legacy providers. Keep RSS network requests out of fixtures.
process.env.RADAR_SOURCE_IDS = '';

test('reader previews include public metadata for direct links and identify truncated bodies', async t => {
  const previous = process.env.MONGODB_URI;
  delete process.env.MONGODB_URI;
  t.after(() => { if (previous !== undefined) process.env.MONGODB_URI = previous; });
  const { articlePreview: preview, listArticles: list } = await import('../server/content.js?reader');
  const body = '<p>Canonical resources.</p>' + 'x'.repeat(12000);
  t.mock.method(globalThis, 'fetch', async url => {
    if (String(url).includes('/api/articles/latest')) return Response.json([{ id: 101, title: 'Canonical resources',
      url: 'https://dev.to/example/canonical-resources', published_at: '2026-12-25T00:00:00Z', user: { name: 'Example author' },
      tag_list: ['webdev'], description: 'Resolve canonical links.', reading_time_minutes: 4 }]);
    if (url === 'https://dev.to/api/articles/101') return Response.json({ body_html: body });
    return new Response(null, { status: 503 });
  });
  const story = (await list({})).items[0];
  const result = await preview(story.id);
  assert.equal(result.article.id, story.id);
  assert.equal(result.article.url, story.url);
  assert.equal(result.article.author, 'Example author');
  assert.equal(result.html.length, 12000);
  assert.equal(result.truncated, true);
  assert.equal('_id' in result.article, false);
});

test('Heap Heap Hurray provides public editions and event previews with cache fallback', async t => {
  const mongoURI = process.env.MONGODB_URI;
  delete process.env.MONGODB_URI;
  if (mongoURI !== undefined) t.after(() => { process.env.MONGODB_URI = mongoURI; });
  const publisher = 'Heap Heap Hurray';
  const site = 'https://www.heapheaphurray.com';
  const sitemap = site + '/sitemap.xml';
  const edition = site + '/p/heap-heap-hurray-ed-677';
  const gated = site + '/p/heap-heap-hurray-ed-676';
  const earlier = site + '/p/heap-heap-hurray-ed-675';
  const eventURL = 'https://example.com/register?a=1&b=2';
  const structured = data => '<script type="application/ld+json">' + JSON.stringify(data) + '</script>';
  const editionsXML = [edition, gated, earlier, 'https://example.com/p/heap-heap-hurray-ed-999'].map(url =>
    '<url><loc>' + url + '</loc><lastmod>2026-12-02</lastmod></url>').join('');
  const upcoming = {
    '@type': 'Event', name: 'Public developer meetup', url: eventURL,
    startDate: '2026-12-04T16:00:00+05:30', endDate: '2026-12-04T18:00:00+05:30',
    location: { address: { addressLocality: 'Chennai' } }, eventAttendanceMode: 'https://schema.org/OfflineEventAttendanceMode',
  };
  const eventsHTML = structured({
    '@type': 'ItemList', itemListElement: [
      { item: upcoming },
      { item: { ...upcoming, name: 'Subscriber meetup', url: 'https://example.com/subscribers' } },
    ],
  }) + '<a href="https://example.com/register?a=1&amp;b=2">Public developer meetup</a>';
  let now = Date.parse('2026-12-02T10:00:00Z');
  let unavailable = false;
  t.mock.method(Date, 'now', () => now);
  const request = t.mock.method(globalThis, 'fetch', async url => {
    if (!unavailable && url === sitemap) return new Response('<urlset>' + editionsXML + '</urlset>');
    if (!unavailable && (url === edition || url === gated)) return new Response(structured({
      '@type': 'Article', isAccessibleForFree: url === edition,
      headline: url === edition ? 'Public edition' : 'Subscriber edition',
      datePublished: '2026-12-02T01:30:00Z', description: 'A daily newsletter.',
    }) + '<strong>Trending Repos</strong>');
    if (!unavailable && url === earlier) return new Response(structured({
      '@type': 'Article', isAccessibleForFree: true, headline: 'Earlier edition', datePublished: '2026-12-01T01:30:00Z',
    }));
    if (!unavailable && url === 'https://events.heapheaphurray.com/') return new Response(eventsHTML);
    return new Response(null, { status: 503 });
  });

  const latest = await listArticles({ source: publisher, q: 'trending repos' });
  assert.equal(latest.sources.find(source => source.name === publisher).status, 'live');
  assert.deepEqual(latest.items.map(item => [item.url, item.timestamp]), [[edition, '2026-12-02T01:30:00.000Z']]);
  assert.deepEqual(latest.events.items.map(item => [item.url, item.location]), [[eventURL, 'Chennai · In person']]);
  const published = (await listArticles({})).items;
  assert.deepEqual(published.map(item => item.url), [edition, earlier]);
  const readingOrder = published.map(item => item.id).reverse();
  assert.deepEqual((await listArticles({ mode: 'read', order: 'activity' }, readingOrder)).items.map(item => item.id), readingOrder);
  assert.deepEqual((await listArticles({ mode: 'read' }, readingOrder)).items.map(item => item.url), [edition, earlier]);
  const reader = await articlePreview(latest.items[0].id);
  assert.equal(reader.html, '');
  assert.equal(reader.article.title, 'Public edition');
  assert.equal(reader.article.url, edition);
  assert.equal(reader.article.id, latest.items[0].id);
  assert.deepEqual(await articlePreview('f'.repeat(28)), { html: '', article: null });
  assert.equal(request.mock.calls.some(call => String(call.arguments[0]).startsWith('https://example.com/')), false);

  now += 16 * 60000;
  await listArticles({ source: publisher });
  assert.equal(request.mock.calls.filter(call => call.arguments[0] === edition).length, 1);

  now += 16 * 60000;
  unavailable = true;
  const cached = await listArticles({ source: publisher });
  assert.equal(cached.sources.find(source => source.name === publisher).status, 'cached');
  assert.equal(cached.events.status, 'cached');
  assert.deepEqual(cached.items, published);
  assert.deepEqual(cached.events.items, latest.events.items);
});

test('scheduled sync refreshes a warm cache and keeps new stories when the top list fails', async t => {
  const { feedSnapshot } = await import('../server/content.js?daily-sync');
  const original = process.env.MONGODB_URI;
  delete process.env.MONGODB_URI;
  t.after(() => { if (original !== undefined) process.env.MONGODB_URI = original; });
  let number = 1;
  let requests = 0;
  t.mock.method(globalThis, 'fetch', async url => {
    if (url.endsWith('/newstories.json')) {
      requests++;
      return Response.json([number]);
    }
    if (url.endsWith('/item/' + number + '.json')) {
      return Response.json({ type: 'story', title: 'Story ' + number, time: 1720000000 + number, id: number });
    }
    return new Response(null, { status: 503 });
  });
  const first = await feedSnapshot();
  assert.equal(first.groups[0].items[0].title, 'Story 1');
  assert.equal(await feedSnapshot(), first);
  number++;
  const [a, b] = await Promise.all([feedSnapshot({ scheduled: true }), feedSnapshot({ scheduled: true })]);
  assert.equal(a, b);
  assert.equal(a.groups[0].items[0].title, 'Story 2');
  assert.equal(requests, 2);
});

test('daily feed scheduler rejects unauthorized calls and requires a persistent cache', async t => {
  const { default: syncFeed } = await import('../api/feed-sync.js');
  const { CRON_SECRET, MONGODB_URI } = process.env;
  t.after(() => {
    for (const [key, value] of Object.entries({ CRON_SECRET, MONGODB_URI })) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  });
  delete process.env.MONGODB_URI;
  process.env.CRON_SECRET = 'test-scheduler';
  const response = { setHeader() {}, status(code) { this.code = code; return this; }, end() {}, json() {} };
  for (const [authorization, expected] of [['', 401], ['Bearer test-scheduler', 503]]) {
    await syncFeed({ method: 'GET', headers: { authorization } }, response);
    assert.equal(response.code, expected);
  }
});
