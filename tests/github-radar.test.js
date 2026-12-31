import test from 'node:test';
import assert from 'node:assert/strict';
import { collectRadar, growth, radarSnapshot } from '../server/github-radar.js';
import { githubJSON, publicRepo } from '../server/github.js';
import { newWorkspace, applyAction } from '../shared/model.js';
import { radarList, growthText, followAction } from '../shared/github-explore.js';

const hour = 3600000;
const now = Date.parse('2026-12-30T12:00:00Z');
const repo = { id: 31, full_name: 'org/project', stargazers_count: 95, private: false, language: 'Rust',
  pushed_at: '2026-12-30T10:00:00Z', topics: ['compilers'], forks_count: 5 };
const candidate = publicRepo(repo);
const point = (hours, stars) => ({ repoId: 31, observedAt: new Date(now - hours * hour), stars });

test('growth uses actual intervals, signed changes, real baselines and stable IDs', () => {
  const current = point(0, 95);
  const prior = [{ ...point(24, 10), repoId: 3 }, point(20, 200), point(160, 4)];
  assert.equal(growth(current, prior, 24), null);
  assert.equal(growth(current, prior, 168), null);
  const day = growth(current, [...prior, point(23.5, 100), point(25, 90)], 24);
  assert.equal(day.hours, 23.5);
  assert.equal(day.delta, -5);
  assert.equal(day.percent, -5);
  assert.equal(growthText({ day }), '-5 stars (-5%) in 23.5h');
  const week = growth(current, [point(168, 0)], 168);
  assert.equal(week.percent, null);
  assert.equal(week.delta, 95);
  assert.equal(growthText({ firstObservation: true }), 'Recently discovered');
});

test('dynamic queries, overlapping results, renamed follows and releases use public IDs', async () => {
  const paths = [];
  const data = await collectRadar(now, {}, [{ repoId: 31, name: 'old/project' }], async path => {
    paths.push(path);
    if (path.startsWith('/search/')) return { items: [repo, { ...repo, id: 99, private: true }] };
    if (path.endsWith('releases/latest')) return { id: 17, tag_name: 'v1/2', published_at: new Date(now).toISOString() };
    return null;
  });
  assert.match(decodeURIComponent(paths[0]), /created:>=2026-11-30/);
  assert.match(decodeURIComponent(paths[1]), /pushed:>=2026-12-23/);
  assert.deepEqual(data.publicIds, [31]);
  assert.equal(paths.filter(path => path.endsWith('releases/latest')).length, 1);
  assert.equal(data.repos[0].release.url, 'https://github.com/org/project/releases/tag/v1%2F2');
  assert.equal(publicRepo({ ...repo, full_name: 'org/..' }), null);
  assert.equal(publicRepo({ ...repo, private: true }), null);
});

test('For you ranks stack matches, following survives renames, other views require evidence', () => {
  const state = newWorkspace('UTC');
  state.preferences.stack = 'Rust, Python';
  const other = { ...candidate, id: 5, name: 'different/repo', language: 'Go' };
  assert.equal(radarList([other, candidate], state, 'relevant')[0].id, 31);
  const saved = applyAction(state, followAction(state, candidate)).state;
  assert.equal(radarList([{ ...candidate, name: 'new/project' }], saved, 'following')[0].name, 'new/project');
  assert.equal(radarList([], saved, 'following')[0].pending, true);
  assert.deepEqual(radarList([candidate], saved, 'day'), []);
  assert.deepEqual(applyAction(saved, followAction(saved, candidate)).state.repoFollows, []);
  assert.throws(() => applyAction(saved, { ...followAction(saved, candidate), name: 'a/../test' }));
  assert.deepEqual(saved.repos, []);
});

test('memory cache coalesces requests, preserves results and declines to invent growth on failure', async () => {
  let requests = 0;
  const get = async path => {
    requests++;
    if (path.startsWith('/search/')) return { items: [repo] };
    if (path.endsWith('releases/latest')) return null;
    return repo;
  };
  const opts = { now, get };
  const [one, two] = await Promise.all([radarSnapshot(opts), radarSnapshot(opts)]);
  assert.equal(one, two);
  assert.equal(one.items.length, 1);
  const calls = requests;
  await radarSnapshot(opts);
  assert.equal(requests, calls);
  const failed = await radarSnapshot({ now: now + 7 * hour, get: async () => { throw new Error('offline'); } });
  assert.equal(failed.status, 'cached');
  assert.equal(failed.items[0].cached, true);
  assert.equal(failed.items[0].day, null);
  assert.equal(failed.updatedAt, one.updatedAt);
});

test('GitHub refuses external redirects and pauses exhausted quota buckets', async () => {
  await assert.rejects(githubJSON('/repos/example/test', { fetcher: async () =>
    new Response(null, { status: 301, headers: { location: 'https://example.org/repositories/42' } }) }));
  const reset = Date.now() + 180000;
  const fetcher = async () => new Response(null, { status: 429, headers: { 'retry-after': '300',
    'x-ratelimit-reset': String(Math.ceil(reset / 1000)) } });
  await assert.rejects(githubJSON('/search/repositories', { fetcher }), error => error.retryAt > reset);
  await assert.rejects(githubJSON('/search/repositories', { fetcher: assert.fail }), /rate limited/);
});

test('a missing account follow cannot reveal a cached follow-only result', () => {
  const state = newWorkspace('UTC');
  const items = [{ ...candidate, followedOnly: true }];
  assert.deepEqual(radarList(items, state, 'relevant'), []);
  const saved = applyAction(state, followAction(state, candidate)).state;
  assert.equal(radarList(items, saved, 'following').length, 1);
});

test('release rotation excludes drafts and prereleases and respects separate search cooldown', async () => {
  const calls = [];
  const snapshot = await collectRadar(now, { limits: { search: now + hour } }, [], async path => {
    calls.push(path);
    return path.endsWith('/latest') ? { id: 123, prerelease: true, tag_name: 'v2-beta', published_at: new Date(now).toISOString() } : repo;
  });
  assert.equal(calls.some(path => path.startsWith('/search/')), false);
  assert.equal(snapshot.repos[0].release, undefined);
  assert.equal(snapshot.failures, 2);
});
