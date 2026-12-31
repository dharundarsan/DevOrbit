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
    const origin = 'https://github.test';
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
    const repo = { name: 'cloudflare/pingora', language: 'Rust', stars: 23400, license: 'Apache-2.0',
      description: 'A library for building fast, reliable and evolvable network services.', updatedAt: '2026-12-22T00:00:00Z' };
    const requests = [];
    await page.route(origin + '/api/v1/config', route => route.fulfill({ json: {} }));
    await page.route(origin + '/api/v1/github/radar', route => route.fulfill({ json: {
      status: 'cached', updatedAt: '2026-12-30T12:00:00Z', items: [{ ...repo, id: 42, firstObservation: true,
        observedAt: '2026-12-30T12:00:00Z', release: { tag: 'v1', publishedAt: '2026-12-26', url: 'https://github.com/cloudflare/pingora/releases/tag/v1' } }]
    } }));
    await page.route(origin + '/api/v1/github?*', route => {
      const params = Object.fromEntries(new URL(route.request().url()).searchParams);
      requests.push(params);
      if (params.q === 'offline') return route.fulfill({ status: 503, json: { message: 'Unavailable' } });
      return route.fulfill({ json: { items: params.q === 'missing' ? [] : [repo] } });
    });
    const button = name => page.getByRole('button', { name, exact: true }).first();
    const captures = fileURLToPath(new URL('../.expo/github/', import.meta.url));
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
      const click = name => button(name).click();
      const field = name => page.getByLabel(name, { exact: true }).first();
      const state = () => page.evaluate(() => JSON.parse(localStorage.getItem('devorbit-mobile.workspace.v1')));
      const open = async () => {
        await openMore(page);
        await page.getByRole('button', { name: /^GitHub Explore/ }).first().click();
        await button('Discover').waitFor();
      };
      await open();
      await click('Radar');
      await page.getByText('Recently discovered').waitFor();
      await page.getByText(/Cached results/).waitFor();
      await click('Follow ' + repo.name);
      await click('Following');
      await button('Unfollow ' + repo.name).waitFor();
      await capture('radar');
      await click('24h growth');
      await page.getByText(/No comparable snapshots/).waitFor();
      await click('Discover');
      await click('System Design');
      await click('Lang: All');
      await click('Rust');
      await click('Recently updated');
      const details = 'Details for ' + repo.name;
      await button(details).waitFor();
      assert.deepEqual(requests.at(-1), { q: 'system design', language: 'Rust', sort: 'updated' });
      await click('Most stars');
      await button(details).waitFor();
      await capture('home');
      await click(details);
      await button('Save to Collection').waitFor();
      await page.getByText('23.4k', { exact: true }).waitFor();
      await capture('details');
      await click('Save to Collection');
      await field('New collection name').fill('Async Rust');
      await field('Study note').fill('Trace connection pooling');
      await field('Pin repository').click();
      await click('Save repository');
      await button('Edit saved repository').waitFor();
      await click('Add to Library');
      const url = 'https://github.com/' + repo.name;
      assert.equal(await field('Resource URL').inputValue(), url);
      await click('+ Add to Learning Library');
      await button('Link to Project').waitFor();
      assert.ok((await state()).resources.some(r => r.url === url && r.type === 'Documentation'));
      await click('Link to Project');
      await click('New project');
      assert.equal(await field('GitHub repository or evidence URL').inputValue(), url);
      await click('Save project');
      await button('Edit').waitFor();
      assert.equal((await state()).projects[0].url, url);
      await click('Back');
      await button('Link to Project').waitFor();
      await click('Back');
      await click('Saved & Collections');
      await click('New');
      await field('Collection name').fill('Storage Engines');
      await click('Create collection');
      await page.getByText('No saved repositories yet').waitFor();
      await click('All (1)');
      await click('Edit saved ' + repo.name);
      await click('Storage Engines');
      await click('Save repository');
      await field('Study note').waitFor({ state: 'hidden' });
      await page.reload();
      await open();
      await click('Saved & Collections');
      await page.getByText('Async Rust', { exact: true }).first().click();
      await page.getByText('In “Async Rust”').waitFor();
      await page.getByText('Trace connection pooling').waitFor();
      const persisted = await state();
      assert.equal(persisted.repoFollows[0].repoId, 42);
      assert.deepEqual(persisted.pinnedRepos, [repo.name]);
      assert.deepEqual(persisted.repoCollections.map(c => c.repos), [[repo.name], [repo.name]]);
      await capture('collections');
      await page.setViewportSize({ width: 320, height: 740 });
      await capture('narrow');
      await click(details);
      await click('Load details from GitHub');
      await page.getByText('Apache-2.0').waitFor();
      assert.equal(requests.at(-1).q, 'repo:' + repo.name);
      await click('Link to Project');
      await click('pingora Replace ' + url);
      assert.equal(await field('Project title').inputValue(), 'pingora');
      await click('Cancel');
      await button('Link to Project').waitFor();
      await click('Back');
      await click('Edit saved ' + repo.name);
      await click('Remove from saved');
      await page.getByText('No saved repositories yet').waitFor();
      assert.ok((await state()).repoCollections.every(c => !c.repos.length));
      await click('Discover');
      const search = field('Search GitHub repositories');
      await search.fill('missing');
      await search.press('Enter');
      await page.getByText('No repositories found').waitFor();
      await search.fill('offline');
      await click('Search GitHub');
      await button('Retry').waitFor();
      assert.deepEqual(errors, []);
      console.log('GitHub Explore passed in ' + mode);
    } catch (error) {
      console.error((await page.locator('body').innerText()).slice(-650), errors);
      throw error;
    } finally { await page.close(); }
  }
} finally {
  await browser.close();
  server.close();
}
