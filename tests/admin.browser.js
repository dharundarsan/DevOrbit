import { createServer } from 'vite';
import { chromium } from 'playwright';
import assert from 'node:assert/strict';
const vite = await createServer({ server: { host: '127.0.0.1', port: 5194 } });
await vite.listen();
const browser = await chromium.launch();
try {
  const p = await browser.newPage({ viewport: { width: 1440, height: 960 } });
  const base = vite.resolvedUrls.local[0] + 'admin';
  const errors = [],
    calls = [];
  p.on('pageerror', (e) => errors.push(e.message));
  p.setDefaultTimeout(4500);
  const click = (name) => p.getByRole('button', { name, exact: true }).click();
  const visible = (text) => p.getByText(text, { exact: true }).first().waitFor();
  const submit = async () => {
    await p.getByLabel('Reason for change').fill('Service compensation');
    await click('Review changes');
    await click('Confirm change');
    await p.getByRole('dialog').waitFor({ state: 'hidden' });
  };
  await p.route('**/api/v1/**', (r) => {
    calls.push(r.request().url());
    return r.fulfill({ status: 403, json: { message: 'Administrator access required.' } });
  });
  await p.goto(base);
  await visible('Administrator access required.');
  assert.equal(calls.length, 1);
  await p.goto(base + '/demo/users');
  await click('Manage Ananya Sharma');
  await click('Add credits');
  await visible('115 credits');
  await submit();
  await p.reload();
  await visible('115 / 150');
  await click('Manage Ananya Sharma');
  await click('Add credits');
  await click('Deduct');
  await p.getByLabel('Credit amount').fill('116');
  await visible('Check amount and available balance.');
  await p.getByLabel('Credit amount').fill('15');
  await submit();
  await visible('100 / 135');
  await click('Manage Rahul Kumar');
  await click('Manage subscription');
  await submit();
  await visible('100 / 100');
  await p.goto(base + '/demo/audit');
  await visible('Free → Pro');
  await p.goto(base + '/demo/credits/history');
  await visible('115 → 100');
  await p.goto(base + '/demo/overview');
  const shell = await p.locator('.rail').elementHandle();
  await p.getByRole('link', { name: 'Analytics', exact: true }).click();
  await visible('Learning activity');
  await click('7D');
  await visible('Last 7 days');
  await p.locator('.MuiChartsSvgLayer-root').first().waitFor();
  assert.ok(
    await p
      .locator('.MuiChartsSvgLayer-root')
      .evaluateAll(
        (nodes) => nodes.length >= 4 && nodes.every((n) => n.getBoundingClientRect().height > 100),
      ),
  );
  await p.getByRole('link', { name: 'Users', exact: true }).click();
  await p.getByRole('heading', { name: 'Users' }).waitFor();
  await p.goBack();
  await visible('Learning activity');
  assert.ok(await shell.evaluate((node) => node.isConnected), 'The same admin shell should stay mounted');
  await click('Switch theme');
  await p.locator('body.light').waitFor();
  for (const key of [
    'plans',
    'analytics',
    'transactions',
    'promotions',
    'ai',
    'ai/requests',
    'ai/configuration',
    'content',
    'content/editor',
    'content/problems',
    'content/feed',
    'community',
    'notifications',
    'support',
    'features',
    'system',
    'audit/example',
  ]) {
    await p.goto(base + '/demo/' + key);
    await p.locator('main').waitFor();
    assert.ok((await p.locator('main').innerText()).length > 50, key);
    if (key === 'transactions') {
      await click('Toggle example details');
      await p.getByRole('dialog').waitFor();
      await p.keyboard.press('Escape');
    }
  }
  await p.setViewportSize({ width: 390, height: 844 });
  for (const key of [
    'overview',
    'analytics',
    'users',
    'users/usr_8200',
    'credits',
    'subscriptions',
    'audit',
    'settings',
    'support',
  ]) {
    await p.goto(base + '/demo/' + key);
    await p.locator('main').waitFor();
    assert.equal(await p.evaluate(() => document.documentElement.scrollWidth - innerWidth), 0, key);
  }
  assert.deepEqual(errors, []);
  assert.equal(calls.length, 1);
  const user = {
    name: 'Fixture User',
    email: 'fixture@example.com',
    id: 'ee3f28b1-6719-41d1-bfa7-0876d956fb43',
    updated: 'v1',
    status: 'Active',
    plan: 'Pro',
    allowance: 100,
    remaining: 12,
    total: 100,
    learning: { projects: 2, plans: 4, resources: 6, cards: 8 },
  };
  const writes = [];
  await p.route('**/api/v1/admin**', (r) => {
    if (r.request().method() === 'POST') {
      const cmd = r.request().postDataJSON();
      writes.push(cmd);
      user.remaining += cmd.delta;
      user.total += cmd.delta;
      return r.fulfill({ json: { ok: true } });
    }
    return r.fulfill({
      json: r.request().url().includes('/users/')
        ? user
        : {
            actor: 'admin@example.com',
            period: '2027-01',
            resetAt: '2027-02-01',
            users: [user],
            events: [],
          },
    });
  });
  await p.goto(base + '/users/' + user.id);
  await visible('Learning activity');
  await click('Add credits');
  await submit();
  await visible('62 / 150');
  assert.equal(writes.length, 1);
  assert.equal(writes[0].id, user.id);
  assert.equal(writes[0].before, 12);
  assert.equal(writes[0].period, '2027-01');
  assert.deepEqual(errors, []);
  console.log('Admin demo, API fixtures, account changes, history, previews, theme and mobile checks passed');
} finally {
  await browser.close();
  await vite.close();
}
