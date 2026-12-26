import assert from 'node:assert/strict';
import test from 'node:test';
import { askMentor } from '../server/content.js';

test('the mentor uses Gemma on Cloudflare and stops at the free daily limit', async t => {
  process.env.CLOUDFLARE_ACCOUNT_ID = 'test-account';
  process.env.CLOUDFLARE_AI_TOKEN = 'test-token';
  let upstream = Response.json({
    success: true,
    result: { choices: [{ message: { content: 'Try tracking what you have seen.' } }] },
  });
  const request = t.mock.method(globalThis, 'fetch', async () => upstream);
  const question = { mode: 'DSA hints', prompt: 'Can you give me a hint?', consent: true };

  await assert.rejects(askMentor({ ...question, consent: false }), { status: 400 });
  assert.equal(request.mock.callCount(), 0);
  assert.deepEqual(await askMentor(question), { answer: 'Try tracking what you have seen.' });

  const [url, options] = request.mock.calls[0].arguments;
  assert.equal(url, 'https://api.cloudflare.com/client/v4/accounts/test-account/ai/run/@cf/google/gemma-4-26b-a4b-it');
  assert.equal(options.headers.Authorization, 'Bearer test-token');
  const body = JSON.parse(options.body);
  assert.match(body.messages[0].content, /DSA hints/);
  assert.deepEqual(body.messages[1], { role: 'user', content: question.prompt });

  upstream = Response.json({ success: false, errors: [{ code: 3036 }] }, { status: 429 });
  await assert.rejects(askMentor(question), { status: 429, code: 'mentor_daily_limit' });
  assert.equal(request.mock.callCount(), 2);
});

test('system-design mode uses the existing provider and propagates cancellation', async t => {
  process.env.CLOUDFLARE_ACCOUNT_ID = 'test-account';
  process.env.CLOUDFLARE_AI_TOKEN = 'test-token';
  const controller = new AbortController();
  const request = t.mock.method(globalThis, 'fetch', async (_url, options) => {
    const body = JSON.parse(options.body);
    assert.match(body.messages[0].content, /Selected teaching mode: System design/);
    assert.match(body.messages[0].content, /clarify requirements, scale and failure cases/);
    assert.equal(body.store, false);
    assert.equal(body.max_completion_tokens, 800);
    controller.abort();
    assert.equal(options.signal.aborted, true);
    throw new Error('Request cancelled: provider details must not escape.');
  });
  await assert.rejects(askMentor({ mode: 'System design', prompt: 'Help me design a rate limiter.', consent: true }, { signal: controller.signal }), { status: 503, message: 'The mentor could not answer. Try again shortly.' });
  assert.equal(request.mock.callCount(), 1);
});
