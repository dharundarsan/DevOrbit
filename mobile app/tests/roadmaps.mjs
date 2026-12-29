import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import express from 'express';
import { chromium } from 'playwright';
import { engineeringPaths } from '../../shared/engineering-paths.js';
import { applyAction, newWorkspace } from '../../shared/model.js';


const site = express();
site.use(express.static(fileURLToPath(new URL('../dist/', import.meta.url))));
const server = site.listen(0, '127.0.0.1');
await new Promise(resolve => server.once('listening', resolve));
const origin = 'http://127.0.0.1:' + server.address().port;
const captures = fileURLToPath(new URL('../.expo/roadmaps/', import.meta.url));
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
    const state = () => page.evaluate(key => JSON.parse(localStorage.getItem(key)), workspaceKey);
    const capture = async name => {
      await page.getByTestId('startup-splash').waitFor({ state: 'hidden' });
      await page.evaluate(() => document.fonts.ready);
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true, name);
      await page.screenshot({ path: captures + name + '-' + mode + '.png', animations: 'disabled' });
    };
    const path = engineeringPaths[0];
    const { id, title, minutes } = path.modules[0].activities[0];
    const seed = applyAction(newWorkspace(), { type: 'path-plan', pathId: path.id, pathVersion: path.version,
      pace: 60, activities: [{ id, title, minutes }], split: false, reviewed: true }).state;
    await page.addInitScript(({ theme, seed, key }) => {
      if (localStorage.getItem(key)) return;
      localStorage.setItem(key, JSON.stringify(seed));
      localStorage.setItem('devorbit-mobile.intro.v1', '1');
      localStorage.setItem('devorbit-mobile.appearance.v1', theme);
    }, { theme: mode, seed, key: workspaceKey });
    const open = async () => {
      await page.getByRole('tab', { name: 'Learn', exact: true }).click();
      await click(/Learning Roadmaps/);
      await heading('Roadmaps');
    };
    await page.goto(origin);
    await open();
    await capture('list');
    await click('Graph view');
    await click('Stack');
    await button('Practice Stack').waitFor();
    await capture('graph');
    await click('List view');
    await click('Two Pointers');
    await click('Practice Two Pointers');
    await heading('Practice tracker');
    await heading('Valid Palindrome');
    assert.equal(await page.getByText('Two Sum', { exact: true }).count(), 0);
    await click('Back');
    await click('Add to Learning Plan');
    await heading('Create learning plan');
    assert.equal(await page.getByLabel('Plan title').inputValue(), 'Two Pointers practice');
    await click('Daily schedule');
    await see('2 scheduled days');
    await click('Back');
    await click('Engineering paths');
    await capture('paths');
    await click('Product & AI');
    assert.equal(await page.getByRole('heading', { name: path.title, exact: true }).count(), 0);
    await click('All paths');
    await click('Search roadmaps');
    await page.getByLabel('Search paths').fill('backend');
    await click('Syllabus');
    await heading('Path syllabus');
    await capture('syllabus');
    await click('Topic details');
    await heading('Topic details');
    await capture('topic');
    await click('Write a topic note');
    await page.getByLabel('Explanation').fill('Keep retries idempotent.');
    await click('Save note');
    await see('Keep retries idempotent.');
    await click('Mark activity complete');
    await see('Topic complete');
    assert((await state()).enrollments[0].done['0:0']);
    await page.reload();
    await open();
    await click('Engineering paths');
    await click('Syllabus');
    await see('1 of 1 scheduled activities complete');
    await click('Topic details');
    await see('Keep retries idempotent.');
    await click('Reopen activity');
    await see('0 of 1 complete');
    assert.equal((await state()).enrollments[0].done['0:0'], undefined);
    await click('Back');
    await click('Add to plan');
    await click(path.title);
    await see('Already added. Edit the activities in Plans.');
    await click('Create new plan');
    await click('30m / day');
    await click('Split long activities');
    await click('Review and accept schedule / exclusions');
    assert(await button('Add 6 modules to plan').isEnabled());
    await click('1 hr / day');
    assert(await button('Add 6 modules to plan').isDisabled());
    await page.setViewportSize({ width: 320, height: 720 });
    await capture('schedule');
    await click('Back');
    await click('Back to Engineering paths');
    await click('DSA patterns');
    await click('Graph view');
    await capture('narrow');
    await page.close();
    console.log(mode + ' DSA filters, graph, plan draft, syllabus, notes, completion, persistence and schedule validation passed.');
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
