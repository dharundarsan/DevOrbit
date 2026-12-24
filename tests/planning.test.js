import test from 'node:test';
import { homeJourney } from '../shared/home.js';
import assert from 'node:assert/strict';
import { applyAction, newWorkspace, planProgress } from '../shared/model.js';
import { activeLearningWindow, availablePlanTasks, buildPlanSession, defaultRoutine, learningReminder, learningRoutineSchema, planSuggestions, sessionBlockDone, taskIdentity } from '../shared/planning.js';
import { revisionDigest } from '../server/revision-push.js';

const now = new Date('2026-12-15T19:00:00Z');
const run = (state, action, date = now) => applyAction(state, action, { now: date });
const task = (title, minutes = 20) => ({ title, minutes, kind: 'Study', url: '', source: '', page: '' });
function start(mode = 'flexible') {
  const saved = run(newWorkspace(), { type: 'draft', plan: { title: 'Test plan', goal: 'Learn React', category: 'Coding', level: 'Beginner', mode,
    days: [0, 1, 2].map(index => ({ topic: 'Day ' + index, tasks: [task('Study A' + index), task('Study B' + index)] })) } });
  return run(saved.state, { type: 'adopt', id: saved.id });
}
const routine = () => ({ ...defaultRoutine(), windows: [{ id: 'evening', days: [1, 2, 3, 4, 5], start: '19:00', minutes: 120, remind: true }] });
const edit = (entry, day, tasks = entry.plan.days[day].tasks) => ({ type: 'plan-edit-day', id: entry.id, revision: entry.editVersion ?? 0, day, topic: 'Updated topic', tasks: tasks.map((task, i) => ({ ...task, id: task.id ?? taskIdentity(entry, day, i) })) });

test('Flexible permits editing today and future activities; future completion and Drip edits stay guarded', () => {
  const adopted = start();
  const entry = adopted.state.enrollments[0];
  const future = edit(entry, 2);
  future.tasks[0].title = 'Build a React dashboard';
  const edited = run(adopted.state, future).state;
  assert.equal(edited.enrollments[0].plan.days[2].tasks[0].title, 'Build a React dashboard');
  assert.throws(() => run(edited, { type: 'plan-task', id: entry.id, day: 2, task: 0, completed: true }), { status: 409 });
  assert.throws(() => run(edited, future), /changed elsewhere/);
  const drip = start('drip');
  assert.throws(() => run(drip.state, edit(drip.state.enrollments[0], 0)), /Only Flexible/);
});

test('reordering preserves completion and history, rejects stale task positions, and protects completed work', () => {
  const adopted = start();
  const entry = adopted.state.enrollments[0];
  let state = run(adopted.state, { type: 'plan-task', id: entry.id, day: 0, task: 0, taskId: entry.plan.days[0].tasks[0].id, completed: true }).state;
  const completed = state.enrollments[0];
  const reversed = edit(completed, 0, [...completed.plan.days[0].tasks].reverse());
  state = run(state, reversed).state;
  assert.deepEqual(Object.keys(state.enrollments[0].done), ['0:1']);
  assert.equal(planProgress(state.enrollments[0]).completed, 1);
  assert.equal(Object.values(state.events).filter(row => row.type === 'Plan task').length, 1);
  assert.throws(() => run(state, { type: 'plan-task', id: entry.id, day: 0, task: 0, taskId: entry.plan.days[0].tasks[0].id, completed: false }), /moved/);
  const remove = edit(state.enrollments[0], 0, [state.enrollments[0].plan.days[0].tasks[0]]);
  assert.throws(() => run(state, remove), /Completed activities/);
  assert.throws(() => run(state, { ...edit(state.enrollments[0], 0), tasks: [reversed.tasks[0], reversed.tasks[0]] }), /unique ID/);
});

test('legacy indexed completion migrates to identities without rewriting the original draft', () => {
  const adopted = start();
  const entry = adopted.state.enrollments[0];
  entry.plan.days.forEach(day => day.tasks.forEach(task => delete task.id));
  const state = run(adopted.state, { type: 'plan-task', id: entry.id, day: 0, task: 0, completed: true }).state;
  const updated = run(state, edit(state.enrollments[0], 0, [...state.enrollments[0].plan.days[0].tasks].map((task, i) => ({ ...task, id: 'legacy-0-' + i })).reverse())).state;
  assert.ok(updated.enrollments[0].done['0:1']);
  assert.ok(updated.events[`plan:${entry.id}:legacy-0-0`]);
  assert.equal(updated.events[`plan:${entry.id}:0:0`], undefined);
  assert.equal(updated.drafts[0].days[0].topic, 'Day 0');
});

test('custom long windows, overnight boundaries, week wrap and overlap validation', () => {
  const long = routine(); long.windows[0].minutes = 300;
  assert.equal(learningRoutineSchema.parse(long).windows[0].minutes, 300);
  assert.equal(learningRoutineSchema.safeParse({ ...long, windows: [...long.windows, { ...long.windows[0], id: 'overlap' }] }).success, false);
  const state = newWorkspace();
  state.preferences.learningRoutine = { ...defaultRoutine(), windows: [{ id: 'night', days: [6], start: '23:00', minutes: 180, remind: true }] };
  assert.equal(activeLearningWindow(state, new Date('2026-12-20T00:30:00Z')).remaining, 90);
  assert.equal(activeLearningWindow(state, new Date('2026-12-20T00:30:00Z')).day, '2026-12-19');
  assert.equal(activeLearningWindow(state, new Date('2026-12-20T02:00:00Z')), null);
  state.preferences.timezone = 'Asia/Kolkata';
  assert.equal(activeLearningWindow(state, new Date('2026-12-19T18:00:00Z')).remaining, 150);
});

test('sessions preserve eligible plan order, use one shared progress record and resume after reload', () => {
  const adopted = start();
  const entry = adopted.state.enrollments[0];
  let state = adopted.state;
  state.enrollments[0].plan.days[0].tasks.push({ ...task('Third task'), id: 'third' });
  const built = buildPlanSession(state, entry, 80, now);
  assert.equal(built.minutes, 60);
  assert.equal(built.blocks.filter(block => block.kind === 'task').length, 3);
  const begun = run(state, { type: 'plan-session-start', id: entry.id, minutes: 80 });
  state = run(begun.state, { type: 'plan-session-state', id: entry.id, sessionId: begun.id, status: 'paused' }).state;
  const resumed = run(JSON.parse(JSON.stringify(state)), { type: 'plan-session-start', id: entry.id, minutes: 80 });
  assert.equal(resumed.id, begun.id);
  assert.equal(resumed.state.planSessions.length, 1);
  assert.equal(resumed.state.planSessions[0].status, 'active');
  const block = resumed.state.planSessions[0].blocks[0];
  state = run(resumed.state, { type: 'plan-task', id: entry.id, day: block.day, task: block.task, taskId: block.taskId, completed: true }).state;
  assert.equal(sessionBlockDone(state, state.enrollments[0], block, state.planSessions[0]), true);
  assert.equal(planProgress(state.enrollments[0]).completed, 1);
  assert.equal(availablePlanTasks(state, entry, now).some(item => item.day > 0), false);
});

test('session budgets include breaks and do not skip a large prerequisite to fill spare time', () => {
  const adopted = start(); const entry = adopted.state.enrollments[0];
  entry.plan.days[0].tasks = [task('A', 50), task('B', 35), task('C', 20)];
  const built = buildPlanSession(adopted.state, entry, 120, now);
  assert.equal(built.minutes, 115);
  assert.equal(built.blocks[1].kind, 'break');
  assert.equal(built.blocks.reduce((sum, block) => sum + block.minutes, 0) <= 120, true);
  entry.plan.days[0].tasks = [task('Large prerequisite', 100), task('Small dependent task', 10)];
  assert.equal(buildPlanSession(adopted.state, entry, 30, now).blocks.length, 0);
});

test('reminders use one selected plan, respect quiet hours, snooze, skip and started sessions', () => {
  const adopted = start();
  let state = run(adopted.state, { type: 'learning-routine', values: routine() }).state;
  assert.equal(learningReminder(state, now).enrollmentId, adopted.id);
  assert.equal(learningReminder(state, new Date('2026-12-15T18:59:00Z')), null);
  state = run(state, { type: 'plan-reminder', windowKey: '2026-12-15:evening', action: 'snooze' }).state;
  assert.equal(learningReminder(state, new Date('2026-12-15T19:14:00Z')), null);
  assert.equal(learningReminder(state, new Date('2026-12-15T19:15:00Z')).snoozed, true);
  state = run(state, { type: 'plan-session-start', id: adopted.id, minutes: 60 }, new Date('2026-12-15T19:15:00Z')).state;
  assert.equal(learningReminder(state, new Date('2026-12-15T19:16:00Z')), null);
  assert.throws(() => run(state, { type: 'plan-session-start', id: adopted.id, minutes: 120 }, new Date('2026-12-15T20:00:00Z')), /Only 60 minutes/);
  const skipped = run(adopted.state, { type: 'learning-routine', values: routine() }).state;
  assert.equal(learningReminder(run(skipped, { type: 'plan-reminder', windowKey: '2026-12-15:evening', action: 'skip' }).state, now), null);
  skipped.preferences.learningRoutine.quiet = { enabled: true, start: '18:00', end: '20:00' };
  assert.equal(learningReminder(skipped, now), null);
});

test('plan reminders take over the standalone revision digest only when opted in', () => {
  const adopted = start();
  const queued = run(adopted.state, { type: 'revision-add', id: 'two-sum' }).state;
  assert.ok(revisionDigest(queued, new Date('2026-12-15T21:00:00Z')));
  queued.preferences.learningRoutine = routine();
  assert.equal(revisionDigest(queued, new Date('2026-12-15T21:00:00Z')), null);
});

test('Flexible plans can append future days without changing their original template or completed work', () => {
  const adopted = start(); const entry = adopted.state.enrollments[0];
  const changed = run(adopted.state, { type: 'plan-edit-day', id: entry.id, revision: 0, day: 3, topic: 'New future topic', tasks: [{ ...task('Build the project'), id: 'new-task' }] }).state;
  assert.equal(changed.enrollments[0].plan.days.length, 4);
  assert.equal(changed.drafts[0].days.length, 3);
  assert.throws(() => run(changed, { type: 'plan-edit-day', id: entry.id, revision: 1, day: 6, topic: 'Skipped days', tasks: [{ ...task('Invalid'), id: 'invalid' }] }), /in order/);
});

test('review suggestions match the plan and a selected review updates its existing review record', () => {
  const adopted = start();
  const related = run(adopted.state, { type: 'card', item: { front: 'What is React state?', back: 'Component memory.', topic: 'React' } });
  const unrelated = run(related.state, { type: 'card', item: { front: 'How do TCP handshakes work?', back: 'SYN, SYN-ACK, ACK.', topic: 'Networking' } });
  const entry = unrelated.state.enrollments[0];
  const suggestions = planSuggestions(unrelated.state, entry, now);
  assert.deepEqual(suggestions.map(item => item.id), [related.id]);
  const session = run(unrelated.state, { type: 'plan-session-start', id: entry.id, minutes: 30, review: { id: related.id, type: 'flashcard' } });
  assert.equal(session.state.planSessions[0].blocks[0].kind, 'review');
  const rated = run(session.state, { type: 'review', id: related.id, rating: 'Good', requestId: crypto.randomUUID() }).state;
  assert.equal(sessionBlockDone(rated, entry, session.state.planSessions[0].blocks[0], session.state.planSessions[0]), true);
  assert.equal(planProgress(rated.enrollments[0]).completed, 0);
});

test('Today tracks partial progress, a finished selected day and reopening a task', () => {
  const { state, id } = start();
  const mark = (workspace, task, completed) => run(workspace, { type: 'plan-task', id, day: 0, task, completed }).state;
  const partial = mark(state, 0, true);
  const first = homeJourney(partial, null, now);
  assert.equal(first.nodes[0].completed, 1);
  assert.equal(first.nodes[0].total, 2);
  assert.equal(first.progress.completedDays, 0);
  const done = mark(partial, 1, true);
  const path = homeJourney(done, null, now);
  assert.equal(path.nodes[0].selected, true);
  assert.equal(path.nodes[0].complete, true);
  assert.equal(path.progress.completedDays, 1);
  assert.equal(path.status, 'Complete');
  assert.equal(homeJourney(mark(done, 0, false), null, now).nodes[0].complete, false);
});

test('Today prefers the pinned plan, falls back to recent work, and keeps Daily Focus separate', () => {
  const { state, id } = start();
  const older = state.enrollments[0];
  const recent = { ...older, id: 'recent', done: { '0:0': new Date(now.getTime() + 1000).toISOString() } };
  state.enrollments.push(recent);
  assert.equal(homeJourney(state, null, now).entry.id, id);
  assert.equal(homeJourney(state, { focus: true }, now).entry, undefined);
  assert.equal(state.activePlan, id);
  state.activePlan = null;
  assert.equal(homeJourney(state, null, now).entry.id, recent.id);
  recent.completedAt = now.toISOString();
  assert.equal(homeJourney(state, null, now).entry.id, id);
});
