import test from 'node:test';
import assert from 'node:assert/strict';
import { applyAction, newWorkspace, normalizeConnector } from '../shared/model.js';

test('GitHub profiles normalize handles and direct profile URLs', () => {
  for (const value of ['octocat', '@octocat', 'https://github.com/octocat/']) {
    assert.deepEqual(normalizeConnector('github', value), { handle: 'octocat', url: 'https://github.com/octocat', mode: 'manual' });
  }
  for (const value of ['https://example.com/octocat', 'https://github.com/octocat/repo', 'https://github.com@evil.example/octocat', 'https://github.com:8443/octocat', '-invalid', 'invalid--name', 'https://github.com/octocat?tab=repositories']) {
    assert.throws(() => normalizeConnector('github', value), /GitHub/);
  }
});

test('GitHub profile links persist through shared workspace actions and disconnect cleanly', () => {
  const state = newWorkspace('UTC');
  const saved = applyAction(state, { type: 'connector', provider: 'github', value: '@octocat' }).state;
  assert.equal(saved.connectors.github.url, 'https://github.com/octocat');
  assert.equal(state.connectors.github, undefined);
  const updated = applyAction(saved, { type: 'connector', provider: 'github', value: 'another-user' }).state;
  assert.equal(updated.connectors.github.handle, 'another-user');
  assert.equal(applyAction(updated, { type: 'connector', provider: 'github', value: '' }).state.connectors.github, undefined);
});
