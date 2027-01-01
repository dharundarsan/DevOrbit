// npm run build && node tests/voice.browser.js
// Optional: VOICE_MODELS directory and VOICE_WAV speech fixture for real on-device inference.
import { newWorkspace } from '../shared/model.js';
import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { preview } from 'vite';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
const { VOICE_MODELS, VOICE_WAV } = process.env;
const rules = JSON.parse(await readFile('vercel.json')).headers[0].headers;
const app = await preview({
  preview: { host: '127.0.0.1', port: 5271, headers: Object.fromEntries(rules.map((r) => [r.key, r.value])) },
});
const browser = await chromium.launch({
  args: [
    '--use-fake-ui-for-media-stream',
    '--use-fake-device-for-media-stream',
    ...(VOICE_WAV ? ['--use-file-for-fake-audio-capture=' + resolve(VOICE_WAV)] : []),
  ],
});
try {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  page.setDefaultTimeout(8000);
  const failures = [],
    downloads = [],
    writes = [];
  page.on('pageerror', (e) => failures.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error') console.error(m.text().slice(0, 250));
  });
  await page.route('**/api/v1/**', (route) => {
    if (route.request().method() === 'POST') writes.push(route.request().url());
    return route.fulfill({ json: route.request().url().endsWith('/session') ? { user: null } : {} });
  });
  await page.route('**/*.gz', (route) => {
    const file = new URL(route.request().url()).pathname.split('/').pop();
    downloads.push(file);
    if (!VOICE_MODELS) return route.abort();
    return route.fulfill({
      path: resolve(VOICE_MODELS, file),
      headers: { 'Access-Control-Allow-Origin': '*' },
    });
  });
  const go = (path) => page.goto(app.resolvedUrls.local[0] + 'app/' + path);
  const button = (name) => page.getByRole('button', { name, exact: true });
  const click = (name) => button(name).click();
  const field = (name) => page.getByRole('textbox', { name, exact: true });
  const see = (text) => page.getByText(text, { exact: true }).first().waitFor();
  const fits = async () =>
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), 0);
  try {
    await go('mentor');
    const composer = field('Question or selected context');
    await composer.fill('const n = 5;');
    await click('Ask using your voice');
    await see('Enable voice input');
    await fits();
    assert.equal(downloads.length, 0);
    if (VOICE_MODELS && VOICE_WAV) {
      await click('Download & enable');
      await click('Start speaking');
      await see('Listening');
      await click('Pause');
      await see('Paused');
      await click('Resume');
      await page.waitForFunction(
        () => document.querySelector('.voice-copy')?.innerText.toLowerCase().includes('search'),
        null,
        { timeout: 18000 },
      );
      await click('Stop');
      await see('Undo dictation');
      const value = await composer.inputValue();
      assert.match(value, /^const n = 5; .*search/i);
      console.log('Recognised', value);
      await click('Undo dictation');
      assert.equal(await composer.inputValue(), 'const n = 5;');
      await click('Ask using your voice');
      await click('Start speaking');
      await see('Listening');
      page.once('dialog', (d) => d.accept());
      await click('Cancel');
      assert.equal(await composer.inputValue(), 'const n = 5;');
      assert.equal(downloads.length, 2);
    } else await click('Cancel');
    await page.evaluate(() => localStorage.setItem('devgrowth-theme', 'light'));
    await go('vault');
    await click('Voice note');
    await see('Capture a voice note');
    await field('Transcript').fill('A binary search invariant');
    await click('Open in note editor');
    await button('Dictate application').waitFor();
    await fits();
    assert.equal(await field('Application').inputValue(), 'A binary search invariant');
    await click('Dictate trade-off');
    await see(VOICE_MODELS && VOICE_WAV ? 'Allow microphone access' : 'Enable voice input');
    if (VOICE_MODELS && VOICE_WAV) {
      await click('Start speaking');
      await page.waitForFunction(
        () => document.querySelector('.voice-copy')?.textContent.toLowerCase().includes('search'),
        null,
        { timeout: 18000 },
      );
      await click('Stop');
      await button('Undo dictation').waitFor();
      assert.match(await field('Trade-off or edge case').inputValue(), /search/i);
      assert.equal(await field('Application').inputValue(), 'A binary search invariant');
      assert.equal(downloads.length, 2);
    } else {
      await page
        .getByRole('dialog', { name: 'Enable voice input' })
        .getByRole('button', { name: 'Cancel' })
        .click();
    }
    await go('coding?section=mock');
    await click('Start spoken interview');
    await click('Start interview');
    await see('Design a reliable background job API');
    if (VOICE_MODELS && VOICE_WAV) {
      await page.setViewportSize({ width: 360, height: 800 });
      await click('Start speaking');
      await page.getByRole('dialog').getByRole('button', { name: 'Start speaking' }).click();
      await see('Listening');
      await page.waitForFunction(
        () => document.querySelector('.voice-copy')?.textContent.toLowerCase().includes('search'),
        null,
        { timeout: 18000 },
      );
      const stop = await button('Finish answer').boundingBox();
      assert.ok(stop.y + stop.height <= 735, 'Recording controls must clear bottom navigation');
      await page.screenshot({ path: 'tmp/voice-interview.png' });
      await click('Finish answer');
      await see('Review your answer');
      await click('Next question');
    }
    for (let i = VOICE_MODELS && VOICE_WAV ? 1 : 0; i < 5; i++) {
      await field('Answer transcript').fill('Test answer ' + i);
      await click('Review answer');
      await fits();
      await click(i === 4 ? 'View summary' : 'Next question');
    }
    await see('Session summary');
    await button('Dictate reflection').waitFor();
    await fits();
    assert.deepEqual(failures, []);
    assert.deepEqual(writes, []);
    await page.setViewportSize({ width: 1280, height: 850 });
    await page.route('**/api/v1/session', (route) =>
      route.fulfill({ json: { user: { id: 'voice-test', profile: { displayName: 'Test learner' } } } }),
    );
    await page.route('**/api/v1/config', (route) => route.fulfill({ json: { mentor: true } }));
    await page.route('**/api/v1/workspace', (route) => route.fulfill({ json: newWorkspace() }));
    const reviews = [];
    await page.route('**/api/v1/mentor', (route) => {
      reviews.push(route.request().postDataJSON());
      if (reviews.length === 1)
        return route.fulfill({ status: 503, json: { message: 'Provider unavailable.' } });
      const answer =
        reviews.length === 2
          ? JSON.stringify({
              title: 'Example title',
              body: 'Organised thought',
              why: 'Example trade-off',
              tag: 'DSA',
            })
          : 'Explain retry limits.';
      return route.fulfill({ json: { answer } });
    });
    await go('vault');
    await click('Voice note');
    await field('Transcript').fill('My original thought');
    assert.ok(await button('Organise with AI').isDisabled());
    await page.getByRole('checkbox', { name: /reviewed transcript/ }).check();
    await click('Organise with AI');
    await page.getByText(/Provider unavailable/).waitFor();
    assert.equal(await field('Transcript').inputValue(), 'My original thought');
    await click('Organise with AI');
    await page.getByRole('checkbox', { name: 'Include Application' }).uncheck();
    await click('Apply selected suggestions');
    assert.equal(await field('Note title').inputValue(), 'Example title');
    assert.equal(await field('Application').inputValue(), 'My original thought');
    await go('coding?section=mock');
    await click('Start spoken interview');
    await page.getByLabel('AI feedback').selectOption('After each answer');
    await click('Start interview');
    await field('Answer transcript').fill('Use an idempotency key.');
    await click('Review answer');
    assert.ok(await button('Request AI feedback').isDisabled());
    await page.getByRole('checkbox', { name: /reviewed answer/ }).check();
    await click('Request AI feedback');
    await see('Explain retry limits.');
    await field('Answer transcript').fill('Edited answer');
    assert.ok(await button('Request AI feedback').isDisabled());
    assert.equal(reviews.length, 3);
    assert.ok(
      reviews.every((r) => r.consent === true && Object.keys(r).sort().join(',') === 'consent,mode,prompt'),
    );
    await fits();
    assert.deepEqual(failures, []);
    console.log('Voice workflows passed');
  } catch (e) {
    console.log((await page.locator('body').innerText()).slice(-680), failures);
    await page.screenshot({ path: 'tmp/voice-failure.png' });
    throw e;
  }
} finally {
  await browser.close();
  await app.close();
}
