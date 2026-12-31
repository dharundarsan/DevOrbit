import { openMore } from './open-more.mjs';
import assert from 'node:assert/strict';
import express from 'express';
import { chromium } from 'playwright';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../.expo/system/', import.meta.url));
const app = express();
app.get('/preview', (_, res) => res.send('<style>body{margin:0}#root{display:flex;height:100vh}</style><div id="root"></div><script src="/preview.js"></script>'));
app.use(express.static(root));
app.use(express.static(fileURLToPath(new URL('../dist/', import.meta.url))));
const server = app.listen(0, '127.0.0.1');
await new Promise(resolve => server.once('listening', resolve));
const origin = 'https://system.test';
const local = 'http://127.0.0.1:' + server.address().port;
const browser = await chromium.launch();
try {
  for (const mode of ['light', 'dark']) {
    const page = await browser.newPage({ viewport: { width: 390, height: 884 }, hasTouch: true,
      serviceWorkers: 'block' });
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    page.setDefaultTimeout(10000);
    await page.addInitScript(theme => localStorage.setItem('devorbit-mobile.appearance.v1', theme), mode);
    await page.context().route('**/*', async route => {
      const url = new URL(route.request().url());
      if (url.origin !== origin || url.pathname.startsWith('/api/')) return route.abort();
      const response = await route.fetch({ url: local + url.pathname + url.search, maxRedirects: 0 });
      return route.fulfill({ response });
    });
    const button = name => page.getByRole('button', { name, exact: typeof name === 'string' }).filter({ visible: true }).first();
    const click = name => button(name).click();
    const see = text => page.getByText(text, { exact: true }).filter({ visible: true }).first().waitFor();
    const capture = async name => {
      await page.evaluate(() => document.fonts.ready);
      await page.waitForTimeout(320); // Wait for the native sheet transition before capturing.
      assert.equal(await page.evaluate(() => document.body.scrollWidth <= innerWidth), true);
      await page.screenshot({ path: root + name + '-' + mode + '.png'  });
    };
    const field = name => page.getByLabel(name, { exact: true }).filter({ visible: true }).first();
    let stage = 'offline';
    let startupOffline = true;
    await page.route(origin + '/api/v1/config', route => startupOffline ? route.abort('internetdisconnected') : route.fulfill({ json: {} }));
    await page.route(origin + '/api/v1/github?*', route => {
      if (stage === 'offline') return route.abort('internetdisconnected');
      if (stage === 'server') return route.fulfill({ status: 503, json: { message: 'Temporarily unavailable' } });
      return route.fulfill({ json: { items: [] } });
    });
    try {
      await page.goto(origin);
      await click('Continue as guest');
      await see('Connection unavailable');
      await capture('today');
      startupOffline = false;
      await click('Retry connection');
      await button('Retry connection').waitFor({ state: 'hidden' });
      await see('Your daily workspace');
      await openMore(page);
      await click(/^GitHub Explore/);
      await field('Search GitHub repositories').fill('local-tests');
      await click('Search GitHub');
      await see('Connection unavailable');
      await see('Available offline');
      await capture('offline');
      await click(/^Knowledge Vault/);
      await click('New note');
      await field('Title').fill('Local changes');
      await field('Explanation').fill('Keep this draft.');
      await click('Back');
      await see('Unsaved changes');
      await capture('unsaved');
      await click('Keep editing');
      assert.equal(await field('Explanation').inputValue(), 'Keep this draft.');
      await click('Save note');
      await see('Note saved');
      await capture('feedback');
      await click('Dismiss feedback');
      await click('Edit note');
      await field('Title').fill('Unwanted change');
      await click('Back');
      await click('Discard changes');
      await see('Local changes');
      assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem('devorbit-mobile.workspace.v1')).notes[0].title), 'Local changes');
      await click('Back');
      await click(/^Flashcards/);
      await click('New flashcard');
      await field('Question').fill('Discard?');
      await click('Back');
      await click('Discard changes');
      await button('New flashcard').waitFor();
      await click('Back');
      stage = 'server';
      await click('Retry');
      await see('Temporarily unavailable');
      await capture('server');
      stage = 'connected';
      await click('Retry');
      await see('No repositories found');
      assert.equal(await button('Retry').count(), 0);

      await page.goto(origin + '/preview');
      await click('Reminders');
      await click('Enable push on this device');
      await see('Enable study reminders?');
      await capture('permission');
      await click('Not now');
      await click('Enable push on this device');
      await click('Allow');
      await see('Use the native DevOrbit app to enable push.');
      await click('Not now');
      await click('Close');

      let release;
      const first = new Promise(resolve => { release = resolve; });
      let attempts = 0;
      await page.route(origin + '/fixture/sync', async route => {
        if (++attempts === 1) {
          await first;
          return route.fulfill({ status: 503 });
        }
        return route.fulfill({ json: { sync: { problems: 3 } } });
      });
      await click('Sync');
      await click('Sync public LeetCode progress');
      await see('Fetching recent LeetCode submissions…');
      await capture('sync');
      release();
      await see('Synchronization failed');
      await click('Retry synchronization');
      await see('Synchronization complete');
      assert.equal(attempts, 2);
      await click('Back');
      await page.setViewportSize({ width: 320, height: 700 });
      await click('Expired');
      await see('Your session expired');
      await capture('expired');
      await click('Retry session');
      await see('Session unavailable');
      await click('Sign in again');
      await see('Welcome back');
      await button('Continue as guest').waitFor();
      assert.deepEqual(errors, []);
      console.log(mode + ' offline access, retries, guards, feedback, permission prompt, sync and session actions passed');
    } catch (error) {
      console.error(errors, (await page.locator('body').ariaSnapshot()).slice(-750));
      throw error;
    } finally { await page.close(); }
  }
} finally {
  await browser.close();
  server.close();
}
