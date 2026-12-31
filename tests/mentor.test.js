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

test('Gemini keys are scoped to a single authenticated mentor request', async t => {
  const key = 'fixture-personal-key-123456';
  const payload = { mode: 'DSA hints', prompt: 'Give a hint', consent: true, gemini: { owner: 'alice', key } };
  const request = t.mock.method(globalThis, 'fetch', async () =>
    Response.json({ candidates: [{ content: { parts: [{ thought: true, text: 'private' }, { text: 'Use a map.' }] } }] }));
  await assert.rejects(askMentor(payload, { userId: 'bob' }), { status: 403 });
  await assert.rejects(askMentor(payload), { status: 403 });
  await assert.rejects(askMentor({ ...payload, consent: false }, { userId: 'alice' }), { status: 400 });
  assert.equal(request.mock.callCount(), 0);
  assert.deepEqual(await askMentor(payload, { userId: 'alice' }), { answer: 'Use a map.' });
  const [url, options] = request.mock.calls[0].arguments;
  assert.equal(new URL(url).hostname, 'generativelanguage.googleapis.com');
  assert.equal(options.headers['x-goog-api-key'], key);
  assert.equal((url + options.body).includes(key), false);
  assert.match(JSON.parse(options.body).systemInstruction.parts[0].text, /DSA hints/);
  request.mock.mockImplementation(async () => Response.json({ error: key }, { status: 429 }));
  await assert.rejects(askMentor(payload, { userId: 'alice' }), e => e.code === 'gemini_limit' && !e.message.includes(key));
  assert.equal(request.mock.callCount(), 2);
});
