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
const page = await browser.newPage({ viewport: { width: 390, height: 884 }, hasTouch: true });
page.setDefaultTimeout(7000);
const errors = [];
page.on('pageerror', error => errors.push(error.message));
const article = { id: 'a'.repeat(28), title: 'A redirect is not the resource', source: 'DEV Community', sources: ['DEV Community'],
  author: 'Eric Gitangu', timestamp: '2026-12-25T00:00:00Z', minutes: 4, topics: ['webdev', 'architecture', 'seo'],
  description: 'Keep redirects for legacy traffic, but always emit canonical resource URLs in internal links and og:image tags.',
  url: 'https://example.com/canonical-resource' };
const html = '<p>This is a design note about a bug every link on a page can carry at once while every human still clicks through fine.</p>' +
  '<p>Browsers follow a 301 or 308 redirect transparently. Crawlers, social unfurlers, and static link audits do not—so pointing internal cards or og:image metadata at an alias breaks previews and triggers false 404 reports.</p>' +
  '<pre><code class="language-ts">export const canonicalUrl = (slug: string) =&gt;\n  "https://devorbit.app/articles/" + slug;</code></pre>' +
  '<p>Resolve every internal link helper to the canonical slug in CI before shipping to production.</p>';
await page.route('**/api/v1/articles?*', route => route.fulfill({ json: { items: [article], cursor: null, sources: [] } }));
await page.route('**/api/v1/articles/*/preview', route => route.fulfill({ json: { article, html } }));
await page.context().route('https://example.com/**', route => route.fulfill({ contentType: 'text/html', body: '<p>Original article</p>' }));
const button = name => page.getByRole('button', { name, exact: true }).first();
const captures = fileURLToPath(new URL('../../output/article-reader/', import.meta.url));
await mkdir(captures, { recursive: true });
try {
  await page.goto('http://127.0.0.1:' + server.address().port);
  await button('Continue as guest').click();
  await page.getByText('Read the Tech Feed', { exact: true }).first().click();
  await button('Read article: ' + article.title).click();
  await page.getByRole('heading', { name: article.title, exact: true }).waitFor();
  await page.getByText('Resolve every internal link helper to the canonical slug in CI before shipping to production.', { exact: true }).waitFor();
  assert.equal(await page.getByRole('tab').count(), 0, 'Reader should have its own action dock');
  for (const name of ['Back to Tech Feed', 'Save to Vault', 'Open original article']) {
    assert((await button(name).boundingBox()).width >= 40, name + ' should retain its touch target');
  }
  assert.equal(await page.evaluate(() => document.body.scrollWidth > innerWidth), false);
  await page.screenshot({ path: captures + '/mobile-app.png' });
  await button('Save to Vault').click();
  await button('Remove bookmark').waitFor();
  await button('Mark read').click();
  await button('Read').waitFor();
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
  await button('Search feed').waitFor();
  await button('Saved').click();
  await page.getByText(article.title, { exact: true }).waitFor();
  const guest = await page.evaluate(() => {
    const key = Object.keys(localStorage).find(key => key.includes('devorbit-mobile.workspace'));
    return JSON.parse(localStorage.getItem(key));
  });
  assert.equal(guest.articles[article.id].saved, true);
  assert.equal(guest.articles[article.id].read, true);
  assert.equal(guest.notes.length, 1);
  assert(guest.notes[0].body.includes('Trade-off or edge case'));
  assert.deepEqual(errors, []);
  console.log('Mobile reader navigation, original links, bookmarks, read state, practice notes, and feed return passed.');
} catch (error) {
  console.error('Reader page errors:', errors);
  console.error((await page.locator('body').innerText()).slice(-3500));
  await page.screenshot({ path: captures + '/mobile-failure.png' });
  throw error;
} finally { await browser.close(); await new Promise(resolve => server.close(resolve)); }
