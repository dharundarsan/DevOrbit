// An environment flag can select reviewed feeds, never grant rights or set a URL.
const definitions = [
  ['hn', 'Hacker News', 'https://hacker-news.firebaseio.com/v0/', 30],
  ['dev', 'DEV Community', 'https://dev.to/api/articles', 60],
  ['heap', 'Heap Heap Hurray', 'https://www.heapheaphurray.com/sitemap.xml', 15],
  ['dotnet', 'Microsoft .NET', 'https://devblogs.microsoft.com/dotnet/feed/', 180, ['Backend Engineering']],
  ['react', 'React', 'https://react.dev/rss.xml', 180, ['Frontend Development']],
  ['cloudflare', 'Cloudflare', 'https://blog.cloudflare.com/rss/', 180, ['Cloud Computing', 'Cybersecurity']],
  ['infoq', 'InfoQ', 'https://feed.infoq.com/', 60, ['System Design']],
  ['openai', 'OpenAI', 'https://openai.com/news/rss.xml', 120, ['Artificial Intelligence']],
  ['google-ai', 'Google AI', 'https://blog.google/innovation-and-ai/technology/ai/rss/', 120, ['Artificial Intelligence']],
  ['deepmind', 'Google DeepMind', 'https://deepmind.google/blog/rss.xml', 120, ['Machine Learning']],
  ['huggingface', 'Hugging Face', 'https://huggingface.co/blog/feed.xml', 120, ['Machine Learning']],
  ['github', 'GitHub Blog', 'https://blog.github.com/feed/', 180, ['Open Source']],
  ['aws', 'AWS News', 'https://aws.amazon.com/blogs/aws/feed/', 180, ['Cloud Computing']],
  ['pib', 'PIB', 'https://www.pib.gov.in/RssMain.aspx?ModId=6&Lang=1&Regid=1&reg=1', 360, ['Indian Technology']],
];

// Public terms review covers attributed headline metadata only. No excerpt, image or AI rights.
const review = { metadata: true, reviewedAt: '2027-01-01', reviewer: 'Codex (public terms review)' };
const permissions = {
  react: { ...review, terms: 'https://github.com/reactjs/react.dev/blob/main/LICENSE-DOCS.md',
    retention: 'Indefinite with original link, authors and CC BY 4.0 attribution' },
  pib: { ...review, terms: 'https://www.pib.gov.in/ContentPage.aspx?lang=2&menuid=754&reg=48',
    retention: 'Indefinite for attributed, unchanged PIB release headlines only' }
};
export const registry = definitions.map(([id, name, url, minutes, categories]) => {
  const type = categories ? 'rss' : 'legacy';
  const policy = { metadata: false, excerpt: false, ai: false, images: false, ...permissions[id] };
  const approved = policy.metadata && policy.terms && policy.reviewedAt && policy.reviewer && policy.retention;
  return { id, name, url, minutes, type, categories: categories ?? [], policy,
    region: id === 'pib' ? 'india' : 'global', maxItems: 30, maxBytes: 2097152,
    hosts: [new URL(url).hostname], auth: 'none', maxRedirects: 2,
    provenance: type === 'legacy' ? 'community' : id === 'infoq' ? 'editorial' : 'official',
    reason: type === 'legacy' || approved ? null : 'Publisher permission pending' };
});
if (new Set(registry.map(s => s.url)).size !== registry.length ||
    new Set(registry.map(s => s.id)).size !== registry.length) throw new Error('Duplicate feed source');
export const providers = Object.fromEntries(registry.map(s => [s.id, s.name]));
export function activeSources(selection = process.env.RADAR_SOURCE_IDS ?? 'react,pib') {
  const ids = selection.split(',').map(id => id.trim());
  return registry.filter(s => s.type === 'legacy' || (!s.reason && ids.includes(s.id)));
}
