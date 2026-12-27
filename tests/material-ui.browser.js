import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { createServer } from 'vite';

const server = await createServer({
  logLevel: 'error',
  server: { host: '127.0.0.1', port: 0, hmr: false, ws: false },
});
await server.listen();
const origin = server.resolvedUrls.local[0];
const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROME_PATH });
const story = {
  id: '1'.repeat(28), title: 'Fixture engineering article', url: 'https://example.com/story',
  source: 'DEV Community', author: 'Fixture author', topics: ['testing'],
  timestamp: '2026-12-01T00:00:00Z', description: 'Fixture excerpt.',
};
const sections = [
  'today', 'plans', 'coding', 'revision', 'roadmaps', 'library', 'projects', 'vault', 'mentor',
  'feed', 'reels', 'github', 'friends', 'battles', 'leaderboard', 'analytics', 'profile', 'intelligence', 'settings',
];

async function fixture(width) {
  const page = await browser.newPage({ viewport: { width, height: 900 } });
  page.setDefaultTimeout(8000);
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', message => {
    if (message.type() === 'error' && /MUI:|cannot be (a child|a descendant)|does not recognize/.test(message.text())) {
      errors.push(message.text());
    }
  });
  await page.route('**/api/v1/**', route => {
    const endpoint = new URL(route.request().url()).pathname.replace('/api/v1', '');
    if (endpoint === '/session') return route.fulfill({ json: { user: null } });
    if (endpoint === '/config') return route.fulfill({ json: { auth: true } });
    if (endpoint === '/articles') return route.fulfill({ json: { items: [story], sources: [], cursor: null } });
    if (endpoint === '/articles/' + story.id + '/preview') {
      return route.fulfill({ json: { html: '<p>Use a test fixture to cover the reader.</p>' } });
    }
    if (endpoint === '/article-ai/access') return route.fulfill({ json: { pro: false } });
    return route.fulfill({ json: { items: [], plans: [], cursor: null } });
  });
  return { page, errors };
}

try {
  for (const width of [1440, 390]) {
    const { page, errors } = await fixture(width);
    for (const section of sections) {
      await page.goto(new URL('/app/' + section, origin).href);
      await page.locator('#main-content .MuiTypography-root:visible').first().waitFor();
      assert.equal(new URL(page.url()).pathname, '/app/' + section);
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), 0, section + ' at ' + width);
      assert.deepEqual(errors, [], 'Runtime errors on ' + section + ' at ' + width);
    }

    await page.goto(new URL('/app/today', origin).href);
    if (width === 390) {
      const trigger = page.getByRole('button', { name: 'More', exact: true });
      await trigger.click();
      const directory = page.getByRole('dialog', { name: 'More', exact: true });
      await directory.waitFor();
      await page.keyboard.press('Escape');
      await directory.waitFor({ state: 'hidden' });
      assert.equal(await trigger.evaluate(node => node === document.activeElement), true);
    } else {
      const trigger = page.getByRole('button', { name: 'Search workspace', exact: true });
      await trigger.click();
      const search = page.getByRole('dialog', { name: 'Search workspace', exact: true });
      await search.waitFor();
      await search.getByRole('textbox', { name: 'Search workspace', exact: true }).fill('GitHub');
      await search.getByRole('link', { name: 'GitHub Explore', exact: true }).waitFor();
      await page.keyboard.press('Escape');
      await search.waitFor({ state: 'hidden' });
      assert.equal(await trigger.evaluate(node => node === document.activeElement), true);

      await page.goto(new URL('/app/settings', origin).href);
      const connectors = page.getByRole('tab', { name: 'Connectors', exact: true });
      await connectors.focus();
      await page.keyboard.press('ArrowLeft');
      await page.getByRole('tab', { name: 'Preferences', selected: true }).waitFor();
    }

    await page.goto(new URL('/app/reels', origin).href);
    const reader = page.getByRole('article', { name: 'Reel reader' });
    await reader.getByRole('heading', { name: story.title }).waitFor();
    await reader.getByRole('button', { name: /Practice/ }).click();
    const practice = page.getByRole('dialog', { name: 'Practice this · 2 min' });
    await practice.waitFor();
    await practice.getByRole('textbox').first().fill('Preserve this draft across dismissal.');
    await page.keyboard.press('Escape');
    await practice.waitFor({ state: 'hidden' });
    await reader.getByRole('button', { name: /Practice/ }).click();
    assert.equal(await practice.getByRole('textbox').first().inputValue(), 'Preserve this draft across dismissal.');
    await practice.getByRole('button', { name: 'Close practice' }).click();
    await practice.waitFor({ state: 'hidden' });

    await page.goto(new URL('/login', origin).href);
    const password = page.getByLabel('Password', { exact: true });
    await password.fill('test-password');
    assert.equal(await password.getAttribute('type'), 'password');
    await page.getByRole('button', { name: 'Show password' }).click();
    assert.equal(await password.getAttribute('type'), 'text');
    assert.equal(await password.inputValue(), 'test-password');
    assert.deepEqual(errors, []);
    await page.close();
  }
  console.log('MUI guest routes, responsive navigation, dialog focus, settings keyboard tabs, and password controls passed.');
} finally {
  await browser.close();
  await server.close();
}

