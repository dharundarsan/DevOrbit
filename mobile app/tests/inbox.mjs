import { openMore } from './open-more.mjs';
import assert from 'node:assert/strict';
import express from 'express';
import { chromium } from 'playwright';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../.expo/inbox/', import.meta.url));
const app = express();
app.get('/preview', (_, res) => res.send('<style>body{margin:0}#root{display:flex;height:100vh}</style><div id="root"></div><script src="/preview.js"></script>'));
app.use(express.static(root));
app.use(express.static(fileURLToPath(new URL('../dist/', import.meta.url))));
const server = app.listen(0, '127.0.0.1');
await new Promise(resolve => server.once('listening', resolve));
const origin = 'https://inbox.test';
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
    const searches = [];
    await page.route(origin + '/api/v1/config', route => route.fulfill({ json: {} }));
    await page.route(origin + '/api/v1/articles?*', route => {
      const q = new URL(route.request().url()).searchParams.get('q');
      searches.push(q);
      return route.fulfill({ json: { items: q === 'postgres' ? [
        { id: 'a'.repeat(28), title: 'Postgres internals', source: 'Example' },
      ] : [] } });
    });
    const button = name => page.getByRole('button', { name, exact: typeof name === 'string' }).filter({ visible: true }).first();
    const click = name => button(name).click();
    const see = text => page.getByText(text, { exact: true }).filter({ visible: true }).first().waitFor();
    const capture = async name => {
      await page.evaluate(() => document.fonts.ready);
      assert.equal(await page.evaluate(() => document.body.scrollWidth <= innerWidth), true);
      await page.screenshot({ path: root + name + '-' + mode + '.png'  });
    };
    try {
      await page.goto(origin);
      await click('Continue as guest');
      await openMore(page);
      await click('Notifications');
      await see('Join the developer community');
      await button('Sign in').waitFor();
      await click('Reminder preferences');
      await see('Revision reminders');
      await click('Back');
      await click('Back');
      await click('Search workspace');
      const field = page.getByRole('textbox', { name: 'Search workspace' });
      await see('Quick jump');
      await capture('search');
      for (const [category, title, destination, back = 'Back'] of [
        ['Plans', '30-Day Developer Edge', 'Plan details'],
        ['Roadmaps', 'Backend engineering', 'Path syllabus', 'Back to Engineering paths'],
        ['Resources', 'Designing Data-Intensive Applications', 'Resource notes'],
      ]) {
        await click(category);
        await field.fill(title);
        await click(new RegExp('^' + title));
        await see(destination);
        await click(back);
        await click('Clear search');
      }
      await click('Problems');
      await field.fill('Two Sum');
      await see('Two Sum');
      await capture('results');
      await click(/^Two Sum/);
      await button('Back').waitFor();
      await click('Back');
      await click('Clear search');
      await see('Recent searches');
      await click('All');
      await field.fill('zig-wasm-ffi');
      await field.press('Enter');
      await see('No matching results');
      await capture('no-results');
      await click('Clear Search');
      await capture('recent');
      await click('Remove zig-wasm-ffi');
      await click('Back');
      await click('Search workspace');
      await click('Two Sum');
      assert.equal(await field.inputValue(), 'Two Sum');
      await click('Clear search');
      await click('Clear all');
      await page.getByText('Recent searches').waitFor({ state: 'hidden' });
      await click('Articles');
      await field.fill('Postgres');
      await see('Postgres internals');
      await click('Notes');
      await field.fill('private text');
      await see('No matching results');
      await page.waitForTimeout(450);
      assert(!searches.includes('private text'));
      assert(searches.includes('postgres'));
      await click('Clear search');
      await click(/^Bookmarked coding problems/);
      await see('Saved problems');
      await click('Back');
      await click(/^Knowledge Vault notes/);
      await see('Knowledge Vault');

      const now = new Date().toISOString();
      let items = [
        { id: '1', at: now, unread: true, text: 'New friend request', path: '/app/friends' },
        { id: '2', at: now, unread: true, text: 'New coding invitation', path: '/app/battles/a-b' },
        { id: '3', at: new Date(Date.now() - 172800000).toISOString(), unread: false, text: 'Friend request accepted', path: '/app/friends' },
      ];
      let fail = true, puts = 0;
      await page.route(origin + '/notifications', route => fail ? route.fulfill({ status: 503 }) : route.fulfill({ json: items }));
      await page.route(origin + '/notifications/read', route => {
        assert.equal(route.request().method(), 'PUT');
        if (++puts === 1) return route.fulfill({ status: 503 });
        items = items.map(item => ({ ...item, unread: false }));
        return route.fulfill({ json: items });
      });
      await page.goto(origin + '/preview');
      await click('Inbox');
      await see('Request failed');
      fail = false;
      await click('Retry');
      await see('2 unread');
      await see('Earlier');
      await see('Today');
      await capture('notifications');
      await click('Read');
      assert.equal(await button(/^New coding/).count(), 0);
      await click(/^Friend request accepted/);
      await see('Friends');
      await click('Back');
      await click('Unread');
      await click(/^New friend request/);
      await see('Requests');
      await click('Back');
      await click(/^New coding/);
      await see('a-b');
      await click('Back');
      await click('Mark all read');
      await see('Request failed');
      await see('2 unread');
      await click('Mark all read');
      await see('No unread notifications');
      await click('Show all');
      await see('You’re caught up.');
      assert.equal(puts, 2);
      await click('Back');
      items = [];
      await page.setViewportSize({ width: 320, height: 700 });
      await click('Inbox');
      await see('You’re all caught up');
      await capture('empty');
      await click('Notification settings');
      await see('Preferences');
      assert.deepEqual(errors, []);
      console.log(mode + ' search, history, filters, inbox actions, errors and destinations passed');
    } catch (error) {
      console.error(errors, (await page.locator('body').ariaSnapshot()).slice(-750));
      throw error;
    } finally { await page.close(); }
  }
} finally {
  await browser.close();
  server.close();
}
