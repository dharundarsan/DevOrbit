import assert from 'node:assert/strict';
import test from 'node:test';
import { applyAction, newWorkspace } from '../shared/model.js';
import { revisionOverview, revisionProblemId, revisionPrompt, revisionRetention } from '../shared/revision.js';
import { revisionDigest } from '../server/revision-push.js';

const now = new Date('2026-12-12T16:00:00Z');
const date = '2026-12-12';
const attempt = (slug, title, seconds, accepted = false, id) => ({ slug, title, at: new Date(+now - seconds * 1000).toISOString(), accepted, ...(id && { id }) });
const act = (state, action, options) => applyAction(state, action, { now, ...options });

test('an activity import groups submissions, ranks unsolved work first and preserves an existing schedule', () => {
  const initial = newWorkspace('Asia/Kolkata');
  delete initial.revision;
  const submissions = [attempt('two-sum', 'Two Sum', 40, true, '91'), attempt('3sum', '3Sum', 30), attempt('3sum', '3Sum', 15)];
  const imported = act(initial, { type: 'revision-import', submissions });
  assert.deepEqual(imported.revision, { added: 3, suggested: 2, possibleGap: false });
  assert.deepEqual(revisionOverview(imported.state, date).suggested.map(item => item.id), ['3sum', 'two-sum']);
  const queued = act(imported.state, { type: 'revision-add', id: '3sum' }).state;
  const review = { type: 'revision-rate', id: '3sum', mode: 'Quick Recall', rating: 'Good', requestId: crypto.randomUUID() };
  const rated = act(queued, review, { rankable: true }).state;
  assert.equal(act(rated, review, { rankable: true }).state.revision.items[1].history.length, 1);
  assert.throws(() => act(rated, { ...review, requestId: crypto.randomUUID() }), /no longer due/);
  const repeated = act(rated, { type: 'revision-import', submissions: [
    ...submissions, { ...submissions[2], id: '92' }, attempt('3sum', '3Sum', 5, true, '93'),
  ] });
  assert.equal(repeated.revision.added, 1);
  const item = revisionOverview(repeated.state, date).queue[0];
  assert.equal(item.due, '2026-12-19');
  assert.deepEqual(item.activity, { firstAt: submissions[1].at, latestAt: attempt('3sum', '3Sum', 5).at, attempts: 3, accepted: true });
  assert.equal(revisionRetention(revisionOverview(repeated.state, date).history)[0].percent, 100);
});

test('public sync and user activity imports deduplicate overlapping LeetCode rows and flag a disjoint full snapshot', () => {
  const linked = act(newWorkspace(), { type: 'connector', provider: 'leetcode', value: 'learner' }).state;
  const accepted = attempt('two-sum', 'Two Sum', 100, true, '91');
  const provider = (count, offset) => Array.from({ length: count }, (_, index) => ({
    titleSlug: 'three-sum-closest', title: '3Sum Closest', timestamp: +now / 1000 - offset - index, statusDisplay: 'Wrong Answer',
  }));
  const raw = { titleSlug: accepted.slug, title: accepted.title, timestamp: Date.parse(accepted.at) / 1000, statusDisplay: 'Accepted' };
  const sync = (state, recent) => act(state, { type: 'leetcode-sync' }, { account: true, leetcodeProgress: {
    handle: 'learner', questions: [], submissions: [accepted], publicData: { recentSubmissionList: recent },
  } });
  const imported = act(linked, { type: 'revision-import', submissions: { submissions: [raw] } }).state;
  const first = sync(imported, [raw, ...provider(19, 101)]);
  assert.equal(first.state.revision.items[0].activity.attempts, 1);
  assert.equal(first.state.revision.items[1].activity.attempts, 19);
  const repeated = sync(first.state, [raw, ...provider(19, 101)]);
  assert.equal(repeated.sync.revisionSuggestions, 0);
  assert.equal(repeated.sync.possibleRevisionGap, undefined);
  const next = sync(repeated.state, provider(20, 10));
  assert.equal(next.sync.possibleRevisionGap, true);
  assert.equal(next.state.revision.items[1].activity.attempts, 39);
});

test('manual problems accept regular LeetCode links and personal flashcards stay attached to the queue item', () => {
  assert.equal(revisionProblemId('https://leetcode.com/problems/two-sum/description/?envType=study-plan'), 'two-sum');
  assert.equal(revisionProblemId('https://leetcode.com.example.org/problems/two-sum/'), '');
  const queued = act(newWorkspace(), { type: 'revision-add', id: 'two-sum' }).state;
  const withNote = act(queued, { type: 'revision-note', id: 'two-sum', notes: 'Check before inserting.', question: 'Why look up first?', answer: 'So the same index is never reused.' }).state;
  assert.deepEqual(revisionPrompt(withNote.revision.items[0], 'Flashcards'), { question: 'Why look up first?', answer: 'So the same index is never reused.' });
  const removed = act(withNote, { type: 'revision-dismiss', id: 'two-sum' }).state;
  assert.equal(revisionOverview(removed, date).due.length, 0);
  const readded = act(removed, { type: 'revision-add', id: 'two-sum' }).state;
  assert.equal(revisionOverview(readded, date).due[0].notes, 'Check before inserting.');
});

test('the digest uses workspace local time and combines problem and flashcard work', () => {
  const queued = act(newWorkspace('Asia/Kolkata'), { type: 'revision-add', id: 'two-sum' }).state;
  const withCard = act(queued, { type: 'card', item: { front: 'Question', back: 'Answer' } }).state;
  assert.equal(revisionDigest(withCard, new Date('2026-12-12T15:29:00Z')), null);
  assert.deepEqual(revisionDigest(withCard, new Date('2026-12-12T15:30:00Z')), {
    day: date, body: '1 problem review due · 1 flashcard due', destination: 'session',
  });
  const disabled = act(withCard, { type: 'revision-digest', enabled: false, time: '21:00' }).state;
  assert.equal(revisionDigest(disabled, now), null);
});
