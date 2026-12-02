if (!globalThis.devorbitLeetCodeBridgeInstalled) {
  document.addEventListener('devorbit:leetcode-start', startLeetCodeHistorySync);
  globalThis.devorbitLeetCodeBridgeInstalled = true;
}

function startLeetCodeHistorySync(event) {
  if (!/^\/app\/coding\/?$/.test(location.pathname)) return;
  const marker = document.querySelector('#devorbit-leetcode-history');
  if (!marker) return;
  event.preventDefault();
  if (globalThis.devorbitLeetCodeSyncRunning) return;
  const { owner, handle } = marker.dataset;
  const account = handle?.toLowerCase();
  const report = detail => document.dispatchEvent(new CustomEvent('devorbit:leetcode-history', { detail }));
  const field = (value, limit) => typeof value === 'string' || typeof value === 'number' ? String(value).trim().slice(0, limit) : '';

  function normalize(row) {
    const id = String(row?.id);
    const slug = row?.titleSlug;
    const timestamp = new Date(Number(row?.timestamp) * 1000);
    const display = field(row?.statusDisplay, 80);
    const status = row?.isPending ? 'Pending' : String(row?.status) === '10' || /^accepted$/i.test(display) ? 'Accepted' : display;
    if (!/^\d{1,24}$/.test(id) || typeof slug !== 'string' || !/^[a-z0-9][a-z0-9-]{0,79}$/.test(slug) ||
      Object.hasOwn(Object.prototype, slug) || !status || !Number.isFinite(timestamp.getTime()) || timestamp.getTime() <= 0) {
      throw new Error('LeetCode returned a submission with missing fields. Earlier pages are saved.');
    }
    return {
      id, slug, title: field(row.title, 240) || slug, at: timestamp.toISOString(), status,
      language: field(row.langName || row.lang, 40), runtime: field(row.runtime, 80), memory: field(row.memory, 80),
    };
  }

  async function save(path, fieldName, rows) {
    const response = await fetch('/api/v1/practice/leetcode/history' + path, {
      method: 'POST', credentials: 'same-origin', redirect: 'error', signal: AbortSignal.timeout(20000),
      headers: { 'Content-Type': 'application/json', 'X-DevGrowth-Request': '1' },
      body: JSON.stringify({ owner, handle: account, [fieldName]: rows }),
    });
    const result = await response.json().catch(() => null);
    if (!response.ok || result?.received !== rows.length) throw new Error(result?.message || 'DevOrbit could not save this batch. Retry the sync.');
    return result;
  }

  const pause = () => new Promise(resolve => setTimeout(resolve, 250));

  async function sync() {
    if (!owner || !account) throw new Error('Sign in to DevOrbit and link your LeetCode username before syncing.');
    const seen = new Set();
    const latestAccepted = new Map();
    const withCode = new Set();
    let tabId;
    let offset = 0;
    let lastKey = null;
    while (true) {
      const page = await chrome.runtime.sendMessage({ type: 'history-page', tabId, offset, lastKey });
      if (!page || page.error) throw new Error(page?.error || 'The sync extension could not read LeetCode. Try again.');
      if (page.handle.toLowerCase() !== account) throw new Error('The signed-in LeetCode account differs from your linked profile. Switch accounts and retry.');
      tabId = page.tabId;
      const rows = new Map(page.submissions.map(row => { const submission = normalize(row); return [submission.id, submission]; }));
      const next = [...rows.values()].filter(row => !seen.has(row.id));
      if (next.length) {
        const saved = await save('', 'submissions', next);
        for (const id of saved.withCode ?? []) withCode.add(id);
      }
      for (const row of next) {
        seen.add(row.id);
        if (row.status !== 'Accepted') continue;
        const previous = latestAccepted.get(row.slug);
        if (!previous || row.at > previous.at || (row.at === previous.at && BigInt(row.id) > BigInt(previous.id))) {
          latestAccepted.set(row.slug, row);
        }
      }
      report({ status: 'running', count: seen.size });
      if (!page.hasNext) break;
      if (!next.length) throw new Error('LeetCode repeated a history page. Earlier pages are saved. Retry the sync.');
      lastKey = page.lastKey ?? null;
      offset += page.submissions.length;
      await pause();
    }

    let codes = 0;
    let missing = 0;
    let batch = [];
    const candidates = [...latestAccepted.values()];
    report({ status: 'running', count: seen.size, checkingCode: 0, expectedCode: candidates.length });
    for (const [index, row] of candidates.entries()) {
      if (withCode.has(row.id)) codes++;
      else if (Number(row.id) > 2147483647) missing++;
      else {
        await pause();
        const response = await chrome.runtime.sendMessage({ type: 'history-solution', tabId, id: row.id }).catch(() => null);
        if (response?.handle && response.handle.toLowerCase() !== account) throw new Error('History was saved. The signed-in LeetCode account changed during code sync.');
        const detail = response?.detail;
        const language = field(detail?.language, 40);
        if (detail?.slug === row.slug && language && typeof detail.code === 'string' && detail.code.trim() && detail.code.length <= 100000) {
          batch.push({ id: row.id, slug: row.slug, language, code: detail.code });
        } else missing++;
      }
      if (batch.length === 4 || (batch.length && index === candidates.length - 1)) {
        await save('/solutions', 'solutions', batch);
        codes += batch.length;
        batch = [];
      }
      report({ status: 'running', count: seen.size, checkingCode: index + 1, expectedCode: candidates.length });
    }
    return { count: seen.size, codes, missing };
  }

  globalThis.devorbitLeetCodeSyncRunning = true;
  report({ status: 'running', count: 0 });
  sync().then(result => report({ status: 'complete', ...result }), error => report({ status: 'error', message: error.message }))
    .finally(() => { globalThis.devorbitLeetCodeSyncRunning = false; });
}
