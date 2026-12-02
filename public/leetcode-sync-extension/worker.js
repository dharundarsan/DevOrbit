const leetcodeOrigin = 'https://leetcode.com';

function isCodingPractice(value) {
  try {
    const url = new URL(value);
    return /^\/app\/coding\/?$/.test(url.pathname) &&
      (url.protocol === 'https:' || (url.protocol === 'http:' && ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname)));
  } catch { return false; }
}

chrome.action.onClicked.addListener(async tab => {
  if (!tab.id || !isCodingPractice(tab.url)) {
    if (tab.id) await chrome.action.setBadgeText({ tabId: tab.id, text: 'OPEN' });
    return;
  }
  await chrome.action.setBadgeText({ tabId: tab.id, text: '' });
  await chrome.scripting.executeScript({ target: { tabId: tab.id }, files: ['sync.js'] });
  await chrome.scripting.executeScript({
    target: { tabId: tab.id }, func: () => document.dispatchEvent(new Event('devorbit:leetcode-start', { cancelable: true })),
  });
});

async function findLeetCodeTab() {
  const [existing] = await chrome.tabs.query({ url: leetcodeOrigin + '/*', status: 'complete' });
  if (existing) return existing.id;
  const tab = await chrome.tabs.create({ url: leetcodeOrigin + '/submissions/', active: false });
  return new Promise((resolve, reject) => {
    const done = error => {
      clearTimeout(timeout);
      chrome.tabs.onUpdated.removeListener(updated);
      if (error) reject(error);
      else resolve(tab.id);
    };
    const updated = (id, changes) => {
      if (id === tab.id && changes.status === 'complete') done();
    };
    const timeout = setTimeout(() => done(new Error('LeetCode did not load. Open LeetCode in this browser and retry.')), 15000);
    chrome.tabs.onUpdated.addListener(updated);
    chrome.tabs.get(tab.id).then(current => { if (current.status === 'complete') done(); }, done);
  });
}

async function fetchLeetCode({ type, offset, lastKey, id }) {
  if (location.origin !== 'https://leetcode.com') throw new Error('Open a LeetCode tab and retry the sync.');
  const solution = type === 'history-solution';
  const query = solution ? `query DevOrbitSolution($submissionId: Int!) {
    userStatus { username isSignedIn }
    submissionDetails(submissionId: $submissionId) { id code statusCode lang { name verboseName } question { titleSlug } user { username } }
  }` : `query DevOrbitHistory($offset: Int!, $limit: Int!, $lastKey: String) {
    userStatus { username isSignedIn }
    submissionList(offset: $offset, limit: $limit, lastKey: $lastKey) {
      hasNext lastKey submissions { id title titleSlug timestamp statusDisplay status langName lang runtime memory isPending }
    }
  }`;
  const headers = { 'Content-Type': 'application/json', Accept: 'application/json' };
  const csrf = document.cookie.match(/(?:^|;\s*)csrftoken=([^;]+)/)?.[1];
  if (csrf) headers['X-CSRFToken'] = csrf;
  const payload = await fetch('/graphql/', {
    method: 'POST', credentials: 'same-origin', headers, redirect: 'error', signal: AbortSignal.timeout(12000),
    body: JSON.stringify({ operationName: solution ? 'DevOrbitSolution' : 'DevOrbitHistory', query,
      variables: solution ? { submissionId: Number(id) } : { offset, limit: 20, lastKey } }),
  }).then(response => response.ok ? response.json() : null).catch(() => null);
  const { data, errors } = payload ?? {};
  if (!payload) return { error: 'LeetCode is unavailable. Check that you’re signed in on LeetCode and retry.' };
  if (data?.userStatus?.isSignedIn === false) return { error: 'Sign in on LeetCode in this browser, then retry the sync.' };
  if (errors?.length || !data?.userStatus?.username) return { error: 'LeetCode did not return the requested data.' };
  const handle = data.userStatus.username;
  if (solution) {
    const detail = data.submissionDetails;
    if (!detail || String(detail.id) !== id || String(detail.statusCode) !== '10' ||
      (detail.user?.username && detail.user.username.toLowerCase() !== handle.toLowerCase())) return { handle };
    return { handle, detail: { id, slug: detail.question?.titleSlug, code: detail.code, language: detail.lang?.verboseName || detail.lang?.name } };
  }
  if (!Array.isArray(data.submissionList?.submissions) || typeof data.submissionList.hasNext !== 'boolean') {
    return { error: 'LeetCode did not return a full history page. Try again.' };
  }
  return { handle, ...data.submissionList };
}

chrome.runtime.onMessage.addListener((message, sender, respond) => {
  if (sender.id !== chrome.runtime.id || sender.frameId !== 0 || !isCodingPractice(sender.url)) return;
  const page = message?.type === 'history-page' && Number.isSafeInteger(message.offset) && message.offset >= 0 &&
    (message.lastKey === null || typeof message.lastKey === 'string');
  const solution = message?.type === 'history-solution' && Number.isSafeInteger(message.tabId) &&
    /^\d{1,10}$/.test(message.id) && Number(message.id) <= 2147483647;
  if (!page && !solution) return;
  (async () => {
    const tabId = message.tabId ?? await findLeetCodeTab();
    const [execution] = await chrome.scripting.executeScript({
      target: { tabId }, func: fetchLeetCode, args: [message],
    });
    if (!execution?.result) throw new Error('Could not read the LeetCode tab. Reopen LeetCode and retry.');
    return { tabId, ...execution.result };
  })().then(respond, error => respond({ error: error.message }));
  return true;
});
