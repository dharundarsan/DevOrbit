import { localDay } from './model.js';
import { personalize } from './feed.js';
import { planMatch, storyDetails } from './story.js';
import { phrase } from './feed-taxonomy.js';

export const briefingDefaults = { enabled: false, time: '09:00', quietStart: '22:00', quietEnd: '07:00', topics: [] };
const hour = 3600000;
export function briefingWindow(preferences, now) {
  const options = preferences.briefing;
  if (!options?.enabled) return null;
  const clock = new Intl.DateTimeFormat('en-GB', { timeZone: preferences.timezone, hourCycle: 'h23',
    hour: '2-digit', minute: '2-digit' }).format(now);
  const { quietStart, quietEnd, time } = options;
  if (quietStart < quietEnd ? clock >= quietStart && clock < quietEnd :
      quietStart !== quietEnd && (clock >= quietStart || clock < quietEnd)) return null;
  const minutes = s => Number(s.slice(0, 2)) * 60 + Number(s.slice(3));
  const elapsed = minutes(clock) - minutes(time);
  if (elapsed < 0 || elapsed >= 15) return null;
  const untilQuiet = quietStart === quietEnd ? 1440 : (minutes(quietStart) - minutes(clock) + 1440) % 1440;
  return { day: localDay(now, preferences.timezone), ttl: Math.max(1, Math.min(untilQuiet, 1440 - minutes(clock), 15 - elapsed) * 60 - now.getSeconds()) };
}

export function reelContext(article, state) {
  const { brief, match } = storyDetails(article, state);
  const topic = article.topics?.find(t => t !== 'Engineering') || article.categories?.[0];
  return { brief, topic, plan: match, takeaway: brief?.summary || article.description || '',
    impact: brief?.developerImpact || (topic && state.preferences.feed?.topics?.includes(topic) ? 'Matches your interest in ' + topic : '') };
}

export function briefingSection(item) {
  const categories = item.categories ?? [];
  if (item.region === 'india') return 'India';
  if (categories.some(c => ['Artificial Intelligence','AI Agents','Machine Learning','Research'].includes(c))) return 'AI & research';
  if (categories.some(c => ['Cybersecurity','Cloud Computing','DevOps'].includes(c))) return 'Security & cloud';
  if (categories.includes('Open Source')) return 'Open source';
  return 'Development';
}

export function selectBriefing(pool, state, now = new Date(), notifications = false) {
  const { timezone, feed = {}, briefing = briefingDefaults } = state.preferences;
  const day = localDay(now, timezone);
  const topics = briefing.topics ?? [];
  const candidates = pool.filter(item => {
    const age = +now - Date.parse(item.timestamp);
    if (!Number.isFinite(age) || age < 0 || age > (notifications ? 24 : 72) * hour ||
        item.timestampKind === 'observed' || state.articles[item.id]?.hidden || !item.title || !item.url) return false;
    if (notifications && state.articles[item.id]?.read) return false;
    const words = phrase([item.title, ...(item.categories || []), ...(item.topics || [])].join(' '));
    return !topics.length || topics.some(topic => words.includes(phrase(topic)));
  });
  const ranked = personalize(candidates, state, feed, +now);
  const seen = new Set(), sources = new Map(), sections = new Map(), stories = [];
  const earlier = item => +now - Date.parse(item.timestamp) > 24 * hour;
  ranked.sort((a,b) => Number(earlier(a.article)) - Number(earlier(b.article)));
  for (const { article, match } of ranked) {
    const key = article.storyId || article.id;
    const section = briefingSection(article);
    if (seen.has(key) || (sources.get(article.source) || 0) >= 2 || (sections.get(section) || 0) >= 3) continue;
    const older = earlier(article);
    if (older && ((!match && !planMatch(article, state) && !topics.length) || state.articles[article.id]?.read || stories.some(row => row.older))) continue;
    seen.add(key);
    sources.set(article.source, (sources.get(article.source) || 0) + 1);
    sections.set(section, (sections.get(section) || 0) + 1);
    const context = reelContext(article, state);
    const reason = context.plan ? '' : context.impact || (match && 'Matches ' + match) ||
      (feed.sources?.includes(article.source) && 'A publisher you prioritize') || (topics.length ? 'Matches your briefing topics' : 'Recent ' + section.toLowerCase() + ' coverage');
    const date = new Date(article.timestamp);
    const label = localDay(date, timezone) === day ? 'Today' : date.toLocaleDateString('en-GB', { timeZone: timezone, month: 'short', day: 'numeric' });
    const stamp = label + ' · ' + date.toLocaleTimeString('en-GB', { timeZone: timezone, hour: '2-digit', minute: '2-digit' });
    stories.push({ article, section, reason, older, stamp, ...context });
    if (stories.length === 6) break;
  }
  const focus = stories.find(row => planMatch(row.article, state)) || stories.find(row => row.reason) || stories[0];
  const suggestion = focus?.brief?.learningSuggestion || (focus && 'Identify one change from “' + focus.article.title + '” you could test in a project.');
  return { day, timezone, stories, suggestion };
}

export function muteTopic(state, topic) {
  const { topics = [], sources = [], muted = [] } = state.preferences.feed ?? {};
  return { type: 'feed-preferences', topics, sources, muted: [...new Set([...muted, topic])] };
}

export function visibleReels(items, state, mode) {
  if (mode === 'saved' || mode === 'read') return items;
  const muted = state.preferences.feed?.muted || [];
  return items.filter(article => {
    const text = phrase([article.title, ...(article.topics || []), ...(article.categories || [])].join(' '));
    return !muted.some(tag => text.includes(phrase(tag)));
  });
}
