import { openMore } from './open-more.mjs';
import assert from 'node:assert/strict';
import express from 'express';
import { chromium } from 'playwright';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../.expo/community/', import.meta.url));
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
    const errors = [], actions = [];
    page.on('pageerror', error => errors.push(error.message));
    page.setDefaultTimeout(5500);
    await page.addInitScript(theme => localStorage.setItem('devorbit-mobile.appearance.v1', theme), mode);
    await page.context().route('**/*', route => new URL(route.request().url()).origin === origin ? route.continue() : route.abort());
    const developer = (handle, displayName, role, stack) => ({ handle, displayName, role, stack, visibility: 'public' });
    const maya = developer('maya_sys', 'Maya Lin', 'Systems Engineer', 'Rust, Go');
    const jordan = developer('jlee_infra', 'Jordan Lee', 'Platform Engineer', 'Kubernetes, Go');
    const priya = developer('pnair', 'Priya Nair', 'Frontend Engineer', 'React');
    const people = [maya, jordan, priya, developer('lin_chen', 'Lin Chen', 'Mobile Developer', 'Swift')];
    let connections = [{ ...maya, status: 'accepted' },
      { ...developer('sam_k', 'Secret Name', 'Private role', 'Private stack'), visibility: 'private', status: 'accepted' },
      { ...jordan, direction: 'incoming', status: 'pending' }, { ...priya, direction: 'outgoing', status: 'pending' }];
    let blocked = [{ handle: 'spam_bot_99' }];
    let fail = true;
    await page.route(origin + '/developers*', route => {
      const q = new URL(route.request().url()).searchParams.get('q') || '';
      return route.fulfill({ json: { connections, blocked, people: people.filter(p =>
        !blocked.some(b => b.handle === p.handle) && p.handle.includes(q)) } });
    });
    await page.route(origin + '/relationships', route => {
      const { handle, action } = route.request().postDataJSON();
      actions.push([handle, action]);
      if (fail) { fail = false; return route.fulfill({ status: 503 }); }
      connections = connections.filter(p => p.handle !== handle);
      if (['accept', 'request'].includes(action)) connections.push({ ...people.find(p => p.handle === handle),
        status: action === 'accept' ? 'accepted' : 'pending', direction: 'outgoing' });
      if (action === 'block') blocked.push({ handle });
      if (action === 'unblock') blocked = blocked.filter(p => p.handle !== handle);
      return route.fulfill({ json: { ok: true } });
    });
    await page.route(origin + '/notifications', route => route.fulfill({ json: [
      { id: '1', text: 'Jordan sent a request', at: '2026-12-14T00:00:00Z', path: '/app/community', unread: false },
    ] }));
    const periods = [];
    await page.route(origin + '/leaderboard?*', route => {
      const params = new URL(route.request().url()).searchParams;
      const weekly = params.get('period') === 'weekly';
      const friends = params.get('scope') === 'friends';
      periods.push(Object.fromEntries(params));
      const mine = { rank: 4, displayName: 'Alex', handle: 'alex', xp: 1240, wins: 3, breakdown: { Reading: 480, Review: 520, Battle: 240 } };
      const items = [maya, jordan, priya].map((p, i) => ({ ...p, rank: i + 1, xp: (weekly ? 1420 : 1890) - i * 180, wins: 5 - i }));
      return route.fulfill({ json: { items: friends ? [] : [...items, mine], mine: friends ? null : mine,
        startsAt: weekly ? '2026-12-21T00:00:00Z' : null } });
    });
    const reports = [];
    await page.route(origin + '/reports', route => {
      reports.push(route.request().postDataJSON());
      return route.fulfill({ json: { ok: true } });
    });
    await page.route(origin + '/profiles/*', route => {
      const handle = route.request().url().split('/').pop();
      if (handle !== maya.handle || blocked.some(b => b.handle === handle)) return route.fulfill({ status: 404 });
      return route.fulfill({ json: { ...maya, bio: 'Building distributed storage engines and practicing DSA patterns daily.',
        plans: [{ id: 'plan-id', title: 'Distributed storage' }] } });
    });
    const button = name => page.getByRole('button', { name, exact: true }).first();
    const click = name => button(name).click();
    const see = text => page.getByText(text, { exact: true }).filter({ visible: true }).first().waitFor();
    const capture = async name => {
      await page.evaluate(() => document.fonts.ready);
      assert.equal(await page.evaluate(() => document.body.scrollWidth <= innerWidth), true);
      await page.screenshot({ path: root + name + '-' + mode + '.png'  });
    };
    try {
      await page.goto(origin);
      await click('Continue as guest');
      await openMore(page, 'Your Profile');
      await click('Friends and community');
      await see('Join the developer community');
      await button('Sign in').waitFor();
      await click('Leaderboard');
      await click('Friends');
      await see('Join the developer community');
      await page.goto(origin + '/preview');
      await click('Start');
      await see('Maya Lin (@maya_sys)');
      await capture('home');
      const search = page.getByLabel('Find developers by name or stack');
      await search.fill('missing');
      await search.press('Enter');
      await see('No developers found');
      await search.fill('lin_chen');
      await click('Search');
      await click('Add friend');
      await see('Request failed');
      await click('Add friend');
      await button('Cancel request').waitFor();
      await click('Cancel request');
      await button('Add friend').waitFor();
      await click('Requests');
      await see('Incoming (1)');
      await see('Outgoing (1)');
      await capture('requests');
      await click('Accept');
      await see('Incoming (0)');
      await click('Cancel request');
      await see('Outgoing (0)');
      await click('Friends');
      await see('Private profile · Ranking hidden');
      assert.doesNotMatch(await page.locator('body').innerText(), /Secret Name|Private role|Private stack/);
      await capture('friends');
      await click('View profile');
      await see('1,420 XP');
      await capture('profile');
      await click('Distributed storage');
      await button('plan-id').waitFor();
      await click('Back');
      await click('Report profile');
      await page.getByLabel('Reason', { exact: true }).fill('short');
      assert.ok(await button('Send report').isDisabled());
      await page.getByLabel('Reason', { exact: true }).fill('Unsolicited promotions');
      await click('Send report');
      await button('Invite to Battle').waitFor();
      assert.deepEqual(reports, [{ kind: 'profile', target: 'maya_sys', reason: 'Unsolicited promotions' }]);
      await click('Invite to Battle');
      await click('Bug hunt');
      assert.equal(await page.getByLabel('Friend’s DevOrbit handle').inputValue(), 'maya_sys');
      await click('Back');
      await click('Back');
      await click('Back');
      await click('Remove');
      await click('Cancel');
      await click('Remove');
      await click('Remove friend');
      await page.getByText('Maya Lin (@maya_sys)', { exact: true }).waitFor({ state: 'hidden' });
      await click('Blocked');
      await see('Blocked list (1)');
      await capture('blocked');
      await click('Unblock');
      await see('Blocked list (0)');
      await click('Discover');
      await search.fill('');
      await click('View profile');
      await click('Block');
      await button('Confirm block').click({ trial: true });
      await capture('confirm');
      await click('Confirm block');
      await click('Blocked');
      await see('@maya_sys');
      await click('Leaderboard');
      await see('1,890 XP');
      await see('Reading 480 · Revision 520 · Battle 240');
      assert.equal(await page.getByText('1,240 XP', { exact: true }).count(), 1);
      await capture('leaderboard');
      await click('Weekly');
      await see('Week of 2026-12-21 UTC');
      await click('Rank 1, @maya_sys, 1,420 XP');
      await see('Request failed');
      assert.equal(await page.getByText('Distributed storage').count(), 0);
      await click('Back');
      await click('Ranking filters');
      await click('Friends this week');
      await see('No ranked results yet');
      assert.deepEqual(periods.at(-1), { period: 'weekly', scope: 'friends' });
      await page.setViewportSize({ width: 320, height: 740 });
      await click('Overall');
      await see('1,890 XP');
      await capture('narrow');
      await click('Back');
      connections = [{ ...jordan, direction: 'incoming', status: 'pending' }];
      await page.goto(origin + '/preview');
      await click('Inbox');
      await page.getByRole('button', { name: /Jordan sent a request/ }).click();
      await see('Friend requests');
      await capture('narrow-requests');
      await click('Decline');
      await see('Incoming (0)');
      await click('Discover');
      await see('Jordan Lee (@jlee_infra)');
      await capture('narrow-home');
      assert.deepEqual(actions.map(a => a[1]), ['request','request','cancel','accept','cancel','remove','unblock','block','decline']);
      assert.deepEqual(errors, []);
      console.log(mode + ' guest gating, relationships, profile, report, plan and battle handoffs, rankings and privacy passed.');
    } catch (error) {
      console.error(errors, (await page.locator('body').ariaSnapshot()).slice(-750));
      throw error;
    } finally { await page.close(); }
  }
} finally {
  await browser.close();
  server.close();
}
