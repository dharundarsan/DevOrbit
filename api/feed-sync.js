import { timingSafeEqual } from 'node:crypto';
import { feedSnapshot } from '../server/content.js';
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
  const snapshot = await feedSnapshot({ scheduled: true });
  const sources = snapshot.groups.map(({ key, status, updatedAt, items }) => ({ key, status, updatedAt, count: items.length }));
  return res.status(sources.some(source => source.status === 'live') ? 200 : 503).json({ sources });
}
