import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { chromium } from 'playwright';
import { createServer } from 'vite';
import { newWorkspace } from '../shared/model.js';

const server = await createServer({ server: { host: '127.0.0.1', port: 5397 } });
await server.listen();
const browser = await chromium.launch({ headless: true });
const page = await browser.newPage({ viewport: { width: 1280, height: 1024 } });
const errors = [];
page.on('pageerror', error => errors.push(error.message));
page.setDefaultTimeout(6000);
const stories = Array.from({ length: 12 }, (_, index) => ({ id: (index + 1).toString(16).padStart(28, '0'),
  title: index ? 'Engineering story ' + index : 'A redirect is not the resource', source: 'DEV Community', sources: ['DEV Community'],
  author: 'Example author', topics: ['webdev', 'architecture'], minutes: 4, timestamp: '2026-12-25T00:00:00Z',
  description: 'Use canonical resource URLs in internal links. Test link helpers before shipping.', url: 'https://example.com/story-' + index }));
const body = '<p>Browsers can follow redirects while crawlers and link audits need the final resource.</p>' +
  '<h2>Resolve the canonical resource</h2><p>Preserve <code>301</code> redirects for legacy traffic.</p>' +
  '<pre><code class="language-ts">export const canonicalUrl = (slug: string) =&gt;\n  "https://example.com/articles/" + slug;</code></pre>' +
  '<p>Check the helper before shipping to production.</p><script>window.readerInjection = true</script>';
await page.addInitScript(state => localStorage.setItem('devgrowth-guest-v1', JSON.stringify(state)), newWorkspace('UTC'));
await page.route('**/api/v1/config', route => route.fulfill({ json: {} }));
await page.route('**/api/v1/article-ai/access', route => route.fulfill({ json: { pro: false } }));
await page.route('**/api/v1/session', route => route.fulfill({ json: { user: null } }));
await page.route('**/api/v1/articles?*', route => route.fulfill({ json: { items: stories, sources: [], cursor: null } }));
await page.route('**/api/v1/articles/*/preview', route => {
  const id = route.request().url().split('/').at(-2);
  return route.fulfill({ json: { article: stories.find(story => story.id === id) || null, html: id === 'f'.repeat(28) ? '' : body } });
});
await page.context().route('https://example.com/**', route => route.fulfill({ contentType: 'text/html', body: '<p>Original source</p>' }));
await mkdir('tmp/article-reader', { recursive: true });
try {
  await page.goto('http://127.0.0.1:5397/app/feed');
  await page.getByRole('button', { name: 'Trending', exact: true }).click();
  const third = page.locator('.article-card').nth(3);
  await third.scrollIntoViewIfNeeded();
  const scroll = await page.evaluate(() => scrollY);
  await third.getByRole('link', { name: stories[3].title, exact: true }).click();
  const reader = page.getByRole('article', { name: 'Article reader', exact: true });
  await reader.getByRole('heading', { name: stories[3].title }).waitFor();
  await reader.getByText('Check the helper before shipping to production.', { exact: true }).waitFor();
  assert.equal(await page.locator('.article-card').count(), 0);
  assert.equal(await page.evaluate(() => window.readerInjection), undefined);
  await page.getByRole('button', { name: 'Save to Vault', exact: true }).click();
  await page.getByRole('button', { name: 'Remove bookmark', exact: true }).waitFor();
  await page.getByRole('button', { name: 'Mark as read', exact: true }).click();
  await page.getByRole('button', { name: 'Read', exact: true, pressed: true }).waitFor();
  await page.getByRole('button', { name: 'Start quick drill', exact: true }).click();
  await page.getByLabel('How would you apply this idea in a project?').fill('Resolve the final slug before building the URL.');
  await page.getByLabel('What trade-off or edge case would you test?').fill('Test a missing slug and a legacy redirect.');
  await page.getByRole('dialog', { name: 'Practice this · 2 min' }).getByRole('button', { name: 'Save to Vault', exact: true }).click();
  await page.getByRole('dialog', { name: 'Practice this · 2 min' }).waitFor({ state: 'hidden' });
  const popupWait = page.waitForEvent('popup');
  await page.getByRole('link', { name: 'Open original article', exact: true }).click();
  const popup = await popupWait;
  await popup.waitForLoadState();
  assert.equal(popup.url(), stories[3].url);
  await popup.close();
  await page.getByRole('button', { name: 'Back to Tech Feed', exact: true }).click();
  await page.getByRole('button', { name: 'Trending', exact: true, pressed: true }).waitFor();
  assert.ok(Math.abs(await page.evaluate(() => scrollY) - scroll) < 2, 'Back should restore feed scroll');
  await page.locator('.article-card').first().getByRole('link', { name: 'Read', exact: true }).click();
  await reader.getByRole('heading', { name: stories[0].title }).waitFor();
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: 'tmp/article-reader/desktop.png' });
  await page.getByRole('complementary', { name: 'Reading companion' }).getByRole('link').first().click();
  await reader.getByRole('heading', { name: stories[1].title }).waitFor();
  await page.reload();
  await reader.getByRole('heading', { name: stories[1].title }).waitFor();
  await page.evaluate(() => localStorage.setItem('devgrowth-theme', 'light'));
  await page.reload();
  await reader.getByRole('heading', { name: stories[1].title }).waitFor();
  assert.equal(await page.getByRole('navigation', { name: 'Workspace pages' }).getByText('Daily preparation', { exact: true }).evaluate(node => getComputedStyle(node).color), 'rgb(96, 86, 111)');
  assert.equal(await page.locator('.article-reader').evaluate(node => getComputedStyle(node).backgroundColor), 'rgb(247, 246, 251)');
  await page.setViewportSize({ width: 390, height: 884 });
  const mark = page.getByRole('button', { name: 'Mark read', exact: true });
  await mark.waitFor();
  for (const target of [reader.locator('pre').first(), mark]) {
    const contrast = await target.evaluate(node => {
      const luminance = color => {
        const channels = color.match(/[\d.]+/g).slice(0, 3).map(value => {
          const channel = Number(value) / 255;
          return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
        });
        return channels[0] * 0.2126 + channels[1] * 0.7152 + channels[2] * 0.0722;
      };
      let surface = node;
      while (surface.parentElement && getComputedStyle(surface).backgroundColor === 'rgba(0, 0, 0, 0)') {
        surface = surface.parentElement;
      }
      const text = luminance(getComputedStyle(node).color);
      const background = luminance(getComputedStyle(surface).backgroundColor);
      return (Math.max(text, background) + 0.05) / (Math.min(text, background) + 0.05);
    });
    assert.ok(contrast >= 4.5, 'Light reader contrast ratio: ' + contrast);
  }
  await page.evaluate(() => localStorage.setItem('devgrowth-theme', 'dark'));
  await page.reload();
  await reader.getByRole('heading', { name: stories[1].title }).waitFor();
  for (const width of [390, 320, 820]) {
    await page.setViewportSize({ width, height: 884 });
    assert.equal(await page.evaluate(() => document.body.scrollWidth > innerWidth), false);
    if (width === 390) {
      await page.getByRole('button', { name: 'Mark read', exact: true }).waitFor();
      assert.equal(await page.locator('.bottom-nav').isVisible(), false);
      await page.screenshot({ path: 'tmp/article-reader/mobile-web.png' });
    }
  }
  await page.goto('http://127.0.0.1:5397/app/feed/' + 'f'.repeat(28));
  await page.getByRole('heading', { name: 'Article unavailable', exact: true }).waitFor();
  assert.deepEqual(errors, []);
  console.log('Reader navigation, feed restoration, bookmarks, read state, practice, source links, deep links, safety, and responsive layouts passed.');
} finally { await browser.close(); await server.close(); }
