import { z } from 'zod';
import { distinctFlashcards } from './flashcard-identity.js';

const time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Use a time in HH:MM format.');
const identity = z.string().regex(/^[a-zA-Z0-9_-]{1,80}$/);
export const minutesAt = value => Number(value.slice(0, 2)) * 60 + Number(value.slice(3));
export const defaultRoutine = () => ({ windows: [], review: true, quiet: { enabled: true, start: '22:00', end: '07:00' } });
export const learningRoutineSchema = z.object({
  windows: z.array(z.object({ id: identity, days: z.array(z.number().int().min(0).max(6)).min(1).max(7),
    start: time, minutes: z.number().int().min(5).max(1440), remind: z.boolean() })).max(14),
  review: z.boolean().default(true),
  quiet: z.object({ enabled: z.boolean(), start: time, end: time }).default({ enabled: true, start: '22:00', end: '07:00' }),
}).superRefine((routine, ctx) => {
  const ids = new Set();
  const ranges = [];
  routine.windows.forEach((window, index) => {
    if (ids.has(window.id)) ctx.addIssue({ code: 'custom', path: ['windows', index], message: 'Each window needs a unique ID.' });
    ids.add(window.id);
    if (new Set(window.days).size !== window.days.length) ctx.addIssue({ code: 'custom', path: ['windows', index, 'days'], message: 'Choose each day once.' });
    for (const day of window.days) {
      const start = day * 1440 + minutesAt(window.start);
      const end = start + window.minutes;
      if (ranges.some(([a, b]) => [-10080, 0, 10080].some(shift => start < b + shift && end > a + shift))) {
        ctx.addIssue({ code: 'custom', path: ['windows', index], message: 'Learning windows overlap. Choose a different start time or duration.' });
      }
      ranges.push([start, end]);
    }
  });
});

export const routineFor = state => state.preferences.learningRoutine ?? defaultRoutine();
export const routinePresets = [
  { label: 'Morning 30m', days: [1, 2, 3, 4, 5], start: '07:30', minutes: 30 },
  { label: 'Evening 60m', days: [1, 2, 3, 4, 5], start: '19:00', minutes: 60 },
  { label: 'Weekend 90m', days: [6], start: '10:00', minutes: 90 },
];
export function routineSummary(state, routine = routineFor(state), now = new Date()) {
  const clock = localClock(state, now);
  const candidates = routine.windows.flatMap(window => window.days.map(day => {
    let offset = (day - clock.weekday + 7) % 7;
    if (!offset && minutesAt(window.start) <= clock.minute) offset = 7;
    return { ...window, offset, distance: offset * 1440 + minutesAt(window.start) - clock.minute };
  })).sort((a, b) => a.distance - b.distance);
  const next = candidates[0];
  return { minutes: routine.windows.reduce((sum, window) => sum + window.minutes * window.days.length, 0), windows: routine.windows.reduce((sum, window) => sum + window.days.length, 0),
    next: next ? `${next.offset === 0 ? 'Today' : next.offset === 1 ? 'Tomorrow' : 'In ' + next.offset + ' days'} at ${next.start}` : 'Start a flexible session anytime' };
}
export const taskIdentity = (entry, day, task) => entry.plan.days[day].tasks[task].id ?? `legacy-${day}-${task}`;
export const windowEnd = window => {
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(window.start) || !Number.isFinite(window.minutes)) return 'Choose a valid time';
  const value = minutesAt(window.start) + window.minutes;
  return `${String(Math.floor(value / 60) % 24).padStart(2, '0')}:${String(value % 60).padStart(2, '0')}${value >= 1440 ? ' (+1 day)' : ''}`;
};
export const durationLabel = minutes => [Math.floor(minutes / 60) && `${Math.floor(minutes / 60)} hr`, minutes % 60 && `${minutes % 60} min`].filter(Boolean).join(' ') || '0 min';
export function localClock(state, now = new Date()) {
  const parts = new Intl.DateTimeFormat('en-CA', { timeZone: state.preferences.timezone, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(now);
  const value = key => parts.find(part => part.type === key).value;
  const day = `${value('year')}-${value('month')}-${value('day')}`;
  return { day, weekday: new Date(day + 'T12:00:00Z').getUTCDay(), minute: Number(value('hour')) * 60 + Number(value('minute')) };
}
const priorDay = day => new Date(Date.parse(day + 'T12:00:00Z') - 86400000).toISOString().slice(0, 10);
export function activeLearningWindow(state, now = new Date()) {
  const clock = localClock(state, now);
  for (const window of routineFor(state).windows) {
    const start = minutesAt(window.start);
    if (window.days.includes(clock.weekday) && clock.minute >= start && clock.minute < Math.min(1440, start + window.minutes)) {
      return { ...window, day: clock.day, key: `${clock.day}:${window.id}`, remaining: start + window.minutes - clock.minute };
    }
    if (start + window.minutes > 1440 && window.days.includes((clock.weekday + 6) % 7) && clock.minute < start + window.minutes - 1440) {
      const day = priorDay(clock.day);
      return { ...window, day, key: `${day}:${window.id}`, remaining: start + window.minutes - 1440 - clock.minute };
    }
  }
  return null;
}
export function currentPlanDay(state, entry, now = new Date()) {
  const timezone = entry.timezone ?? state.preferences.timezone;
  const dayFor = date => {
    const parts = new Intl.DateTimeFormat('en-CA', { timeZone: timezone, year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(date);
    return ['year', 'month', 'day'].map(key => parts.find(part => part.type === key).value).join('-');
  };
  return Math.round((Date.parse(dayFor(now)) - Date.parse(entry.startDay ?? dayFor(new Date(entry.startedAt)))) / 86400000);
}
export function availablePlanTasks(state, entry, now = new Date()) {
  const today = currentPlanDay(state, entry, now);
  return entry.plan.days.flatMap((day, dayIndex) => dayIndex > today || (entry.plan.mode === 'drip' && dayIndex !== today) ? [] : day.tasks.flatMap((task, taskIndex) =>
    entry.done[`${dayIndex}:${taskIndex}`] ? [] : [{ day: dayIndex, task: taskIndex, taskId: taskIdentity(entry, dayIndex, taskIndex), title: task.title, minutes: task.minutes, kind: task.kind, page: task.page, url: task.url }]));
}
export function planSessionFocus(state, entry, now = new Date()) {
  const calendarDay = currentPlanDay(state, entry, now);
  const session = state.planSessions?.find(item => item.enrollmentId === entry.id && ['active', 'paused'].includes(item.status));
  const first = session ? session.blocks.find(block => block.kind === 'task' && entry.plan.days[block.day])
    : availablePlanTasks(state, entry, now)[0];
  const day = first?.day ?? Math.max(0, Math.min(calendarDay, entry.plan.days.length - 1));
  return { day, calendarDay, catchUp: day < calendarDay, session };
}
export function planSuggestions(state, entry, now = new Date()) {
  if (!routineFor(state).review) return [];
  const day = localClock(state, now).day;
  const suggestions = [];
  const words = text => (text.toLowerCase().match(/[a-z0-9]+/g) ?? []).filter(word => word.length > 2 && !['the', 'and', 'with', 'for', 'your', 'learn', 'learning', 'study', 'review', 'build', 'read', 'day', 'plan', 'practice', 'practise', 'introduction', 'basics'].includes(word));
  const terms = new Set(words([entry.plan.title, entry.plan.goal, ...entry.plan.days.flatMap(day => [day.topic, ...day.tasks.map(task => task.title)])].join(' ')));
  const relevant = text => words(text).some(word => terms.has(word));
  for (const card of distinctFlashcards(state.cards ?? [])) {
    if (card.due <= day && relevant(`${card.topic} ${card.front}`)) suggestions.push({ type: 'flashcard', id: card.id, title: card.front, minutes: 5, reason: 'This flashcard matches your plan and is due for recall.', path: '/app/revision?view=flashcards&card=' + encodeURIComponent(card.id) });
  }
  for (const item of state.revision?.items ?? []) {
    if (item.status === 'queued' && item.due <= day && relevant(`${item.topic} ${item.title} ${item.id}`)) suggestions.push({ type: 'revision', id: item.id, title: item.title || item.id.replaceAll('-', ' '), minutes: 10, reason: 'This problem matches your plan and is due for another review.', path: `/app/revision?session=due&problem=${encodeURIComponent(item.id)}` });
  }
  return suggestions.slice(0, 8);
}
export function buildPlanSession(state, entry, budget, now = new Date(), review = null) {
  const blocks = [];
  let used = 0;
  let focus = 0;
  const push = block => { blocks.push(block); used += block.minutes; focus += block.minutes; };
  if (review) {
    const candidate = planSuggestions(state, entry, now).find(item => item.type === review.type && item.id === review.id);
    if (candidate && candidate.minutes <= budget) push({ ...candidate, kind: 'review' });
  }
  for (const task of availablePlanTasks(state, entry, now)) {
    const rest = focus >= 50 ? 10 : 0;
    // Preserve plan order: do not skip a prerequisite to fill spare time.
    if (used + rest + task.minutes > budget) break;
    if (rest) { blocks.push({ kind: 'break', title: 'Take a break', minutes: rest }); used += rest; focus = 0; }
    push({ ...task, kind: 'task', activityKind: task.kind });
  }
  return { blocks, minutes: used, budget, spare: budget - used };
}
export function sessionBlockDone(state, entry, block, session) {
  if (block.kind === 'break') return true;
  if (block.kind === 'task') {
    const day = entry.plan.days[block.day];
    const index = day?.tasks.findIndex((_, task) => taskIdentity(entry, block.day, task) === block.taskId) ?? -1;
    return index >= 0 && Boolean(entry.done[`${block.day}:${index}`]);
  }
  if (block.type === 'flashcard') return (state.cards ?? []).find(item => item.id === block.id)?.history?.some(item => item.at >= session.startedAt);
  return (state.revision?.items ?? []).find(item => item.id === block.id)?.history?.some(item => item.at >= session.startedAt);
}
export function learningReminder(state, now = new Date()) {
  const window = activeLearningWindow(state, now);
  const entry = state.enrollments.find(item => item.id === state.activePlan && !item.completedAt);
  if (!window?.remind || !entry || (!availablePlanTasks(state, entry, now).length && !planSuggestions(state, entry, now).length)) return null;
  const clock = localClock(state, now);
  const quiet = routineFor(state).quiet;
  if (quiet.enabled) {
    const start = minutesAt(quiet.start), end = minutesAt(quiet.end);
    if (start < end ? clock.minute >= start && clock.minute < end : start > end && (clock.minute >= start || clock.minute < end)) return null;
  }
  if (state.planReminderState?.skipDay === clock.day || state.planSessions?.some(session => session.windowKey === window.key)) return null;
  const response = state.planReminderState?.responses?.[window.key];
  if (response?.action === 'dismiss' || (response?.until && now < new Date(response.until))) return null;
  return { id: window.key, day: window.day, windowId: window.id, enrollmentId: entry.id, title: 'Your plan session is ready',
    body: `${entry.plan.title} · ${durationLabel(window.remaining)} available. Continue your plan when you're ready.`,
    path: '/app/plans?run=' + encodeURIComponent(entry.id), remaining: window.remaining, snoozed: response?.action === 'snooze', snoozeKey: response?.until ?? null };
}
