import { radarSnapshot } from '../server/github-radar.js';
import { timingSafeEqual } from 'node:crypto';
import { feedSnapshot, enrichSnapshot } from '../server/content.js';
import { mongoConfigured } from '../server/store.js';

export default async function syncFeed(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'GET') return res.status(405).end();
  const secret = process.env.CRON_SECRET;
  const expected = Buffer.from('Bearer ' + secret);
  const actual = Buffer.from(req.headers.authorization || '');
  if (!secret || expected.length !== actual.length || !timingSafeEqual(expected, actual)) {
    return res.status(401).end();
  }
  if (!mongoConfigured()) return res.status(503).json({ error: 'Feed sync requires MongoDB.' });
  const [snapshot, radar] = await Promise.all([
    feedSnapshot({ scheduled: true }),
    radarSnapshot().then(result => ({ status: result.status ?? 'refreshing', count: result.items?.length ?? 0,
      updatedAt: result.updatedAt, failures: result.failures })).catch(error => {
      console.warn('Repository sync failed', error.name);
      return { status: 'unavailable' };
    }),
  ]);
  const enrichment = await enrichSnapshot(snapshot).catch(error => {
    console.warn('Story enrichment failed', error.name);
    return { status: 'unavailable' };
  });
  const sources = snapshot.groups.map(({ key, status, updatedAt, items, httpStatus, attemptedAt, duration,
    received, invalid, added, duplicates, failures, nextDue }) => ({
    key, status, updatedAt, count: items.length, httpStatus, attemptedAt, duration,
    received, invalid, added, duplicates, failures, nextDue,
  }));
  return res.status(sources.some(source => source.status === 'live') ? 200 : 503).json({ sources, radar, enrichment });
}
