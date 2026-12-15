import test from 'node:test';
import assert from 'node:assert/strict';
import { decisionDestination, decisionTasks, localDecision } from '../shared/intelligence.js';
import { decide, parseDecision } from '../server/intelligence.js';

const valid = () => ({ answers: { decision: { type: 'choice', choice: 'database', confidence: .9, probabilities: { database: .9, backend: .02, frontend: .02, ai: .02, algorithms: .02, unknown: .02 } } } });
test('local routing is explicit about ambiguity and never invents model probabilities', () => {
  assert.equal(localDecision('navigation', 'show my coding problems').choice, 'coding');
  assert.equal(localDecision('topics', 'SQL indexing').choice, 'database');
  assert.equal(localDecision('mentor', 'give me a hint').choice, 'hint');
  assert.equal(localDecision('navigation', 'buy a bicycle').choice, 'unknown');
  const ambiguous = localDecision('navigation', 'find my notes and coding problems');
  assert.equal(ambiguous.matches.length, 2);
  assert.equal(ambiguous.confidence, null);
  assert.equal(ambiguous.probabilities, null);
  assert.equal(decisionDestination('navigation', 'https://evil.example'), null);
  assert.equal(decisionDestination('navigation', 'unknown'), null);
});
test('provider output must match the full bounded probability distribution', () => {
  assert.equal(parseDecision(valid(), 'topics').choice, 'database');
  for (const mutate of [
    a => { a.choice = 'arbitrary'; }, a => { a.confidence = 2; },
    a => { a.probabilities.database = .1; }, a => { delete a.probabilities.ai; },
    a => { a.probabilities.ai = -1; }, a => { a.choice = 'backend'; },
  ]) {
    const result = valid(); mutate(result.answers.decision);
    assert.throws(() => parseDecision(result, 'topics'));
  }
});
test('Clef adapter sends only supplied text and handles invalid or unavailable provider', async () => {
  const original = { ...process.env };
  process.env.ORBIT_INTELLIGENCE_ENABLED = 'true';
  process.env.CLOUDFLARE_ACCOUNT_ID = 'test';
  process.env.CLOUDFLARE_AI_TOKEN = 'test-token';
  const input = { task: 'topics', text: 'SQL indexes', consent: true };
  try {
    const result = await decide(input, async (url, options) => {
      assert.ok(url.endsWith('/@cf/cloudflare/clef'));
      const body = JSON.parse(options.body);
      assert.equal(body.state, input.text);
      assert.deepEqual(body.questions.decision.criteria, decisionTasks.topics.options);
      assert.equal(body.model, 'clef');
      return { ok: true, json: async () => ({ success: true, result: valid() }) };
    });
    assert.equal(result.source, 'Cloudflare Clef');
    await assert.rejects(decide(input, async () => { throw new Error('secret provider body'); }), /Clef is unavailable/);
    await assert.rejects(decide(input, async () => ({ ok: true, json: async () => ({ success: true, result: {} }) })), /invalid decision/);
    await assert.rejects(decide({ ...input, consent: false }), /./);
    process.env.ORBIT_INTELLIGENCE_ENABLED = 'false';
    await assert.rejects(decide(input), /not configured/);
  } finally {
    for (const key of ['ORBIT_INTELLIGENCE_ENABLED', 'CLOUDFLARE_ACCOUNT_ID', 'CLOUDFLARE_AI_TOKEN']) {
      if (original[key] === undefined) delete process.env[key]; else process.env[key] = original[key];
    }
  }
});
