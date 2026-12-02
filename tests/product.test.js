import assert from 'node:assert/strict';
import { once } from 'node:events';
import { randomUUID } from 'node:crypto';
import http from 'node:http';
import test from 'node:test';
import handler from '../api/handler.js';
import { curatedPlans, focusTasks } from '../shared/catalog.js';
import { neetcodeCollection, neetcodeCollections, neetcodeIdBySlug, neetcodeProblemById } from '../shared/neetcode.js';
import { leetcodeCapture, neetcodeCapture } from '../shared/practice.js';
import { applyAction, guestProgressSchema, guestProgressToImport, localDay, newWorkspace, normalizeConnector, overlappingPlanTasks, planProgress, planSchedule, planSchema, practiceStatus, reviewSchedule, summarize, validate } from '../shared/model.js';

const date = new Date('2026-12-01T21:00:00.000Z');
const run = (state, action, now = date) => applyAction(state, action, { now });
const draft = {
  title: 'Learn queues', category: 'Custom', level: 'Beginner', days: [
    { topic: 'Delivery', tasks: [{ kind: 'Study', title: 'Learn delivery guarantees', minutes: 15 }] },
    { topic: 'Retries', tasks: [{ kind: 'Practice', title: 'Compare retry policies', minutes: 20 }] },
  ],
};

test('saved repositories retain legacy entries, support named collections, and clear pins when removed', () => {
  const name = 'facebook/react';
  const legacy = { ...newWorkspace(), repos: [name] };
  delete legacy.repoCollections;
  delete legacy.pinnedRepos;
  const save = { type: 'repo', name: 'Facebook/React', saved: true, addCollections: [' Frontend ', 'Reading'], pinned: true };
  const first = run(legacy, save).state;
  const retried = run(first, { ...save, addCollections: ['frontend', 'Reading'] }).state;
  assert.deepEqual(retried.repos, [name]);
  assert.deepEqual(retried.pinnedRepos, [name]);
  assert.deepEqual(retried.repoCollections, [
    { name: 'Frontend', repos: [name] },
    { name: 'Reading', repos: [name] },
  ]);

  const removedFromCollection = run(retried, { type: 'repo', name, saved: true, removeCollections: ['frontEnd'] }).state;
  assert.deepEqual(removedFromCollection.repoCollections.map(item => item.repos), [[], [name]]);
  assert.deepEqual(removedFromCollection.pinnedRepos, [name]);
  const removed = run(removedFromCollection, { type: 'repo', name, saved: false }).state;
  assert.deepEqual(removed.repos, []);
  assert.deepEqual(removed.pinnedRepos, []);
  assert.deepEqual(removed.repoCollections.map(item => item.repos), [[], []]);
  assert.throws(() => run(removed, { type: 'repo-pin', name, pinned: true }), { status: 404 });
});

test('LeetCode captures combine pages and bind private progress to the linked profile', () => {
  const entry = (data, variables, encoding) => {
    const text = JSON.stringify({ data });
    return {
      request: { url: 'https://leetcode.com/graphql/', postData: { text: JSON.stringify({ variables }) } },
      response: { status: 200, content: { encoding, text: encoding === 'base64' ? Buffer.from(text).toString('base64') : text } },
    };
  };
  const questionPage = (status, titleSlug = 'two-sum') => entry({ problemsetQuestionListV2: { questions: [
    { titleSlug, title: 'Example', status, difficulty: 'EASY', topicTags: [{ name: 'Array' }] },
  ] } });
  const har = { log: { entries: [entry({ userStatus: { username: 'learner', isSignedIn: true } }, {}, 'base64'),
    questionPage('SOLVED'), questionPage('ATTEMPTED'), questionPage('ATTEMPTED', 'group-anagrams'), questionPage('TO_DO', 'valid-anagram'),
    entry({ recentAcSubmissionList: [{ id: '123', title: 'Two Sum', titleSlug: 'two-sum', timestamp: '1764547200' }] }, { username: 'learner' }),
    entry({ recentAcSubmissionList: [{ id: '456', title: 'Unrelated', titleSlug: 'unrelated', timestamp: '1764547200' }] }, { username: 'another' }),
    entry({ userProfileUserQuestionProgressV2: {
      numAcceptedQuestions: [{ count: 112, difficulty: 'ALL' }, { count: 31, difficulty: 'EASY' },
        { count: 68, difficulty: 'MEDIUM' }, { count: 13, difficulty: 'HARD' }],
      numFailedQuestions: [{ count: 3 }],
    } }, { userSlug: 'learner' }),
  ] } };
  const capture = leetcodeCapture(har, 'Learner');
  assert.deepEqual(capture.questions.map(({ slug, difficulty, status }) => [slug, difficulty, status]), [
    ['two-sum', 'Easy', 'Solved'], ['group-anagrams', 'Easy', 'Practicing'],
  ]);
  assert.deepEqual(capture.submissions.map(row => row.id), ['123']);
  assert.deepEqual(capture.totals, { solved: 112, attempted: 3, solvedByDifficulty: { Easy: 31, Medium: 68, Hard: 13 } });
  assert.throws(() => leetcodeCapture(har, 'another'), { status: 409 });
});

test('NeetCode capture reads the latest practice snapshots and merges shared problem slugs', () => {
  const entry = (functionId, data, url = 'https://neetcode.io/api/callableFunctionHttp') => ({
    request: { url, postData: { text: JSON.stringify({ data: { functionId } }) } },
    response: { status: 200, content: { text: JSON.stringify({ data }) } },
  });
  const har = { log: { entries: [
    entry('getCompletedProblems', { Array: ['https://leetcode.com/problems/old-snapshot/'] }),
    entry('getCompletedProblems', { Array: ['https://leetcode.com/problems/two-sum/?tracking=1', 'https://neetcode.io/problems/native-example/question'] }),
    entry('getStarredProblems', { Array: ['https://leetcode.com/problems/two-sum/', 'https://other.test/problems/unrelated/'] }),
    entry('getCompletedProblems', { Array: ['https://leetcode.com/problems/unrelated/'] }, 'https://other.test/api/callableFunctionHttp'),
    entry('getUserInfo', { email: 'example@example.test' }),
  ] } };
  const capture = neetcodeCapture(har);
  assert.deepEqual(capture, [
    { slug: 'two-sum', topic: 'Array', native: false, solved: true, saved: true },
    { slug: 'neetcode-native-example', topic: 'Array', native: true, solved: true, saved: false },
  ]);
  const logged = run(newWorkspace(), { type: 'attempt', item: { id: 'two-sum', status: 'Practicing', provider: 'leetcode' }, requestId: randomUUID() }).state;
  const action = { type: 'neetcode-sync', capture };
  const result = applyAction(logged, action, { account: true, now: date });
  assert.deepEqual(result.sync, { at: date.toISOString(), solved: 2, saved: 1 });
  assert.equal(result.state.practice['two-sum'].status, 'Solved');
  assert.equal(result.state.practice['two-sum'].attempts.length, 1);
  assert.equal(result.state.practice['two-sum'].saved, true);
  assert.deepEqual(applyAction(result.state, action, { account: true, now: date }).state.practice, result.state.practice);
});

test('NeetCode roadmap reflects LeetCode solves and shares canonical IDs with NeetCode imports', () => {
  assert.deepEqual(neetcodeCollections.map(collection => collection.problems.length), [75, 150, 250, 1134, 116]);
  assert.equal(neetcodeCollection('neetcode150').groups.length, 18);
  assert.equal(neetcodeProblemById.size, 1250);
  const twoSum = neetcodeProblemById.get('two-sum');
  assert.equal(twoSum.neetcodeSlug, 'two-integer-sum');
  const linked = run(newWorkspace(), { type: 'connector', provider: 'leetcode', value: 'learner' }).state;
  assert.equal(practiceStatus(linked.practice, twoSum), 'Not started');
  const progress = { handle: 'learner', submissions: [{ id: '123', slug: 'two-sum', title: 'Two Sum', at: date.toISOString() }] };
  const synced = applyAction(linked, { type: 'leetcode-sync', capture: progress }, { account: true, now: date }).state;
  assert.equal(practiceStatus(synced.practice, twoSum), 'Solved');
  const capture = [{ slug: 'neetcode-two-integer-sum', topic: twoSum.topic, native: true, solved: true, saved: true }];
  const merged = applyAction(synced, { type: 'neetcode-sync', capture }, { account: true, neetcodeIdBySlug, now: date }).state;
  assert.deepEqual(Object.keys(merged.practice), ['two-sum']);
  assert.equal(merged.practice['two-sum'].neetcode.solved, true);
  assert.equal(merged.practice['two-sum'].saved, true);
  assert.equal(practiceStatus({ 'neetcode-two-integer-sum': { status: 'Solved' } }, twoSum), 'Solved');
  const coreCapture = neetcodeCapture({ log: { entries: [{
    request: { url: 'https://neetcode.io/api/callableFunctionHttp', postData: { text: '{"data":{"functionId":"getCompletedProblems"}}' } },
    response: { status: 200, content: { text: '{"data":{"Implement Data Structures":["https://neetcode.io/problems/dynamicArray/question"]}}' } },
  }] } });
  const core = neetcodeProblemById.get('neetcode-dynamicarray');
  const withCore = applyAction(merged, { type: 'neetcode-sync', capture: coreCapture }, { account: true, neetcodeIdBySlug, now: date }).state;
  assert.equal(core.url, 'https://neetcode.io/problems/dynamicArray/question');
  assert.equal(practiceStatus(withCore.practice, core), 'Solved');
});

test('older LeetCode solves recover without source code and survive public sync and later attempts', () => {
  const entry = (data, variables) => ({
    request: { url: 'https://leetcode.com/graphql/', postData: { text: JSON.stringify({ variables }) } },
    response: { status: 200, content: { text: JSON.stringify({ data }) } },
  });
  const capture = leetcodeCapture({ log: { entries: [
    entry({ userStatus: { username: 'learner', isSignedIn: true } }),
    entry({ questionSubmissionList: { submissions: [
      { id: '123', statusDisplay: 'Accepted', timestamp: 1764547200 }, { id: '124', statusDisplay: 'Wrong Answer', timestamp: 1764547210 },
    ] } }, { questionSlug: '3sum' }),
    entry({ question: { status: 'ac' } }, { titleSlug: 'two-sum' }),
    entry({ userProgressQuestionList: { questions: [{ titleSlug: 'number-of-islands', questionStatus: 'AC' }] } }),
  ] } }, 'learner');
  assert.deepEqual(capture.submissions.map(item => [item.id, item.slug]), [['123', '3sum']]);
  assert.deepEqual(capture.questions.map(item => [item.slug, item.status]), [['two-sum', 'Solved'], ['number-of-islands', 'Solved']]);
  const linked = run(newWorkspace(), { type: 'connector', provider: 'leetcode', value: 'learner' }).state;
  const context = { account: true, now: date };
  const synced = applyAction(linked, { type: 'leetcode-sync', capture }, context).state;
  const refreshed = applyAction(synced, { type: 'leetcode-sync' }, { ...context, leetcodeProgress: { handle: 'learner', questions: [], submissions: [] } }).state;
  const later = run(refreshed, { type: 'attempt', item: { id: '3sum', provider: 'leetcode', status: 'Practicing' }, requestId: randomUUID() }).state;
  assert.equal(practiceStatus(later.practice, { id: '3sum' }), 'Solved');
  assert.equal(summarize(later, date).solved, 3);
});

test('LeetCode sync keeps the most recent accepted code from the linked account', () => {
  const entry = (data, variables) => ({
    request: { url: 'https://leetcode.com/graphql/', postData: { text: JSON.stringify({ variables }) } },
    response: { status: 200, content: { text: JSON.stringify({ data }) } },
  });
  const code = '  console.log("accepted");\n';
  const detail = (id, timestamp, fields = {}) => entry({ submissionDetails: {
    id, timestamp, statusCode: 10, lang: { verboseName: 'JavaScript' }, code: 'old code',
    question: { titleSlug: 'two-sum', title: 'Two Sum' }, ...fields,
  } }, { submissionId: Number(id) });
  const capture = leetcodeCapture({ log: { entries: [
    entry({ userStatus: { username: 'learner', isSignedIn: true } }),
    detail('123', 1764547200),
    entry({ questionSubmissionList: { submissions: [{ id: '123', statusDisplay: 'Accepted', timestamp: 1764547200 }] } }, { questionSlug: 'two-sum' }),
    detail('124', 1764547200, { user: { username: 'learner' }, code }),
    detail('125', 1764547201, { user: { username: 'learner' }, statusCode: 11, code: 'rejected' }),
    detail('126', 1764547202, { user: { username: 'another' }, code: 'another person' }),
    detail('127', 1764547203, { code: 'missing owner' }),
  ] } }, 'learner');
  assert.deepEqual(capture.submissions.map(item => item.id), ['123', '124']);
  const linked = run(newWorkspace(), { type: 'connector', provider: 'leetcode', value: 'learner' }).state;
  const state = run(linked, { type: 'solution', id: 'two-sum', item: { language: 'JavaScript', code: 'manual code' }, requestId: randomUUID() }).state;
  const apply = (workspace, data) => applyAction(workspace, { type: 'leetcode-sync', capture: data }, { account: true, now: date });
  const synced = apply(state, capture);
  const record = synced.state.practice['two-sum'];
  assert.deepEqual(record.leetcode.solution, { submissionId: '124', at: '2025-12-01T00:00:00.000Z', language: 'JavaScript', code });
  assert.deepEqual(record.solutions, state.practice['two-sum'].solutions);
  assert.equal(synced.sync.updatedSolutions, 1);
  assert.equal(apply(synced.state, capture).sync.updatedSolutions, 0);
});

test('the curriculum seed contains exactly 8 templates, 163 days and 519 valid tasks', () => {
  assert.equal(curatedPlans.length, 8);
  const days = curatedPlans.flatMap(plan => validate(planSchema, plan).days);
  assert.equal(days.length, 163);
  assert.equal(days.flatMap(day => day.tasks).length, 519);
});

test('adoption is idempotent, snapshots are immutable, and progress waits for the next local day', () => {
  const tomorrow = new Date('2026-12-02T00:00:00Z');
  const initialDraft = run(newWorkspace(), { type: 'draft', plan: draft });
  const adopted = run(initialDraft.state, { type: 'adopt', id: initialDraft.id });
  const duplicate = run(adopted.state, { type: 'adopt', id: initialDraft.id });
  assert.equal(duplicate.id, adopted.id);
  const amended = run(duplicate.state, { type: 'draft', id: initialDraft.id, version: 1, plan: { ...draft, title: 'New title' } });
  assert.equal(amended.state.enrollments[0].plan.title, draft.title);
  assert.throws(() => run(amended.state, { type: 'draft', id: initialDraft.id, version: 1, plan: draft }), { status: 409 });
  const complete = day => ({ type: 'plan-task', id: adopted.id, task: 0, day, completed: true });
  assert.deepEqual(planSchedule(adopted.state.enrollments[0], 'UTC', date), { start: '2026-12-01', currentDay: 0 });
  const firstDay = run(amended.state, complete(0)).state;
  assert.deepEqual(planProgress(firstDay.enrollments[0]), { completed: 1, total: 2, completedDays: 1, nextDay: 1, percent: 50 });
  const duplicateCheck = run(firstDay, complete(0)).state;
  assert.equal(Object.values(duplicateCheck.events).length, 1);
  assert.throws(() => run(duplicateCheck, complete(1)), { status: 409 });
  assert.throws(() => run(duplicateCheck, { ...complete(1), completed: false }), { status: 409 });
  const done = run(duplicateCheck, complete(1), tomorrow).state;
  assert.equal(done.activePlan, null);
  assert.equal(planProgress(done.enrollments[0]).percent, 100);
  const reopened = run(done, { ...complete(1), completed: false }, tomorrow).state;
  assert.equal(reopened.activePlan, null);
  assert.equal(planProgress(reopened.enrollments[0]).nextDay, 1);
});

test('Flexible and Drip plans enroll together, report overlap, and sync solved work only on editable dates', () => {
  const start = new Date('2026-12-01T18:29:00Z');
  const nextDay = new Date('2026-12-01T18:30:00Z');
  const task = { kind: 'Practice', title: 'Solve Two Sum', minutes: 25, url: 'https://leetcode.com/problems/two-sum/' };
  const schedule = [0, 1].map(index => ({ topic: 'Hash maps ' + index, tasks: [task] }));
  const flexible = run(newWorkspace('Asia/Kolkata'), { type: 'draft', plan: { ...draft, days: schedule } }, start);
  const drip = run(flexible.state, { type: 'draft', plan: { ...draft, title: 'Daily hash maps', mode: 'drip', days: schedule } }, start);
  const first = run(drip.state, { type: 'adopt', id: flexible.id }, start);
  assert.deepEqual(overlappingPlanTasks(drip.state.drafts.find(plan => plan.id === drip.id), first.state.enrollments), [{ id: first.id, title: draft.title, matches: [task.title] }]);
  const second = run(first.state, { type: 'adopt', id: drip.id }, start);
  assert.equal(second.state.activePlan, first.id);
  assert.equal(second.state.enrollments.length, 2);
  const attempt = { type: 'attempt', item: { id: 'two-sum', status: 'Solved', provider: 'neetcode' }, requestId: randomUUID() };
  const dayOne = run(second.state, attempt, start).state;
  for (const entry of dayOne.enrollments) assert.deepEqual(Object.keys(entry.done), ['0:0']);
  const reopen = { type: 'plan-task', id: second.id, day: 0, task: 0, completed: false };
  assert.throws(() => run(dayOne, reopen, nextDay), { status: 409, message: 'Past days in Drip plans are read-only.' });
  const changed = run(dayOne, { ...reopen, id: first.id }, nextDay).state;
  const replay = run(changed, attempt, nextDay).state;
  assert.deepEqual(replay.enrollments.find(entry => entry.id === first.id).done, {});
  const dayTwo = run(replay, { ...attempt, requestId: randomUUID() }, nextDay).state;
  assert.ok(dayTwo.enrollments.every(entry => entry.completedAt && Object.keys(entry.done).length === 2));
  const { startDay, timezone, ...legacy } = second.state.enrollments[0];
  assert.deepEqual(planSchedule(legacy, 'Asia/Kolkata', nextDay), { start: '2026-12-01', currentDay: 1 });
  assert.deepEqual(planSchedule(second.state.enrollments[0], 'UTC', nextDay), { start: '2026-12-01', currentDay: 1 });
});

test('linked reading, study, and project completions update the plan checklist', () => {
  const readURL = 'https://example.com/queue-guide';
  const studyURL = 'https://example.com/queue-design';
  const template = run(newWorkspace(), { type: 'draft', plan: { ...draft, days: [{ topic: 'Queues', tasks: [
    { kind: 'Read', title: 'Read the queue guide', minutes: 10, url: readURL },
    { kind: 'Study', title: 'Study the queue design', minutes: 20, url: studyURL },
    { kind: 'Build', title: 'Build a queue', minutes: 30 },
  ] }] } });
  const adopted = run(template.state, { type: 'adopt', id: template.id });
  const read = applyAction(adopted.state, { type: 'article', id: 'queues', value: 'read', enabled: true }, { now: date, articleURL: readURL + '/#summary' }).state;
  const studied = run(read, { type: 'resource', item: { title: 'Queue design', url: studyURL, type: 'Guide', status: 'Completed' } }).state;
  const built = run(studied, { type: 'project', item: { title: 'Build a queue', status: 'Completed' } }).state;
  assert.equal(planProgress(built.enrollments[0]).percent, 100);
  assert.ok(built.enrollments[0].completedAt);
});

test('connector links are manual, host-validated, and separated across accounts', () => {
  assert.equal(normalizeConnector('leetcode', 'https://leetcode.com/u/example/?utm_source=test').url, 'https://leetcode.com/u/example/');
  assert.throws(() => normalizeConnector('leetcode', 'https://leetcode.com.evil.example/u/alex/'), { status: 400 });
  assert.throws(() => normalizeConnector('neetcode', 'https://neetcode.io@evil.example/alex'), { status: 400 });
  const first = newWorkspace();
  const second = newWorkspace();
  const saved = run(first, { type: 'connector', provider: 'neetcode', value: 'example' }).state;
  assert.equal(saved.connectors.neetcode.mode, 'manual');
  assert.deepEqual(second.connectors, {});
  assert.deepEqual(run(saved, { type: 'connector', provider: 'neetcode', value: '' }).state.connectors, {});
});

test('cross-provider attempts share a problem and preserve their provenance', () => {
  const item = { id: 'two-sum', status: 'Solved', minutes: 25, provider: 'leetcode' };
  const action = { type: 'attempt', item, requestId: randomUUID() };
  const first = run(newWorkspace(), action).state;
  const retry = run(first, action).state;
  const imported = run(retry, { type: 'attempt-import', items: [{ ...item, minutes: 5, provider: 'neetcode' }], requestId: randomUUID() }).state;
  assert.equal(summarize(imported, date).solved, 1);
  assert.equal(summarize(imported, date).minutes, 30);
  assert.deepEqual(imported.practice['two-sum'].attempts.map(row => row.source), ['imported', 'self_reported']);
});

test('local midnight and review scheduling remain deterministic', () => {
  assert.equal(localDay(date, 'Asia/Kolkata'), '2026-12-02');
  assert.deepEqual(reviewSchedule(0, 'Easy', '2026-12-02'), { stage: 2, due: '2026-12-05' });
  assert.deepEqual(reviewSchedule(4, 'Again', '2026-12-31'), { stage: 0, due: '2027-01-01' });
  const start = newWorkspace('Asia/Kolkata');
  const focus = run(start, { type: 'focus', id: focusTasks[0][0], completed: true }).state;
  assert.equal(summarize(focus, date).streak, 1);
  const added = run(focus, { type: 'card', item: { front: 'Why use a queue?', back: 'To absorb asynchronous bursts.' } });
  const action = { type: 'review', id: added.id, requestId: randomUUID(), rating: 'Good' };
  const reviewed = run(added.state, action).state;
  assert.equal(summarize(reviewed, date).due, 0);
  assert.throws(() => run(reviewed, { ...action, requestId: randomUUID() }), { status: 409 });
});

test('guest import copies plan, note and practice history without overwriting account data', () => {
  const adopted = run(newWorkspace('Asia/Kolkata'), { type: 'adopt', id: 'balanced30' });
  let guest = run(adopted.state, { type: 'plan-task', id: adopted.id, day: 0, task: 0, completed: true }).state;
  guest = run(guest, { type: 'draft', plan: draft }).state;
  const note = run(guest, { type: 'note', item: { title: 'Guest note', body: 'Delivery guarantees' } });
  guest = run(note.state, { type: 'note', item: { title: 'Another note', body: 'Retry policies' } }).state;
  const item = { id: 'two-sum', status: 'Solved', provider: 'leetcode', minutes: 12 };
  guest = run(guest, { type: 'attempt', item, requestId: randomUUID() }).state;
  guest = run(guest, { type: 'solution', id: item.id, item: { language: 'JavaScript', code: 'return 1;' }, requestId: randomUUID() }).state;
  guest = run(guest, { type: 'problem-save', id: item.id, saved: true }).state;

  const accountNote = run(newWorkspace('America/New_York'), { type: 'note', id: note.id, item: { title: 'Account edit', body: 'Keep this edit' } });
  const account = run(accountNote.state, { type: 'attempt', item: { ...item, status: 'Practicing', minutes: 3 }, requestId: randomUUID() }).state;
  const progress = validate(guestProgressSchema, { ...guest, timezone: guest.preferences.timezone });
  assert.equal(guestProgressToImport(progress, account).notes.length, 1);
  const action = { type: 'guest-import', owner: randomUUID(), progress };
  assert.throws(() => applyAction(account, action), error => error.status === 401);
  const copy = current => applyAction(current, action, { account: true, rankable: true, now: date }).state;
  const merged = copy(account);
  assert.equal(merged.preferences.timezone, 'America/New_York');
  assert.equal(merged.activePlan, adopted.id);
  assert.deepEqual(merged.enrollments[0].done, guest.enrollments[0].done);
  assert.equal(merged.enrollments[0].timezone, 'Asia/Kolkata');
  assert.equal(merged.drafts[0].id, guest.drafts[0].id);
  assert.deepEqual(merged.notes.map(entry => entry.title), ['Account edit', 'Another note']);
  assert.equal(merged.practice[item.id].attempts.length, 2);
  assert.equal(merged.practice[item.id].solutions[0].code, 'return 1;');
  assert.equal(merged.practice[item.id].saved, true);
  assert.equal(practiceStatus(merged.practice, item), 'Solved');
  assert.equal(summarize(merged, date).minutes, 15);
  assert.deepEqual(merged.xp, {});
  assert.deepEqual(copy(merged), merged);
});

test('a Reel reaction batch applies absolute Like and Save values without changing reading activity', () => {
  const id = 'a'.repeat(28);
  const start = run(newWorkspace(), { type: 'article', id, value: 'read', enabled: true }).state;
  const action = { type: 'article-reactions', owner: randomUUID(), changes: [
    { id, value: 'saved', enabled: true }, { id, value: 'liked', enabled: true },
    { id: 'b'.repeat(28), value: 'liked', enabled: false },
  ] };
  const updated = run(start, action).state;
  assert.equal(updated.version, start.version + 1);
  assert.deepEqual(updated.articles[id], { read: true, saved: true, liked: true });
  assert.deepEqual(run(updated, action).state.articles, updated.articles);
  assert.deepEqual(updated.events, start.events);
  assert.throws(() => run(start, { ...action, changes: [{ id, value: 'read', enabled: true }] }), { status: 400 });
});

test('qualified reading XP is idempotent and capped per UTC date', () => {
  const credited = (state, action) => applyAction(state, action, { now: date, rankable: true }).state;
  let state = run(newWorkspace(), { type: 'article', id: 'article-0', value: 'read', enabled: true }).state;
  assert.deepEqual(state.xp, {});
  for (let index = 0; index < 7; index++) {
    const id = 'article-' + index;
    const read = { type: 'article', id, value: 'read', enabled: true };
    state = credited(state, { type: 'article-open', id });
    state = credited(state, read);
    state = credited(state, read);
  }
  assert.equal(Object.values(state.xp).reduce((sum, row) => sum + row.points, 0), 25);
  assert.equal(Object.keys(state.xp).length, 7);
});

test('Vercel handler routes the API and rejects cross-origin mutations', async t => {
  const server = http.createServer(handler);
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => new Promise(resolve => server.close(resolve)));
  const base = 'http://127.0.0.1:' + server.address().port;
  const config = await fetch(base + '/api/handler?__route=config').then(response => response.json());
  assert.ok(config.battleModes.some(mode => mode.name === 'Tech quiz'));
  const response = await fetch(base + '/api/v1/workspace/actions', { method: 'POST', headers: { 'Content-Type': 'application/json', Origin: 'https://outside.example', 'X-DevGrowth-Request': '1' }, body: '{}' });
  assert.equal(response.status, 403);
  const protectedRoute = await fetch(base + '/api/v1/workspace');
  assert.ok([401, 503].includes(protectedRoute.status));
});
