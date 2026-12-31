import { openMore } from './open-more.mjs';
import assert from 'node:assert/strict';
import express from 'express';
import { chromium } from 'playwright';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../.expo/arena/', import.meta.url));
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
    const questions = [
      { prompt: 'Which key prevents collisions across publishers?', choices: ['Title length', 'Publisher and article number', 'Year', 'A constant'] },
      { prompt: 'Which data structure is FIFO?', choices: ['Queue', 'Stack', 'Tree', 'Heap'] },
      { prompt: 'What prevents duplicate writes?', choices: ['Retries', 'A unique key', 'Random keys', 'Polling'] },
    ];
    const base = { mode: 'Bug hunt', opponent: 'Maya', state: 'invited', createdAt: new Date().toISOString(), questions: [] };
    const incoming = { ...base, id: 'received', incoming: true };
    const expired = { ...base, id: 'expired', opponent: 'Lin', state: 'expired' };
    let matches = [];
    await page.route(origin + '/developers', route => route.fulfill({ json: { connections: [
      { status: 'accepted', handle: 'maya_k' }, { status: 'pending', handle: 'pending' },
    ] } }));
    await page.route(origin + '/battles', route => route.fulfill({ json: matches }));
    await page.route(origin + '/battles/*', async route => {
      const id = route.request().url().split('/').at(-1);
      if (id !== 'actions') return route.fulfill({ json: matches.find(m => m.id === id) });
      const data = route.request().postDataJSON();
      actions.push(data);
      if (actions.length === 1) return route.fulfill({ status: 503 });
      if (data.action === 'invite') matches.unshift({ ...base, id: data.id });
      const match = matches.find(m => m.id === data.id);
      if (data.action === 'forfeit') match.state = 'forfeited';
      if (data.action === 'decline') match.state = 'declined';
      if (data.action === 'accept') Object.assign(match, { state: 'lobby', opponentReady: true });
      if (data.action === 'ready') Object.assign(match, { state: 'active', ready: true, questions, deadline: new Date(Date.now() + 300000) });
      if (data.action === 'submit') match.submitted = true;
      return route.fulfill({ json: match });
    });
    const button = name => page.getByRole('button', { name, exact: true }).first();
    const click = name => button(name).click();
    const see = text => page.getByText(text, { exact: true }).first().waitFor();
    const capture = async name => {
      await page.evaluate(() => document.fonts.ready);
      assert.equal(await page.evaluate(() => document.body.scrollWidth <= innerWidth), true);
      await page.screenshot({ path: root + name + '-' + mode + '.png', animations: 'disabled' });
    };
    const start = async () => {
      await page.goto(origin + '/preview');
      await click('Start');
      await button('Bug hunt').waitFor();
    };
    try {
      await page.goto(origin);
      await click('Continue as guest');
      await openMore(page, 'Your Profile');
      await click('Battle Arena');
      await see('Join the developer community');
      await click('Tech quiz');
      await button('Sign in').waitFor();
      assert.equal(await button('Send invitation').count(), 0);
      await start();
      assert.ok(await button('Coding duel').isDisabled());
      await capture('home');
      await click('Tech quiz');
      await click('Change');
      await click('Bug hunt');
      await see('Bug hunt · 5 min');
      const field = page.getByLabel('Friend’s DevOrbit handle');
      await field.fill('@!');
      assert.ok(await button('Send invitation').isDisabled());
      await click('@maya_k');
      assert.equal(await button('@pending').count(), 0);
      await capture('invite');
      await click('Send invitation');
      await see('Invitation failed');
      await click('Send invitation');
      await see('Challenge sent to @maya_k');
      assert.deepEqual(actions[0], actions[1]);
      assert.equal(actions[1].mode, 'Bug hunt');
      assert.equal(actions[1].handle, 'maya_k');
      await capture('sent');
      await click('Go to waiting room');
      await see('Waiting for @maya_k to join');
      await capture('waiting');
      await click('Cancel invitation');
      await page.getByRole('button', { name: 'Cancel invitation', exact: true }).last().click();
      await see('Match forfeited');
      assert.equal(actions.at(-1).action, 'forfeit');
      matches = [incoming, expired, ...matches];
      await start();
      await click('Bug hunt vs Maya, Invitation received');
      await see('Maya challenged you');
      await capture('received');
      await click('Accept invitation');
      await see('Ready lobby');
      await capture('lobby');
      await click('I’m ready');
      await see(questions[0].prompt);
      assert.ok(await button('Submit answer').isDisabled());
      await click('Title length');
      await click('Submit answer');
      await click('Previous question');
      assert.equal(await button('Title length').getAttribute('aria-pressed'), 'true');
      await click('Publisher and article number');
      await capture('active');
      await click('Submit answer');
      await click('Stack');
      await click('Submit answer');
      await click('A unique key');
      await click('Submit final answers');
      await see('All 3 questions completed');
      assert.deepEqual(actions.at(-1).choices, [1, 1, 1]);
      assert.equal(actions.filter(a => a.action === 'submit').length, 1);
      await capture('completed');
      Object.assign(incoming, { state: 'finalized', questions: questions.map((q, i) => ({
        ...q, correct: [1, 0, 1][i], explanation: ['Keys need a namespace.', 'A queue preserves insertion order.', 'Deduplicate writes.'][i],
      })), result: { won: true, winner: 'You', contested: true, scores: [
        { name: 'You', score: 2, elapsed: 87000 }, { name: 'Maya', score: 1, elapsed: 91000 },
      ] } });
      await click('Check for results');
      await see('2 – 1');
      await capture('results');
      await click('Answer review');
      await see('Missed');
      await see('Your answer · Stack');
      await see('A queue preserves insertion order.');
      await capture('review');
      await click('Back');
      await click('Rematch');
      await see('Bug hunt · 5 min');
      await click('Back');
      await click('Match history');
      await button('Bug hunt vs Maya, Victory').waitFor();
      await capture('history');
      await click('Bug hunt vs Lin, Invitation expired');
      await see('The 10-minute invitation window has closed.');
      await capture('expired');
      await click('Send new invitation');
      await see('Invite a friend');
      matches = [{ ...base, id: 'decline', incoming: true }];
      await page.setViewportSize({ width: 320, height: 740 });
      await start();
      await button('Bug hunt vs Maya, Invitation received').waitFor();
      await capture('narrow');
      await click('Bug hunt vs Maya, Invitation received');
      await click('Decline');
      await see('Invitation declined');
      const late = { ...base, id: 'late', state: 'active', questions, deadline: new Date(Date.now() - 1000) };
      matches = [late];
      await start();
      await click('Bug hunt vs Maya, In progress');
      await see('Time is up. Checking match status…');
      assert.ok(await button('Title length').isDisabled());
      Object.assign(late, { state: 'finalized', questions: incoming.questions,
        result: { won: false, winner: 'Maya', contested: false, scores: [
          { name: 'Maya', score: 3, elapsed: 128000 }, { name: 'You', score: 0, elapsed: null },
        ] } });
      await see('0 – 3');
      await see('An uncontested match earns no ranked XP.');
      await click('Answer review');
      await see('A queue preserves insertion order.');
      assert.equal(await page.getByText('Missed', { exact: true }).count(), 0);
      await click('Back');
      await click('Leaderboard');
      await button('Start').waitFor();
      assert.deepEqual(errors, []);
      console.log(mode + ' guest, invitations, lobby, submission, results, review, history and expiry passed.');
    } catch (error) {
      console.error(errors, (await page.locator('body').ariaSnapshot()).slice(-750));
      throw error;
    } finally { await page.close(); }
  }
} finally {
  await browser.close();
  server.close();
}
