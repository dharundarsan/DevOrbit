import test from 'node:test';
import assert from 'node:assert/strict';
import { displayFeed, readMinutes, selectFeedArticles } from '../shared/feed.js';
import { classify } from '../shared/feed-taxonomy.js';
import { newWorkspace } from '../shared/model.js';
import { Readable } from 'node:stream';
import { registry, activeSources } from '../server/feed-sources.js';
import { fetchFeed, parseFeed } from '../server/feed/rss.js';
import { refreshGroups } from '../server/feed/sync.js';
import { normalize } from '../server/content.js';

const source = registry.find(s => s.id === 'react');
const rss = '<rss><channel><item><guid>123</guid><title>React &amp; JS</title><description><![CDATA[<img onerror="bad">Hello]]></description><link>https://react.dev/a?utm_source=test&amp;v=1</link><pubDate>unknown</pubDate></item><item/></channel></rss>';
const atom = '<feed xmlns="http://www.w3.org/2005/Atom"><entry><title>Test</title><published>2026-01-01T12:00:00Z</published><author><name>Alex</name></author><link href="https://react.dev/a?v=1"/><category term="React"/></entry></feed>';
const resolve = async () => [{ address: '1.1.1.1', family: 4 }];
const reply = (statusCode, headers = {}, body = '') => Object.assign(Readable.from([Buffer.from(body)]), { statusCode, headers });

test('pending rights stay off even if selected, RSS and Atom preserve URL identity and unknowns', () => {
  assert.equal(activeSources('react').includes(source), true);
  assert.deepEqual(activeSources(registry.map(s => s.id).join(',')).map(s => s.id), ['hn','dev','heap','react','pib']);
  assert.equal(activeSources('').length, 3);
  assert.equal(activeSources('pib,aws').length, 4);
  const { items, invalid } = parseFeed(rss, source);
  assert.equal(invalid, 1);
  assert.equal(items[0].timestamp, null);
  assert.equal(items[0].description, '');
  assert.equal(items[0].title, 'React & JS');
  assert.equal(parseFeed(rss, { ...source, policy: { excerpt: true } }).items[0].description, 'Hello');
  const entry = parseFeed(atom, source).items[0];
  assert.equal(entry.author, 'Alex');
  assert.deepEqual(entry.topics, ['React']);
  assert.equal(normalize(entry).id, normalize(items[0]).id);
  assert.notEqual(normalize(entry).id, normalize({ ...entry, url: 'https://react.dev/a?v=2' }).id);
});

test('deny DTD, broken XML, unsafe redirects, private DNS and oversized responses', async () => {
  for (const body of ['<rss>', '<!DOCTYPE rss SYSTEM "file:///bad">' + rss, rss.replace('https:', 'javascript:')])
    assert.throws(() => parseFeed(body, source));
  await assert.rejects(fetchFeed(source, {}, { resolve: async () => [{ address: '127.0.0.1', family: 4 }] }), /public website/);
  await assert.rejects(fetchFeed(source, {}, { resolve, get: () => reply(302, { location: 'https://localhost/' }) }), /redirect/);
  await assert.rejects(fetchFeed({ ...source, maxBytes: 20 }, {}, { resolve, get: () => reply(200, {}, rss) }), /too large/);
});

test('conditional polling, rate limits, stale fallback and independent refresh', async () => {
  let now = Date.now();
  const run = get => (_, previous) => fetchFeed(source, previous, { resolve, get });
  const first = await refreshGroups([source], [], run(() => reply(200, { etag: 'abc' }, rss)), now);
  now += 200 * 60000;
  const checked = await refreshGroups([source], first, run((url, address, headers) => {
    assert.equal(headers['If-None-Match'], 'abc');
    return reply(304);
  }), now);
  assert.equal(checked[0].httpStatus, 304);
  assert.deepEqual(checked[0].items, first[0].items);
  now += 200 * 60000;
  const groups = await refreshGroups([source, registry[0]], checked, (s, prev) =>
    s === source ? run(() => reply(429, { 'retry-after': '900' }))(s, prev) : { items: [{ id: 'story' }] }, now);
  assert.equal(groups[0].status, 'cached');
  assert.equal(groups[0].nextDue, now + 900000);
  assert.equal(groups[1].status, 'live');
  assert.equal((await refreshGroups([source], groups, assert.fail, now + 60000))[0], groups[0]);
});

test('local ranking honors interests, muted topics, previously read stories and offline guest filters', () => {
  const state = newWorkspace('UTC');
  const items = ['React Native', 'TypeScript', 'PostgreSQL', 'Docker', 'Forbidden'].map((title, i) =>
    classify({ id: String(i), title, source: 'Example', timestamp: '2026-01-01', rank: null }));
  state.articles['0'] = { read: true };
  state.articles['4'] = { hidden: true };
  const { rows } = displayFeed(items, state, 'for-you', { asOf: Date.parse('2026-01-01') },
    { topics: ['React Native', 'TypeScript'], muted: ['Docker'] });
  assert.equal(rows[0].article.title, 'TypeScript');
  assert.equal(rows.length, 3);
  assert.equal(readMinutes(items[0]), null);
  state.articles['0'] = { saved: true, story: items[0] };
  assert.equal(selectFeedArticles(state, [], { guest: true, mode: 'saved', filters: { category: 'Mobile Development' } }).length, 1);
  assert.equal(selectFeedArticles(state, [], { guest: true, mode: 'saved', filters: { tag: 'Docker' } }).length, 0);
});

test('technical aliases distinguish .NET, C#, Node.js and React Native', () => {
  const result = classify({ title: 'Building a C# .NET API alongside Node.js and React Native' });
  for (const tag of ['C#', '.NET', 'Node.js', 'React Native']) assert.ok(result.topics.includes(tag));
  assert.equal(classify({ title: 'Retail website' }).topics.includes('AI'), false);
});

test('PIB accepts English technology releases only and never invents publication dates', () => {
  const pib = registry.find(s => s.id === 'pib');
  const parse = (title,host='www.pib.gov.in') => parseFeed('<rss><channel><item><title>'+title+'</title><link>https://'+host+
    '/PressReleaseIframePage.aspx?PRID=12345</link><description>Private excerpt</description></item></channel></rss>',pib);
  const [item] = parse('IndiaAI and Digital India').items;
  assert.equal(item.timestamp,null);
  assert.equal(item.timestampKind,'observed');
  assert.equal(item.description,'');
  assert.equal(classify(item,pib).region,'india');
  assert.equal(parse('General cabinet update').items.length,0);
  assert.equal(parse('AI update','example.com').items.length,0);
  assert.equal(parse('AI समाचार').items.length,0);
  assert.equal(parse('Chairperson visits national park').filtered,1);
});

test('reviewed publishers expose only metadata and retain React bylines', () => {
  for (const {policy} of activeSources('react,pib').filter(s=>s.type==='rss')) {
    assert.ok(policy.metadata && policy.reviewer && policy.reviewedAt && policy.terms && policy.retention);
    assert.equal(policy.ai || policy.images || policy.excerpt,false);
  }
  const byline = 'Example author, '.repeat(13).trim();
  assert.equal(parseFeed(atom.replace('Alex',byline),source).items[0].author,byline);
  assert.throws(()=>parseFeed(atom.replace('react.dev','other.example'),source),/No usable/);
});
