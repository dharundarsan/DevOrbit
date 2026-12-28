import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { chromium } from 'playwright';
import { applyAction, newWorkspace } from '../shared/model.js';

const now = new Date('2026-12-15T12:00:00Z');
const start = new Date('2026-12-05T12:00:00Z');
let { state, id } = applyAction(newWorkspace(), { type: 'adopt', id: 'dsa21' }, { now: start });
for (let task = 0; task < 3; task++) state = applyAction(state, { type: 'plan-task', id, day: 0, task, completed: true }, { now: start }).state;
// Exercise an already-enrolled copy with the old resource, plus five added days.
const entry = state.enrollments[0];
entry.plan.days[1].tasks[0].title = 'Review Hash map counting in the roadmap';
entry.plan.days[1].tasks[0].url = 'https://neetcode.io/roadmap';
for (let day = 21; day < 26; day++) entry.plan.days.push({ topic: `Added practice ${day - 20}`, tasks: [{ id: `added-${day}`, kind: 'Review', title: 'Revisit a pattern', minutes: 10, page: 'revision' }] });

const base = process.env.DEVGROWTH_TEST_ORIGIN || 'http://127.0.0.1:5173';
const browser = await chromium.launch({ headless: true });
const page = await browser.newPage({ viewport: { width: 1440, height: 1100 }, timezoneId: 'UTC' });
page.setDefaultTimeout(10000);
const errors = [];
page.on('pageerror', error => errors.push(error.message));
await mkdir('output/interview-prep', { recursive: true });
const visible = locator => locator.waitFor({ state: 'visible' });
try {
  await page.clock.setFixedTime(now);
  await page.route('**/api/v1/session', route => route.fulfill({ json: { user: null } }));
  await page.addInitScript(fixture => {
    if (!localStorage.getItem('interview-prep-fixture')) {
      localStorage.setItem('devgrowth-guest-v1', JSON.stringify(fixture));
      localStorage.setItem('interview-prep-fixture', '1');
    }
  }, state);
  await page.goto(base + '/app/today');
  await visible(page.locator('.home-tasks').getByRole('heading', { name: 'Hash map counting', exact: true }));
  await visible(page.locator('.catch-up-note').filter({ hasText: 'Your calendar is on Day 11' }));
  assert.equal(await page.locator('.home-tasks .task-links a').filter({ hasText: 'Study hash map counting' }).getAttribute('href'), 'https://www.hello-algo.com/en/chapter_hashing/hash_map/');
  await page.getByLabel('Target role', { exact: true }).selectOption('Backend engineer');
  await page.getByLabel('Interview date', { exact: true }).fill('2026-12-30');
  await page.getByLabel('Available minutes per day').fill('45');
  await page.getByRole('button', { name: 'Save interview goal' }).click();
  await visible(page.getByRole('heading', { name: 'Catch up on Day 2: Hash map counting' }));
  await page.reload();
  await visible(page.getByText(/15 days to prepare · 45 min\/day/));
  await page.screenshot({ path: 'output/interview-prep/today-desktop.png', fullPage: true });
  await page.getByRole('link', { name: 'Continue plan session', exact: true }).click();
  await visible(page.locator('.session-day-heading').getByRole('heading', { name: 'Hash map counting' }));
  await visible(page.getByText(/Originally 21 days.*26 days \(5 added days\)/));
  await visible(page.getByText('Session duration · 45 min'));
  await page.getByRole('button', { name: 'Start plan session', exact: true }).click();
  await page.getByRole('checkbox', { name: 'Complete Study hash map counting', exact: true }).check();
  await page.getByRole('button', { name: 'Pause session', exact: true }).click();
  await page.reload();
  assert.equal(await page.getByRole('checkbox', { name: 'Complete Study hash map counting', exact: true }).isChecked(), true);
  await visible(page.getByRole('heading', { name: 'Your paused plan session' }));
  await page.screenshot({ path: 'output/interview-prep/session-desktop.png', fullPage: true });
  await page.getByRole('button', { name: 'End & save session', exact: true }).click();

  await page.goto(base + '/app/today');
  await page.locator('.home-tasks').getByRole('link', { name: 'Explanation', exact: true }).click();
  await visible(page.getByRole('heading', { name: 'Post-solve reflection' }));
  assert.equal(await page.getByLabel('Problem title', { exact: true }).inputValue(), 'Valid Anagram');
  await page.getByLabel('Pattern / invariant', { exact: true }).fill('Maintain equal character frequencies.');
  await page.getByLabel('Time complexity', { exact: true }).fill('O(n)');
  await page.getByLabel('Space complexity', { exact: true }).fill('O(k)');
  await page.getByLabel('Key edge case / gotcha').fill('Unequal string lengths.');
  await page.getByRole('button', { name: 'Save reflection', exact: true }).click();
  await page.locator('.reflection-panel').waitFor({ state: 'hidden' });
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('devgrowth-guest-v1')));
  assert.equal(saved.practice['valid-anagram'].reflection.time, 'O(n)');
  assert(saved.revision.items.some(item => item.id === 'valid-anagram' && item.status === 'queued'));
  assert(saved.enrollments[0].done['1:2'], 'Saving the linked explanation completes the original plan review task');
  assert.deepEqual(Object.fromEntries(Object.entries(saved.enrollments[0].done).filter(([key]) => key.startsWith('0:'))), state.enrollments[0].done);
  await page.goto(base + '/app/today');
  await page.getByLabel('Your learning path', { exact: true }).getByRole('tab', { name: /Day 2\b/ }).click();
  await page.locator('.home-tasks').getByRole('link', { name: 'Revision', exact: true }).click();
  await visible(page.getByRole('heading', { name: 'Valid Anagram', exact: true }));

  for (const path of ['backend', 'systems']) {
    await page.goto(base + '/app/roadmaps?path=' + path);
    await visible(page.getByRole('tabpanel', { name: 'Engineering paths', exact: true }).getByRole('heading', { name: path === 'backend' ? 'Backend engineering' : 'System design', exact: true }));
  }
  await page.goto(base + '/app/today');
  await page.getByRole('button', { name: 'Edit interview goal' }).click();
  await page.getByLabel('Target role', { exact: true }).selectOption('Frontend engineer');
  await page.getByRole('button', { name: 'Save interview goal' }).click();
  await page.getByRole('link', { name: /Mock interview Practise/ }).click();
  await visible(page.getByRole('heading', { name: 'Build a searchable activity feed' }));
  await page.getByLabel('Your mock reflection').fill('Cancel stale requests, keep keyboard focus visible and use cursor pagination. Revisit cache invalidation.');
  await page.getByRole('button', { name: 'Save mock reflection' }).click();
  await visible(page.getByRole('heading', { name: 'Reflection saved to Knowledge Vault' }));

  await page.goto(base + '/app/coding?section=drills');
  const question = page.locator('.drill-question');
  await question.getByRole('button', { name: 'Sliding Window', exact: true }).click();
  await visible(question.getByText('Incorrect answer. Try another choice, or reveal the explanation.', { exact: true }));
  await question.getByRole('button', { name: 'Monotonic Decreasing Stack', exact: true }).click();
  await visible(question.getByText('Correct pattern. Now check the complexity.', { exact: true }));
  await question.getByRole('button', { name: 'O(n²) / O(1)', exact: true }).click();
  await visible(question.getByText(/Incorrect complexity/));
  await question.getByRole('button', { name: 'O(n) / O(n)', exact: true }).click();
  await visible(question.getByText('Correct complexity.', { exact: true }));
  await question.getByRole('button', { name: 'Reveal breakdown' }).click();
  await visible(question.getByText('Correct approach', { exact: true }));
  await question.getByRole('button', { name: 'Try again' }).click();
  assert.equal(await question.getByRole('button', { name: 'Reveal breakdown' }).isDisabled(), true);
  for (const [mode, wrong, right] of [
    ['Complexity', 'O(n log n) time · O(1) space', 'O(n) time · O(n) space'],
    ['Bug Spot', 'put A, get A', 'put A, put B, get A, put C'],
    ['System Trade-offs', 'LFU with no aging', 'LRU'],
  ]) {
    await page.getByRole('button', { name: mode, exact: true }).click();
    await question.getByRole('button', { name: wrong, exact: true }).click();
    await visible(question.getByText('Incorrect answer. Try another choice, or reveal the explanation.', { exact: true }));
    await question.getByRole('button', { name: right, exact: true }).click();
    await visible(question.getByText('Correct answer.', { exact: true }));
  }
  await page.screenshot({ path: 'output/interview-prep/drills-desktop.png', fullPage: true });
  for (const route of ['/app/today', '/app/coding?section=drills', '/app/coding?section=mock', `/app/plans?run=${id}&view=Today`]) {
    await page.goto(base + route);
    await page.locator('h1').waitFor();
    for (const width of [320, 390, 768]) {
      await page.setViewportSize({ width, height: 844 });
      assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${route} overflows at ${width}`);
    }
    if (route === '/app/today') {
      await page.setViewportSize({ width: 390, height: 844 });
      await page.screenshot({ path: 'output/interview-prep/today-mobile.png', fullPage: true });
      await page.getByRole('button', { name: 'Edit interview goal' }).click();
      await page.setViewportSize({ width: 320, height: 844 });
      assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    }
    await page.setViewportSize({ width: 1440, height: 1100 });
  }
  assert.deepEqual(errors, []);
  console.log('Interview prep: catch-up, legacy resource, 26-day copy, persisted goal and budget, explanation → revision, role paths, mock, all drill modes and responsive layouts passed.');
} catch (error) {
  console.error(await page.locator('.MuiStepper-root').first().ariaSnapshot().catch(() => 'No stepper'));
  console.error(page.url(), (await page.locator('body').innerText()).slice(-2200), errors);
  await page.screenshot({ path: 'output/interview-prep/failure.png', fullPage: true });
  throw error;
} finally { await browser.close(); }
