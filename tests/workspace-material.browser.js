import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { createServer } from 'vite';
import { mkdir } from 'node:fs/promises';
import { applyAction, newWorkspace } from '../shared/model.js';

const server = await createServer({ logLevel: 'error', cacheDir: 'node_modules/.vite-workspace-material', server: { host: '127.0.0.1', port: 0, hmr: false, ws: false } });
await server.listen();
const origin = server.resolvedUrls.local[0];
const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROME_PATH });
await mkdir('tmp/batch56', { recursive: true });
try {
  for (const width of [1440, 390]) {
    const page = await browser.newPage({ viewport: { width, height: 1000 } });
    page.setDefaultTimeout(10000);
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('console', message => { if (message.type() === 'error' && /MUI:|does not recognize|kebab-case|cannot be a descendant|cannot be a child/.test(message.text())) errors.push(message.text()); });
    await page.route('**/api/v1/**', route => route.fulfill({ json: new URL(route.request().url()).pathname.endsWith('/session') ? { user: null } : {} }));
    await page.goto(new URL('/app/projects?new=1', origin).href);
    await page.getByRole('textbox', { name: 'Project title', exact: true }).fill('MUI workspace project');
    await page.getByRole('textbox', { name: 'Summary & learning goal', exact: true }).fill('Preserve project milestones and state.');
    await page.getByPlaceholder('Add another milestone point...', { exact: true }).fill('Validate state');
    await page.getByRole('button', { name: 'Add point', exact: true }).click();
    await page.getByRole('button', { name: 'Create project', exact: true }).first().click();
    await page.getByRole('heading', { name: 'MUI workspace project', exact: true }).waitFor();
    await page.getByRole('checkbox', { name: /Validate state/ }).check();
    await page.reload();
    await page.getByRole('checkbox', { name: /Validate state/ }).waitFor();
    assert.equal(await page.getByRole('checkbox', { name: /Validate state/ }).isChecked(), true);
    await page.getByRole('textbox', { name: 'Build notes', exact: true }).fill('Notes remain editable through MUI.');
    await page.getByRole('button', { name: 'Save notes', exact: true }).click();
    await page.getByRole('status').filter({ hasText: 'Build notes saved.' }).waitFor();

    await page.goto(new URL('/app/vault', origin).href);
    await page.locator('.vault-design').waitFor().catch(async error => {
      await page.screenshot({ path: `tmp/batch56/workspace-failure-${width}.png` });
      console.error({ width, errors, body: (await page.locator('body').innerText()).slice(-3000) });
      throw error;
    });
    const chooser = page.waitForEvent('filechooser');
    await page.getByRole('button', { name: 'Import markdown', exact: true }).click();
    await (await chooser).setFiles({ name: 'Imported markdown.md', mimeType: 'text/markdown', buffer: Buffer.from('# Imported takeaway\nKeep this source text.') });
    const imported = page.getByRole('dialog', { name: 'New note', exact: true });
    assert.equal(await imported.getByRole('textbox', { name: 'Note title', exact: true }).inputValue(), 'Imported markdown');
    assert.equal(await imported.getByRole('textbox', { name: 'Application', exact: true }).inputValue(), '# Imported takeaway\nKeep this source text.');
    await page.keyboard.press('Tab');
    assert.equal(await imported.evaluate(element => element.contains(document.activeElement)), true);
    await page.keyboard.press('Escape');
    await imported.waitFor({ state: 'hidden' });
    const localNew = page.getByRole('button', { name: '+ New note', exact: true });
    if (await localNew.isVisible()) await localNew.click(); else await page.getByRole('button', { name: '+ New', exact: true }).click();
    const note = page.getByRole('dialog', { name: 'New note', exact: true });
    await note.getByRole('button', { name: 'Create note', exact: true }).click();
    assert.equal(await note.getByRole('textbox', { name: 'Note title', exact: true }).evaluate(element => element.checkValidity()), false);
    await note.getByRole('textbox', { name: 'Note title', exact: true }).fill('MUI vault note');
    await note.getByRole('textbox', { name: 'Application', exact: true }).fill('Keep the note and flashcard relationship.');
    await note.getByRole('button', { name: 'Create note', exact: true }).click();
    await note.waitFor({ state: 'hidden' });
    await page.reload();
    await page.getByRole('heading', { name: 'MUI vault note', exact: true, level: 2 }).waitFor();
    await page.getByRole('button', { name: width === 390 ? 'Edit' : 'Edit note', exact: true }).click();
    const edit = page.getByRole('dialog', { name: 'Edit note', exact: true });
    await edit.getByRole('textbox', { name: 'Trade-off or edge case', exact: true }).fill('Prefer measured checks.');
    await edit.getByRole('button', { name: 'Save changes', exact: true }).click();
    await edit.waitFor({ state: 'hidden' });
    await page.getByText('Prefer measured checks.', { exact: true }).waitFor();
    await page.getByRole('button', { name: width === 390 ? '+ Flashcard' : 'Make flashcard', exact: true }).click();
    const flashcard = page.getByRole('dialog', { name: 'Make flashcard', exact: true });
    assert.equal(await flashcard.getByRole('textbox', { name: 'Question (Front)', exact: true }).inputValue(), 'MUI vault note');
    assert.equal(await flashcard.getByRole('textbox', { name: 'Answer (Back)', exact: true }).inputValue(), 'Keep the note and flashcard relationship.');
    await flashcard.getByRole('button', { name: 'Save to Smart Revision', exact: true }).click();
    await flashcard.waitFor({ state: 'hidden' });
    const [download] = await Promise.all([
      page.waitForEvent('download'),
      page.getByRole('button', { name: 'Export notes', exact: true }).click(),
    ]);
    assert.equal(download.suggestedFilename(), 'devorbit-notes.json');
    const stream = await download.createReadStream();
    const chunks = [];
    for await (const chunk of stream) chunks.push(chunk);
    const exported = JSON.parse(Buffer.concat(chunks).toString());
    assert.equal(exported[0].title, 'MUI vault note');
    const stored = await page.evaluate(() => JSON.parse(localStorage.getItem('devgrowth-guest-v1')));
    assert.equal(stored.projects[0].milestones[0].completed, true);
    assert.equal(stored.notes[0].body, 'Keep the note and flashcard relationship.');
    assert.equal(stored.notes[0].why, 'Prefer measured checks.');
    assert.equal(stored.cards[0].noteId, stored.notes[0].id);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), 0);
    assert.deepEqual(errors, []);
    await page.screenshot({ path: `tmp/batch56/vault-${width}.png`, animations: 'disabled' });
    await page.goto(new URL('/app/intelligence', origin).href);
    await page.getByRole('textbox', { name: 'Your request', exact: true }).fill('Find my notes about retries');
    await page.getByRole('button', { name: 'Find my next step', exact: true }).click();
    await page.getByRole('heading', { name: 'Knowledge Vault', exact: true }).waitFor();
    await page.getByRole('button', { name: 'Decision Lab', exact: true }).click();
    const threshold = page.getByRole('slider', { name: 'Model confidence threshold', exact: true });
    await threshold.focus();
    await page.keyboard.press('ArrowRight');
    assert.equal(await threshold.getAttribute('aria-valuenow'), '81');
    await page.getByRole('checkbox', { name: /Simulate provider outage/ }).check();
    await page.getByRole('button', { name: 'Find my next step', exact: true }).click();
    await page.getByRole('heading', { name: 'Knowledge Vault', exact: true }).waitFor();
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), 0);
    assert.deepEqual(errors, []);
    await page.close();
  }
  const page = await browser.newPage({ viewport: { width: 390, height: 900 } });
  page.setDefaultTimeout(10000);
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', message => { if (message.type() === 'error' && /MUI:|does not recognize|kebab-case|cannot be a descendant|cannot be a child/.test(message.text())) errors.push(message.text()); });
  let workspace = newWorkspace('UTC');
  const submitted = [];
  await page.route('**/api/v1/**', route => {
    const path = new URL(route.request().url()).pathname;
    if (path.endsWith('/config')) return route.fulfill({ json: { mentor: true } });
    if (path.endsWith('/session')) return route.fulfill({ json: { user: { id: 'mui-mentor' } } });
    if (path.endsWith('/workspace')) return route.fulfill({ json: workspace });
    if (path.endsWith('/workspace/actions')) { const result = applyAction(workspace, route.request().postDataJSON()); workspace = result.state; return route.fulfill({ json: result }); }
    if (path.endsWith('/mentor')) { submitted.push(route.request().postDataJSON()); return route.fulfill({ json: { answer: '# Assumptions\n\n* **Target:** Keep the invariant.\n\n---\n\n### Hint 1\n\nTry a map for `O(n)` time.\n\n```js\nconst seen = new Map();\n```\n\n<div data-unsafe>Hidden HTML</div>\n\n![Hidden image](https://example.com/image.png)' } }); }
    return route.fulfill({ json: {} });
  });
  await page.goto(new URL('/app/mentor', origin).href);
  const consent = page.getByRole('checkbox', { name: 'Allow sending this question to Cloudflare Workers AI', exact: true });
  await consent.waitFor();
  await page.getByLabel('Question or selected context', { exact: true }).fill('Help me explain the invariant.');
  assert.equal(await page.getByRole('button', { name: 'Ask mentor', exact: true }).isDisabled(), true);
  await consent.check();
  await page.getByRole('button', { name: 'Ask mentor', exact: true }).click();
  const answer = page.locator('.am-markdown');
  await answer.getByRole('heading', { name: 'Assumptions', level: 3 }).waitFor().catch(async error => {
    await page.screenshot({ path: 'tmp/batch56/mentor-failure.png' });
    console.error({ errors, submitted, text: (await page.locator('body').innerText()).slice(-5000) });
    throw error;
  });
  await answer.getByRole('heading', { name: 'Hint 1', level: 3 }).waitFor();
  assert.equal(await answer.locator('li strong').textContent(), 'Target:');
  assert.equal(await answer.locator('p code').textContent(), 'O(n)');
  assert.equal(await answer.locator('pre code').textContent(), 'const seen = new Map();\n');
  assert.equal(await answer.locator('pre.MuiTypography-root').count(), 1);
  assert.equal(await answer.locator('hr.MuiDivider-root').count(), 1);
  assert.equal(await answer.locator('img, [data-unsafe]').count(), 0);
  assert.equal(submitted.length, 1);
  assert.equal(submitted[0].consent, true);
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), 0);
  assert.deepEqual(errors, []);
  await page.screenshot({ path: 'tmp/batch56/mentor.png', animations: 'disabled' });
  await page.close();
  console.log('MUI workspace: project milestones/notes, Vault validation/edit/import/export/card linking, Intelligence controls and consent-gated Mentor markdown passed.');
} finally {
  await browser.close();
  await server.close();
}
