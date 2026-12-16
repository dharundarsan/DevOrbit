import test from 'node:test';
import assert from 'node:assert/strict';
import { applyAction, newWorkspace, guestProgressSchema, guestProgressToImport } from '../shared/model.js';
import { emptyReflection, practiceRows, practiceTarget } from '../shared/practice-experience.js';
import { routineSummary } from '../shared/planning.js';

test('quick logging deduplicates problem links, removes tracking parameters and rejects unsafe URLs', () => {
  assert.equal(practiceTarget('https://leetcode.com/problems/two-sum/?ref=test#solution').id, practiceTarget('Two Sum').id);
  assert.equal(practiceTarget('https://leetcode.com/problems/two-sum/?ref=test').url, 'https://leetcode.com/problems/two-sum/');
  assert.throws(() => practiceTarget('http://example.com/problem/1'), /HTTPS/);
  assert.throws(() => practiceTarget(''), /Enter/);
  assert.notEqual(practiceTarget('https://codeforces.com/problemset/problem/1/A').id, practiceTarget('https://example.com/problemset/problem/1/A').id);
  const long = 'https://example.com/problems/' + 'very-long-title-'.repeat(10);
  assert.ok(practiceTarget(long + 'a').id.length <= 80);
  assert.notEqual(practiceTarget(long + 'a').id, practiceTarget(long + 'b').id);
});

test('reflections persist, update one problem, supply revision answers and survive guest transfer', () => {
  const input = { type: 'practice-reflection', id: 'two-sum', values: { ...emptyReflection, title: 'Two Sum', pattern: 'Hash map', invariant: 'Store earlier values before looking up the complement.', gotcha: 'Never reuse an index.' } };
  const first = applyAction(newWorkspace(), input).state;
  const updated = applyAction(first, { ...input, values: { ...input.values, time: 'O(n)' } }).state;
  assert.equal(Object.keys(updated.practice).length, 1);
  assert.equal(updated.revision.items.length, 1);
  assert.match(updated.revision.items[0].answer, /Never reuse an index/);
  const guest = guestProgressSchema.parse({ ...updated, timezone: updated.preferences.timezone });
  const current = newWorkspace();
  const incoming = guestProgressToImport(guest, current);
  assert.equal(incoming.practice['two-sum'].reflection.time, 'O(n)');
  const imported = applyAction(current, { type: 'guest-import', owner: '123e4567-e89b-42d3-a456-426614174000', progress: incoming }, { account: true });
  assert.equal(practiceRows(imported.state)[0].status, 'Solved');
});

test('weekly capacity and next study window use the selected timezone and weekday', () => {
  const state = newWorkspace(); state.preferences.timezone = 'UTC';
  const value = { windows: [{ id: 'weekdays', days: [1, 2, 3, 4, 5], start: '19:00', minutes: 60, remind: false }], review: true, quiet: { enabled: false, start: '22:00', end: '07:00' } };
  const summary = routineSummary(state, value, new Date('2026-12-16T12:00:00Z'));
  assert.equal(summary.minutes, 300);
  assert.equal(summary.windows, 5);
  assert.equal(summary.next, 'Today at 19:00');
});
