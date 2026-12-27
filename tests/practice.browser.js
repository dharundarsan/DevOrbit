import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { chromium } from 'playwright';
import { applyAction, newWorkspace } from '../shared/model.js';
const browser = await chromium.launch({ headless: true });
const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
page.setDefaultTimeout(8000);
const errors = [];
page.on('pageerror', error => errors.push(error.message));
const fixture = applyAction(newWorkspace(), { type: 'adopt', id: 'dsa21' }).state;
await mkdir('tmp/practice-review', { recursive: true });
try {
  await page.route('**/api/v1/session', route => route.fulfill({ json: { user: null } }));
  await page.addInitScript(state => { if (!localStorage.getItem('practice-fixture')) { localStorage.setItem('devgrowth-guest-v1', JSON.stringify(state)); localStorage.setItem('practice-fixture', '1'); } }, fixture);
  await page.goto((process.env.DEVGROWTH_TEST_ORIGIN || 'http://127.0.0.1:5173') + '/app/coding');
  await page.getByLabel('Problem URL or title').fill('https://leetcode.com/problems/daily-temperatures/');
  await page.getByRole('button', { name: 'Log & reflect', exact: true }).click();
  await page.getByLabel('Pattern / invariant', { exact: true }).fill('Monotonic decreasing stack of unresolved indices');
  await page.getByLabel('Core pattern', { exact: true }).fill('Monotonic Stack');
  await page.getByLabel('Time complexity', { exact: true }).fill('O(n)');
  await page.getByLabel('Key edge case / gotcha').fill('Equal values are not warmer.');
  await page.getByLabel('Include in Smart Revision').check();
  await page.getByRole('button', { name: 'Save reflection', exact: true }).click();
  await page.locator('.reflection-panel').waitFor({ state: 'hidden' });
  await page.locator('.pattern-log-row').filter({ hasText: 'Daily Temperatures' }).waitFor();
  await page.reload();
  await page.getByRole('button', { name: 'Daily Temperatures', exact: true }).click();
  assert.equal(await page.getByLabel('Key edge case / gotcha', { exact: true }).inputValue(), 'Equal values are not warmer.');
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('devgrowth-guest-v1')));
  assert.equal(saved.practice['daily-temperatures'].reflection.time, 'O(n)');
  assert.equal(saved.revision.items.find(item => item.id === 'daily-temperatures').status, 'queued');
  await page.getByRole('button', { name: 'Quick Drills', exact: true }).click();
  await page.getByRole('button', { name: 'Monotonic Decreasing Stack', exact: true }).click();
  await page.getByRole('button', { name: 'O(n) / O(n)', exact: true }).click();
  await page.getByLabel('Promote tricky drills to Smart Revision').check();
  await page.getByRole('button', { name: 'Reveal breakdown' }).click();
  await page.getByText('Correct approach', { exact: true }).waitFor();
  for (const section of ['overview', 'log', 'drills', 'plans', 'progress']) {
    await page.goto((process.env.DEVGROWTH_TEST_ORIGIN || 'http://127.0.0.1:5173') + '/app/coding?section=' + section);
    await page.locator('.practice-redesign').waitFor();
    await page.screenshot({ path: `tmp/practice-review/desktop-${section}.png`, fullPage: true });
    for (const width of [320, 390, 768]) {
      await page.setViewportSize({ width, height: 844 });
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true, `${section} overflows at ${width}`);
    }
    await page.setViewportSize({ width: 390, height: 844 });
    await page.screenshot({ path: `tmp/practice-review/mobile-${section}.png`, fullPage: true });
    await page.setViewportSize({ width: 1440, height: 1000 });
  }
  await page.goto((process.env.DEVGROWTH_TEST_ORIGIN || 'http://127.0.0.1:5173') + '/app/plans?availability=1');
  await page.getByRole('button', { name: 'Evening 60m', exact: false }).click();
  await page.getByText('5 hrs', { exact: true }).waitFor();
  await page.screenshot({ path: 'tmp/practice-review/availability.png', fullPage: true });
  await page.getByRole('button', { name: 'Save availability', exact: true }).click();
  await page.getByRole('status').filter({ hasText: 'Learning availability saved' }).waitFor();
  assert.deepEqual(errors, []);
  console.log('Practice: reflection persistence, revision enrollment, drill feedback, quick windows, and responsive screens passed.');
} catch(error) { console.error(page.url(), (await page.locator('body').innerText()).slice(-2400), errors); await page.screenshot({path:'tmp/practice-review/failure.png',fullPage:true}); throw error; } finally { await browser.close(); }
