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
  const tablet = await fixture(768);
  await tablet.page.goto(new URL('/app/plans', origin).href);
  // The workspace mounts behind the launch surface before it can receive keyboard focus.
  await tablet.page.getByTestId('startup-splash').waitFor({ state: 'hidden' });
  await tablet.page.getByRole('heading', { name: 'Learning plans', exact: true }).waitFor();
  await tablet.page.getByRole('button', { name: 'Create plan', exact: true }).waitFor();
  assert.equal(await tablet.page.getByRole('link', { name: 'Create plan', exact: true }).count(), 0);
  const shell = tablet.page;
  const resize = width => shell.setViewportSize({ width, height: 900 });
  const expand = shell.getByRole('button', { name: 'Expand sidebar' });
  const collapse = shell.getByRole('button', { name: 'Collapse sidebar' });
  await resize(820);
  await expand.waitFor();
  const rail = shell.getByRole('complementary', { name: 'Primary navigation' });
  const compact = await rail.boundingBox();
  await expand.focus();
  await shell.keyboard.press('Enter');
  await collapse.waitFor();
  assert.ok((await rail.boundingBox()).width > compact.width);
  await collapse.click();
  await resize(1280);
  await collapse.waitFor();
  await resize(820);
  await expand.waitFor();
  await resize(390);
  await shell.getByRole('navigation', { name: 'Mobile workspace' }).waitFor();
  assert.equal(await rail.count(), 0);
  await resize(320);
  await shell.goto(new URL('/app/roadmaps', origin).href);
  const graph = shell.getByLabel('DSA pattern dependency tree');
  await graph.getByRole('button', { name: 'Linked List', exact: true }).waitFor();
  assert.ok(await graph.evaluate(n => n.scrollWidth <= n.clientWidth), 'Graph requires horizontal scrolling');
  await graph.getByRole('button', { name: 'Stack', exact: true }).click();
  await shell.getByRole('button', { name: 'MUI list', exact: true }).click();
  await shell.getByRole('list', { name: 'DSA patterns list' }).waitFor();
  await shell.getByRole('button', { name: 'Graph', exact: true }).click();
  await graph.getByRole('button', { name: 'Stack', exact: true, pressed: true }).waitFor();
  await shell.goto(new URL('/app/projects', origin).href);
  const statuses = shell.getByRole('group', { name: 'Project status' }).getByRole('button');
  await statuses.first().waitFor();
  assert.ok(await statuses.evaluateAll(nodes => nodes.every(n => n.scrollWidth <= n.clientWidth &&
    n.getBoundingClientRect().right <= innerWidth)), 'Project status filters must fit on small phones');
  await shell.goto(new URL('/app/plans?availability=1', origin).href);
  const save = shell.getByRole('button', { name: 'Save availability' });
  await save.scrollIntoViewIfNeeded();
  await save.click({ trial: true });
  assert.ok(await save.evaluate(n => !['fixed', 'sticky'].includes(getComputedStyle(n).position)));
  assert.deepEqual(tablet.errors, []);
  await tablet.page.close();

  const startup = await fixture(1440);
  await startup.page.route('**/api/v1/session', route => route.fulfill({ status: 503, json: { message: 'Fixture session unavailable' } }));
  await startup.page.goto(origin);
  await startup.page.getByRole('alert').getByText('Fixture session unavailable', { exact: true }).waitFor();
  await startup.page.unroute('**/api/v1/session');
  await startup.page.getByRole('button', { name: 'Retry', exact: true }).click();
  await startup.page.getByRole('button', { name: 'Account menu', exact: true }).waitFor();
  assert.deepEqual(startup.errors, []);
  await startup.page.close();
  for (const width of [1440, 390]) {
    const { page, errors } = await fixture(width);
    for (const [route, filter, expected] of [
      ['plans', /Discover/, 4], ['coding', /Problem.*Log/, 3],
      ['github', null, 1], ['settings?tab=Preferences', null, 1]
    ]) {
      await page.goto(new URL('/app/' + route, origin).href);
      if (filter) await page.getByRole('button', { name: filter }).first().click();
      const selects = page.locator('main select:visible');
      await selects.first().waitFor();
      const fields = await selects.evaluateAll(nodes => nodes.filter(n => !n.value).map(n => {
        const label = n.closest('.MuiFormControl-root').querySelector('label');
        return label.getBoundingClientRect().bottom <= n.getBoundingClientRect().top + parseFloat(getComputedStyle(n).paddingTop) + 1;
      }));
      assert.ok(fields.length >= expected && fields.every(Boolean), route + ' overlapping select labels at ' + width);
    }
    for (const section of sections) {
      await page.goto(new URL('/app/' + section, origin).href);
      const main = page.locator('#main-content');
      await main.getByLabel('Loading page').waitFor({ state: 'hidden' });
      await main.locator('.MuiTypography-root:visible').first().waitFor();
      const controls = main.locator('button, input, select, textarea');
      const rawControls = await controls.evaluateAll(nodes => nodes
        .filter(node => !node.closest('.MuiButtonBase-root, .MuiInputBase-root, .MuiSlider-root, .MuiSelect-root, .solution-editor'))
        .map(node => node.outerHTML.slice(0, 130)));
      assert.deepEqual(rawControls, [], section + ' contains an unconverted control');
      assert.equal(new URL(page.url()).pathname, '/app/' + section);
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), 0, section + ' at ' + width);
      assert.deepEqual(errors, [], 'Runtime errors on ' + section + ' at ' + width);
    }

    await page.goto(new URL('/app/today', origin).href);
    await page.getByRole('heading', { name: 'Your daily workspace' }).waitFor();
    const clipped = await page.locator('main .MuiIcon-root:visible').evaluateAll(nodes =>
      nodes.filter(n => parseFloat(getComputedStyle(n).lineHeight) > n.clientHeight + 1).map(n => n.textContent));
    assert.deepEqual(clipped, [], 'Today icon line boxes exceed their bounds');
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

      const bell = page.getByRole('button', { name: /^Notifications/ });
      await bell.click();
      const inbox = page.getByRole('dialog', { name: 'Notifications', exact: true });
      await inbox.waitFor();
      await page.keyboard.press('Escape');
      await inbox.waitFor({ state: 'hidden' });
      assert.equal(await bell.evaluate(node => node === document.activeElement), true);

      const account = page.getByRole('button', { name: 'Account menu', exact: true });
      await account.click();
      const menu = page.getByRole('menu', { name: 'Account menu', exact: true });
      await menu.getByRole('menuitem', { name: 'Sign in', exact: true }).waitFor();
      await page.keyboard.press('Escape');
      await menu.waitFor({ state: 'hidden' });
      assert.equal(await account.evaluate(node => node === document.activeElement), true);

      await page.goto(new URL('/app/settings', origin).href);
      await page.getByTestId('startup-splash').waitFor({ state: 'hidden' });
      const connectors = page.getByRole('tab', { name: 'Connectors', exact: true });
      await connectors.focus();
      await page.keyboard.press('ArrowLeft');
      await page.getByRole('tab', { name: 'Preferences', selected: true }).waitFor();
    }

    await page.goto(new URL('/app/today', origin).href);
    const accountTrigger = page.getByRole('button', { name: 'Account menu', exact: true });
    await accountTrigger.click();
    const accountMenu = page.getByRole('menu', { name: 'Account menu', exact: true });
    await accountMenu.getByRole('menuitem', { name: 'Settings', exact: true }).waitFor();
    await page.keyboard.press('End');
    assert.equal(await accountMenu.getByRole('menuitem', { name: 'Sign in', exact: true }).evaluate(node => node === document.activeElement), true);
    await page.keyboard.press('ArrowUp');
    const lightMode = accountMenu.getByRole('menuitem', { name: 'Switch to light mode', exact: true });
    assert.equal(await lightMode.evaluate(node => node === document.activeElement), true);
    await page.evaluate(() => {
      window.themeReveals = [];
      document.addEventListener('animationstart', event => {
        if (event.animationName === 'theme-reveal') window.themeReveals.push(event.pseudoElement);
      });
    });
    await page.keyboard.press('Enter');
    await accountMenu.getByRole('menuitem', { name: 'Switch to dark mode', exact: true }).waitFor();
    if (await page.evaluate(() => Boolean(document.startViewTransition))) {
      await page.waitForFunction(() => window.themeReveals.includes('::view-transition-new(root)'));
      await page.waitForFunction(() => !document.documentElement.hasAttribute('data-theme-reveal'));
    }
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.keyboard.press('Enter');
    await lightMode.waitFor();
    assert.equal(await page.locator('html').getAttribute('data-theme'), 'dark');
    assert.equal(await page.locator('html[data-theme-reveal]').count(), 0);
    await page.keyboard.press('Enter');
    await accountMenu.getByRole('menuitem', { name: 'Switch to dark mode', exact: true }).waitFor();
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    assert.equal(await page.evaluate(() => localStorage.getItem('devgrowth-theme')), 'light');
    await page.keyboard.press('Escape');
    await accountMenu.waitFor({ state: 'hidden' });
    assert.equal(await accountTrigger.evaluate(node => node === document.activeElement), true);
    await page.reload();
    await accountTrigger.waitFor();
    assert.equal(await page.locator('html').getAttribute('data-theme'), 'light');
    if (width === 1440) {
      await page.getByRole('button', { name: 'Collapse sidebar', exact: true }).click();
      await page.getByRole('button', { name: 'Expand sidebar', exact: true }).waitFor();
      const navigation = page.getByRole('navigation', { name: 'Workspace pages', exact: true });
      await navigation.getByRole('link', { name: 'Plans', exact: true }).click();
      await page.waitForURL(url => url.pathname === '/app/plans');
      await page.getByRole('button', { name: 'Expand sidebar', exact: true }).click();
      await page.getByRole('button', { name: 'Collapse sidebar', exact: true }).waitFor();
    }
    await page.keyboard.press('Control+k');
    const workspaceSearch = page.getByRole('dialog', { name: 'Search workspace', exact: true });
    await workspaceSearch.getByRole('textbox', { name: 'Search workspace', exact: true }).fill('no page matches this');
    await workspaceSearch.getByText('No pages match your search.', { exact: true }).waitFor();
    await workspaceSearch.getByRole('textbox', { name: 'Search workspace', exact: true }).fill('Plans');
    await workspaceSearch.getByRole('link', { name: 'Plans', exact: true }).click();
    await page.waitForURL(url => url.pathname === '/app/plans');
    await workspaceSearch.waitFor({ state: 'hidden' });

    await page.goto(new URL('/app/plans?new=1', origin).href);
    await page.getByRole('textbox', { name: 'Title', exact: true }).fill('Keep this unsaved draft');
    const backToPlans = page.getByRole('button', { name: 'Back to plans', exact: true });
    await backToPlans.click();
    const confirmation = page.getByRole('dialog', { name: 'Leave without saving your changes?', exact: true });
    const cancel = confirmation.getByRole('button', { name: 'Cancel', exact: true });
    await cancel.waitFor();
    assert.equal(await cancel.evaluate(node => node === document.activeElement), true);
    await page.keyboard.press('Escape');
    await confirmation.waitFor({ state: 'hidden' });
    assert.equal(await page.getByRole('textbox', { name: 'Title', exact: true }).inputValue(), 'Keep this unsaved draft');
    assert.equal(await backToPlans.evaluate(node => node === document.activeElement), true);
    await backToPlans.click();
    await confirmation.getByRole('button', { name: 'Confirm', exact: true }).click();
    await confirmation.waitFor({ state: 'hidden' });
    await page.waitForURL(url => url.pathname === '/app/plans' && !url.searchParams.has('new'));

    await page.goto(new URL('/app/roadmaps', origin).href);
    const views = page.getByRole('tablist', { name: 'Roadmap views' });
    const dsa = views.getByRole('tab', { name: 'DSA patterns', exact: true });
    await dsa.waitFor();
    const graph = page.getByRole('button', { name: 'Graph', exact: true });
    await page.getByRole('button', { name: 'MUI list', exact: true }).click();
    const patternList = page.getByRole('list', { name: 'DSA patterns list' });
    await patternList.getByRole('button', { name: /^Arrays & Hashing/ }).click();
    await page.getByRole('heading', { name: 'Arrays & Hashing', exact: true }).waitFor();
    await graph.click();
    await patternList.waitFor({ state: 'hidden' });
    assert.equal(await graph.getAttribute('aria-pressed'), 'true');
    await dsa.focus();
    await page.keyboard.press('ArrowRight');
    await views.getByRole('tab', { name: 'Engineering paths', selected: true }).waitFor();
    await page.getByRole('button', { name: width === 390 ? 'Syllabus' : 'View syllabus', exact: true }).first().waitFor();

    await page.goto(new URL('/app/library', origin).href);
    const resource = page.getByTestId('library-resource-curated-0');
    await resource.getByRole('button', { name: 'Notes (0)', exact: true }).click();
    await page.getByTestId('library-resource-context').waitFor();
    const note = page.getByLabel(width === 1440 ? 'Quote or key takeaway' : 'Note text', { exact: true });
    await note.fill('Verify the template input remains editable.');
    assert.equal(await note.inputValue(), 'Verify the template input remains editable.');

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
  console.log('MUI routes, responsive bounds, startup retry, shell menus/search, theme persistence, confirmation focus, keyboard tabs, library notes, practice drafts and password controls passed.');
} finally {
  await browser.close();
  await server.close();
}

