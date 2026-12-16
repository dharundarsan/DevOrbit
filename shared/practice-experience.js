import { problems } from './catalog.js';
import { neetcodeProblemById } from './neetcode.js';
import { localDay, practiceStatus, planTaskProblem } from './model.js';

export const practiceSections = [['overview', 'Overview'], ['log', 'Problem & Pattern Log'], ['drills', 'Quick Drills'], ['plans', 'Practice Plans'], ['progress', 'LeetCode Progress']];
export const emptyReflection = { title: '', url: '', pattern: '', invariant: '', time: '', space: '', gotcha: '', struggle: 'Solved solo' };
export function practiceTarget(input) {
  const text = input.trim();
  if (!text) throw new Error('Enter a problem URL or title.');
  let url = '', title = text, slug;
  if (/^https?:\/\//i.test(text)) {
    const parsed = new URL(text);
    if (parsed.protocol !== 'https:') throw new Error('Use an HTTPS problem link.');
    parsed.hash = ''; parsed.search = ''; url = parsed.href;
    const parts = parsed.pathname.split('/').filter(Boolean);
    slug = parts.includes('problems') ? parts[parts.indexOf('problems') + 1] : parts.at(-1);
    if (!slug) throw new Error('Use a link to a specific problem.');
    title = slug.replace(/-/g, ' ');
    if (!/(^|\.)(leetcode\.com|neetcode\.io)$/.test(parsed.hostname)) slug = parsed.hostname.replace(/\./g, '-') + '-' + parts.join('-');
  }
  slug = (slug || title).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  if (slug.length > 80) {
    const hash = [...slug].reduce((value, char) => Math.imul(value ^ char.charCodeAt(0), 16777619) >>> 0, 2166136261).toString(16).padStart(8, '0');
    slug = slug.slice(0, 70) + '-' + hash;
  }
  if (!slug || ['constructor', 'prototype', '__proto__'].includes(slug)) throw new Error('Enter a valid problem title.');
  const known = neetcodeProblemById.get(slug) || problems.find(item => item.id === slug || item.title.toLowerCase() === text.toLowerCase()) || (url && [...neetcodeProblemById.values()].find(item => item.neetcodeURL && new URL(item.neetcodeURL).pathname.split('/').filter(Boolean)[1] === slug));
  return { id: known?.id || slug, ...emptyReflection, title: known?.title || title.replace(/\b\w/g, c => c.toUpperCase()).slice(0, 240), url: url || known?.url || (known ? `https://leetcode.com/problems/${known.id}/` : ''), pattern: known?.topic || '' };
}
export function practiceRows(state) {
  return Object.entries(state.practice).map(([id, record]) => {
    const known = neetcodeProblemById.get(id) || problems.find(item => item.id === id);
    const reflection = record.reflection;
    const revision = state.revision?.items.find(item => item.id === id && item.status === 'queued');
    return { id, record, title: reflection?.title || known?.title || record.leetcode?.title || id.replace(/-/g, ' '),
      pattern: reflection?.pattern || known?.topic || record.neetcode?.topic || 'Personal practice',
      difficulty: known?.difficulty || record.leetcode?.difficulty || '',
      url: reflection?.url || known?.url || `https://leetcode.com/problems/${id}/`,
      status: practiceStatus(state.practice, known || { id }), revision,
      due: Boolean(revision && revision.due <= localDay(new Date(), state.preferences.timezone)),
      reflection, attempt: record.attempts?.[0] };
  }).reverse();
}
export function practicePlanStats(state, entry) {
  const ids = new Set(entry.plan.days.flatMap(day => day.tasks.map(planTaskProblem)).filter(Boolean));
  const rows = practiceRows(state).filter(row => ids.has(row.id));
  return { total: ids.size, practiced: rows.length, queued: rows.filter(row => row.revision).length, due: rows.filter(row => row.due).length,
    completed: rows.filter(row => row.status === 'Solved' && !row.revision) };
}
export function practiceSubmissions(state) {
  return practiceRows(state).flatMap(row => Object.entries(row.record.leetcode?.submissions || {}).map(([submissionId, at]) => ({ ...row, submissionId, at }))).sort((a, b) => b.at.localeCompare(a.at));
}
export const drillModes = ['Pattern ID', 'Complexity', 'Bug Spot', 'System Trade-offs'];
export const drills = [
  { id: 'daily-temperatures', mode: 'Pattern ID', title: 'Next warmer day', minutes: 3, prompt: 'Given daily temperatures, return how many days until a warmer day for each index, or 0 if none. 1 ≤ n ≤ 100,000.', choices: ['Sliding Window', 'Monotonic Decreasing Stack', 'Binary Search on Answer', 'Two Pointers'], answer: 1, complexity: 'O(n) time · O(n) space', explanation: 'Keep indices of unresolved temperatures in a decreasing stack. A warmer temperature resolves and pops earlier indices. Each index is pushed and popped at most once.' },
  { id: 'hash-map-complexity', mode: 'Complexity', title: 'Count frequencies', minutes: 3, prompt: 'You visit each of n values once and update its frequency in a hash map. What is the expected time and worst-case extra space?', choices: ['O(n) time · O(n) space', 'O(n log n) time · O(1) space', 'O(n²) time · O(1) space'], answer: 0, complexity: 'O(n) time · O(n) space', explanation: 'Expected constant-time map operations give linear total time. If every value is distinct, the map stores n keys.' },
  { id: 'lru-cache-eviction', mode: 'Bug Spot', title: 'Break this LRU cache', minutes: 4, prompt: 'A cache evicts its oldest inserted key when full. Reading a key returns its value but does not update its position. Which sequence exposes the bug at capacity 2?', choices: ['put A, put B, get A, put C', 'put A, get A', 'put A, put B'], answer: 0, complexity: 'O(1) per operation', explanation: 'Reading A makes it most recently used, so B should be evicted next. Move a read key to the most-recent position in the linked list.' },
  { id: 'feed-cache-tradeoff', mode: 'System Trade-offs', title: 'LRU vs. LFU for feed caching', minutes: 3, prompt: 'Your feed has fast-changing trends and recent activity predicts near-future reads. Which cache policy best follows recency?', choices: ['LRU', 'LFU with no aging', 'Keep the first inserted items forever'], answer: 0, complexity: 'O(1) with a map and linked list', explanation: 'LRU adapts to changing working sets. LFU without aging can retain historically popular items after traffic shifts; aging helps when long-term frequency also matters.' },
];
