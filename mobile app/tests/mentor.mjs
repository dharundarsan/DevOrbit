import assert from 'node:assert/strict';
import express from 'express';
import { chromium } from 'playwright';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../.expo/mentor/', import.meta.url));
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
    const errors = [], prompts = [];
    page.on('pageerror', error => errors.push(error.message));
    page.setDefaultTimeout(5500);
    await page.addInitScript(() => {
      Object.defineProperty(navigator, 'clipboard', { value: { writeText: async value => { window.copied = value; } } });
    });
    await page.addInitScript(theme => localStorage.setItem('devorbit-mobile.appearance.v1', theme), mode);
    await page.context().route('**/*', route => new URL(route.request().url()).origin === origin ? route.continue() : route.abort());
    let response = 'ok';
    await page.route(origin + '/mentor', async route => {
      prompts.push(JSON.parse(route.request().postData()));
      if (response === 'fail') return route.fulfill({ status: 503 });
      if (response === 'wait') await new Promise(resolve => setTimeout(resolve, 900));
      return route.fulfill({ json: { answer: '## Contiguous ranges\n\nUse **Sliding Window** for a contiguous range.\n\n```python\nwhile invalid():\n    remove(left)\n```' } });
    });
    const button = name => page.getByRole('button', { name, exact: true }).first();
    const click = name => button(name).click();
    const see = text => page.getByText(text, { exact: true }).first().waitFor();
    const input = page.getByLabel('Question or selected context');
    const consent = page.getByLabel('Allow sending this question to Cloudflare Workers AI');
    const capture = async name => {
      const sheetAction = { included: 'Exclude workspace context', excluded: 'Include workspace context', retry: 'Send again',
        empty: 'Refresh credits', free: 'Refresh credits', pro: 'Refresh credits' }[name];
      if (sheetAction) await button(sheetAction).click({ trial: true });
      await page.evaluate(() => document.fonts.ready);
      await page.evaluate(() => Promise.all(document.getAnimations().filter(a => Number.isFinite(a.effect.getTiming().iterations)).map(a => a.finished.catch(() => {}))));
      assert.equal(await page.evaluate(() => document.body.scrollWidth <= innerWidth), true);
      await page.screenshot({ path: root + name + '-' + mode + '.png' });
    };
    try {
      await page.goto(origin);
      await click('Continue as guest');
      await page.getByRole('tab', { name: 'Learn', exact: true }).click();
      await page.getByRole('button', { name: /^AI Mentor/ }).first().click();
      await click('Explain a pattern');
      await consent.click();
      assert.ok(await button('Ask').isDisabled());
      await button('Sign in').waitFor();

      await page.goto(origin + '/preview');
      await button('Explain a pattern').waitFor();
      await capture('home');
      for (const title of ['Progressive Hint', 'Code Review', 'System Design', 'Article Explanation', 'Revision Assistant', 'Technical Tutor']) {
        await click(title);
        assert.equal(await button(title).getAttribute('aria-pressed'), 'true');
      }
      await click('Context: Included');
      await see('Sharing Intermediate');
      await capture('included');
      await click('Exclude workspace context');
      await click('Context: Excluded');
      await button('Include workspace context').waitFor();
      await capture('excluded');
      await click('Include workspace context');
      await click('Explain a pattern');
      assert.match(await input.inputValue(), /Sliding Window/);
      assert.ok(await button('Ask').isDisabled());
      await consent.click();
      response = 'wait';
      await click('Ask');
      await button('Stop').waitFor();
      await capture('generating');
      await click('Stop');
      assert.match(await input.inputValue(), /Sliding Window/);
      await click('Context: Included');
      await click('Exclude workspace context');
      response = 'fail';
      await click('Ask');
      await see('Mentor response failed');
      assert.doesNotMatch(prompts.at(-1).prompt, /Intermediate/);
      await capture('failed');
      await click('Retry request');
      await click('Edit prompt');
      await input.fill('Which pattern fits a contiguous range?');
      await click('Ask');
      await click('Retry request');
      await button('Send again').waitFor();
      await capture('retry');
      response = 'ok';
      await click('Send again');
      await button('Save to Vault').waitFor();
      assert.equal(prompts.at(-1).prompt, 'Which pattern fits a contiguous range?');
      assert.ok(prompts.every(p => p.consent && p.mode === 'Technical tutor'));
      await capture('chat');
      await click('Mode');
      await click('Technical Tutor');
      await click('Copy code');
      await see('Copied');
      assert.equal(await page.evaluate(() => window.copied), 'while invalid():\n    remove(left)');
      await click('Save to Vault');
      await see('Saved to Vault');
      await click('Show a worked example');
      await page.evaluate(() => { window.failSave = true; });
      await click('Send');
      await button('Retry saving').waitFor();
      assert.match(prompts.at(-1).prompt, /Which pattern fits/);
      const sent = prompts.length;
      await page.evaluate(() => { window.failSave = false; });
      await click('Retry saving');
      await button('Retry saving').waitFor({ state: 'hidden' });
      assert.equal(prompts.length, sent);
      assert.equal(await page.evaluate(() => window.workspace.mentorSessions[0].turns.length), 2);
      await click('New chat');
      await click('Open Which pattern fits a contiguous range?');
      await see('Saved to Vault');
      await click('History');
      await click('Delete');
      await click('Delete mentor session?');
      await button('Explain a pattern').waitFor();
      assert.deepEqual(await page.evaluate(() => [window.workspace.mentorSessions.length, window.workspace.notes.length]), [0, 1]);

      for (const access of ['free', 'empty', 'pro']) {
        await page.goto(origin + '/preview?access=' + access);
        await page.setViewportSize({ width: 320, height: 740 });
        if (access === 'free') await capture('narrow');
        await click('Plan & AI Credits');
        await see(access === 'free' ? 'Feature requires DevOrbit Pro' : access === 'empty' ? 'Monthly AI credits exhausted' : '76 / 180');
        await capture(access);
        await click(access === 'free' ? 'View Plan & AI Credits' : 'Manage Plan & AI Credits');
        assert.equal(await page.evaluate(() => window.destination), 'Settings');
        await click('Progressive hint');
        await consent.click();
        await click('Ask');
        await button('Save to Vault').waitFor();
        assert.equal(prompts.at(-1).mode, 'DSA hints');
        assert.match(prompts.at(-1).prompt, /experience: Intermediate/);
      }
      assert.deepEqual(errors, []);
      console.log(mode + ' guest access, chat, consent, context, stop, retry, Vault, history and credits passed.');
    } catch (error) {
      console.error(errors, (await page.locator('body').innerText()).slice(-660));
      throw error;
    } finally { await page.close(); }
  }
} finally {
  await browser.close();
  server.close();
}
