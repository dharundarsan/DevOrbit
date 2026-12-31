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
    const stories = [
      ['How a shared connection pool reduces latency', 'Edge Engineering', 4],
      ['Designing idempotent APIs', 'Payments Blog', 5],
      ['Partitioning a message store', 'Infrastructure', 7],
      ['Counter design', 'Engineering', 2],
    ].map(([title, source, minutes], i) => ({
      title, source, minutes, id: String(i + 1).repeat(28), url: 'https://example.com/' + i,
      description: 'Sharing connections across workers avoids repeating the TLS handshake.',
      timestamp: '2026-12-25T00:00:00Z', topics: ['Networking'],
    }));
    const text = 'A separate pool for each worker can leave sockets idle while another worker opens a new connection.';
    await page.route('**/api/v1/config', route => route.fulfill({ json: {} }));
    await page.route('**/api/v1/articles?*', route => {
      const params = new URL(route.request().url()).searchParams;
      const next = params.has('cursor') && !!params.get('cursor');
      return route.fulfill({ json: { items: next ? stories.slice(3) : stories.slice(0, 3), cursor: next ? null : 'second', sources: [] } });
    });
    let previews = 0;
    page.on('request', request => { if (request.url().endsWith('/preview')) previews++; });
    await page.route('**/api/v1/articles/*/preview', route => {
      const article = stories.find(item => route.request().url().includes(item.id));
      return route.fulfill({ json: { article, truncated: article === stories[0],
        html: '<p>' + text + '</p><pre><code>pool.acquire()</code></pre>' } });
    });
    await page.context().route('https://example.com/**', route => route.fulfill({ contentType: 'text/html', body: '<p>Original article</p>' }));
    const button = name => page.getByRole('button', { name, exact: true }).first();
    const captures = fileURLToPath(new URL('../.expo/reels/', import.meta.url));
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
      const click = name => button(name).click();
      const heading = name => page.getByRole('heading', { name, exact: true }).waitFor();
      const workspace = () => page.evaluate(() => JSON.parse(localStorage.getItem('devorbit-mobile.workspace.v1')));
      await click('Reels');
      await page.getByRole('tab', { name: 'Reels', selected: true }).waitFor();
      await heading(stories[0].title);
      assert.equal(previews, 0);
      await page.getByRole('button', { name: 'Load excerpt', exact: true }).click();
      const paragraph = page.getByText(text, { exact: true }).first();
      await paragraph.waitFor();
      await capture('home');
      await click('A+ Increase text size');
      assert.equal(await paragraph.evaluate(node => getComputedStyle(node).fontSize), '19px');
      await click('A− Decrease text size');
      await click('Queue (2)');
      await heading('Reading queue');
      await page.getByText('2 remaining · 12 min').waitFor();
      await page.getByText('Excerpt-only story').waitFor();
      await capture('queue');
      await page.getByRole('button', { name: 'Back', exact: true }).last().click();
      await page.getByRole('heading', { name: 'Reading queue' }).waitFor({ state: 'hidden' });
      await heading(stories[0].title);
      await click('Queue (2)');
      await click('Read ' + stories[2].title);
      await heading(stories[2].title);
      assert.equal(previews, 1);
      assert.equal(await workspace(), null, "Skipping should not write guest activity");
      await click('Mark read & Next');
      await heading(stories[0].title);
      await click('Save article');
      await button('Remove bookmark').waitFor();
      await click('Save quote');
      await button('Quote saved').waitFor();
      await click('Save reel to Vault');
      await heading('Note editor');
      assert.equal(await page.getByLabel('Title', { exact: true }).inputValue(), stories[0].title);
      await click('Save note');
      await click('Practice 2m');
      await page.getByLabel('How would you apply this idea?').fill('Share idle sockets.');
      await page.getByLabel('What trade-off would you test?').fill('Measure contention.');
      await button('Save to Vault').waitFor();
      await capture('practice');
      await click('Save to Vault');
      await page.getByText('Practice this · 2 min').waitFor({ state: 'hidden' });
      await click('Open Article Reader');
      await button('Back to Tech Feed').waitFor();
      await click('Back to Tech Feed');
      await button('Quote saved').waitFor();
      await page.setViewportSize({ width: 320, height: 720 });
      await capture('narrow');
      await click('Mark read & Next');
      await heading(stories[1].title);
      await click('Mark read & Next');
      await heading(stories[3].title);
      await click('Mark read & Next');
      await button('Queue complete').waitFor();
      await click(/^Tech Reels .*Session /);
      await page.getByText('4 stories read this session').waitFor();
      await button('Large').waitFor();
      await capture('controls');
      await click('Saved');
      await heading(stories[0].title);
      await page.getByRole('tab', { name: 'More', exact: true }).click();
      await click('Reading shelf');
      await button('Re-read').waitFor();
      await page.reload();
      await page.getByText('Read the Tech Feed', { exact: true }).first().waitFor();
      const saved = await workspace();
      assert(saved.articles[stories[0].id].saved);
      assert(stories.every(item => saved.articles[item.id].read));
      assert.equal(saved.notes.length, 3);
      assert(saved.notes.some(item => item.body.includes('Measure contention.')));
      assert.deepEqual(errors, []);
      console.log(mode, 'Reels, queue skips, pagination, bookmarks, Vault, Reader and reload passed.');
    } catch (error) {
      console.error('Reels page errors:', errors);
      console.error((await page.locator('body').innerText()).slice(-3500));
      await page.screenshot({ path: captures + '/mobile-failure.png' });
      throw error;
    } finally { await page.context().close(); }
    }
} finally { await browser.close(); await new Promise(resolve => server.close(resolve)); }
