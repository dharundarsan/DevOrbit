import { safeURL } from './model.js';
import { practiceNote } from './feed.js';

const entities = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', ndash: '–', mdash: '—',
  lsquo: '‘', rsquo: '’', ldquo: '“', rdquo: '”', hellip: '…', bull: '•', copy: '©', trade: '™' };

export function decodeArticleText(value) {
  return String(value || '').replace(/&(#x[\da-f]+|#\d+|[a-z]+);/gi, (original, code) => {
    if (!code.startsWith('#')) return entities[code.toLowerCase()] ?? original;
    const hex = code[1]?.toLowerCase() === 'x';
    const point = Number.parseInt(code.slice(hex ? 2 : 1), hex ? 16 : 10);
    return point > 0 && point <= 0x10ffff && !(point >= 0xd800 && point <= 0xdfff) ? String.fromCodePoint(point) : '';
  });
}

const plain = (value, preserve = false) => {
  const text = decodeArticleText(value.replace(/<br\s*\/?>/gi, '\u2028').replace(/<[^>]*>/g, ''));
  return preserve ? text.replace(/\u2028/g, '\n') : text.replace(/[\t\r\n ]+/g, ' ').replace(/\u2028/g, '\n');
};

function inline(value, base, depth = 0) {
  if (depth > 4) return [{ text: plain(value) }];
  const runs = [];
  const pattern = /<(code|strong|b|em|i|a)\b([^>]*)>([\s\S]*?)<\/\1\s*>/gi;
  let start = 0;
  for (const match of value.matchAll(pattern)) {
    if (match.index > start) runs.push({ text: plain(value.slice(start, match.index)) });
    const tag = match[1].toLowerCase();
    let url;
    if (tag === 'a') {
      const href = match[2].match(/\bhref\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/i);
      try { if (href) url = safeURL(new URL(decodeArticleText(href[1] ?? href[2] ?? href[3]), base).href); } catch { /* Render unsafe or unavailable links as text. */ }
    }
    runs.push({ type: tag === 'b' ? 'strong' : tag === 'i' ? 'em' : tag, url,
      children: tag === 'code' ? [{ text: plain(match[3], true) }] : inline(match[3], base, depth + 1) });
    start = match.index + match[0].length;
  }
  if (start < value.length) runs.push({ text: plain(value.slice(start)) });
  return runs;
}

// Only text and a small set of semantic blocks leave this parser. Upstream HTML is never mounted.
export function articleBlocks(html, base) {
  const clean = String(html || '').slice(0, 120000)
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<(script|style|iframe|object|svg|form|template)\b[^>]*>[\s\S]*?(?:<\/\1\s*>|$)/gi, '');
  const blocks = [];
  const pattern = /<(h[1-6]|p|li|pre|blockquote)\b[^>]*>([\s\S]*?)<\/\1\s*>/gi;
  for (const match of clean.matchAll(pattern)) {
    const tag = match[1].toLowerCase();
    const text = plain(match[2], tag === 'pre').trim();
    if (!text) continue;
    if (tag === 'pre') {
      const language = match[0].match(/\blanguage-([\w+-]+)/i)?.[1];
      blocks.push({ type: 'code', text, language });
    } else blocks.push({ type: tag[0] === 'h' ? 'heading' : tag === 'li' ? 'list' : tag === 'blockquote' ? 'quote' : 'paragraph',
      level: tag[0] === 'h' ? Number(tag[1]) : undefined, text, runs: inline(match[2], base) });
  }
  if (!blocks.length && plain(clean).trim()) blocks.push({ type: 'paragraph', text: plain(clean).trim(), runs: inline(clean, base) });
  return blocks;
}

export function readerTakeaways(article, blocks) {
  const description = article.description?.trim() || blocks.find(block => block.type === 'paragraph')?.text || '';
  return description.split(/(?<=[.!?])\s+(?=[A-Z0-9])/).filter(Boolean).slice(0, 3).map(text =>
    text.length > 340 ? text.slice(0, 337).replace(/\s+\S*$/, '') + '…' : text);
}

export function readerPracticeNote(article, application, tradeoff) {
  return practiceNote(article, 'Application\n' + application.trim() + '\n\nTrade-off or edge case\n' + tradeoff.trim());
}
// Preserve nested inline marks as plain data for direct MUI composition in readers.
export function articleTextRuns(runs = [], marks = {}) {
  return (runs ?? []).flatMap(run => run.text !== undefined ? [{ ...marks, text: run.text }] : articleTextRuns(run.children, {
    ...marks,
    ...(run.type === 'strong' ? { bold: true } : {}),
    ...(run.type === 'em' ? { italic: true } : {}),
    ...(run.type === 'code' ? { code: true } : {}),
    ...(run.url ? { url: run.url } : {}),
  }));
}
