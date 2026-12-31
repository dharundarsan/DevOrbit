import { openMore } from './open-more.mjs';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { newWorkspace } from '../../shared/model.js';
import express from 'express';
import { chromium } from 'playwright';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../.expo/profile/', import.meta.url));
const app = express();
app.get('/preview', (_, res) => res.send('<style>body{margin:0}#root{display:flex;height:100vh}</style><div id="root"></div><script src="/preview.js"></script>'));
app.use(express.static(root));
app.use(express.static(fileURLToPath(new URL('../dist/', import.meta.url))));
const server = app.listen(0, '127.0.0.1');
await new Promise(resolve => server.once('listening', resolve));
const origin = 'http://127.0.0.1:' + server.address().port;
const browser = await chromium.launch();
try {
  for (const mode of ['light', 'dark']) {
    const page = await browser.newPage({ viewport: { width: 390, height: 884 }, hasTouch: true,
      serviceWorkers: 'block' });
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    page.setDefaultTimeout(5500);
    await page.addInitScript(theme => localStorage.getItem('devorbit-mobile.appearance.v1') || localStorage.setItem('devorbit-mobile.appearance.v1', theme), mode);
    await page.context().route('**/*', route => new URL(route.request().url()).origin === origin ? route.continue() : route.abort());
    let saved;
    const requests = [];
    await page.route(origin + '/profile', route => {
      const data = route.request().postDataJSON();
      requests.push(data);
      if (data.handle === 'taken') return route.fulfill({ status: 409 });
      saved = data;
      return route.fulfill({ json: saved });
    });
    await page.route(origin + '/fixture-profile', route => route.fulfill({ json: saved }));
    await page.route(origin + '/profiles/*', route => route.fulfill({ json: { ...saved, plans: [] } }));
    await page.route(origin + '/leaderboard?*', route => route.fulfill({ json: { items: [] } }));
    await page.route(origin + '/article-ai/access', route => route.fulfill({ json: {
      pro: true, storageReady: true, credits: { remaining: 76, used: 104, total: 180, resetAt: '2027-03-01T00:00:00Z' },
    } }));
    const button = name => page.getByRole('button', { name, exact: typeof name === 'string' }).first();
    const click = name => button(name).click();
    const see = text => page.getByText(text, { exact: true }).filter({ visible: true }).first().waitFor();
    const field = label => page.getByLabel(label, { exact: true }).filter({ visible: true }).first();
    const capture = async name => {
      await page.evaluate(() => document.fonts.ready);
      await page.evaluate(() => Promise.all(document.getAnimations().filter(a => Number.isFinite(a.effect.getTiming().iterations)).map(a => a.finished.catch(() => {}))));
      assert.equal(await page.evaluate(() => document.body.scrollWidth <= innerWidth), true);
      await page.screenshot({ path: root + name + '-' + mode + '.png' });
    };
    try {
      const seed = newWorkspace();
      seed.preferences.learningRoutine = {
        windows: [{ id: 'weekday', days: [1, 3], minutes: 45, start: '08:15', remind: false }],
        review: true, quiet: { enabled: true, start: '22:00', end: '07:00' },
      };
      await page.addInitScript(state => {
        const key = 'devorbit-mobile.workspace.v1';
        if (!localStorage.getItem(key)) localStorage.setItem(key, JSON.stringify(state));
      }, seed);
      await page.goto(origin);
      await click('Continue as guest');
      const open = async () => {
        await openMore(page, 'Your Profile');
        await click('Settings');
      };
      await open();
      await click(/^Preferences /);
      await field('Default session minutes').fill('2');
      await click('Save preferences');
      await see('Enter a whole number from 5 to 1,440 minutes.');
      await field('Default session minutes').fill('45');
      await field('Primary learning goals').fill('Distributed storage');
      await click('Save preferences');
      await see('Learning preferences saved.');
      await field('Reduce motion').click();
      await see('Instant theme transitions');
      await page.evaluate(() => {
        window.reveals = 0;
        new MutationObserver(records => {
          for (const record of records) for (const node of record.addedNodes) {
            if (node.getAttribute?.('data-testid') === 'theme-reveal') window.reveals++;
          }
        }).observe(document.body, { childList: true, subtree: true });
      });
      await click(mode === 'light' ? 'Dark' : 'Light');
      await page.waitForFunction(mode => localStorage.getItem('devorbit-mobile.appearance.v1') !== mode, mode);
      assert.equal(await page.evaluate(() => window.reveals), 0);
      await page.reload();
      await open();
      await click(/^Preferences /);
      await see('Instant theme transitions');
      assert.equal(await field('Default session minutes').inputValue(), '45');
      assert.equal(await field('Primary learning goals').inputValue(), 'Distributed storage');
      await field('Reduce motion').click();
      await see('Theme colors spread from your tap.');
      await click(mode === 'light' ? 'Light' : 'Dark');
      await page.getByTestId('theme-reveal').waitFor({ state: 'attached' });
      await page.getByTestId('theme-reveal').waitFor({ state: 'detached' });
      assert.equal(await button(mode === 'light' ? 'Light' : 'Dark').getAttribute('aria-pressed'), 'true');
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await see('Your device requests reduced motion.');
      await page.emulateMedia({ reducedMotion: 'no-preference' });
      await see('Theme colors spread from your tap.');
      await click('Back');
      await click(/^Connectors /);
      await field('GitHub handle').fill('@alex-dev');
      await click('Connect profile');
      await see('Profile saved.');
      await click('Disconnect');
      await see('Profile disconnected.');
      await click('Back');
      await click(/^Account /);
      const download = page.waitForEvent('download');
      await click('Export account data (JSON)');
      const file = await download;
      assert.equal(file.suggestedFilename(), 'devorbit-workspace.json');
      const exported = JSON.parse(await readFile(await file.path(), 'utf8'));
      assert.equal(exported.preferences.dailyMinutes, 45);
      assert.deepEqual(exported.preferences.learningRoutine, seed.preferences.learningRoutine);
      await page.goto(origin + '/preview');
      await button('Edit profile').waitFor();
      await capture('profile');
      await click('Edit profile');
      await field('Biography').waitFor();
      await capture('edit');
      await field('Display name').fill('x');
      await click('Save profile');
      await see('Enter at least two characters for your display name.');
      await field('Display name').fill('Alex Kim');
      await field('Handle').fill('bad handle');
      await click('Save profile');
      await see('Use 3–30 letters, digits, hyphens or underscores.');
      assert.equal(requests.length, 0);
      await field('Handle').fill('taken');
      await click('Save profile');
      await see('This handle is already taken.');
      await field('Handle').fill('Alex_K');
      await click('Private');
      await see('Private profiles are hidden from search and rankings.');
      assert.ok(await field('Include profile in rankings').isDisabled());
      assert.equal(await field('Include profile in rankings').isChecked(), false);
      await capture('privacy');
      await click('Save profile');
      await see('Private · Rankings hidden');
      assert.equal(saved.handle, 'alex_k');
      assert.equal(saved.ranked, false);
      await click('Edit profile');
      await click('Public & discoverable');
      await field('Include profile in rankings').click();
      await click('Save profile');
      await see('Public · Rankings enabled');
      assert.equal(saved.ranked, true);
      await click('Edit profile');
      await click('View public');
      await see('No public plans yet.');
      await click('Back');
      await click('Back');
      await click('Settings');
      await see('Pro · 76 / 180 credits left');
      await capture('settings');
      await click(/^Plan & AI Credits/);
      await see('180');
      await capture('credits');
      await click('Monthly');
      await see('$12/month · billed monthly');
      await click(/100 credits/);
      await click('UPI');
      assert.ok(await field('UPI ID').isDisabled() || !await field('UPI ID').isEditable());
      await click('Close');
      await click('Back');
      await click(/^Account /);
      await see('alex@example.test');
      await capture('account');
      await click('Sign out');
      await button('Cancel').click({ trial: true });
      await capture('signout');
      await click('Cancel');
      await click('Delete account');
      assert.ok(await button('Permanently delete account').isDisabled());
      await button('Keep account').click({ trial: true });
      await capture('delete');
      await field('Type DELETE to confirm').fill('DELETE');
      assert.ok(await button('Permanently delete account').isEnabled());
      await click('Keep account');
      await click('Back');
      for (const [title, name] of [['Preferences', 'preferences'], ['Connectors', 'connectors'], ['About DevOrbit', 'about']]) {
        await click(new RegExp('^' + title + ' '));
        await page.getByRole('heading', { name: title, exact: true }).first().waitFor();
        await capture(name);
        await click('Back');
      }
      await page.setViewportSize({ width: 320, height: 740 });
      await capture('narrow');
      await click('Profile privacy');
      await field('Biography').waitFor();
      await capture('narrow-edit');
      assert.deepEqual(errors, []);
      console.log(mode + ' profile, validation, privacy, preferences, motion, export and account safeguards passed.');
    } catch (error) {
      console.error(errors, (await page.locator('body').ariaSnapshot()).slice(-900));
      throw error;
    } finally { await page.close(); }
  }
} finally {
  await browser.close();
  server.close();
}
