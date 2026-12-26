import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { applyAction, newWorkspace } from '../shared/model.js';
import { mentorCapacity, mentorCodeParts, mentorContext, mentorLimits, mentorNote, mentorPrompt } from '../shared/mentor.js';

const now = new Date('2026-12-26T12:00:00Z');
const run = (state, action, date = now) => applyAction(state, action, { now: date });
const turn = (sessionId = randomUUID()) => ({ type: 'mentor-turn', sessionId, turnId: randomUUID(), mode: 'System design', question: 'Explain a rate limiter.', answer: 'Clarify the expected traffic and burst tolerance.', context: { role: 'Backend developer', experience: '2 years', plan: '', topic: '' } });

test('mentor sessions persist exchanges in order without awarding learning credit; retry is idempotent', () => {
  const state = newWorkspace();
  delete state.mentorSessions; // Existing accounts predate this feature.
  const action = turn();
  const first = run(state, action);
  assert.equal(first.id, action.sessionId);
  assert.equal(first.state.mentorSessions[0].turns.length, 1);
  assert.equal(state.mentorSessions, undefined);
  assert.deepEqual(first.state.xp, state.xp);
  assert.deepEqual(first.state.events, state.events);
  const retried = run(first.state, action);
  assert.equal(retried.id, first.id);
  assert.deepEqual(retried.state.mentorSessions, first.state.mentorSessions);
  const second = run(first.state, { ...turn(first.id), question: 'What happens during a Redis outage?' }, new Date('2026-12-26T13:00:00Z'));
  assert.equal(second.state.mentorSessions.length, 1);
  assert.deepEqual(second.state.mentorSessions[0].turns.map(item => item.question), [action.question, 'What happens during a Redis outage?']);
});

test('history limits reject excess work without silently deleting an older reply', () => {
  let state = newWorkspace();
  const action = turn();
  for (let index = 0; index < mentorLimits.turns; index++) state = run(state, index ? { ...action, turnId: randomUUID() } : action).state;
  assert.match(mentorCapacity(state.mentorSessions, state.mentorSessions[0]), /session is full/);
  assert.throws(() => run(state, { ...action, turnId: randomUUID() }), { status: 409 });
  assert.equal(run(state, action).state.mentorSessions[0].turns.length, mentorLimits.turns);
  while (state.mentorSessions.length < mentorLimits.sessions) state = run(state, turn()).state;
  assert.match(mentorCapacity(state.mentorSessions), /history is full/);
  assert.throws(() => run(state, turn()), { status: 409 });
  assert.equal(state.mentorSessions.length, mentorLimits.sessions);
});

test('a saved mentor note is stable, bounded and survives conversation deletion', () => {
  const action = turn(); const first = run(newWorkspace(), action);
  const note = mentorNote(first.state.mentorSessions[0].turns[0]);
  let state = run(first.state, note).state;
  state = run(state, note).state;
  assert.equal(state.notes.length, 1);
  assert.match(state.notes[0].body, /AI-generated explanation/);
  state = run(state, { type: 'mentor-session-delete', id: first.id }).state;
  assert.equal(state.mentorSessions.length, 0);
  assert.equal(state.notes.length, 1);
  const long = mentorNote({ id: randomUUID(), question: 'Q'.repeat(6000), answer: 'A'.repeat(14000) });
  assert.ok(long.item.body.length <= 10000);
  assert.ok(long.item.why.length <= 3000);
  assert.match(long.item.body, /Excerpt/);
});

test('context uses the actual pinned plan focus and displayed goal, excluding private workspace data', () => {
  let state = newWorkspace();
  const draft = run(state, { type: 'draft', plan: { title: 'Backend practice', goal: 'Prepare for interviews', category: 'Coding', level: 'Intermediate', mode: 'flexible', days: [{ topic: 'Redis counting', tasks: [{ title: 'Study counters', minutes: 20, kind: 'Study', url: '', source: '', page: '' }] }] } });
  const adopted = run(draft.state, { type: 'adopt', id: draft.id }); state = adopted.state;
  state.activePlan = adopted.id;
  state.preferences.interview = { role: 'Backend developer' }; state.preferences.experience = '2 years';
  state.notes.push({ id: 'secret', body: 'private workspace note' });
  const { data } = mentorContext(state, '', now);
  assert.deepEqual(data, { plan: 'Backend practice', topic: 'Redis counting', role: 'Backend developer', experience: '2 years' });
  assert.doesNotMatch(mentorPrompt('Explain counters', [], data), /private workspace note/);
  assert.equal(mentorContext({ ...state, activePlan: null }, '', now).data.plan, '');
});

test('follow-ups carry bounded conversation context and preserve the whole latest question', () => {
  const previous = [{ question: 'How does Two Sum work?', answer: 'Track seen values in a map.' }];
  const prompt = mentorPrompt('What about duplicates?', previous, { topic: 'Hash maps' });
  assert.match(prompt, /How does Two Sum work/); assert.match(prompt, /Track seen values/); assert.match(prompt, /topic: Hash maps/);
  assert.ok(prompt.endsWith('What about duplicates?'));
  const maximum = 'L'.repeat(6000);
  assert.equal(mentorPrompt(maximum, previous, { topic: 'Hash maps' }), maximum);
  assert.throws(() => mentorPrompt(maximum + 'L'), /6,000/);
  const longHistory = Array.from({ length: 12 }, () => ({ question: 'Q'.repeat(6000), answer: 'A'.repeat(10000) }));
  assert.ok(mentorPrompt('Last question', longHistory).length <= 6000);
  assert.ok(mentorPrompt('Last question', longHistory).endsWith('Last question'));
});

test('code fences retain their language and code for the native reply view', () => {
  assert.deepEqual(mentorCodeParts('Try a map.\n\n```js\nconst seen = new Map();\n```'), [{ type: 'text', text: 'Try a map.' }, { type: 'code', language: 'js', text: 'const seen = new Map();' }]);
});
