import { createHash } from 'node:crypto';

const ignore = new Set('a an the and is are of in with to for by from its at on new now has have how why what you your our it into this that about can as more today'.split(' '));
const events = [
  ['release', /\b(releases?|released|launch(?:es|ed)?|ships?|shipped|available|introduc(?:ing|es)|announc(?:ed|es|ing)|rolls out)\b/g],
  ['incident', /\b(breach(?:es|ed)?|incident|compromised|hack(?:ed)?|leak(?:ed|s)?)\b/g],
  ['outage', /\b(outage|downtime|disruption)\b/g],
  ['fix', /\b(patch(?:es|ed)?|fix(?:es|ed)?)\b/g],
  ['acquisition', /\b(acquires?|acquisition|buys|purchases)\b/g],
  ['retirement', /\b(deprecat(?:ion|es|ed)|retires?|sunsets?)\b/g],
];

function signature(article) {
  const time = Date.parse(article.timestamp);
  if (!Number.isFinite(time) || article.contentType === 'newsletter') return null;
  let text = article.title.toLowerCase().normalize('NFKC');
  const numbers = [...text.matchAll(/\b(?:cve-\d{4}-\d+|v?\d+(?:\.\d+)*(?:-(?:alpha|beta|rc)\d*)?)\b/g)]
    .map(m => m[0].replace(/^v/, '')).sort().join('|');
  // Strip versions only after recording them, so v19.2 and 19.2 share an identity.
  text = text.replace(/\bv(?=\d)/g, '');
  const entities = [...new Set(text.match(/\b(?:google|microsoft|github|openai|anthropic|meta|aws|azure|cloudflare|docker|kubernetes|react native|react|angular|vue|node\.?js|typescript|python|rust|gemini|claude|postgresql|mongodb|nvidia|apple|amazon)\b/g) ?? [])]
    .map(entity => entity.replace('.', '')).sort().join('|');
  const kinds = [];
  for (const [kind, re] of events) {
    text = text.replace(re, () => { kinds.push(kind); return ' '; });
  }
  const tokens = new Set((text.match(/[\p{L}\p{N}+#]+/gu) ?? []).filter(w => !ignore.has(w)));
  const terms = new Set([...tokens].filter(w => !/^\d+$/.test(w)));
  const flags = text.match(/\b(beta|rc|preview|alpha|stable|proposal|proposed|enacted|rumor|denies|not|fake|unconfirmed)\b/g) || [];
  return { time, terms, numbers, entities, flags: flags.sort().join('|'), kind: [...new Set(kinds)].sort().join('|'),
    native: /\breact native\b/.test(text), title: article.title.toLowerCase().trim() };
}

function related(a, b) {
  if (!a || !b || Math.abs(a.time - b.time) > 72 * 3600000 || a.numbers !== b.numbers ||
      a.entities !== b.entities || a.flags !== b.flags || a.native !== b.native || a.kind !== b.kind) return false;
  if (a.title === b.title && (a.terms.size >= 3 || (a.numbers && a.terms.size))) return true;
  if (!a.entities && a.kind && [...a.terms][0] !== [...b.terms][0]) return false;
  const common = [...a.terms].filter(term => b.terms.has(term));
  if (!common.some(term => term.length >= 3)) return false;
  const similarity = 2 * common.length / (a.terms.size + b.terms.size);
  if (a.numbers && a.kind === 'release' && common.length >= 1 && similarity >= 0.8) return true;
  return common.length >= 3 && similarity >= (a.kind ? 0.72 : 0.88);
}

export function clusterArticles(items) {
  // Stable ordering and complete-link matching keep a vague bridge headline from
  // joining two otherwise incompatible events. Every source keeps its own ID.
  const groups = [];
  for (const item of [...items].sort((a,b) => a.id.localeCompare(b.id))) {
    const sig = signature(item);
    const group = sig && groups.find(rows => rows.length < 8 && rows.every(row => related(sig, row.sig)));
    if (group) group.push({ item, sig });
    else groups.push([{ item, sig }]);
  }
  const membership = new Map();
  for (const group of groups) {
    if (group.length < 2) continue;
    const members = group.map(row => row.item);
    const storyId = createHash('sha256').update(members.map(item => item.id).join(':')).digest('hex').slice(0, 24);
    for (const item of members) membership.set(item.id, { storyId, members });
  }
  return membership;
}

export function coverage(item, membership) {
  const group = membership.get(item.id);
  if (!group) return item;
  return { ...item, storyId: group.storyId, related: group.members.filter(other => other.id !== item.id)
    .map(({ id, source, title, url, author, timestamp, timestampKind }) => ({ id, source, title, url, author, timestamp, timestampKind })) };
}

export function groupPage(items, membership, collapse) {
  const seen = new Set();
  const rows = [];
  for (const item of items) {
    const story = membership.get(item.id);
    if (collapse && story && seen.has(story.storyId)) continue;
    if (story) seen.add(story.storyId);
    rows.push(coverage(item, membership));
  }
  return rows;
}
