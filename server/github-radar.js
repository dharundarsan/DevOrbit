import { database, mongoConfigured } from './store.js';
import { acquire, batches } from './feed/sync.js';
import { githubJSON, publicRepo, repositories, validName } from './github.js';

const hour = 3600000;
const interval = 6 * hour;
const key = 'github-radar';
const frameworks = ['react/react', 'dotnet/aspnetcore', 'nodejs/node', 'microsoft/TypeScript'];
const isoDay = time => new Date(time).toISOString().slice(0, 10);
const millis = value => new Date(value).getTime();
let memory, running;

export function growth(current, history, hours) {
  const end = millis(current.observedAt);
  const distance = point => Math.abs((end - millis(point.observedAt)) / hour - hours);
  const baseline = history.filter(point => point.repoId === current.repoId && distance(point) <= (hours === 24 ? 2 : 4))
    .sort((a, b) => distance(a) - distance(b))[0];
  if (!baseline) return null;
  const delta = current.stars - baseline.stars;
  return { delta, percent: baseline.stars > 0 ? Math.round(delta * 1000 / baseline.stars) / 10 : null,
    from: new Date(baseline.observedAt).toISOString(), hours: Math.round((end - millis(baseline.observedAt)) / 36000) / 100 };
}

function rotate(list, after, count) {
  const index = list.findIndex(item => item.repoId > after);
  const start = index < 0 ? 0 : index;
  return [...list.slice(start), ...list.slice(0, start)].slice(0, count);
}

async function watchList(db, after) {
  if (!db) return [];
  // No owner identifiers, notes or collection names leave MongoDB.
  const follows = await db.collection('workspaces').aggregate([
    { $match: { 'data.repoFollows.0': { $exists: true } } },
    { $unwind: '$data.repoFollows' },
    { $group: { _id: '$data.repoFollows.repoId', name: { $first: '$data.repoFollows.name' } } },
    { $project: { repoId: '$_id', name: 1, wrap: { $lte: ['$_id', after] } } },
    { $sort: { wrap: 1, repoId: 1 } }, { $limit: 6 },
  ], { maxTimeMS: 2500 }).toArray();
  return follows.filter(item => validName(item.name) && Number.isSafeInteger(item.repoId));
}

export async function collectRadar(now, old, follows, get) {
  const repos = new Map(), publicIds = new Set(), watched = new Set();
  const limits = { ...old.limits };
  let failures = 0;
  const request = async path => {
    const bucket = path.startsWith('/search/') ? 'search' : 'core';
    if (limits[bucket] > now) throw new Error('Cooling down');
    try { return await get(path); }
    catch (error) {
      if (error.retryAt) limits[bucket] = error.retryAt;
      throw error;
    }
  };
  const queries = [
    ['created:>=' + isoDay(now - 30 * 24 * hour) + ' stars:>50 archived:false fork:false', 'stars'],
    ['created:<' + isoDay(now - 30 * 24 * hour) + ' pushed:>=' + isoDay(now - 7 * 24 * hour) + ' stars:>500 archived:false fork:false', 'updated'],
  ];
  const searches = await batches(queries, 1, ([q, sort]) => repositories(q, sort, request, 30));
  for (const result of searches) {
    if (result.status === 'rejected') { failures++; continue; }
    for (const repo of result.value) {
      repos.set(repo.id, repo);
      publicIds.add(repo.id);
    }
  }
  const details = await batches([...frameworks.map(name => ({ name })), ...follows], 3, async ({ name, repoId }) => {
    const repo = repos.get(repoId) ?? publicRepo(await request('/repos/' + name));
    if (!repo || (repoId && repo.id !== repoId)) throw new Error('Public repository unavailable');
    repos.set(repo.id, repo);
    if (!repoId) publicIds.add(repo.id);
    watched.add(repo.id);
  });
  failures += details.filter(result => result.status === 'rejected').length;
  const rotating = rotate([...publicIds].filter(id => !watched.has(id)).sort((a,b) => a-b)
    .map(repoId => ({ repoId })), old.releaseCursor ?? 0, 6);
  for (const item of rotating) watched.add(item.repoId);
  const releases = await batches([...watched], 3, async id => {
    const repo = repos.get(id);
    const release = await request('/repos/' + repo.name + '/releases/latest');
    if (release && !release.draft && !release.prerelease && Number.isSafeInteger(release.id) &&
        typeof release.tag_name === 'string' && Number.isFinite(Date.parse(release.published_at))) {
      repo.release = { id: release.id, tag: release.tag_name.slice(0, 120), publishedAt: release.published_at,
        url: repo.url + '/releases/tag/' + encodeURIComponent(release.tag_name) };
    }
    repo.releaseCheckedAt = new Date(now).toISOString();
  });
  failures += releases.filter(result => result.status === 'rejected').length;
  return { repos: [...repos.values()], publicIds: [...publicIds], failures, limits,
    releaseCursor: rotating.at(-1)?.repoId ?? old.releaseCursor ?? 0,
    watchCursor: follows.at(-1)?.repoId ?? old.watchCursor ?? 0 };
}

async function observe(db, repos, now, old) {
  const bucket = Math.floor(now / interval);
  const collection = db?.collection('repository_snapshots');
  const ids = repos.map(repo => repo.id);
  const history = collection ? await collection.find({ repoId: { $in: ids }, bucket: { $gte: bucket - 120 } },
    { projection: { repoId: 1, observedAt: 1, stars: 1, release: 1, releaseCheckedAt: 1 } }).sort({ bucket: -1 }).toArray()
    : old.history ?? [];
  const points = repos.map(repo => {
    const previous = history.filter(point => point.repoId === repo.id);
    const last = previous.find(point => point.releaseCheckedAt);
    const point = { ...repo, repoId: repo.id, bucket, observedAt: new Date(now) };
    if (!repo.releaseCheckedAt && last) {
      point.release = last.release;
      point.releaseCheckedAt = last.releaseCheckedAt;
    }
    return { ...point, day: growth(point, previous, 24), week: growth(point, previous, 168),
      firstObservation: !previous.some(p => p.bucket < bucket) };
  });
  if (collection && points.length) await collection.bulkWrite(points.map(point => ({
    updateOne: { filter: { repoId: point.repoId, bucket }, update: { $setOnInsert: point }, upsert: true },
  })), { ordered: false });
  return { points, history: collection ? undefined : [...points, ...history.filter(p => p.bucket < bucket && p.bucket >= bucket - 120)] };
}

async function update(db, now, get) {
  const cache = db?.collection('feed_cache');
  const old = cache ? await cache.findOne({ _id: key }) : memory;
  if (old?.nextDue > now) return old;
  const locked = cache ? await acquire(cache, now, key) : memory ?? {};
  if (!locked) return old ?? {};
  const owner = { _id: key, 'lease.owner': locked.lease?.owner };
  try {
    if (locked.nextDue > now) {
      await cache.updateOne(owner, { $unset: { lease: '' } });
      return locked;
    }
    const follows = await watchList(db, locked.watchCursor ?? 0).catch(error => {
      console.warn('Repository follow lookup failed', error.name);
      return [];
    });
    const { repos, publicIds, failures, limits, ...cursors } = await collectRadar(now, locked, follows, get);
    if (cache && !await cache.findOne({ ...owner, 'lease.expires': { $gt: Date.now() } }, { projection: { _id: 1 } }))
      throw new Error('Radar refresh lease expired');
    const { points, history } = await observe(db, repos, now, locked);
    const fresh = points.filter(point => publicIds.includes(point.repoId));
    const items = [...fresh];
    if (failures) {
      for (const item of locked.items ?? []) {
        if (!publicIds.includes(item.repoId) && now - millis(item.observedAt) < 7 * 24 * hour)
          items.push({ ...item, cached: true });
      }
    }
    const limited = Object.values(limits).some(time => time > now);
    const status = limited ? 'rate-limited' : failures ? (fresh.length ? 'partial' : items.length ? 'cached' : 'unavailable') : 'live';
    const next = { _id: key, items: items.slice(0, 80), status, failures, limits, ...cursors,
      updatedAt: fresh.length ? new Date(now).toISOString() : locked.updatedAt ?? null,
      nextDue: now + (fresh.length ? interval : hour) };
    if (cache) {
      const result = await cache.replaceOne({ ...owner, 'lease.expires': { $gt: Date.now() } }, next);
      if (!result.matchedCount) throw new Error('Radar refresh lease expired');
    } else memory = { ...next, history };
    return next;
  } catch (error) {
    if (cache) await cache.updateOne(owner, { $unset: { lease: '' } });
    throw error;
  }
}

export async function radarSnapshot({ db, now = Date.now(), get } = {}) {
  if (!running) {
    const signal = AbortSignal.timeout(15000);
    running = (async () => {
      const store = db ?? (mongoConfigured() ? await database() : null);
      return update(store, now, get ?? (path => githubJSON(path, { signal })));
    })().finally(() => { running = undefined; });
  }
  return running;
}

export async function readRadar(workspace) {
  const db = mongoConfigured() ? await database() : null;
  const snapshot = await radarSnapshot({ db });
  const items = [...(snapshot.items ?? [])];
  const ids = (workspace?.repoFollows ?? []).map(item => item.repoId).filter(id => !items.some(repo => repo.id === id));
  if (ids.length && db) {
    const watched = await db.collection('repository_snapshots').aggregate([
      { $match: { repoId: { $in: ids } } }, { $sort: { bucket: -1 } },
      { $group: { _id: '$repoId', item: { $first: '$$ROOT' } } },
    ]).toArray();
    items.push(...watched.map(({ item }) => ({ ...item, followedOnly: true, cached: Date.now() - millis(item.observedAt) > interval })));
  }
  return { status: snapshot.status ?? 'refreshing', updatedAt: snapshot.updatedAt ?? null,
    items: items.map(({ _id, bucket, repoId, ...repo }) => repo) };
}
