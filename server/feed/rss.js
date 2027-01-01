import https from 'node:https';
import { SaxesParser } from 'saxes';
import { publicResourceURL } from '../library-metadata.js';

// PIB's English national channel mixes technology releases with general government news.
const technology = /\b(?:MeitY|CERT-In|IndiaAI|UPI|Aadhaar|DigiLocker|AI|artificial intelligence|machine learning|quantum computing|semiconductors?|chipsets?|cyber(?:security|crime| space| security)|data protection|data cent(?:re|er)s?|telecom|5G|6G|software|electronics|digital (?:India|public infrastructure|payments?|governance|economy|ecosystem|space|privacy|security|experiences?))\b/i;
function eligibleRelease(title, url) {
  return /^(www\.)?pib\.gov\.in$/.test(url.hostname) && !url.port &&
    /^\/PressRelease(?:IframePage|Page)\.aspx$/i.test(url.pathname) &&
    /^\d+$/.test(url.searchParams.get('PRID')) &&
    !/[^\p{Script=Latin}\p{Script=Common}\p{Script=Inherited}]/u.test(title) && technology.test(title);
}

const clean = value => String(value ?? '').replace(/<[^<>]*>/g, ' ').replace(/[<>]/g, '').replace(/\s+/g, ' ').trim();
export function parseFeed(xml, source) {
  if (Buffer.byteLength(xml) > source.maxBytes) throw new Error('Feed too large');
  const parser = new SaxesParser({ xmlns: true });
  const stack = [], items = [];
  let entry, depth, received = 0, invalid = 0, filtered = 0;
  const deadline = performance.now() + 500;
  parser.on('doctype', () => { throw new Error('DTD forbidden'); });
  parser.on('opentag', tag => {
    if (stack.length >= 48 || performance.now() > deadline) throw new Error('XML budget exceeded');
    const key = tag.local.toLowerCase();
    if (!stack.length && !['rss', 'feed'].includes(key)) throw new Error('Expected RSS or Atom');
    stack.push({ key, text: '' });
    if (!entry && ((key === 'item' && stack.at(-2)?.key === 'channel') ||
        (key === 'entry' && stack.at(-2)?.key === 'feed'))) {
      received++;
      entry = { topics: [] };
      depth = stack.length;
    }
    if (!entry || stack.length !== depth + 1) return;
    const attrs = tag.attributes;
    if (key === 'link' && (!attrs.rel || attrs.rel.value === 'alternate') && attrs.href) entry.link = attrs.href.value;
    if (key === 'category' && attrs.term) entry.topics.push(attrs.term.value);
  });
  const append = text => {
    if (entry && stack.length > depth) {
      const field = stack[depth];
      if (field.text.length < 4096) field.text += text.slice(0, 4096);
    }
  };
  parser.on('text', append);
  parser.on('cdata', append);
  parser.on('closetag', () => {
    const { key, text } = stack.pop();
    if (!entry) return;
    if (stack.length === depth) {
      if (key === 'category' && text.trim()) entry.topics.push(text);
      if (['link','title','author','creator','guid','id','published','pubdate','date','description','summary'].includes(key)
          && text.trim() && !entry[key]) entry[key] = text.trim();
    }
    if (stack.length !== depth - 1) return;
    const row = entry;
    entry = null;
    if (items.length >= source.maxItems) return;
    const title = source.id === 'pib' ? row.title?.trim() : clean(row.title).slice(0, 360);
    let url;
    try { url = new URL(row.link); } catch { invalid++; return; }
    if (!title || url.protocol !== 'https:' || url.username || url.password || url.href.length > 2048) { invalid++; return; }
    if (source.id === 'pib' && (title.length > 360 || /[<>]/.test(title) || !eligibleRelease(title, url))) {
      filtered++;
      return;
    }
    if (source.id === 'react' && (url.hostname !== 'react.dev' || url.port)) { invalid++; return; }
    const date = Date.parse(row.pubdate || row.published || row.date);
    const published = Number.isFinite(date) && date <= Date.now() + 300000;
    items.push({ title, url: url.href, sourceId: (row.guid || row.id || url.href).slice(0, 512),
      author: clean(row.creator || row.author).slice(0, source.id === 'react' ? 4096 : 120), timestamp: published ? new Date(date).toISOString() : null,
      timestampKind: published ? 'published' : 'observed', source: source.name, providerId: source.id,
      topics: row.topics.slice(0, 6).map(t => clean(t).slice(0, 60)).filter(Boolean),
      description: source.policy.excerpt ? clean(row.summary || row.description).slice(0, 500) : '',
      minutes: null, popularity: null });
  });
  parser.write(xml).close();
  if (!items.length && !filtered) throw new Error('No usable entries');
  return { items, received, invalid, filtered };
}

async function request(url, address, headers, signal) {
  return new Promise((resolve, reject) => {
    https.get(url, { headers, signal, agent: false, lookup: (_, options, done) =>
      options.all ? done(null, [address]) : done(null, address.address, address.family) }, resolve).on('error', reject);
  });
}

export async function fetchFeed(source, previous = {}, { resolve, get = request } = {}) {
  const signal = AbortSignal.timeout(8000);
  const headers = { 'Accept-Encoding': 'identity', 'User-Agent': 'DevOrbit/1.0 RSS', Accept: 'application/rss+xml, application/atom+xml, application/xml, text/xml' };
  if (previous.etag) headers['If-None-Match'] = previous.etag;
  if (previous.modified) headers['If-Modified-Since'] = previous.modified;
  let target = new URL(source.url);
  for (let hop = 0; hop <= source.maxRedirects; hop++) {
    if (!source.hosts.includes(target.hostname)) throw new Error('Unapproved redirect');
    const { url, address } = await Promise.race([
      publicResourceURL(target, resolve),
      new Promise((_, reject) => signal.addEventListener('abort', () => reject(signal.reason), { once: true })),
    ]);
    const response = await get(url, address, headers, signal);
    const { statusCode: httpStatus, headers: h } = response;
    if (httpStatus !== 200) {
      response.destroy();
      if (httpStatus === 304 && previous.items?.length) return { httpStatus };
      if ([301,302,303,307,308].includes(httpStatus) && h.location) {
        target = new URL(h.location, url);
        continue;
      }
      throw Object.assign(new Error('Feed HTTP failure'), { httpStatus, retryAfter: h['retry-after'] });
    }
    let size = 0;
    const chunks = [];
    for await (const chunk of response) {
      size += chunk.length;
      if (size > source.maxBytes) throw new Error('Feed too large');
      chunks.push(chunk);
    }
    return { ...parseFeed(Buffer.concat(chunks).toString('utf8'), source), httpStatus,
      etag: h.etag?.slice(0, 512), modified: h['last-modified']?.slice(0, 128) };
  }
  throw new Error('Redirect limit');
}
