import test from 'node:test';
import assert from 'node:assert/strict';
import { applyAction, newWorkspace } from '../shared/model.js';
import { blankProject, filterProjects, githubRepository, projectFromTemplate, projectItem, projectProgress, projectStats, suggestedProjectSteps } from '../shared/projects.js';

const before = new Date('2026-12-25T12:00:00Z');
const later = new Date('2026-12-25T14:00:00Z');
const run = (state, action, now = before) => applyAction(state, action, { now });

test('creating and editing a project preserves stable milestones and returns the detail identifier', () => {
  const created = run(newWorkspace(), { type: 'project', item: projectFromTemplate('rate-limiter') });
  assert.equal(created.state.projects.length, 1);
  assert.equal(created.id, created.state.projects[0].id);
  const project = created.state.projects[0];
  const checked = { ...projectItem(project), notes: 'Test failure cases', milestones: project.milestones.map((item, i) => ({ ...item, completed: i === 0 })) };
  const state = run(created.state, { type: 'project', id: created.id, item: checked }, later).state;
  assert.equal(state.projects[0].createdAt, before.toISOString());
  assert.equal(state.projects[0].updatedAt, later.toISOString());
  assert.deepEqual(state.projects[0].milestones.map(item => item.id), project.milestones.map(item => item.id));
  assert.deepEqual(projectProgress(state.projects[0]), { total: 4, completed: 1, percent: 25 });
  assert.equal(state.projects[0].notes, 'Test failure cases');
  assert.equal(project.milestones[0].completed, false, 'the previous workspace is immutable');
});

test('legacy projects render with defaults and older client updates retain new project details', () => {
  const legacy = run(newWorkspace(), { type: 'project', item: { title: 'Old build', goal: 'Learn queues', url: '', status: 'Backlog', reflection: 'Keep this reflection' } });
  assert.equal(projectItem(legacy.state.projects[0]).reflection, 'Keep this reflection');
  assert.deepEqual(projectItem(legacy.state.projects[0]).milestones, []);
  const detailed = run(legacy.state, { type: 'project', id: legacy.id, item: { ...projectItem(legacy.state.projects[0]), ...projectFromTemplate('cli-sync') } });
  const updated = run(detailed.state, { type: 'project', id: legacy.id, item: { title: 'Renamed build', status: 'In progress', goal: 'Learn queues', url: '', reflection: 'Still here' } }).state;
  assert.equal(updated.projects[0].milestones.length, 5);
  assert.deepEqual(updated.projects[0].techStack, ['TypeScript', 'Node']);
  assert.equal(updated.projects[0].reflection, 'Still here');
  assert.throws(() => run(updated, { type: 'project', id: 'missing', item: blankProject() }));
});

test('project validation rejects unsafe links, duplicate milestones, invalid hours and foreign plans', () => {
  const item = projectFromTemplate('rate-limiter');
  for (const change of [
    { milestones: [item.milestones[0], item.milestones[0]] },
    { estimatedHours: -1 }, { hoursLogged: Number.NaN },
    { milestones: [{ ...item.milestones[0], hours: -1 }] },
    { references: [{ id: 'ref', title: 'Bad URL', url: 'javascript:alert(1)' }] },
    { references: [{ id: 'ref', title: 'Credentials', url: 'https://name:password@example.com' }] },
    { planId: 'another-account-plan' },
  ]) assert.throws(() => run(newWorkspace(), { type: 'project', item: { ...item, ...change } }));
  assert.equal(newWorkspace().projects.length, 0, 'sample content is never seeded into a workspace');
});

test('board filters and metrics reflect saved status, checked steps, unique repositories and logged time', () => {
  const projects = [
    { ...projectFromTemplate('cli-sync'), id: 'cli', status: 'In progress', url: 'https://github.com/acme/cli', hoursLogged: 2.5 },
    { ...projectFromTemplate('markdown-editor'), id: 'editor', status: 'In progress', url: 'https://github.com/acme/editor', hoursLogged: 3 },
    { ...projectFromTemplate('query-visualizer'), id: 'sql', status: 'Completed', url: 'https://github.com/acme/editor', hoursLogged: 9 },
    { ...projectFromTemplate('rate-limiter'), id: 'limiter' },
  ];
  projects[0].milestones[0].completed = true;
  assert.deepEqual(projectStats(projects), { active: 2, completed: 1, backlog: 1, repos: 2, hours: 14.5, steps: 1, total: 9 });
  assert.deepEqual(filterProjects(projects, { query: 'cli TypeScript' }).map(item => item.id), ['cli']);
  assert.deepEqual(filterProjects(projects, { status: 'Backlog', track: 'System Design', stack: 'Redis' }).map(item => item.id), ['limiter']);
  assert.equal(filterProjects(projects, { query: 'not present' }).length, 0);
  assert.equal(githubRepository('https://github.com/acme/repo.git'), 'acme/repo');
  assert.equal(githubRepository('https://github.com.evil.example/acme/repo'), '');
  assert.equal(githubRepository('https://name:password@github.com/acme/repo'), '');
  const added = suggestedProjectSteps(projects[0]);
  assert(added.length > 0);
  assert.equal(suggestedProjectSteps({ ...projects[0], milestones: [...projects[0].milestones, ...added] }).length, 0);
});

test('completing projects keeps the existing plan completion and idempotent XP behavior', () => {
  const draft = run(newWorkspace(), { type: 'draft', plan: { title: 'Build project plan', category: 'Custom', level: 'Intermediate', days: [{ topic: 'Ship', tasks: [{ kind: 'Build', title: 'Distributed Rate Limiter', minutes: 60, page: 'projects' }] }] } });
  const adopted = run(draft.state, { type: 'adopt', id: draft.id });
  const created = run(adopted.state, { type: 'project', item: { ...projectFromTemplate('rate-limiter'), status: 'Completed' } });
  assert(created.state.enrollments[0].done['0:0']);
  const updated = run(created.state, { type: 'project', id: created.id, item: { ...projectItem(created.state.projects[0]), notes: 'Documented failures.' } }, later).state;
  assert.deepEqual(updated.xp, created.state.xp);
  assert.equal(updated.projects[0].milestones.filter(item => item.completed).length, 0, 'status changes do not invent checked milestones');
  const removed = run(updated, { type: 'project-delete', id: created.id }).state;
  assert.equal(removed.projects.length, 0);
  assert(removed.enrollments[0].done['0:0'], 'removing a project preserves completed plan history');
});
