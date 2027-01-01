import { phrase } from './feed-taxonomy.js';

// Local relevance stays outside the shared AI cache.
export function planMatch(article, state) {
  const text = phrase([article.title, ...(article.topics || []), ...(article.categories || [])].join(' '));
  for (const { plan, completedAt } of state.enrollments ?? []) {
    if (completedAt || !plan) continue;
    const topic = [...plan.days.map(day => day.topic), plan.category]
      .find(value => value && phrase(value).trim().length >= 2 && text.includes(phrase(value)));
    if (topic) return 'Matches ' + topic + ' in ' + plan.title;
  }
  return '';
}

export function coverageLabel(item) {
  return item.source + (item.timestampKind === 'discussion' ? ' discussion' : '');
}

export function storyDetails(article, state) {
  const related = (article.related ?? []).filter(item => !state.articles[item.id]?.hidden);
  const evidence = article.brief?.sourceArticleIds?.[0];
  const brief = evidence && (evidence === article.id || related.some(row => row.id === evidence)) ? article.brief : null;
  const match = planMatch(article, state);
  return { related, brief, match };
}

export const reactLicense = 'https://creativecommons.org/licenses/by/4.0/';
export function sourceCredit(article) {
  if (article.source === 'React') return { label: 'React · ' + (article.author || 'React team'), license: reactLicense };
  if (article.source === 'PIB') return { label: 'Press Information Bureau, Government of India' };
  return null;
}
