import { openMore } from './open-more.mjs';
import assert from 'node:assert/strict';
import express from 'express';
import { chromium } from 'playwright';
import { fileURLToPath } from 'node:url';
import { mkdir, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
const axe = createRequire(import.meta.url).resolve('axe-core/axe.min.js');
const findings = [];
const root = fileURLToPath(new URL('../.expo/audit/', import.meta.url));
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
    const page = await browser.newPage({ viewport: { width: 320, height: 700 }, hasTouch: true,
      reducedMotion: 'reduce', serviceWorkers: 'block' });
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
    const audit = async name => {
      await page.evaluate(() => document.fonts.ready);
      await page.waitForTimeout(400);
      const id = name + '-' + mode;
      await page.screenshot({ path: root + id + '.png' });
      const issues = await page.evaluate(async () => {
        const { violations } = await window.axe.run(document, {
          runOnly: { type: 'tag', values: ['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa'] },
          resultTypes: ['violations'],
        });
        return violations.map(rule => ({
          rule: rule.id,
          nodes: rule.nodes.map(({ target, failureSummary }) => ({ target, failureSummary })),
        }));
      });
      if (issues.length) {
        console.log(id, issues.map(i => i.rule + ' ' + i.nodes.length).join(', '));
        findings.push({ id, issues });
      }
      assert(await page.evaluate(() => document.body.scrollWidth <= innerWidth), id);
    };
    const tab = name => page.getByRole('tab', { name, exact: true });
    const heading = name => page.getByRole('heading', { name, exact: typeof name === 'string' }).first().waitFor();
    await page.route(origin + '/api/v1/config', route => route.fulfill({ json: {} }));
    await page.route(origin + '/api/v1/articles?*', route => route.fulfill({ json: { items: [], cursor: null, sources: [] } }));
    try {
      await page.goto(origin);
      await button('Continue as guest').waitFor();
      await page.addScriptTag({ path: axe });
      await audit('01-welcome');
      await click('Continue as guest');
      await heading('Your daily workspace');
      await audit('02-today');
      await tab('Plans').click();
      await heading('Plans');
      await audit('03-plans');
      await tab('Practice').click();
      await heading('Practice');
      await audit('04-practice');
      await tab('Reels').click();
      await heading(/^Tech Reels/);
      await audit('05-reels');
      await page.getByRole('tablist', { name: 'Main navigation' }).waitFor();
      await tab('More').focus();
      await page.keyboard.press('Enter');
      await heading('More destinations');
      await audit('06-more');
      await page.keyboard.press('Escape');
      await button('Open workspace').waitFor({ state: 'hidden' });
      await page.waitForFunction(() => document.activeElement?.getAttribute('aria-label') === 'More');
      await openMore(page);
      await heading('Workspace');
      await audit('07-workspace');
      await click('Search workspace');
      await heading('Workspace search');
      await audit('08-search');
      await click('Back');
      await click('Settings');
      await heading('Settings');
      await audit('09-settings');
      assert.deepEqual(errors, []);
    } finally {
      await writeFile(root + 'findings.json', JSON.stringify(findings, null, 2));
      await page.close();
    }
  }
  assert.equal(findings.length, 0, 'See .expo/audit/findings.json');
  console.log('Accessibility checks passed for both appearances');
} finally {
  await browser.close();
  server.close();
}
