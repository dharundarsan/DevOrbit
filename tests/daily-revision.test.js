import assert from 'node:assert/strict';
import test from 'node:test';
import { addDays, applyAction, newWorkspace, ratings, reviewSchedule, summarize } from '../shared/model.js';
import { dailyReading, readingKey, readingCardId } from '../shared/daily-reading.js';
import { dailyRevision } from '../shared/daily-revision.js';
import { dailyRound, flashcardOverview, revisionPrompt } from '../shared/revision.js';
import { revisionDigest } from '../server/revision-push.js';

const now = new Date('2026-12-27T18:31:00Z');
const day = '2026-12-28';
const workspace = () => newWorkspace('Asia/Kolkata');
const act = (state, action) => applyAction(state, action, { now, rankable: true });
const read = state => ({ type: 'revision-read', day, lessonId: dailyReading(state, day).id, choice: 0 });

test('daily reading rotates in local calendar days and respects a frontend or backend goal', () => {
  for (const [role, length, exclude] of [['Backend engineer', 15, 'Frontend'], ['Frontend engineer', 15, 'Backend'], ['Full-stack engineer', 20]]) {
    const state = workspace();
    state.preferences.interview = { role, date: '2027-01-28' };
    const lessons = Array.from({ length }, (_, index) => dailyReading(state, addDays(day, index)));
    assert.equal(new Set(lessons.map(row => row.id)).size, length);
    assert.ok(lessons.every(row => row.topic !== exclude && row.question.length <= 300 &&
      row.choices.length === 3 && row.choices[row.answer] && row.why && row.example));
    assert.equal(dailyReading(state, addDays(day, length)).id, lessons[0].id);
  }
});

test('first check persists across retries and role changes without awarding XP or creating cards', () => {
  const state = workspace();
  const action = read(state);
  const done = act(state, action).state;
  done.preferences.interview = { role: 'Backend engineer', date: '2027-01-28' };
  assert.equal(dailyReading(done, day).id, action.lessonId);
  const again = act(done, { ...action, choice: 1 }).state;
  assert.equal(again.events[readingKey(day)].choice, 0);
  assert.equal(Object.keys(again.events).length, 1);
  assert.equal(summarize(again, now).streak, 1);
  assert.deepEqual(again.xp, {});
  assert.deepEqual(again.cards, []);
  assert.throws(() => act(state, { ...action, day: '2026-12-27' }), /reading changed/);
  assert.throws(() => act(state, { ...action, lessonId: 'unknown' }), /reading changed/);
  assert.throws(() => act(state, { ...action, choice: 3 }));
});

test('a saved check is scheduled tomorrow and subsequent saves cannot erase edits or ratings', () => {
  const state = workspace();
  const lesson = dailyReading(state, day);
  const action = { type: 'revision-bookmark', day, lessonId: lesson.id };
  assert.throws(() => act(state, action), /Answer today/);
  const done = act(state, read(state)).state;
  const saved = act(done, action);
  assert.equal(saved.id, readingCardId(lesson));
  assert.equal(saved.state.cards[0].due, addDays(day, 1));
  assert.equal(summarize(saved.state, now).due, 0);
  assert.equal(saved.state.cards[0].front, lesson.question);
  assert.ok(saved.state.cards[0].back.includes(lesson.why));
  const edited = act(saved.state, { type: 'card', id: saved.id, item: { front: 'My prompt', back: 'My answer' } });
  assert.deepEqual(act(edited.state, action).state.cards, edited.state.cards);
  const tomorrow = new Date('2026-12-28T18:30:00Z');
  assert.equal(summarize(edited.state, tomorrow).due, 1);
  const rated = applyAction(edited.state, { type: 'review', id: saved.id, rating: 'Good', requestId: crypto.randomUUID() }, { now: tomorrow });
  assert.equal(rated.state.cards[0].history.length, 1);
  assert.throws(() => applyAction(rated.state, action, { now: tomorrow }), /reading changed/);
});

test('rating a flashcard as difficult never postpones it longer than a confident rating', () => {
  for (let stage = 0; stage <= 4; stage++) {
    const dates = ratings.map(rating => reviewSchedule(stage, rating, day).due);
    assert.deepEqual(dates, [...dates].sort());
    assert.ok(dates[1] < dates[2]);
  }
  assert.deepEqual(ratings.map(rating => reviewSchedule(0, rating, day).due),
    ['2026-12-29', '2026-12-29', '2026-12-30', '2026-12-31']);
});

test('today, reminders and review queues agree about legacy linked copies and their next due date', () => {
  const state = workspace();
  const first = { id: 'a', noteId: 'note', front: 'Why?', back: 'Answer', due: day, stage: 0, history: [] };
  state.cards = [first, { ...first, id: 'b', history: [] }];
  state.revision.digest = { enabled: true, time: '00:00' };
  assert.equal(summarize(state, now).due, 1);
  assert.equal(revisionDigest(state, now).body, '1 flashcard due');
  const rated = act(state, { type: 'review', id: 'b', rating: 'Good', requestId: crypto.randomUUID() }).state;
  assert.equal(rated.cards.length, 2);
  assert.equal(summarize(rated, now).due, 0);
  assert.equal(revisionDigest(rated, now), null);
  assert.equal(flashcardOverview(rated.cards, day).cards[0].id, 'b');
  assert.equal(flashcardOverview(rated.cards, day).due.length, 0);
});

test('short rounds favor overdue work and difficult ties, limit time and keep queues intact', () => {
  const row = (id, rating, due = day) => ({ id, due, history: rating ? [{ rating }] : [] });
  const problems = [row('new'), row('hard', 'Hard')];
  const cards = [row('first'), row('second'), row('third'), row('fourth'), row('difficult', 'Again'), row('old', 'Good', '2026-12-22')];
  const round = dailyRound(problems, cards);
  assert.deepEqual(round.entries, [{ type: 'problem', id: 'hard' }, { type: 'card', id: 'old' }, { type: 'card', id: 'difficult' }]);
  assert.equal(round.minutes, 5);
  assert.equal(dailyRound([], cards).entries.length, 5);
  assert.equal(dailyRound(problems, []).minutes, 3);
  assert.deepEqual(dailyRound([], []), { entries: [], minutes: 0 });
  assert.equal(cards[0].id, 'first');
});

test('quick recall uses saved explanations from practice and includes notes', () => {
  const item = { id: 'drill-daily-temperatures', question: 'Which stack?', answer: 'Decreasing', notes: 'Store indices' };
  assert.deepEqual(revisionPrompt(item, 'Quick Recall'), { question: item.question, answer: 'Decreasing\n\nStore indices' });
  assert.match(revisionPrompt({ id: 'valid-anagram' }, 'Quick Recall').answer, /Count the letters/);
});

test('the seven-day activity strip counts reading and reviews, and excludes unrelated activity', () => {
  const state = workspace();
  state.events.other = { day: addDays(day, -1), type: 'Article' };
  state.events.previous = { day: addDays(day, -6), type: 'Review' };
  const checked = act(state, read(state)).state;
  const card = act(checked, { type: 'card', item: { front: 'Why?', back: 'Because.' } });
  assert.equal(dailyRevision(card.state, day).total, 1);
  const rated = act(card.state, { type: 'review', id: card.id, rating: 'Again', requestId: crypto.randomUUID() });
  const overview = dailyRevision(rated.state, day);
  assert.equal(overview.reviewed, 1);
  assert.equal(overview.total, 0);
  assert.equal(overview.upcoming, addDays(day, 1));
  assert.deepEqual(overview.week.filter(value => overview.active.has(value)), [addDays(day, -6), day]);
});
