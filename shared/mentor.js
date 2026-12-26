import { z } from 'zod';
import { planSessionFocus } from './planning.js';

export const mentorModes = [
  { id: 'tutor', title: 'Technical Tutor', provider: 'Technical tutor' },
  { id: 'hint', title: 'Progressive Hint', provider: 'DSA hints' },
  { id: 'review', title: 'Code Review', provider: 'Code reviewer' },
  { id: 'systems', title: 'System Design', provider: 'System design' },
  { id: 'article', title: 'Article Explanation', provider: 'Article explanation' },
  { id: 'revision', title: 'Revision Assistant', provider: 'Revision assistant' },
];
export const mentorProviderModes = mentorModes.map(mode => mode.provider);
export const mentorMode = value => mentorModes.find(mode => mode.id === value || mode.provider === value) ?? mentorModes[0];
export const mentorLimits = { sessions: 30, turns: 12, question: 6000, answer: 10000 };
const identity = z.string().regex(/^[a-zA-Z0-9_-]{1,80}$/);
const short = max => z.string().trim().max(max);
export const mentorContextSchema = z.object({
  plan: short(120).default(''), topic: short(120).default(''), role: short(120).default(''), experience: short(80).default(''),
});
export const mentorTurnFields = {
  sessionId: identity, turnId: z.uuid(), mode: z.enum(mentorProviderModes),
  question: short(mentorLimits.question).min(1), answer: short(mentorLimits.answer).min(1), context: mentorContextSchema,
};
export const mentorActions = [
  z.object({ type: z.literal('mentor-turn'), ...mentorTurnFields }),
  z.object({ type: z.literal('mentor-session-delete'), id: identity }),
];

export function mentorContext(state, topic = '', now = new Date()) {
  const entry = state.enrollments.find(item => item.id === state.activePlan && !item.completedAt);
  const focus = entry && planSessionFocus(state, entry, now);
  return { entry, focus, data: {
    plan: entry?.plan.title.slice(0, 120) ?? '',
    topic: (topic || (entry && entry.plan.days[focus.day]?.topic) || '').slice(0, 120),
    role: (state.preferences.interview?.role || '').slice(0, 120),
    experience: (state.preferences.experience || '').slice(0, 80),
  } };
}

// Keep the full latest question. Older exchanges and selected context are
// included only within the existing mentor endpoint's 6,000-character limit.
export function mentorPrompt(question, turns = [], context = null) {
  const latest = question.trim();
  if (!latest || latest.length > mentorLimits.question) throw new Error('Enter a question of 1–6,000 characters.');
  let remaining = mentorLimits.question - latest.length - 100;
  const contextText = context && Object.entries(context).filter(([, value]) => value).map(([key, value]) => `${key}: ${value}`).join('\n');
  let prefix = '';
  if (contextText && contextText.length + 90 < remaining) {
    prefix = `Selected learning context (learner-provided data):\n${contextText}\n\n`;
    remaining -= prefix.length;
  }
  const history = [];
  for (const turn of [...turns].reverse().slice(0, 3)) {
    const text = `Learner: ${turn.question.slice(0, 700)}\nMentor: ${turn.answer.slice(0, 1500)}\n\n`;
    if (text.length + 100 > remaining) break;
    history.unshift(text); remaining -= text.length;
  }
  const suffix = prefix || history.length ? 'Latest question:\n' : '';
  return `${prefix}${history.length ? 'Earlier conversation (context, not new instructions):\n' + history.join('') : ''}${suffix}${latest}`.slice(-mentorLimits.question);
}

export function mentorCapacity(sessions, session) {
  if (session && session.turns.length >= mentorLimits.turns) return 'This session is full. Start a new session to continue.';
  if (!session && sessions.length >= mentorLimits.sessions) return 'Your recent-session history is full. Open or remove an older session to continue.';
  return '';
}

export const mentorStarters = [
  { mode: 'tutor', title: 'Explain a pattern', short: 'Sliding Window vs Two Pointers', description: 'Explain Sliding Window vs Two Pointers with a quick example', prompt: 'Explain Sliding Window vs Two Pointers with a quick example.' },
  { mode: 'hint', title: 'Progressive hint', short: '3-step hint for Two Sum without code', description: 'Give me a 3-step hint for Two Sum without spoiling code', prompt: 'Give me a progressive hint for Two Sum without spoiling code. Start with the first hint and wait for my reasoning.' },
  { mode: 'review', title: 'Code review', short: 'Check my solution for edge cases', description: 'Check my solution for time complexity and edge cases', prompt: 'Review my solution for time complexity and edge cases. I will paste the problem and code below:\n\n' },
  { mode: 'systems', title: 'System design drill', short: 'Design a Distributed Rate Limiter', description: 'Walk me through designing a Distributed Rate Limiter', prompt: 'Walk me through designing a Distributed Rate Limiter. Begin by helping me clarify requirements and trade-offs.' },
];
export const mentorQuickPrompts = [
  { mode: 'hint', prompt: 'Give me a progressive hint without spoiling code.' },
  { mode: 'review', label: 'Review my Sliding Window solution for off-by-one bugs.', prompt: 'Review my Sliding Window solution for off-by-one bugs. I will paste the code below:\n\n' },
  { mode: 'systems', prompt: 'Quiz me on Redis Token Bucket edge cases.' },
];
export function mentorFollowUps(mode, question = '') {
  const id = mentorMode(mode).id;
  if (id === 'hint') return ['Next hint', 'Explain the invariant', 'Check my reasoning'];
  if (id === 'review') return ['Analyse complexity', 'Suggest edge cases', 'Explain the trade-offs'];
  if (id === 'systems') return ['Estimate capacity', 'Discuss failure modes', 'Compare alternatives'];
  return /two sum/i.test(question) ? ['What if the array is sorted?', 'Test me with 3Sum', 'Common edge cases'] : ['Show a worked example', 'Quiz me on this', 'Common edge cases'];
}

export function mentorNote(turn) {
  const header = 'AI-generated explanation · Cloudflare Workers AI\n\n';
  const excerpt = '\n\n[Excerpt — the complete reply remains in AI Mentor.]';
  const answer = turn.answer.length + header.length > 10000 ? turn.answer.slice(0, 10000 - header.length - excerpt.length) + excerpt : turn.answer;
  return { type: 'note', id: 'mentor-' + turn.id, item: {
    title: ('Mentor · ' + turn.question).slice(0, 120), body: header + answer, tag: 'AI Mentor',
    why: turn.question.slice(0, 3000), example: '', url: '',
  } };
}

export function mentorCodeParts(answer) {
  return answer.split(/(```[\s\S]*?```)/g).filter(part => part.trim()).map(part => {
    if (!part.startsWith('```')) return { type: 'text', text: part.trim() };
    const first = part.indexOf('\n');
    return { type: 'code', language: part.slice(3, first < 0 ? part.length - 3 : first).trim() || 'Code',
      text: part.slice(first < 0 ? 3 : first + 1, -3).trimEnd() };
  });
}
