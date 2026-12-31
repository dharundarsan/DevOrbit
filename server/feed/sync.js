import { randomUUID } from 'node:crypto';

export async function batches(values, size, run) {
  const results = [];
  for (let i = 0; i < values.length; i += size) {
    results.push(...await Promise.allSettled(values.slice(i, i + size).map(value => Promise.resolve().then(() => run(value)))));
  }
  return results;
}

// Keep the lease and the snapshot in one document so publishing is a compare-and-swap.
export async function acquire(collection, now, key = 'public-news') {
  const lease = { owner: randomUUID(), expires: now + 45000 };
  try {
    return await collection.findOneAndUpdate({ _id: key,
      $or: [{ 'lease.expires': { $exists: false } }, { 'lease.expires': { $lte: now } }] },
      { $set: { lease } }, { upsert: true, returnDocument: 'after' });
  } catch (error) {
    if (error.code === 11000) return null;
    throw error;
  }
}

export async function refreshGroups(sources, previous, run, now, force = false) {
  const before = source => previous.find(group => group.key === source.id);
  const due = sources.filter(source => {
    const old = before(source);
    return !old?.nextDue || now >= old.nextDue || (force && !old.failures && source.type === 'legacy');
  });
  const results = await batches(due, 3, async source => {
    const start = Date.now();
    try {
      if (start - now > 30000) throw new Error('Refresh budget exceeded');
      return { ...await run(source, before(source)), duration: Date.now() - start };
    } catch (error) {
      throw Object.assign(new Error('Provider failed'), { httpStatus: error.httpStatus,
        retryAfter: error.retryAfter, duration: Date.now() - start });
    }
  });
  return sources.map(source => {
    const old = before(source);
    const result = results[due.indexOf(source)];
    if (!result) return old;
    const checked = new Date(now).toISOString();
    const base = { key: source.id, attemptedAt: checked };
    if (result.status === 'fulfilled') {
      const { httpStatus = 200, items, received, invalid = 0, duration, etag, modified } = result.value;
      const unchanged = httpStatus === 304;
      const ids = new Set(old?.items?.map(item => item.id));
      const unique = new Map(items?.map(item => [item.id, item]));
      const added = [...unique.keys()].filter(id => !ids.has(id)).length;
      return { ...base, status: 'live', httpStatus, duration, updatedAt: checked, failures: 0,
        nextDue: now + source.minutes * 60000, received: received ?? items?.length ?? 0, invalid,
        added, duplicates: (items?.length ?? 0) - added,
        etag: unchanged ? old.etag : etag, modified: unchanged ? old.modified : modified,
        items: unchanged ? old.items : [...unique.values()] };
    }
    const { httpStatus, retryAfter, duration } = result.reason;
    const failures = (old?.failures || 0) + 1;
    const retry = /^\d+$/.test(retryAfter) ? now + Number(retryAfter) * 1000 : Date.parse(retryAfter);
    const delay = Math.min(21600000, 180000 * 2 ** Math.min(8, failures - 1)) * (1 + Math.random() / 5);
    return { ...old, ...base, failures, duration, httpStatus: httpStatus ?? null,
      nextDue: Math.max(now + Math.round(delay), Number.isFinite(retry) ? retry : 0),
      updatedAt: old?.updatedAt ?? null, status: old?.items?.length ? 'cached' : 'unavailable',
      items: old?.items ?? [], received: 0, added: 0, invalid: 0, duplicates: 0 };
  });
}
