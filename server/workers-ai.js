import { AppError } from '../shared/model.js';

export const mentorModel = '@cf/google/gemma-4-26b-a4b-it';
export const mentorConfigured = () => Boolean(process.env.CLOUDFLARE_ACCOUNT_ID && process.env.CLOUDFLARE_AI_TOKEN);

export async function workersAnswer(instructions, prompt, signal) {
  const accountId = encodeURIComponent(process.env.CLOUDFLARE_ACCOUNT_ID);
  try {
    const response = await fetch(`https://api.cloudflare.com/client/v4/accounts/${accountId}/ai/run/${mentorModel}`, {
      method: 'POST', signal: signal?AbortSignal.any([signal,AbortSignal.timeout(28000)]):AbortSignal.timeout(28000),
      headers: { Authorization: 'Bearer ' + process.env.CLOUDFLARE_AI_TOKEN, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        messages: [{ role: 'system', content: instructions }, { role: 'user', content: prompt }],
        store: false, max_completion_tokens: 800, chat_template_kwargs: { enable_thinking: false },
      }),
    });
    const data = await response.json();
    if (response.status === 429 && data?.errors?.some(error => error.code === 3036)) {
      throw new AppError(429, 'The AI mentor has reached its free daily limit. Try again after the daily reset.', 'mentor_daily_limit');
    }
    if (response.ok && data?.success) {
      const answer = data.result?.choices?.[0]?.message?.content ?? data.result?.response;
      if (typeof answer === 'string' && answer.trim()) return { answer: answer.trim() };
    }
  } catch (error) {
    if (error instanceof AppError) throw error;
    // The provider error body may contain submitted text.
  }
  throw new AppError(503, 'The mentor could not answer. Try again shortly.');
}
