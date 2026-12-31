import { openMore } from './open-more.mjs';
import assert from 'node:assert/strict';
import { mkdir, readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import express from 'express';
import { chromium } from 'playwright';
import { addDays, applyAction, newWorkspace } from '../../shared/model.js';


const site = express();
site.use(express.static(fileURLToPath(new URL('../dist/', import.meta.url))));
const server = site.listen(0, '127.0.0.1');
await new Promise(resolve => server.once('listening', resolve));
const origin = 'http://127.0.0.1:' + server.address().port;
const captures = fileURLToPath(new URL('../.expo/analytics/', import.meta.url));
await mkdir(captures, { recursive: true });
const browser = await chromium.launch();
const workspaceKey = 'devorbit-mobile.workspace.v1';
const errors = [];
try {
  for (const mode of ['light', 'dark']) {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true, serviceWorkers: 'block' });
    page.setDefaultTimeout(5000);
    page.on('pageerror', err => errors.push(err.message));
    await page.context().route('**/*', route => new URL(route.request().url()).origin === origin ? route.continue() : route.abort());
    const button = name => page.getByRole('button', { name, exact: typeof name === 'string' }).first();
    const click = name => button(name).click();
    const heading = name => page.getByRole('heading', { name, exact: true }).waitFor();
    const see = text => page.getByText(text, { exact: true }).filter({ visible: true }).first().waitFor();
    const capture = async name => {
      await page.getByTestId('startup-splash').waitFor({ state: 'hidden' });
      await page.evaluate(() => document.fonts.ready);
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true, name);
      await page.screenshot({ path: captures + name + '-' + mode + '.png', animations: 'disabled' });
    };
    const now = new Date('2026-12-30T02:00:00Z');
    await page.clock.install({ time: now });
    const seed = newWorkspace('America/Los_Angeles');
    await page.addInitScript(({ theme, seed, key }) => {
      if (localStorage.getItem(key)) return;
      localStorage.setItem(key, JSON.stringify(seed));
      localStorage.setItem('devorbit-mobile.intro.v1', '1');
      localStorage.setItem('devorbit-mobile.appearance.v1', theme);
    }, { theme: mode, seed, key: workspaceKey });
    const open = async () => {
      await openMore(page, 'Your Profile');
      await click(/^Growth Analytics/);
      await heading('Growth Analytics');
    };
    await page.goto(origin);
    await open();
    await see('No activity in this range');
    await capture('empty');
    await click('Drill down');
    await heading('Breakdown by module');
    await see('No activity in this range');
    let populated = seed;
    for (const rating of ['Good', 'Hard']) {
      const card = applyAction(populated, { type: 'card', item: { front: 'Cache ' + rating, back: 'Answer', topic: 'Storage' } }, { now });
      populated = applyAction(card.state, { type: 'review', id: card.id, rating, requestId: crypto.randomUUID() }, { now }).state;
    }
    const add = (offset, type, title, minutes = 0) => {
      const day = addDays('2026-12-29', -offset);
      populated.events[title] = { type, title, minutes, day, at: day + 'T19:00:00Z', source: 'self_reported' };
    };
    add(0, 'Plan task', 'Plan index');
    add(1, 'Practice', 'Binary search', 75);
    add(1, 'Reading', 'Storage engines');
    add(2, 'Practice', 'LRU cache', 20);
    add(6, 'Plan task', 'Seven day boundary');
    add(7, 'Project', 'API dashboard');
    add(8, 'Daily focus', 'Focus');
    add(9, 'Daily reading', 'Queues');
    add(29, 'Practice', 'Thirty day boundary', 25);
    add(30, 'Plan task', 'Older task');
    for (let i = 0; i < 24; i++) add(40 + i, 'Reading', 'Story ' + i);
    add(89, 'Plan task', 'Ninety day boundary');
    add(90, 'Practice', 'Outside window', 85);
    await page.evaluate(({ key, populated }) => localStorage.setItem(key, JSON.stringify(populated)), { key: workspaceKey, populated });
    await page.reload();
    await open();
    await button('Activities, 7').waitFor();
    await button('Completed plan tasks, 2').waitFor();
    await button('Learning streak, 3 days').waitFor();
    await button('Self-reported time, 1 hr 35 min').waitFor();
    await capture('home');
    await click('Tue, Dec 29, 3 activities');
    await heading('Analytics details');
    await button('Daily Revision, 2 reviews · 50% recall').waitFor();
    await see('Plan index');
    assert.equal(await page.getByText('Binary search', { exact: true }).count(), 0);
    await click('Back');
    await click('30 days');
    await click('Show all active days');
    await click('Show fewer days');
    await click('Activities, 11');
    await see('Last 30 days');
    await heading('Minutes per 5-day period');
    await capture('details');
    await click('Coding Practice, 3 entries · 2 hr');
    await see('Thirty day boundary');
    assert.equal(await page.getByText('Plan index', { exact: true }).count(), 0);
    await click('Show all');
    await see('API dashboard');
    await click('Back');
    assert.equal(await button('30 days').getAttribute('aria-pressed'), 'true');
    await click('90 days');
    await button('Activities, 37').waitFor();
    await click('Show all active days');
    await click('Show fewer days');
    const download = page.waitForEvent('download');
    await click('Export activity');
    const file = await download;
    assert.equal(file.suggestedFilename(), 'devorbit-activity.json');
    assert.deepEqual(JSON.parse(await readFile(await file.path(), 'utf8')), Object.values(populated.events));
    await page.setViewportSize({ width: 320, height: 740 });
    await button('7 days').evaluate(el => el.scrollIntoView({ block: 'center' }));
    await capture('narrow');
    await click('Drill down');
    await see('Last 90 days');
    await capture('narrow-details');
    await heading('Minutes per 13-day period');
    await page.getByText('Minutes per 13-day period').evaluate(el => el.scrollIntoView({ block: 'center' }));
    await capture('narrow-chart');
    await click('Show more');
    await see('Ninety day boundary');
    assert.equal(await page.getByText('Outside window', { exact: true }).count(), 0);
    const removed = populated.cards.find(card => card.front === 'Cache Hard');
    const afterDelete = applyAction(populated, { type: 'card-delete', id: removed.id }, { now }).state;
    await page.evaluate(({ key, value }) => localStorage.setItem(key, JSON.stringify(value)), { key: workspaceKey, value: afterDelete });
    await page.reload();
    await click(/day streak .*Activity$/);
    await heading('Growth Analytics');
    await click('Drill down');
    await button('Daily Revision, 2 reviews · 100% recall').waitFor();
    await see('Recall counts Good or Easy ratings across 1 rated review.');
    await see('Cache Hard');
    await page.close();
    console.log(mode + ' range boundaries, streak, time, recall, history, export and narrow layouts passed.');
  }
  assert.deepEqual(errors, []);
} catch (err) {
  for (const ctx of browser.contexts()) for (const page of ctx.pages()) {
    console.error((await page.locator('body').ariaSnapshot()).slice(-800), errors);
  }
  throw err;
} finally {
  await browser.close();
  server.close();
}
