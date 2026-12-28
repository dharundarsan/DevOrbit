import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { chromium } from 'playwright';
import { createServer } from 'vite';
import { newWorkspace } from '../shared/model.js';

const server = await createServer({ logLevel: 'error', cacheDir: 'node_modules/.vite-learning-material-test', server: { host: '127.0.0.1', port: 0, hmr: false, ws: false } });
await server.listen();
const origin = server.resolvedUrls.local[0];
const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROME_PATH });
await mkdir('tmp/batch4', { recursive: true });
try {
  for (const width of [1440, 390]) {
    const page = await browser.newPage({ viewport: { width, height: 1000 }, timezoneId: 'UTC' });
    page.setDefaultTimeout(8000);
    await page.clock.setFixedTime(new Date('2026-12-15T12:00:00Z'));
    const state = newWorkspace('UTC');
    state.events = {
      first: { id: 'first', day: '2026-12-15', at: '2026-12-15T10:00:00Z', title: 'Fixture learning', type: 'Study', minutes: 20, source: 'self' },
      second: { id: 'second', day: '2026-12-15', at: '2026-12-15T11:00:00Z', title: 'Fixture practice', type: 'Practice', minutes: 10, source: 'self' },
    };
    await page.addInitScript(state => {
      if (!localStorage.getItem('mui-learning-fixture')) {
        localStorage.setItem('devgrowth-guest-v1', JSON.stringify(state));
        localStorage.setItem('mui-learning-fixture', '1');
      }
    }, state);
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.route('**/api/v1/**', route => route.fulfill({ json: new URL(route.request().url()).pathname.endsWith('/session') ? { user: null } : {} }));
    await page.goto(new URL('/app/analytics', origin).href);
    const activity = page.getByRole('table', { name: 'Daily activity', exact: true });
    await activity.waitFor();
    assert.equal(await activity.locator('tbody tr').count(), 30);
    assert.equal(await activity.locator('tbody tr').last().getByRole('cell').innerText(), '2');
    for (const days of [7, 90]) {
      await page.getByRole('button', { name: days + ' days', exact: true }).click();
      assert.equal(await activity.locator('tbody tr').count(), days);
    }
    const download = page.waitForEvent('download');
    await page.getByRole('button', { name: 'Export activity', exact: true }).click();
    assert.equal((await download).suggestedFilename(), 'devorbit-activity.json');
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), 0);
    await activity.scrollIntoViewIfNeeded();
    await page.screenshot({ path: `tmp/batch4/analytics-${width}.png`, animations: 'disabled' });

    await page.goto(new URL('/app/revision?view=flashcards', origin).href);
    await page.getByRole('button', { name: 'New flashcard', exact: true }).click();
    const question = page.getByRole('textbox', { name: 'Question', exact: true });
    await question.fill('What does the invariant preserve?');
    await page.getByRole('button', { name: 'Save card', exact: true }).click();
    assert.equal(await page.getByRole('textbox', { name: 'Answer', exact: true }).evaluate(node => node.validity.valueMissing), true);
    await page.getByRole('textbox', { name: 'Answer', exact: true }).fill('The condition that remains true after every iteration.');
    await page.getByRole('textbox', { name: 'Topic', exact: true }).fill('Invariants');
    await page.getByRole('button', { name: 'Save card', exact: true }).click();
    await question.waitFor({ state: 'hidden' });
    await page.reload();
    await page.getByRole('heading', { name: 'What does the invariant preserve?', exact: true }).waitFor();
    await page.getByRole('button', { name: 'Reveal answer', exact: true }).click();
    const outcomes = page.getByRole('group', { name: 'Recall outcome', exact: true });
    await outcomes.getByRole('button', { name: 'Good', exact: true }).click();
    await page.getByRole('status').filter({ hasText: 'Review saved' }).waitFor();
    const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('devgrowth-guest-v1')));
    assert.ok(saved.cards[0].due > '2026-12-15');

    await page.goto(new URL('/app/coding?problem=two-sum&tab=Solution', origin).href);
    const solutionTab = page.getByRole('button', { name: 'Solution', exact: true });
    if (await solutionTab.count()) await solutionTab.click();
    const editor = page.getByRole('textbox', { name: 'Your code', exact: true });
    await editor.fill('function solve(values) { return values.length; }');
    await page.getByRole('button', { name: 'Save solution version', exact: true }).click();
    await page.getByRole('status').filter({ hasText: 'Solution version saved' }).waitFor();
    await page.reload();
    await editor.waitFor();
    assert.ok((await editor.innerText()).includes('return values.length'));
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), 0);
    assert.deepEqual(errors, []);
    await page.close();
  }
  console.log('MUI learning: analytics counts/ranges/export, flashcard validation/persistence/rating, and CodeMirror solution persistence passed at desktop/mobile widths.');
} finally {
  await browser.close();
  await server.close();
}
