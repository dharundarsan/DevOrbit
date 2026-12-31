import { AppError, required, validate } from '../shared/model.js';

const api = 'https://api.github.com';
const cooldown = new Map();
export const validName = name => typeof name === 'string' && /^[a-z0-9-]{1,39}\/(?!\.{1,2}$)[a-z0-9_.-]{1,100}$/i.test(name);

export async function githubJSON(path, { signal = AbortSignal.timeout(7000), fetcher = fetch, moved = false } = {}) {
  const bucket = path.startsWith('/search/') ? 'search' : 'core';
  const limited = retryAt => Object.assign(new Error('GitHub rate limited'), { retryAt, bucket });
  if (cooldown.get(bucket) > Date.now()) throw limited(cooldown.get(bucket));
  const headers = { Accept: 'application/vnd.github+json', 'User-Agent': 'DevOrbit' };
  if (process.env.GITHUB_TOKEN) headers.Authorization = 'Bearer ' + process.env.GITHUB_TOKEN;
  const response = await fetcher(api + path, { signal, headers, redirect: 'manual' });
  const h = response.headers;
  if (response.status === 429 || response.status === 403 || h.get('x-ratelimit-remaining') === '0') {
    const retryAt = Math.max(Date.now() + 60000, Number(h.get('x-ratelimit-reset')) * 1000 || 0,
      Date.now() + (Number(h.get('retry-after')) || 0) * 1000);
    cooldown.set(bucket, retryAt);
    if (!response.ok) throw limited(retryAt);
  }
  if (!moved && response.status === 301 && h.has('location')) {
    const next = new URL(h.get('location'), api);
    if (next.origin === api && /^\/repositories\/\d+(\/releases\/latest)?$/.test(next.pathname))
      return githubJSON(next.pathname, { signal, fetcher, moved: true });
  }
  if (response.status === 404) return null;
  if (!response.ok) throw new Error('GitHub unavailable');
  return response.json();
}

export function publicRepo(item) {
  if (item?.private !== false || !validName(item.full_name) || !Number.isSafeInteger(item.id) || item.id <= 0 ||
      !Number.isSafeInteger(item.stargazers_count) || item.stargazers_count < 0) return null;
  return {
    id: item.id, name: item.full_name, url: 'https://github.com/' + item.full_name,
    stars: item.stargazers_count, forks: item.forks_count ?? null, language: item.language ?? null,
    license: item.license?.spdx_id === 'NOASSERTION' ? null : item.license?.spdx_id ?? null,
    topics: (item.topics || []).slice(0, 15), updatedAt: item.pushed_at ?? null,
    description: item.description?.slice(0, 400) ?? '', archived: Boolean(item.archived),
  };
}

export async function repositories(q, sort, get = githubJSON, limit = 15) {
  const params = new URLSearchParams({ q: q + ' is:public', per_page: String(limit), sort, order: 'desc' });
  const result = await get('/search/repositories?' + params);
  if (!Array.isArray(result?.items)) throw new Error('Missing repositories');
  return result.items.slice(0, limit).map(publicRepo).filter(Boolean);
}

export async function searchGitHub(query) {
  const q = validate(required(120, 2), query.q);
  const language = typeof query.language === 'string' && /^[\w+#.-]{1,25}$/.test(query.language) ? ' language:' + query.language : '';
  try {
    return { items: await repositories(q + language, query.sort === 'updated' ? 'updated' : 'stars') };
  } catch (error) {
    throw new AppError(error.retryAt ? 429 : 503, 'GitHub search is unavailable or has reached its rate limit. Try again shortly.');
  }
}
