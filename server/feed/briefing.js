import { activeSources } from '../feed-sources.js';
import { database, mongoConfigured } from '../store.js';
import { briefingWindow, selectBriefing } from '../../shared/briefing.js';
import { feedSnapshot, snapshotStories } from '../content.js';

// Share the snapshot across all editions. Resolve policy-sensitive summaries on read.
export async function briefingCandidates({ storedOnly = false, now = new Date() } = {}) {
  const cache = mongoConfigured() ? (await database()).collection('feed_cache') : null;
  const snapshot = storedOnly ? await cache?.findOne({ _id: 'public-news' }) : await feedSnapshot();
  const keys = new Set(activeSources().map(source => source.id));
  const groups = (snapshot?.groups ?? []).filter(group => keys.has(group.key));
  const recent = stamp => Date.parse(stamp) <= +now && Date.parse(stamp) >= +now - 72 * 3600000;
  const articles = (await snapshotStories(groups, !storedOnly)).filter(item => recent(item.timestamp));
  const radar = await cache?.findOne({ _id: 'github-radar' }, { projection: { items: 1 } });
  const releases = (radar?.items ?? []).filter(repo => repo.release && recent(repo.release.publishedAt)).map(repo => ({
    id: 'release-' + repo.release.id, title: repo.name + ' · ' + repo.release.tag, source: 'GitHub',
    url: repo.release.url, timestamp: repo.release.publishedAt, timestampKind: 'published', contentType: 'release',
    categories: ['Open Source'], topics: [repo.language, ...(repo.topics || [])].filter(Boolean), provenance: 'official'
  }));
  const items = [...articles, ...releases].sort((a,b) => b.timestamp.localeCompare(a.timestamp));
  return { items, asOf: snapshot?.checkedAt ?? null, cached: groups.some(group => group.status !== 'live'),
    unavailable: !items.length && !groups.some(group => group.status === 'live') };
}

export function briefingMessage(state, pool, now) {
  const window = briefingWindow(state.preferences, now);
  if (!window) return null;
  const { stories } = selectBriefing(pool, state, now, true);
  if (!stories.length) return null;
  const topics = [...new Set(stories.map(row => row.section))].slice(0, 3);
  return { ...window, body: stories.length + (stories.length === 1 ? ' update' : ' updates') + ' · ' + topics.join(' · ') };
}
