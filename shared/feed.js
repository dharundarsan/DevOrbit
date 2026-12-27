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

export const readMinutes = article => article.minutes || Math.max(1, Math.ceil((article.description || article.title).split(/\s+/).length / 220));
export const storyDate = article => article.timestamp ? new Date(article.timestamp).toLocaleDateString('en-GB', {
  day: '2-digit', month: 'short', year: 'numeric',
}) : '';

export function articleOptions(article) {
  const { id, title, source, description, url, author, minutes, topics, timestamp, popularity, timestampKind } = article;
  return { articleTitle: title, articleURL: safeURL(url),
    story: { id, title, source, description, url: safeURL(url), author, minutes, topics, timestamp, popularity, timestampKind } };
}

export function selectFeedArticles(state, fetched, { mode, source = '', query = '', guest = false }) {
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
    if (source && source !== 'All sources' && !(article.sources || [article.source]).includes(source)) return false;
    return [article.title, article.source, ...(article.topics || [])].join(' ').toLowerCase().includes(needle);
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
    minutes: articles.reduce((sum, article) => sum + readMinutes(article), 0),
    revisions: distinctFlashcards(state.cards).filter(card => card.topic === 'Tech Feed').length,
  };
}

export function rankFeed(items, interests, preferred) {
  const normalized = value => value.toLowerCase().replace(/[^\p{L}\p{N}+#]+/gu, ' ').trim();
  return items.map(article => {
    const words = ' ' + normalized([article.title, ...(article.topics || []), article.description].join(' ')) + ' ';
    const matched = [...new Set([...preferred, ...interests])].filter(topic => {
      const phrase = normalized(topic);
      return phrase && words.includes(' ' + phrase + ' ');
    });
    return { article, match: matched[0], weight: matched.reduce((sum, topic) => sum + (preferred.includes(topic) ? 3 : 1), 0) };
  }).sort((a, b) => b.weight - a.weight);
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

