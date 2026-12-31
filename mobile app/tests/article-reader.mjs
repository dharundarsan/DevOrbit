import { openMore } from './open-more.mjs';
import assert from 'node:assert/strict';
import express from 'express';
import { chromium } from 'playwright';
import { fileURLToPath } from 'node:url';
import { mkdir } from 'node:fs/promises';

const app = express();
app.use(express.static(fileURLToPath(new URL('../dist/', import.meta.url))));
const server = app.listen(0, '127.0.0.1');
await new Promise(resolve => server.once('listening', resolve));
const browser = await chromium.launch();
try {
for (const mode of ['light', 'dark']) {
const page = await browser.newPage({ viewport: { width: 390, height: 884 }, hasTouch: true, serviceWorkers: 'block' });
// The static export requires an HTTPS origin for API calls. Serve only local
// assets behind a synthetic origin and intercept all network requests, including popups.
const origin = 'https://reader.test';
await page.addInitScript(mode => localStorage.setItem('devorbit-mobile.appearance.v1', mode), mode);
await page.context().grantPermissions(['clipboard-read', 'clipboard-write'], { origin });
await page.context().route('**/*', async route => {
  const url = new URL(route.request().url());
  if (url.origin !== origin || url.pathname.startsWith('/api/')) return route.abort();
  const response = await route.fetch({
    url: `http://127.0.0.1:${server.address().port}${url.pathname}${url.search}`,
    maxRedirects: 0,
  });
  await route.fulfill({ response });
});
page.setDefaultTimeout(7000);
const errors = [];
page.on('pageerror', error => errors.push(error.message));
const article = { id: 'a'.repeat(28), title: 'A redirect is not the resource', source: 'DEV Community', sources: ['DEV Community'],
  author: 'Eric Gitangu', timestamp: '2026-12-25T00:00:00Z', minutes: 4, topics: ['webdev', 'architecture', 'seo'],
  description: 'Keep redirects for legacy traffic, but always emit canonical resource URLs in internal links and og:image tags.',
  url: 'https://example.com/canonical-resource' };
const additional = { ...article, id: 'b'.repeat(28), title: 'Community notes on redirects', source: 'Hacker News', timestampKind: 'discussion' };
article.related = [additional];
article.brief = { sourceArticleIds: [article.id], publisher: article.source, category: 'Frontend Development', tags: ['webdev'],
  summary: 'Redirects may change how a crawler discovers the preferred URL.', developerImpact: 'Links can affect navigation.',
  learningSuggestion: 'Check an internal link.', provider: 'Cloudflare Workers AI' };
const html = '<p>This is a design note about a bug every link on a page can carry at once while every human still clicks through fine.</p>' +
  '<p>Browsers follow a 301 or 308 redirect transparently. Crawlers, social unfurlers, and static link audits do not—so pointing internal cards or og:image metadata at an alias breaks previews and triggers false 404 reports.</p>' +
  '<pre><code class="language-ts">export const canonicalUrl = (slug: string) =&gt;\n  "https://devorbit.app/articles/" + slug;</code></pre>' +
  '<p>Resolve every internal link helper to the canonical slug in CI before shipping to production.</p>';
await page.route('**/api/v1/article-ai/access', route => route.fulfill({ json: { pro: false } }));
await page.route('**/api/v1/config', route => route.fulfill({ json: {} }));
await page.route('**/api/v1/articles?*', route => route.fulfill({ json: { items: [{ ...article, categories: ['Frontend Development'], region: 'global', contentType: 'article' }], cursor: null, sources: [{ name: 'DEV Community', status: 'cached' }] } }));
await page.route('**/api/v1/articles/*/preview', route => route.fulfill({ json: { article: route.request().url().includes(additional.id) ? additional : article, html } }));
await page.context().route('https://example.com/**', route => route.fulfill({ contentType: 'text/html', body: '<p>Original article</p>' }));
const button = name => page.getByRole('button', { name, exact: true }).first();
const captures = fileURLToPath(new URL('../.expo/article-reader/', import.meta.url));
await mkdir(captures, { recursive: true });
const capture = async name => {
  await page.evaluate(() => document.fonts.ready);
  await page.evaluate(() => Promise.all(document.getAnimations().filter(a => Number.isFinite(a.effect.getTiming().iterations)).map(a => a.finished.catch(() => {}))));
  assert.equal(await page.evaluate(() => document.body.scrollWidth > innerWidth), false);
  await page.screenshot({ path: captures + '/' + name + '-' + mode + '.png' });
};
try {
  await page.goto(origin);
  await button('Continue as guest').click();
  await page.getByText('Read the Tech Feed', { exact: true }).first().click();
  await button('Read article: ' + article.title).waitFor();
  await capture('feed');
  await button('Related coverage (1)').click();
  await button('Read coverage: ' + additional.title).click();
  await page.getByRole('heading', { name: additional.title, exact: true }).waitFor();
  await button('Back to Tech Feed').click();
  await button('Read article: ' + article.title).waitFor();
  await button('Filters').click();
  await page.getByText('All · Category', { exact: true }).click();
  await page.getByText('Frontend Development', { exact: true }).last().click();
  await page.getByText('All · Region', { exact: true }).click();
  await page.getByText('india', { exact: true }).last().click();
  await button('Apply filters').click();
  await page.getByText('Nothing here yet', { exact: true }).waitFor();
  await button('Clear filters').click();
  await button('Read article: ' + article.title).waitFor();
  const footer = page.getByRole('tab', { name: 'More', exact: true });
  assert.equal(await footer.evaluate(node => getComputedStyle(node.parentElement.parentElement).backgroundColor),
    mode === 'light' ? 'rgb(254, 247, 255)' : 'rgb(21, 18, 27)');
  await button('Trending').click();
  await page.getByText('#1', { exact: true }).waitFor();
  await button('For you').click();
  await button('Tune').click();
  await button('architecture').click();
  await page.waitForFunction(() => localStorage.getItem('feed-topics:guest')?.includes('architecture'));
  await button('Latest').click();
  await button('Read article: ' + article.title).click();
  await page.getByRole('heading', { name: article.title, exact: true }).waitFor();
  await page.getByText('Resolve every internal link helper to the canonical slug in CI before shipping to production.', { exact: true }).waitFor();
  assert.equal(await page.getByRole('tab').count(), 0, 'Reader should have its own action dock');
  for (const name of ['Back to Tech Feed', 'Save article', 'Open original article']) {
    assert((await button(name).boundingBox()).width >= 40, name + ' should retain its touch target');
  }
  assert.equal(await page.evaluate(() => document.body.scrollWidth > innerWidth), false);
  await page.getByText('Why it matters', { exact: true }).waitFor();
  await page.getByText(article.brief.learningSuggestion).waitFor();
  await capture('reader');
  const paragraph = page.getByText(/^This is a design note/).first();
  await paragraph.click();
  await button('Save highlight').waitFor();
  await capture('actions');
  await button('Explain with AI').click();
  await button('Sign in').waitFor();
  await capture('locked');
  await button('Close').click();
  await page.route('**/api/v1/article-ai/access', route => route.fulfill({ json: {
    pro: true, configured: true, credits: { total: 5, remaining: 5, used: 0 },
  } }));
  let prompt;
  await page.route('**/api/v1/article-ai', route => {
    prompt = route.request().postDataJSON();
    return route.fulfill({ json: { answer: 'Use a canonical URL.', grounding: { block: 1 } } });
  });
  await button('Ask AI').click();
  await button('Explain simply').click();
  await page.getByText('Use a canonical URL.', { exact: true }).waitFor();
  assert.equal(prompt.mode, 'explain');
  assert.equal(prompt.selection, await paragraph.innerText());
  await button('Turn into drill').click();
  await button('In Smart Revision').waitFor();
  await button('Close').click();
  await button('Actions').click();
  await button('Copy text').click();
  await page.getByText('Copied text.').waitFor();
  assert.equal(await page.evaluate(() => navigator.clipboard.readText()), await paragraph.innerText());
  await button('Actions').click();
  await button('Quote').click();
  const explanation = page.getByLabel('Explanation', { exact: true });
  await explanation.waitFor();
  assert((await explanation.inputValue()).includes('— Eric Gitangu'));
  await button('Back').click();
  await button('Actions').click();
  await button('Save highlight').click();
  await page.getByText('Highlight saved to Vault.').waitFor();
  await button('Save article').click();
  await button('Remove bookmark').waitFor();
  await page.setViewportSize({ width: 320, height: 680 });
  await page.getByText('Continue on original site').scrollIntoViewIfNeeded();
  const scrolled = () => page.getByText(/^[1-9]\d*% read · 4 min$/).waitFor();
  await scrolled();
  await capture('narrow');
  await button('Back to Tech Feed').click();
  await button('Reading shelf').click();
  await button('Resume').waitFor();
  await page.getByText('99% read', { exact: true }).waitFor();
  await capture('shelf');
  await button('Resume').click();
  await scrolled();
  await button('Mark read').click();
  await button('Read').waitFor();
  await page.getByText('100% read · 4 min', { exact: true }).waitFor();
  await button('Practice this').click();
  await page.getByLabel('How would you apply this idea in a project?').fill('Resolve the canonical slug before building links.');
  await page.getByLabel('What trade-off or edge case would you test?').fill('Test an unknown slug and a legacy redirect.');
  await button('Save to Vault').click();
  await page.getByText('Practice this · 2 min', { exact: true }).waitFor({ state: 'hidden' });
  const popupWait = page.waitForEvent('popup');
  await button('Open original article').click();
  const popup = await popupWait;
  await popup.waitForLoadState();
  assert.equal(popup.url(), article.url);
  await popup.close();
  await button('Back to Tech Feed').click();
  await button('Re-read').waitFor();
  await button('Back').click();
  await button('Search feed').waitFor();
  await button('Saved').click();
  await page.getByText(article.title, { exact: true }).waitFor();
  const guest = await page.evaluate(() => {
    const key = Object.keys(localStorage).find(key => key.includes('devorbit-mobile.workspace'));
    return JSON.parse(localStorage.getItem(key));
  });
  assert.equal(guest.articles[article.id].saved, true);
  assert.equal(guest.articles[article.id].read, true);
  assert.equal(guest.notes.length, 2);
  assert(guest.notes.some(note => note.body.includes('Trade-off or edge case')));
  assert(guest.notes.some(note => note.tag === 'Article highlight' && note.body.includes('This is a design note')));
  await button('Sprint').click();
  await button('End sprint').click();
  await button('Back').click();
  await openMore(page);
  await page.getByRole('button', { name: /Learning Library/ }).first().click();
  await button('+ Add').click();
  await page.getByRole('button', { name: /Import A redirect/ }).click();
  assert.equal(await page.getByLabel('Resource URL').inputValue(), article.url);
  assert.deepEqual(errors, []);
  console.log(mode, 'Mobile reader navigation, original links, bookmarks, read state, practice notes, and feed return passed.');
} catch (error) {
  console.error('Reader page errors:', errors);
  console.error((await page.locator('body').innerText()).slice(-3500));
  await page.screenshot({ path: captures + '/mobile-failure.png' });
  throw error;
} finally { await page.context().close(); }
}
} finally { await browser.close(); await new Promise(resolve => server.close(resolve)); }
