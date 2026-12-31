import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { createServer } from 'vite';
import { applyAction, newWorkspace } from '../shared/model.js';

const server = await createServer({ server: { host: '127.0.0.1', port: 5187 } });
const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROME_PATH });
try {
  await server.listen();
  for (const width of [390, 1366]) {
    const page = await browser.newPage({ viewport: { width, height: 900 } });
    page.setDefaultTimeout(7000);
    const key = 'fixture-personal-key-123456';
    const user = { id: 'learner' };
    let state = newWorkspace();
    const requests = [], actions = [];
    await page.route('**/api/v1/**', route => {
      const path = new URL(route.request().url()).pathname.split('/v1')[1];
      const respond = json => route.fulfill({ json });
      if (path === '/config') return respond({ mentor: width > 800 });
      if (path === '/session') return respond({ user });
      if (path === '/workspace') return respond(state);
      if (path === '/workspace/actions') {
        const action = route.request().postDataJSON();
        actions.push(action);
        const result = applyAction(state, action);
        state = result.state;
        return respond(result);
      }
      if (path === '/mentor') {
        requests.push(route.request().postDataJSON());
        return respond({ answer: 'A personal reply.' });
      }
      return route.abort();
    });
    await page.goto(server.resolvedUrls.local[0] + 'app/mentor');
    const button = name => page.getByRole('button', { name, exact: true });
    async function connect() {
      await button('Use my key').click();
      await page.getByLabel('Gemini API key', { exact: true }).fill(key);
      await button('Use Gemini').click();
      await button('Remove key').waitFor();
    }
    await connect();
    const consent = page.getByRole('checkbox', { name: /Google Gemini/ });
    assert.equal(await consent.isChecked(), false);
    await page.getByLabel('Question or selected context').fill('Explain a queue.');
    await consent.check();
    await button('Ask mentor').click();
    await page.getByText('A personal reply.', { exact: true }).waitFor();
    await button('Remove key').click();
    assert.deepEqual(requests.map(r => r.gemini), [{ owner: user.id, key }]);
    assert.ok(actions.some(a => a.type === 'mentor-turn'));
    assert.equal(JSON.stringify(actions).includes(key), false);
    assert.equal(await page.evaluate(() => JSON.stringify([localStorage, sessionStorage]).includes('fixture-personal-key')), false);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
    assert.equal(await page.getByRole('checkbox', { name: /Cloudflare Workers AI/ }).isChecked(), false);
    await connect();
    await page.reload();
    await button('Use my key').waitFor();
    await page.close();
    console.log('Gemini mentor passed at', width);
  }
} finally {
  await browser.close();
  await server.close();
}
