import { useEffect, useState } from 'react';

const key = 'devorbit.briefing.public.v1';

// Keep only public link metadata. Recompute every personal choice on the device.
export function useBriefingSnapshot(remote, storage) {
  const [fallback, setFallback] = useState(null);
  useEffect(() => {
    let active = true;
    async function sync() {
      if (remote.data && !remote.error) {
        setFallback(null);
        const items = remote.data.items.map(({ id, title, source, url, author, timestamp, timestampKind, topics,
          categories, region, contentType, storyId }) => ({ id, title, source, url, author, timestamp, timestampKind,
          topics, categories, region, contentType, storyId }));
        await storage.setItem(key, JSON.stringify({ items, saved: Date.now() }));
      } else if (remote.error) {
        const copy = JSON.parse(await storage.getItem(key));
        if (active && Array.isArray(copy?.items) && Date.now() - copy.saved < 86400000) setFallback(copy);
      }
    }
    sync().catch(() => {});
    return () => { active = false; };
  }, [remote.data, remote.error, storage]);
  return remote.error ? fallback : remote.data;
}
