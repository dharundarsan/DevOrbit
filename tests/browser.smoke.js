import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import { chromium } from 'playwright';
import { applyAction, newWorkspace } from '../shared/model.js';
const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROME_PATH, headless: true, args: ['--disable-gpu'] });
const base = process.env.DEVGROWTH_TEST_ORIGIN || 'http://127.0.0.1:5173';
const page = await browser.newPage({ viewport: { width: 1440, height: 1080 }, timezoneId: 'Asia/Kolkata' });
await page.clock.setFixedTime(new Date('2026-12-02T12:00:00Z'));
page.setDefaultTimeout(7000);
const errors = [];
page.on('pageerror', error => errors.push(error.message));
async function visible(locator) { await locator.waitFor({ state: 'visible' }); }

const stories = ['Fixture story one', 'Fixture story two'].map((title, index) => ({
  id: String(index + 1).repeat(28), title, url: 'https://example.com/article-' + index,
  source: 'DEV Community', sources: ['DEV Community'], author: 'Example author', topics: ['testing'],
  timestamp: '2026-12-01T00:00:00Z', timestampKind: 'published', description: 'Short teaser.',
}));
const excerpt = 'A longer excerpt with enough detail to read in the app.';
async function mockStories(view) {
  await view.route('**/api/v1/articles?*', route => route.fulfill({ json: { items: stories, sources: [], cursor: null } }));
  await view.route('**/api/v1/articles/*/preview', route => route.fulfill({ json: { html: `<p>${excerpt}</p><p>Example details and context.</p>` } }));
}

async function checkFeed() {
  console.log("Smoke: checkFeed");
  const view = await browser.newPage({ viewport: { width: 1440, height: 1080 } });
  try {
    await mockStories(view);
    await view.clock.install();
    await view.goto(base + '/app/feed');
    const cards = view.locator('.article-card');
    const first = cards.nth(0);
    const second = cards.nth(1);
    const firstTitle = first.getByRole('link', { name: stories[0].title, exact: true });
    await visible(firstTitle);
    const initialSecondTop = (await second.boundingBox()).y;
    await firstTitle.hover();
    assert.equal(await view.getByText(excerpt, { exact: true }).count(), 0);
    assert.equal((await second.boundingBox()).y, initialSecondTop);

    await firstTitle.click();
    await visible(view.getByRole('article', { name: 'Article reader' }).getByText(excerpt));
    assert.equal(await cards.count(), 0);
    await view.getByRole('button', { name: 'Save to Vault', exact: true }).click();
    await visible(view.getByRole('button', { name: 'Remove bookmark', pressed: true }));
    await view.clock.fastForward(15000);
    await view.getByRole('button', { name: 'Back to Tech Feed', exact: true }).click();
    await visible(cards.nth(1));
    await cards.nth(1).getByRole('link', { name: stories[1].title, exact: true }).click();
    await visible(view.getByRole('article', { name: 'Article reader' }).getByText(excerpt));
    await view.clock.fastForward(28500);
    await visible(view.getByRole('button', { name: 'Mark as read', exact: true }));
    await view.clock.fastForward(1700);
    await visible(view.getByRole('button', { name: 'Read', exact: true, pressed: true }));

    // The current Reels route is the full-article reading queue.
    await view.goto(base + '/app/reels');
    await visible(view.getByRole('heading', { name: stories[0].title, exact: true }));
    await view.getByRole('button', { name: 'Mark read & Next →', exact: true }).click();
    await visible(view.getByRole('heading', { name: stories[1].title, exact: true }));
    await view.reload();
    await visible(view.getByRole('heading', { name: stories[0].title, exact: true }));
    assert.equal(await view.evaluate(id => JSON.parse(localStorage.getItem('devgrowth-guest-v1')).articles[id].read, stories[0].id), true);
  } finally { await view.close(); }
}

async function checkReadingQueuePersistence() {
  console.log('Smoke: signed-in reading queue');
  const view = await browser.newPage({ viewport: { width: 1440, height: 1080 } });
  const owner = randomUUID();
  let workspace = newWorkspace();
  const actions = [];
  try {
    await mockStories(view);
    await view.route('**/api/v1/session', route => route.fulfill({ json: { user: { id: owner } } }));
    await view.route('**/api/v1/workspace', route => route.fulfill({ json: workspace }));
    await view.route('**/api/v1/workspace/actions', route => {
      const action = route.request().postDataJSON(); actions.push(action);
      const result = applyAction(workspace, action); workspace = result.state;
      return route.fulfill({ json: result });
    });
    await view.goto(base + '/app/reels');
    await visible(view.getByRole('heading', { name: stories[0].title, exact: true }));
    await view.getByRole('button', { name: 'Save to Vault', exact: true }).click();
    await visible(view.getByRole('button', { name: 'Saved to Vault', exact: true }));
    await view.getByRole('button', { name: 'Mark read & Next →', exact: true }).click();
    await visible(view.getByRole('heading', { name: stories[1].title, exact: true }));
    assert.equal(workspace.articles[stories[0].id].saved, true);
    assert.equal(workspace.articles[stories[0].id].read, true);
    assert.deepEqual(actions.filter(action => action.type === 'article').map(action => action.value), ['saved', 'read']);
    await view.reload();
    await visible(view.getByRole('button', { name: 'Saved to Vault', exact: true }));
    await view.getByRole('button', { name: 'Saved to Vault', exact: true }).click();
    await visible(view.getByRole('button', { name: 'Save to Vault', exact: true }));
    assert.equal(workspace.articles[stories[0].id].saved, false);
  } finally { await view.close(); }
}

async function checkMentor() {
  console.log("Smoke: checkMentor");
  const view = await browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  try {
    await view.route('**/api/v1/config', route => route.fulfill({ json: { mentor: true } }));
    await view.route('**/api/v1/session', route => route.fulfill({ json: { user: { id: 'mentor-learner' } } }));
    let mentorWorkspace = newWorkspace();
    await view.route('**/api/v1/workspace', route => route.fulfill({ json: mentorWorkspace }));
    await view.route('**/api/v1/workspace/actions', route => { const result = applyAction(mentorWorkspace, route.request().postDataJSON()); mentorWorkspace = result.state; return route.fulfill({ json: result }); });
    const submitted = [];
    await view.route('**/api/v1/mentor', route => {
      submitted.push(route.request().postDataJSON());
      return route.fulfill({ json: { answer: [
        '# Assumptions', '', '* **Target:** Find the missing value.', '', '***', '',
        '### Hint 1', '', 'Try a map for `O(n)` time.', '',
        '```js', 'const seen = new Map(); // ' + 'step '.repeat(30), '```', '',
        '<div data-mentor-example>Example HTML</div>', '', '![Example image](https://example.com/mentor.png)',
      ].join('\n') } });
    });
    await view.goto(base + '/app/mentor');
    const consent = view.getByRole('checkbox', { name: 'Allow sending this question to Cloudflare Workers AI' });
    await visible(consent);
    assert.equal(await consent.isChecked(), false);
    await view.getByLabel('Question or selected context').fill('Give me a hint for Two Sum.');
    const ask = view.getByRole('button', { name: 'Ask mentor' });
    assert.equal(await ask.isDisabled(), true);
    assert.equal(submitted.length, 0);
    await consent.check();
    await ask.click();

    const answer = view.locator('.am-markdown');
    await visible(answer.getByRole('heading', { name: 'Assumptions', level: 3 }));
    await visible(answer.getByRole('heading', { name: 'Hint 1', level: 3 }));
    assert.equal(await answer.locator('li strong').textContent(), 'Target:');
    assert.equal(await answer.locator('p code').textContent(), 'O(n)');
    assert.match(await answer.locator('pre code').textContent(), /^const seen = new Map/);
    assert.equal(await answer.locator('hr').count(), 1);
    assert.equal(await answer.locator('img, [data-mentor-example]').count(), 0);
    assert.equal(await view.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
    assert.equal(submitted.length, 1);
    assert.equal(submitted[0].consent, true);
  } finally { await view.close(); }
}

async function checkGuestTransfer() {
  console.log("Smoke: checkGuestTransfer");
  const view = await browser.newPage({ timezoneId: 'America/New_York' });
  try {
    const guest = applyAction(newWorkspace('America/New_York'), { type: 'note', item: { title: 'Guest learning note', body: 'Keep my progress.' } }).state;
    const user = { id: randomUUID(), email: 'learner@example.com', profile: null };
    let workspace;
    let signedIn = false;
    let copied = 0;
    await view.addInitScript(state => {
      if (!localStorage.getItem('devgrowth-guest-v1')) localStorage.setItem('devgrowth-guest-v1', JSON.stringify(state));
    }, guest);
    await view.route('**/api/v1/config', route => route.fulfill({ json: { auth: true } }));
    await view.route('**/api/v1/session', route => route.fulfill({ json: { user: signedIn ? user : null } }));
    await view.route('**/api/v1/auth/login', route => {
      signedIn = true;
      return route.fulfill({ json: { ok: true } });
    });
    await view.route('**/api/v1/workspace', route => {
      assert.equal(route.request().method(), 'PUT');
      const { timezone } = route.request().postDataJSON();
      assert.equal(timezone, 'America/New_York');
      workspace ??= newWorkspace(timezone);
      return route.fulfill({ json: workspace });
    });
    await view.route('**/api/v1/workspace/actions', route => {
      const action = route.request().postDataJSON();
      assert.equal(action.type, 'guest-import');
      assert.equal(action.owner, user.id);
      const result = applyAction(workspace, action, { account: true });
      workspace = result.state;
      copied++;
      return route.fulfill({ json: result });
    });

    await view.goto(base + '/login');
    await visible(view.getByText('Your guest progress stays in this browser.', { exact: false }));
    await view.getByLabel('Email address').fill(user.email);
    await view.getByLabel('Password', { exact: true }).fill('fake-password');
    await view.getByRole('button', { name: 'Sign in', exact: true }).click();
    await view.getByRole('link', { name: 'Review guest progress' }).click();
    await visible(view.getByRole('heading', { name: 'Review guest progress' }));
    await visible(view.getByText('1 note', { exact: true }));
    assert.equal(copied, 0);
    await view.getByRole('button', { name: 'Copy to my account' }).click();
    await visible(view.getByText('Guest progress copied to your account.'));
    assert.equal(copied, 1);
    assert.equal(workspace.notes[0].title, 'Guest learning note');
    await view.reload();
    await visible(view.getByRole('heading', { name: 'Export learning data' }));
    assert.equal(await view.getByRole('heading', { name: 'Review guest progress' }).count(), 0);
    assert.deepEqual(await view.evaluate(() => JSON.parse(localStorage.getItem('devgrowth-guest-v1')).notes), guest.notes);
  } finally { await view.close(); }
}

async function checkPracticeSync() {
  console.log("Smoke: checkPracticeSync");
  const view = await browser.newPage();
  const user = { id: randomUUID() };
  const handle = 'practice-learner';
  let workspace = applyAction(newWorkspace(), { type: 'connector', provider: 'leetcode', value: handle }, { account: true }).state;
  const actions = [];
  try {
    await view.route('**/api/v1/session', route => route.fulfill({ json: { user } }));
    await view.route('**/api/v1/workspace', route => route.fulfill({ json: workspace }));
    await view.route('**/api/v1/practice/leetcode/history/3sum?page=0', route => route.fulfill({ json: { items: [], hasMore: false } }));
    await view.route('**/api/v1/practice/leetcode/history/3sum/solution', route => route.fulfill({ json: { solution: null } }));
    await view.route('**/api/v1/workspace/actions', route => {
      const action = route.request().postDataJSON();
      actions.push(action);
      const result = applyAction(workspace, action, {
        account: true, leetcodeProgress: { handle, questions: [], submissions: [
          { id: '123', slug: '3sum', title: '3Sum', at: '2026-12-02T00:00:00.000Z' },
        ] },
      });
      workspace = result.state;
      return route.fulfill({ json: result });
    });
    await view.goto(base + '/app/coding?view=leetcode');
    assert.equal(await view.getByRole('link', { name: 'Sign in to LeetCode', exact: true }).getAttribute('href'), 'https://leetcode.com/accounts/login/');
    await view.getByRole('button', { name: 'Sync practice', exact: true }).click();
    await visible(view.getByText('LeetCode public profile saved.', { exact: false }));
    assert.deepEqual(actions, [{ type: 'leetcode-sync' }]);
    await visible(view.getByRole('row', { name: /3Sum.*Solved/ }));

    await view.getByRole('link', { name: '3Sum', exact: true }).click();
    const submissions = view.getByRole('link', { name: 'View LeetCode submissions', exact: true });
    assert.equal(await submissions.getAttribute('href'), 'https://leetcode.com/problems/3sum/submissions/');
    await visible(view.getByText('Accepted submission', { exact: true }));
    assert.equal(workspace.practice['3sum'].status, 'Solved');
    await view.getByRole('button', { name: 'Back to tracker', exact: true }).click();
    await view.getByRole('button', { name: 'NeetCode', exact: true }).click();
    await view.getByRole('searchbox', { name: 'Find a problem' }).fill('3Sum');
    await visible(view.getByRole('row', { name: /3Sum.*Solved/ }));
  } finally { await view.close(); }
}

try {
  await checkGuestTransfer();
  await checkPracticeSync();
  console.log('Smoke: main workspace');
  await page.goto(base);
  await visible(page.getByRole('heading', { name: 'Your daily workspace' }));
  const root = page.locator('html');
  assert.equal(await root.getAttribute('data-theme'), 'dark');
  const lightToggle = page.getByRole('button', { name: 'Switch to light mode' });
  await lightToggle.press('Enter');
  await visible(page.getByRole('button', { name: 'Switch to dark mode' }));
  assert.equal(await root.getAttribute('data-theme'), 'light');
  assert.equal(await page.locator('body').evaluate(body => getComputedStyle(body).backgroundColor), 'rgb(247, 246, 251)');
  await page.reload();
  await visible(page.getByRole('heading', { name: 'Your daily workspace' }));
  assert.equal(await root.getAttribute('data-theme'), 'light');
  await page.getByRole('link', { name: 'Settings', exact: true }).click();
  await page.getByRole('tab', { name: 'Connectors', exact: true }).click();
  await visible(page.getByRole('heading', { name: 'LeetCode', exact: true }));
  assert.equal(await page.getByRole('link', { name: 'View profile' }).getAttribute('href'), 'https://leetcode.com/');
  assert.equal(await page.getByRole('link', { name: 'Open GitHub' }).getAttribute('href'), 'https://github.com/');
  const leetcode = page.locator('.st-connector').filter({ has: page.getByRole('heading', { name: 'LeetCode', exact: true }) });
  await leetcode.getByLabel('Profile URL').fill('qa-learner');
  await leetcode.getByRole('button', { name: 'Connect profile' }).click();
  await visible(leetcode.getByText('Connected', { exact: true }));
  await page.reload();
  await visible(leetcode.getByRole('link', { name: 'View profile' }));
  assert.equal(await leetcode.getByLabel('Profile URL').inputValue(), 'https://leetcode.com/u/qa-learner/');
  await page.getByRole('link', { name: 'Plans', exact: true }).click();
  const discover = page.getByRole('button', { name: 'Discover tracks', exact: true });
  const openPlan = title => page.locator('.plan-card').filter({ has: page.getByRole('heading', { name: title, exact: true }) }).getByRole('link', { name: 'Preview' }).click();
  assert.equal(await page.getByRole('button', { name: 'My plans', exact: true }).getAttribute('aria-pressed'), 'true');
  await discover.click();
  await openPlan('30-Day Developer Edge');
  await visible(page.getByRole('heading', { name: '30-Day Developer Edge', exact: true }));
  const dayOne = page.getByRole('button', { name: /^Day 1,/ });
  const dayTwo = page.getByRole('button', { name: /^Day 2,/ });
  await dayTwo.hover();
  await visible(page.getByRole('status', { name: 'Day overview' }).getByText('Day 2'));
  await dayOne.focus();
  await visible(page.getByRole('status', { name: 'Day overview' }).getByText('Day 1'));
  await page.getByLabel('Plan options').click();
  await visible(page.getByRole('button', { name: 'Export schedule' }));
  await page.keyboard.press('Escape');
  assert.equal(await page.getByRole('button', { name: 'Export schedule' }).isVisible(), false);
  await page.getByRole('button', { name: 'Start this plan' }).click();
  await page.getByRole('button', { name: 'Schedule', exact: true }).click();
  await visible(page.getByRole('heading', { name: 'Plan workspace' }));
  const flexibleURL = page.url();
  assert.equal(await dayOne.getAttribute('aria-current'), 'date');
  await dayTwo.click();
  await visible(page.getByText('Progress opens on', { exact: false }));
  assert.equal(await page.getByRole('checkbox', { name: /^Complete / }).count(), 0);
  await dayOne.click();
  await page.getByRole('link', { name: 'Log practice for Solve Two Sum' }).click();
  await visible(page.getByRole('heading', { name: 'Two Sum', exact: true }));
  await page.getByRole('combobox', { name: 'Status' }).selectOption('Solved');
  await page.getByLabel('Minutes spent').fill('25');
  assert.equal(await page.getByRole('combobox', { name: 'Status' }).inputValue(), 'Solved');
  await page.getByRole('button', { name: 'Log attempt' }).click();
  await visible(page.getByText('Solved · LeetCode'));
  await page.getByLabel('Language').fill('JavaScript');
  await page.getByLabel('Your code').fill('function sum(a, b) { return a + b; }');
  await page.getByRole('button', { name: 'Save solution version' }).click();
  await visible(page.getByText('function sum(a, b) { return a + b; }'));
  await visible(page.locator('.solution-editor .solution-keyword').first());
  await page.getByRole('button', { name: 'Edit', exact: true }).click();
  await page.getByLabel('Your code').fill('function sum(a, b) { return a + b + 1; }');
  await page.getByRole('button', { name: 'Save solution version' }).click();
  await visible(page.getByText('function sum(a, b) { return a + b + 1; }'));
  await page.goto(flexibleURL);
  await page.getByRole('button', { name: 'Schedule', exact: true }).click();
  await visible(page.getByRole('checkbox', { name: 'Reopen Solve Two Sum' }));
  for (let n = 0; n < 3; n++) await page.getByRole('checkbox', { name: /^Complete / }).first().click();
  await visible(page.getByText('Day complete', { exact: true }));
  assert.match(await dayOne.getAttribute('class'), /day-complete/);
  await visible(page.getByText('Day 1 of 30'));
  await page.getByRole('link', { name: 'All plans' }).click();
  await discover.click();
  await openPlan('21-Day DSA Pattern Sprint');
  await visible(page.getByText('Shared tasks in your plans'));
  await visible(page.getByRole('link', { name: '30-Day Developer Edge', exact: true }));
  await page.getByRole('button', { name: 'Start this plan' }).click();
  await page.getByRole('button', { name: 'Schedule', exact: true }).click();
  await visible(page.getByRole('heading', { name: 'Plan workspace' }));
  await page.getByRole('link', { name: 'All plans' }).click();
  await visible(page.getByRole('heading', { name: '21-Day DSA Pattern Sprint' }));
  await visible(page.getByRole('heading', { name: '30-Day Developer Edge', exact: true }));
  await discover.click();
  await openPlan('7-Day Tech Radar');
  await page.getByRole('button', { name: 'Start this plan' }).click();
  await page.getByRole('button', { name: 'Schedule', exact: true }).click();
  await visible(dayOne);
  await visible(page.getByRole('heading', { name: 'Plan workspace' }));
  const dripURL = page.url();
  await visible(page.getByRole('checkbox', { name: /^Complete / }).first());
  await page.getByRole('link', { name: 'Today', exact: true }).click();
  await visible(page.getByText(/Day 1 of 30/));
  await visible(page.getByRole('link', { name: /21-Day DSA Pattern Sprint/ }));
  await page.clock.setFixedTime(new Date('2026-12-02T18:30:00Z'));
  await page.reload();
  await visible(page.getByText(/Day 2 of 30/));
  await page.goto(flexibleURL);
  assert.equal(await dayTwo.getAttribute('aria-current'), 'date');
  await dayOne.click();
  await visible(page.getByRole('checkbox', { name: 'Reopen Solve Two Sum' }));
  await page.goto(dripURL);
  await dayOne.click();
  await visible(page.getByText('Earlier days in Drip plans are read-only.'));
  assert.equal(await page.getByRole('checkbox', { name: /^Complete / }).count(), 0);
  await page.getByRole('link', { name: 'All plans' }).click();
  await page.getByRole('button', { name: 'Drafts & import', exact: true }).click();
  const [templateDownload] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Download import template' }).click()]);
  assert.equal(templateDownload.suggestedFilename(), 'devorbit-plan-template.json');
  await page.getByLabel('Choose JSON file').setInputFiles({ name: templateDownload.suggestedFilename(), mimeType: 'application/json', buffer: await readFile(await templateDownload.path()) });
  await page.getByRole('button', { name: 'Preview import' }).click();
  await visible(page.getByRole('heading', { name: 'Review imported plan' }));
  assert.equal(await page.getByLabel(/Plan type/).inputValue(), 'flexible');
  await page.getByLabel(/Plan type/).selectOption('drip');
  await page.getByRole('button', { name: 'Save draft' }).click();
  await visible(page.getByRole('heading', { name: 'JavaScript practice' }));
  await visible(page.getByText('Drip', { exact: true }));
  await page.getByRole('link', { name: 'Daily Revision' }).click();
  await visible(page.getByRole('heading', { name: 'Review queue' }));
  const question = page.getByRole('region', { name: /.+/ }).filter({ hasText: 'Quick check' });
  await question.getByRole('button').first().click();
  await visible(question.getByText(/^(Correct|Not quite)/));
  await question.getByRole('button', { name: 'Add to tomorrow’s review' }).click();
  await visible(question.getByRole('link', { name: /Saved to flashcards/ }));
  await page.reload();
  await visible(question.getByRole('link', { name: /Saved to flashcards/ }));
  await page.getByRole('button', { name: 'Add to queue', exact: true }).click();
  await page.getByRole('button', { name: 'Start revision', exact: true }).click();
  await visible(page.getByRole('heading', { name: 'Two Sum', exact: true }));
  await page.getByRole('button', { name: 'Reveal explanation' }).click();
  await visible(page.getByText(/Store earlier values and their indices/));
  await page.getByRole('button', { name: 'Good', exact: true }).click();
  await visible(page.getByRole('heading', { name: 'Review saved' }));
  await page.getByRole('button', { name: 'Back to revision' }).click();
  await page.getByRole('button', { name: 'Problems', exact: true }).click();
  await page.getByRole('button', { name: 'Reviewed', exact: true }).click();
  await visible(page.getByRole('heading', { name: 'Recall by topic' }));
  await page.getByRole('button', { name: 'New flashcard' }).click();
  await page.getByLabel('Question').fill('What is idempotence?');
  await page.getByLabel('Answer').fill('A repeated request has the same result.');
  await page.getByRole('button', { name: 'Save card' }).click();
  await page.getByRole('button', { name: 'Reveal answer' }).click();
  await visible(page.getByText('A repeated request has the same result.'));
  await page.getByRole('button', { name: 'Good', exact: true }).click();
  await visible(page.getByText('You’re caught up'));
  await page.goto(base + '/login');
  await visible(page.getByText('Account sign-in is unavailable', { exact: false }));
  assert.equal(await root.getAttribute('data-theme'), 'light');
  await page.getByRole('button', { name: 'Switch to dark mode' }).click();
  assert.equal(await page.locator('body').evaluate(body => getComputedStyle(body).backgroundColor), 'rgb(16, 16, 22)');
  await page.reload();
  await visible(page.getByRole('button', { name: 'Switch to light mode' }));
  assert.equal(errors.length, 0, errors.join('\n'));
  await checkFeed();
  await checkReadingQueuePersistence();
  await checkMentor();

  const mobile = await browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 1 });
  mobile.on('pageerror', error => errors.push(error.message));
  await mobile.goto(base + '/app/settings');
  await mobile.getByRole('tab', { name: 'Connectors', exact: true }).click();
  await visible(mobile.getByRole('heading', { name: 'LeetCode', exact: true }));
  const mobileAccount = mobile.getByRole('button', { name: 'Account menu' });
  const mobileAppearance = mobile.getByRole('menu', { name: 'Account menu', exact: true });
  await mobileAccount.tap();
  await mobileAppearance.getByRole('menuitem', { name: 'Switch to light mode' }).tap();
  await visible(mobileAppearance.getByRole('menuitem', { name: 'Switch to dark mode' }));
  await mobile.keyboard.press('Escape');
  assert.equal(await mobile.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
  const more = mobile.getByRole('button', { name: 'More', exact: true });
  const directory = mobile.getByRole('dialog', { name: 'More' });
  await more.tap();
  await visible(directory.getByRole('link', { name: 'Settings', exact: true }));
  await mobile.keyboard.press('Escape');
  await directory.waitFor({ state: 'hidden' });
  await more.tap();
  await directory.getByRole('link', { name: 'Daily Revision' }).tap();
  await visible(mobile.getByRole('heading', { name: 'Daily revision' }));
  await directory.waitFor({ state: 'hidden' });
  await mobile.goto(base + '/app/plans?plan=balanced30');
  await visible(mobile.getByRole('heading', { name: 'Preview schedule' }));
  const calendar = mobile.locator('.schedule-calendar');
  assert.equal(await calendar.getByRole('button', { name: /Browse schedule/ }).getAttribute('aria-expanded'), 'false');
  await calendar.getByRole('button', { name: /Browse schedule/ }).tap();
  const secondDay = calendar.getByRole('button', { name: /^Day 2,/ });
  await secondDay.tap();
  await visible(calendar.getByRole('button', { name: /^Day 2,/, pressed: true }));
  await mobile.getByLabel('Plan options').click();
  await visible(mobile.getByRole('button', { name: 'Export schedule' }));
  await mobile.keyboard.press('Escape');
  await mobile.getByRole('button', { name: 'Export schedule' }).waitFor({ state: 'hidden' });
  assert.equal(await mobile.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
  const mobileNav = mobile.getByRole('navigation', { name: 'Mobile workspace' });
  await mobileNav.getByRole('link', { name: 'Practice' }).tap();
  await mobile.getByRole('link', { name: 'Problem tracker', exact: true }).tap();
  const practiceFilters = mobile.locator('.practice-filter-options');
  const summary = practiceFilters.getByRole('button', { name: /Filters/ });
  await visible(summary);
  assert.equal(await summary.getAttribute('aria-expanded'), 'false');
  await summary.tap();
  await mobile.getByLabel('Difficulty').selectOption('Easy');
  await mobile.getByLabel('Find a problem').fill('Two Sum');
  await mobile.getByRole('link', { name: /^Two Sum/ }).tap();
  await visible(mobile.getByRole('heading', { name: 'Two Sum', exact: true }));
  await mockStories(mobile);
  await mobile.goto(base + '/app/reels');
  await visible(mobile.getByRole('heading', { name: stories[0].title, exact: true }));
  await mobile.getByRole('button', { name: 'Change text size', exact: true }).tap();
  await mobile.getByRole('button', { name: /Practice \(2 min\)/ }).tap();
  const practice = mobile.getByRole('dialog', { name: 'Practice this · 2 min', exact: true });
  await practice.getByLabel('How would you apply this idea in a project?', { exact: true }).fill('Use stable keys for the reading queue.');
  await practice.getByLabel('What trade-off or edge case would you test?', { exact: true }).fill('Test a queue with only one story.');
  await practice.getByRole('button', { name: 'Save to Vault', exact: true }).tap();
  await practice.waitFor({ state: 'hidden' });
  await mobile.getByRole('button', { name: 'Mark read & Next →', exact: true }).tap();
  await visible(mobile.getByRole('heading', { name: stories[1].title, exact: true }));
  await mobile.getByRole('button', { name: 'Save to Vault', exact: true }).tap();
  await visible(mobile.getByRole('button', { name: 'Saved to Vault', exact: true }));
  await mobile.reload();
  await visible(mobile.getByRole('heading', { name: stories[0].title, exact: true }));
  const mobileState = await mobile.evaluate(() => JSON.parse(localStorage.getItem('devgrowth-guest-v1')));
  assert.equal(mobileState.articles[stories[0].id].read, true);
  assert.equal(mobileState.articles[stories[1].id].saved, true);
  assert(mobileState.notes.some(note => note.body.includes('Use stable keys')));
  assert.equal(await mobile.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
  assert.equal(errors.length, 0, errors.join('\n'));
  console.log('Browser check passed: guest transfer, themes, workspace flows, feed previews, timed reading, reading queue persistence and mobile layouts.');
} catch (error) { console.error(await page.locator('main').innerText().catch(() => 'No main view')); console.error(errors); throw error; }
finally { await browser.close(); }
