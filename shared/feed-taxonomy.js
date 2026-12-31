// Tags are matched as tokens, so "AI" does not match "tail" and .NET keeps its dot.
const rules = [
  ['Artificial Intelligence', ['AI', 'LLM', 'GPT', 'RAG', 'Gemini', 'OpenAI', 'Claude']],
  ['AI Agents', ['MCP', 'AI agents', 'agentic']],
  ['Machine Learning', ['ML', 'PyTorch', 'TensorFlow', 'machine learning']],
  ['Backend Engineering', ['C#', '.NET', 'ASP.NET Core', 'Node.js', 'backend', 'Spring Boot']],
  ['Frontend Development', ['React', 'Next.js', 'Vue', 'Angular', 'CSS', 'frontend']],
  ['Mobile Development', ['React Native', 'Expo', 'Swift', 'Android', 'Flutter', 'iOS']],
  ['Cloud Computing', ['AWS', 'Azure', 'GCP', 'Cloudflare', 'cloud']],
  ['DevOps', ['Kubernetes', 'Docker', 'CI/CD', 'Terraform', 'DevOps']],
  ['Cybersecurity', ['security', 'CVE', 'vulnerability', 'API security', 'cybersecurity']],
  ['Databases', ['SQL', 'PostgreSQL', 'MongoDB', 'Redis', 'database']],
  ['System Design', ['architecture', 'distributed systems', 'system design']],
  ['Open Source', ['GitHub', 'open source']],
  ['Developer Tools', ['developer tools', 'IDE', 'VS Code', 'CLI']],
  ['Programming Languages', ['JavaScript', 'TypeScript', 'Python', 'Rust', 'Golang', 'Java', 'Kotlin']],
  ['Hardware and Semiconductors', ['GPU', 'CPU', 'semiconductor', 'hardware']],
  ['Research', ['research', 'arXiv']],
  ['Startups and Business', ['startup', 'funding']],
  ['Indian Technology', ['IndiaAI', 'UPI', 'Digital India', 'MeitY', 'CERT-In']],
  ['Technology Regulations', ['regulation', 'data protection', 'AI Act']],
];
export const phrase = value => ' ' + String(value).toLowerCase()
  .replace(/(^|[^a-z])\.net\b/g, '$1dotnet').replace(/\b(node|next)\.js\b/g, '$1js')
  .replace(/[^\p{L}\p{N}+#]+/gu, ' ').trim() + ' ';
const terms = rules.map(([category, tags]) => [category, tags.map(tag => [tag, phrase(tag)])]);

export function classify(item, source) {
  const topics = new Set(item.topics || []);
  const text = phrase([item.title, ...topics].join(' '));
  const categories = new Set(item.categories ?? []);
  if (text.includes(' react native ')) categories.add('Mobile Development');
  for (const [category, tags] of terms) {
    for (const [tag, token] of tags) if (text.includes(token)) {
      categories.add(category);
      topics.add(tag);
    }
  }
  if (text.includes(' go ') && / (golang|programming|go 1|go modules) /.test(text)) {
    topics.add('Go');
    categories.add('Programming Languages');
  }
  if (!categories.size) source?.categories.forEach(category => categories.add(category));
  if (!categories.size) categories.add('Engineering');
  const contentType = item.contentType || (item.source === 'Heap Heap Hurray' ? 'newsletter'
    : item.timestampKind === 'discussion' ? 'discussion' : 'article');
  return { ...item, topics: [...topics], categories: [...categories], contentType,
    region: item.region || (categories.has('Indian Technology') ? 'india' : source?.region || 'global') };
}

export const filterLabels = { category: 'Category', tag: 'Technology', region: 'Region', contentType: 'Content type' };
export function feedFacets(items) {
  const collect = field => [...new Set(items.flatMap(item => item[field] || []))].sort();
  return { category: collect('categories'), tag: collect('topics').slice(0, 150),
    region: ['global', 'india'], contentType: collect('contentType') };
}
export function matchesFeed(article, { category, tag, region, contentType, source, q }) {
  const sources = article.sources || [article.source];
  return (!category || article.categories?.includes(category)) && (!tag || article.topics?.includes(tag)) &&
    (!region || article.region === region) && (!contentType || article.contentType === contentType) &&
    (!source || source === 'All sources' || sources.includes(source)) &&
    (!q || [article.title, ...sources, ...(article.categories || []), ...(article.topics || [])]
      .join(' ').toLowerCase().includes(q.toLowerCase().trim()));
}
