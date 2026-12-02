import assert from 'node:assert/strict';
import test from 'node:test';
import { articlePreview, listArticles } from '../server/content.js';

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
  assert.deepEqual(await articlePreview(latest.items[0].id), { html: '' });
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
