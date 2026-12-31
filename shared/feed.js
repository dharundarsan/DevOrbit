import { classify, matchesFeed, phrase } from './feed-taxonomy.js';
import { localDay, safeURL } from './model.js';
import { distinctFlashcards } from './flashcard-identity.js';

export const feedModes = [
  ['for-you', 'For you'], ['latest', 'Latest'], ['trending', 'Trending'], ['saved', 'Saved'], ['read', 'Read'],
];
export const feedDescriptions = {
  latest: 'Curated engineering reads—save insights to your Vault or turn concepts into practice.',
  'for-you': 'Personalized engineering reads ranked by your active plans and saved topics.',
  trending: 'Popular engineering stories from across the community today.',
  saved: 'Your saved reading queue—promote articles into Smart Revision or turn them into Practice prompts.',
  read: 'Completed reads—capture a quick takeaway or add concepts to Smart Revision.',
};

export const readMinutes = article => article.minutes > 0 ? article.minutes : null;
export const readingLabel = article => readMinutes(article) ? readMinutes(article) + ' min' : '';
export const storyDate = article => article.timestamp ? new Date(article.timestamp).toLocaleDateString('en-GB', {
  day: '2-digit', month: 'short', year: 'numeric',
}) : article.fetchedAt ? 'First seen ' + storyDate({ timestamp: article.fetchedAt }) : '';

export function articleOptions(article) {
  const { id, title, source, description, url, author, minutes, topics, timestamp, popularity, timestampKind } = article;
  return { articleTitle: title, articleURL: safeURL(url),
    story: { id, title, source, description, url: safeURL(url), author, minutes, topics, timestamp, popularity, timestampKind,
      sources: article.sources, categories: article.categories, contentType: article.contentType,
      region: article.region, providerId: article.providerId, fetchedAt: article.fetchedAt } };
}

export function selectFeedArticles(state, fetched, { mode, source = '', query = '', guest = false, filters = {} }) {
  const personal = mode === 'saved' || mode === 'read';
  const pool = new Map(fetched.map(article => [article.id, article]));
  if (personal && guest) {
    for (const [id, item] of Object.entries(state.articles)) {
      if (item[mode] && item.story && !pool.has(id)) pool.set(id, item.story);
    }
  }
  const needle = query.trim().toLowerCase();
  const selected = [...pool.values()].filter(article => {
    const record = state.articles[article.id];
    if (personal ? !record?.[mode] : record?.hidden) return false;
    return matchesFeed(article.categories ? article : classify(article), { ...filters, source, q: needle });
  });
  if (mode === 'read') {
    const readAt = article => state.events['read:' + article.id]?.at || '';
    selected.sort((a, b) => readAt(b).localeCompare(readAt(a)));
  }
  return selected;
}

export function feedSummary(state, articles, now = new Date()) {
  const day = localDay(now, state.preferences.timezone);
  const reads = Object.entries(state.events).filter(([id]) => id.startsWith('read:'));
  const plans = state.enrollments.filter(plan => !plan.completedAt);
  const counts = new Map();
  for (const article of articles) {
    for (const topic of article.topics || []) counts.set(topic, (counts.get(topic) || 0) + 1);
  }
  const topics = [...counts].sort((a, b) => b[1] - a[1]);
  const interests = new Set(plans.flatMap(({ plan }) => [plan.category, ...plan.days.map(day => day.topic)]));
  for (const item of Object.values(state.articles)) {
    if (item.saved) item.story?.topics?.forEach(topic => interests.add(topic));
  }
  return {
    topics, interests: [...interests], plan: plans.find(item => item.id === state.activePlan)?.plan.title,
    today: reads.filter(([, item]) => item.day === day).length,
    month: reads.filter(([, item]) => item.day.startsWith(day.slice(0, 7))).length,
    saved: Object.values(state.articles).filter(item => item.saved).length,
    read: Object.values(state.articles).filter(item => item.read).length,
    minutes: articles.reduce((sum, article) => sum + (readMinutes(article) ?? 0), 0),
    timed: articles.filter(article => readMinutes(article)).length,
    revisions: distinctFlashcards(state.cards).filter(card => card.topic === 'Tech Feed').length,
  };
}

export function rankFeed(items, interests, preferred, context) {
  const tokens = values => values.filter(Boolean).map(value => [value, phrase(value)]);
  const explicit = tokens(preferred), inferred = tokens(interests);
  const matchOf = (text, list) => list.find(([, token]) => text.includes(token))?.[0];
  const ranked = [];
  for (const article of items) {
    const text = phrase([article.title, ...(article.topics || []), ...(article.categories || [])].join(' '));
    const selected = matchOf(text, explicit);
    const match = selected || matchOf(text, inferred);
    let weight = selected ? 3 : match ? 1 : 0;
    if (context) {
      const { now, preferences, records, plan } = context;
      if (records[article.id]?.hidden || preferences.muted?.some(t => text.includes(phrase(t)))) continue;
      const favorite = preferences.sources?.some(name => (article.sources || [article.source]).includes(name));
      const relevance = selected || favorite ? 1 : match ? 0.65 : 0;
      const recency = article.timestamp ? Math.min(1, Math.exp((Date.parse(article.timestamp) - now) / 172800000)) : 0;
      const quality = article.provenance === 'official' ? 1 : article.provenance === 'editorial' ? 0.85 : 0.7;
      const engagement = article.rank == null ? 0 : 15;
      weight = (35 * relevance + 25 * recency + engagement * (article.rank ?? 0) + 15 * quality +
        (plan.some(t => text.includes(t)) ? 10 : 0)) / (85 + engagement);
      if (records[article.id]?.read) weight *= 0.45;
    }
    ranked.push({ article, match, weight });
  }
  ranked.sort((a, b) => b.weight - a.weight || (context ? a.article.id.localeCompare(b.article.id) : 0));
  if (context) {
    for (let i = 2; i < ranked.length; i++) {
      const a = ranked[i-2].article, b = ranked[i-1].article;
      const repeated = c => (a.source === b.source && b.source === c.source) ||
        (a.categories?.[0] && a.categories[0] === b.categories?.[0] && b.categories[0] === c.categories?.[0]);
      if (!repeated(ranked[i].article)) continue;
      const next = ranked.slice(i+1, i+9).findIndex(row => !repeated(row.article));
      if (next >= 0) ranked.splice(i, 0, ranked.splice(i+1+next, 1)[0]);
    }
  }
  return ranked;
}

export function personalize(items, state, preferences, now, savedTopics = []) {
  const { interests } = feedSummary(state, items);
  const stack = (state.preferences.stack || '').split(/[,;|]/).map(s => s.trim());
  const plan = state.enrollments.filter(e => !e.completedAt).flatMap(({ plan }) =>
    [plan.category, ...plan.days.map(day => day.topic)]).filter(Boolean).map(phrase);
  return rankFeed(items, [...interests, ...savedTopics, ...stack], preferences.topics ?? [],
    { now, preferences, records: state.articles, plan });
}

// Guest choices stay on device. Account pages arrive in final order.
export function displayFeed(items, state, mode, data, preferences, page = 0) {
  if (mode !== 'for-you' || data?.ranked) return { rows: items.map(article => ({ article, match: article.match })) };
  const ranked = personalize(items, state, preferences, data?.asOf ?? Date.now());
  return { rows: ranked.slice(page * 20, page * 20 + 20), more: ranked.length > (page + 1) * 20 };
}

export function studyCard(article) {
  return { type: 'card', item: { topic: 'Tech Feed',
    front: ('What is the main takeaway? ' + article.title).slice(0, 300),
    back: [article.description, safeURL(article.url)].filter(Boolean).join('\n\n').slice(0, 6000) } };
}

export function practiceNote(article, answer) {
  return { type: 'note', item: { title: ('Practice: ' + article.title).slice(0, 120),
    body: answer.trim(), tag: 'Tech Feed', url: safeURL(article.url) } };
}

