import { registry } from '../server/feed-sources.js';
import { fetchFeed } from '../server/feed/rss.js';

for (const source of registry.filter(s => s.type === 'rss' && (process.argv.length === 2 || process.argv.slice(2).includes(s.id)))) {
  try {
    const { httpStatus, items, invalid, filtered, received, etag, modified } = await fetchFeed(source);
    console.log(source.id, { httpStatus, received, usable: items.length, invalid, filtered,
      dated: items.filter(item => item.timestamp).length, conditional: Boolean(etag || modified), review: source.reason });
  } catch (error) {
    process.exitCode = 1;
    console.error(source.id, error.httpStatus || error.code || 'Validation failed');
  }
}
