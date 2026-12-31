import { AppError } from '../shared/model.js';

const endpoint = 'https://generativelanguage.googleapis.com/v1beta/models/gemini-3.1-flash-lite:generateContent';

export async function geminiAnswer(key, instructions, prompt, signal) {
  const timeout = AbortSignal.timeout(28000);
  try {
    const response = await fetch(endpoint, {
      method: 'POST', redirect: 'error',
      signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: instructions }] },
        contents: [{ role: 'user', parts: [{ text: prompt }] }],
        generationConfig: { maxOutputTokens: 1200 },
      }),
    });
    if ([400, 401, 403].includes(response.status)) {
      throw new AppError(400, 'Gemini rejected the request. Check your key and model access.', 'gemini_rejected');
    }
    if (response.status === 429) {
      throw new AppError(429, 'Gemini quota reached. Check your Google project limits or try later.', 'gemini_limit');
    }
    if (response.ok) {
      const parts = (await response.json()).candidates?.[0]?.content?.parts;
      const answer = parts?.filter(part => !part.thought && typeof part.text === 'string')
        .map(part => part.text).join('').trim();
      if (answer && !answer.includes(key)) return { answer };
    }
  } catch (error) {
    if (error instanceof AppError) throw error;
    // Never pass through provider diagnostics or request headers.
  }
  throw new AppError(503, 'Gemini could not answer. Try again shortly.');
}
