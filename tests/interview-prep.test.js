import test from 'node:test';
import assert from 'node:assert/strict';
import { applyAction, newWorkspace } from '../shared/model.js';
import { curatedPlans } from '../shared/catalog.js';
import { homeJourney } from '../shared/home.js';
import { availablePlanTasks, buildPlanSession, planSessionFocus } from '../shared/planning.js';
import { learningTask, planDisplayTitle, planDurationNote } from '../shared/learning-flow.js';
import { interviewCountdown, mockScenario, rolePreparation } from '../shared/interview-prep.js';

const start = new Date('2026-12-05T12:00:00Z');
const now = new Date('2026-12-15T12:00:00Z');
function catchUpFixture() {
  let { state, id } = applyAction(newWorkspace(), { type: 'adopt', id: 'dsa21' }, { now: start });
  for (let task = 0; task < 3; task++) state = applyAction(state, { type: 'plan-task', id, day: 0, task, completed: true }, { now: start }).state;
  return { state, id, entry: state.enrollments[0] };
}

test('Today and session focus agree on catch-up Day 2 while keeping calendar Day 11 explicit', () => {
  const { state, entry } = catchUpFixture();
  const journey = homeJourney(state, null, now, { followSession: true });
  const preview = buildPlanSession(state, entry, 60, now);
  assert.equal(journey.today, 10);
  assert.equal(journey.index, 1);
  assert.equal(journey.sessionFocus.catchUp, true);
  assert.equal(preview.blocks[0].day, journey.index);
  assert.equal(entry.plan.days[journey.index].topic, 'Hash map counting');
  const selected = homeJourney(state, { key: journey.key, index: 10 }, now, { followSession: true });
  assert.equal(selected.tasks[0].title, 'Review Window invariants in the roadmap');
  assert.equal(selected.sessionFocus.day, 1);
});

test('paused sessions keep their day across midnight and Drip never catches up read-only work', () => {
  const { state, id } = catchUpFixture();
  const started = applyAction(state, { type: 'plan-session-start', id, minutes: 60 }, { now });
  const paused = applyAction(started.state, { type: 'plan-session-state', id, sessionId: started.id, status: 'paused' }, { now }).state;
  const next = new Date('2026-12-16T12:00:00Z');
  assert.equal(homeJourney(paused, null, next, { followSession: true }).index, 1);
  assert.equal(planSessionFocus(paused, paused.enrollments[0], next).calendarDay, 11);
  const drip = structuredClone(state.enrollments[0]); drip.plan.mode = 'drip';
  assert.equal(planSessionFocus(state, drip, now).day, 10);
  assert(availablePlanTasks(state, drip, now).every(task => task.day === 10));
});

test('legacy roadmap tasks resolve to a direct lesson without changing task identity or progress', () => {
  const { entry } = catchUpFixture();
  const original = { ...entry.plan.days[1].tasks[0], title: 'Review Hash map counting in the roadmap', url: 'https://neetcode.io/roadmap' };
  const resource = learningTask(entry.plan, 1, original);
  assert.equal(resource.url, 'https://www.hello-algo.com/en/chapter_hashing/hash_map/');
  assert.equal(resource.id, original.id);
  assert.equal(resource.minutes, original.minutes);
  assert.equal(original.url, 'https://neetcode.io/roadmap');
  const custom = { ...original, url: 'https://example.com/my-lesson' };
  assert.equal(learningTask(entry.plan, 1, custom), custom);
});

test('the starter sprint has 21 days and extended copies report every scheduled day', () => {
  const sprint = curatedPlans.find(plan => plan.id === 'dsa21');
  assert.equal(sprint.days.length, 21);
  assert.equal(planDisplayTitle(sprint), '21-Day DSA Pattern Sprint');
  assert.equal(planDurationNote(sprint), '');
  const extended = { ...sprint, days: [...sprint.days, ...sprint.days.slice(0, 5)] };
  assert.equal(planDisplayTitle(extended), 'DSA Pattern Sprint · 26 days');
  assert.match(planDurationNote(extended), /Originally 21 days.*26 days \(5 added days\)/);
});

test('interview preferences persist alongside existing settings and reject invalid roles and dates', () => {
  const interview = { role: 'Backend engineer', date: '2026-12-30' };
  const initial = newWorkspace();
  const state = applyAction(initial, { type: 'preferences', values: { ...initial.preferences, dailyMinutes: 45, interview } }, { now }).state;
  assert.deepEqual(state.preferences.interview, interview);
  const { interview: unused, ...settingsForm } = state.preferences;
  const updated = applyAction(state, { type: 'preferences', values: { ...settingsForm, stack: 'Node.js' } }, { now }).state;
  assert.deepEqual(updated.preferences.interview, interview);
  assert.equal(updated.preferences.dailyMinutes, 45);
  assert.throws(() => applyAction(state, { type: 'preferences', values: { ...state.preferences, interview: { role: 'Unknown', date: '2026-12-30' } } }));
  assert.throws(() => applyAction(state, { type: 'preferences', values: { ...state.preferences, interview: { role: 'Backend engineer', date: '2026-02-30' } } }));
  assert.equal(interviewCountdown(interview.date, '2026-12-15'), 15);
  assert.equal(rolePreparation(interview.role)[1].path, '/app/roadmaps?path=backend');
  assert.equal(rolePreparation('Frontend engineer')[1].path, '/app/roadmaps?path=frontend');
  assert.notEqual(mockScenario('Frontend engineer').title, mockScenario('Backend engineer').title);
});
