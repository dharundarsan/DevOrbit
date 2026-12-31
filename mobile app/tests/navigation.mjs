import { openMore } from './open-more.mjs';
import assert from 'node:assert/strict';
import express from 'express';
import { chromium } from 'playwright';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../.expo/navigation/', import.meta.url));
import { mkdir } from 'node:fs/promises';
await mkdir(root, { recursive: true });
const app = express();

app.use(express.static(fileURLToPath(new URL('../dist/', import.meta.url))));
const server = app.listen(0, '127.0.0.1');
await new Promise(resolve => server.once('listening', resolve));
const origin = 'https://navigation.test';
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
    const tab = name => page.getByRole('tab', { name, exact: true });
    const heading = name => page.getByRole('heading', { name, exact: typeof name === 'string' }).first().waitFor();
    const active = async name => {
      const tabs = page.getByRole('tab');
      assert.deepEqual(await tabs.allTextContents(), ['Today', 'Plans', 'Practice', 'Reels', 'More']);
      assert.equal(await tab(name).getAttribute('aria-selected'), 'true');
      for (const control of await tabs.all()) assert((await control.boundingBox()).height >= 44);
    };
    await page.route(origin + '/api/v1/config', route => route.fulfill({ json: {} }));
    await page.route(origin + '/api/v1/articles?*', route => route.fulfill({ json: { items: [], cursor: null, sources: [] } }));
    try {
      await page.goto(origin);
      await click('Continue as guest');
      await heading('Your daily workspace');
      await active('Today');
      await tab('More').click();
      await heading('More destinations');
      await capture('more');
      await page.keyboard.press('Escape');
      await button('Open workspace').waitFor({ state: 'hidden' });
      await active('Today');
      await openMore(page);
      await heading('Workspace');
      await active('More');
      await see('Your guest progress stays on this device');
      await see('0 due');
      await capture('hub');
      for (const name of ['Today', 'Plans', 'Practice', /^Daily Revision \d+ due$/, 'Learning Roadmaps', /^Learning Library \d+$/,
        'Build Projects', 'Knowledge Vault', 'AI Mentor', 'Tech Feed', 'Tech Reels', 'GitHub Explore', 'Reading shelf',
        'Community events', 'Friends & Developers', 'Battle Arena', 'Leaderboard', 'Growth Analytics', 'Your Profile', 'Settings']) {
        await button(name).waitFor();
      }
      await click('Orbit Intelligence');
      await heading('Orbit Intelligence');
      await click('Workspace Plans, Vault and logs');
      await heading('Workspace');
      await click('Search workspace');
      await heading('Workspace search');
      await click('Back');
      await click('Notifications');
      await heading('Notifications');
      await click('Back');
      const other = mode === 'dark' ? 'light' : 'dark';
      await click('Switch to ' + other + ' theme');
      await click('Switch to ' + mode + ' theme');
      await button('Switch to ' + other + ' theme').waitFor();
      await click(/^Daily Revision \d+ due$/);
      await heading('Daily revision');
      await click('Back');
      await heading('Workspace');
      await click('Plans');
      await heading('Plans');
      await active('Plans');
      await click('Drafts');
      await tab('Practice').click();
      await heading('Practice');
      await active('Practice');
      await tab('Reels').click();
      await heading(/^Tech Reels/);
      await active('Reels');
      await tab('Plans').click();
      await heading('No saved drafts');
      await tab('Today').click();
      await click('Account and settings');
      await heading('Profile');
      await click('Back');
      await heading('Your daily workspace');
      await page.setViewportSize({ width: 320, height: 700 });
      await tab('More').click();
      await heading('More destinations');
      await capture('more-narrow');
      await click('Open workspace');
      await heading('Workspace');
      await capture('hub-narrow');
      await active('More');
      await click('Settings');
      await heading('Settings');
      await openMore(page);
      await heading('Workspace');
      assert.deepEqual(errors, []);
      console.log(mode + ' workspace, More sheet, tab state, search, notifications, theme and back navigation passed');
    } catch (error) {
      console.error(errors, (await page.locator('body').ariaSnapshot()).slice(-750));
      throw error;
    } finally { await page.close(); }
  }
} finally {
  await browser.close();
  server.close();
}
