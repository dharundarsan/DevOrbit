import { openMore } from './open-more.mjs';
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import express from 'express';
import { chromium } from 'playwright';
import { dailyReading, readingCardId } from '../../shared/daily-reading.js';
import { dailyRevision } from '../../shared/daily-revision.js';
import { addDays, applyAction, localDay, newWorkspace, reviewSchedule } from '../../shared/model.js';


const site = express();
site.use(express.static(fileURLToPath(new URL('../dist/', import.meta.url))));
const server = site.listen(0, '127.0.0.1');
await new Promise(resolve => server.once('listening', resolve));
const origin = 'http://127.0.0.1:' + server.address().port;
const captures = fileURLToPath(new URL('../.expo/revision/', import.meta.url));
await mkdir(captures, { recursive: true });
const browser = await chromium.launch();
const workspaceKey = 'devorbit-mobile.workspace.v1';
const errors = [];
try {
  for (const mode of ['light', 'dark']) {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true, serviceWorkers: 'block' });
    page.setDefaultTimeout(5000);
    page.on('pageerror', err => errors.push(err.message));
    await page.context().route('**/*', route => new URL(route.request().url()).origin === origin ? route.continue() : route.abort());
    const button = name => page.getByRole('button', { name, exact: typeof name === 'string' }).first();
    const click = name => button(name).click();
    const heading = name => page.getByRole('heading', { name, exact: true }).waitFor();
    const see = text => page.getByText(text, { exact: true }).filter({ visible: true }).first().waitFor();
    const state = () => page.evaluate(key => JSON.parse(localStorage.getItem(key)), workspaceKey);
    const capture = async name => {
      await page.getByTestId('startup-splash').waitFor({ state: 'hidden' });
      await page.evaluate(() => document.fonts.ready);
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true, name);
      await page.screenshot({ path: captures + name + '-' + mode + '.png', animations: 'disabled' });
    };
    let seed = newWorkspace();
    const day = localDay(new Date(), seed.preferences.timezone);
    const lesson = dailyReading(seed, day);
    const apply = action => { seed = applyAction(seed, action).state; };
    for (const id of ['two-sum', 'valid-anagram']) apply({ type: 'revision-add', id });
    for (let n = 1; n <= 3; n++) apply({ type: 'card', item: {
      front: 'Recall case ' + n, back: 'Private explanation ' + n, topic: n === 1 ? 'Stacks' : 'Hash maps',
    } });
    const first = dailyRevision(seed, day).round.entries;
    await page.addInitScript(({ theme, seed, key }) => {
      if (localStorage.getItem(key)) return;
      localStorage.setItem(key, JSON.stringify(seed));
      localStorage.setItem('devorbit-mobile.intro.v1', '1');
      localStorage.setItem('devorbit-mobile.appearance.v1', theme);
    }, { theme: mode, seed, key: workspaceKey });
    const review = () => openMore(page, 'Daily Revision');
    await page.goto(origin);
    await review();
    await heading('5 items due today');
    await capture('home');
    await click(/^Daily read/);
    await heading(lesson.title);
    await click(lesson.choices[lesson.answer]);
    await see('Correct');
    await click('Add to tomorrow’s review');
    await see('Saved to flashcards · Due ' + addDays(day, 1));
    assert.equal((await state()).cards.find(card => card.id === readingCardId(lesson)).due, addDays(day, 1));
    await capture('read');
    await click('Continue to Mixed Queue');
    await heading('Mixed review queue');
    await click(/^All 5 due/);
    await button('Start with 5 of 5 due').waitFor();
    await click(/^Short round/);
    await capture('queue');
    await click('Start with 3 of 5 due');
    await heading('Problem 1 of 3');
    await click('Deep Revision');
    await click('Reveal explanation');
    await click('Good');
    await heading('Review saved');
    await click('Next card');
    for (const [index, rating] of [[1, 'Again'], [2, 'Easy']]) {
      const card = seed.cards.find(item => item.id === first[index].id);
      await heading(card.front);
      assert.equal(await page.getByText(card.back, { exact: true }).count(), 0);
      assert.equal(await button('Good').count(), 0);
      if (index === 1) await capture('question');
      await click('Reveal answer');
      await see(card.back);
      if (index === 1) await capture('revealed');
      await click(rating);
      await heading('Review saved');
      const updated = (await state()).cards.find(item => item.id === card.id);
      assert.equal(updated.history.length, 1);
      assert.equal(updated.due, reviewSchedule(0, rating, day).due);
      await click(index === 1 ? 'Next card' : 'Finish review');
    }
    await heading('Session complete');
    await see('2 remaining in queue');
    await capture('summary');
    await click('Resume');
    await click('Start with 2 of 2 due');
    await click('Reveal explanation');
    await click('Hard');
    await click('Next card');
    await click('Reveal answer');
    await click('Good');
    await click('Finish review');
    await click('Back to revision');
    await heading('You’re caught up');
    await page.reload();
    await review();
    await heading('You’re caught up');
    const after = await state();
    assert.equal(dailyRevision(after, day).total, 0);
    assert.equal(after.revision.items.find(item => item.id === first[0].id).history[0].mode, 'Deep Revision');
    await click(/^Revision activity/);
    await heading('Revision activity');
    await capture('activity');
    await click(/^Review history/);
    await see('5 reviews · 3 confident ratings');
    await capture('history');
    await click('Back');
    await click('Back');
    await click('Problems');
    await click('My queue');
    await capture('problems');
    await click('Flashcards');
    await click(/^Flashcards /);
    await page.getByLabel('Find a flashcard').fill('Recall case 1');
    await click(/^Recall case 1/);
    await page.getByLabel('Question', { exact: true }).fill('Edited recall');
    await click('Save changes');
    await page.getByLabel('Find a flashcard').fill('Edited recall');
    await button(/^Edited recall/).waitFor();
    await see('1 card · 1 topic');
    assert.equal((await state()).cards.find(item => item.front === 'Edited recall').history.length, 1);
    await page.setViewportSize({ width: 320, height: 740 });
    await capture('library');
    await click('New flashcard');
    await click('Save flashcard');
    await see('Enter both a question and an answer.');
    await capture('create');
    await page.close();
    console.log(mode + ' mixed queue, daily reading, hidden answers, scheduling, resume, activity, history and editing passed.');
  }
  assert.deepEqual(errors, []);
} catch (err) {
  for (const ctx of browser.contexts()) for (const page of ctx.pages()) {
    console.error((await page.locator('body').ariaSnapshot()).slice(-800), errors);
  }
  throw err;
} finally {
  await browser.close();
  server.close();
}
