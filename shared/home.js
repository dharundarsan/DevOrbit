import { curatedPlans } from './catalog.js';
import { engineeringPaths } from './engineering-paths.js';
import { addDays, planDayAccess, planProgress, planSchedule } from './model.js';
import { planSessionFocus } from './planning.js';

export function activityWeek(summary) {
  const active = new Set(summary.activity.map(event => event.day));
  const weekday = new Date(summary.day + 'T12:00:00Z').getUTCDay();
  return Array.from({ length: 7 }, (_, index) => {
    const day = addDays(summary.day, index - (weekday + 6) % 7);
    return { day, active: active.has(day), today: day === summary.day };
  });
}

export function homeJourney(state, selection, now = new Date(), { followSession = false } = {}) {
  const plans = state.enrollments.filter(item => !item.completedAt && planProgress(item).nextDay >= 0);
  const lastActivity = item => Object.values(item.done).reduce((latest, at) => Math.max(latest, Date.parse(at)), Date.parse(item.startedAt));
  const recent = new Map(plans.map(item => [item.id, lastActivity(item)]));
  plans.sort((a, b) => recent.get(b.id) - recent.get(a.id));
  const active = plans.find(item => item.id === state.activePlan) ?? plans[0];
  const entry = selection?.focus ? undefined : active;
  if (!entry) return { plans };
  const { plan, done } = entry;
  const { currentDay, start } = planSchedule(entry, state.preferences.timezone, now);
  const last = plan.days.length - 1;
  const progress = planProgress(entry);
  const today = Math.max(0, Math.min(currentDay, last));
  const key = JSON.stringify([entry.id, currentDay]);
  const sessionFocus = planSessionFocus(state, entry, now);
  const index = selection?.key === key && plan.days[selection.index] ? selection.index : followSession ? sessionFocus.day : today;
  const access = planDayAccess(plan, index, currentDay);
  const tasks = plan.days[index].tasks;
  const next = tasks.findIndex((_, i) => !done[index + ':' + i]);
  const minutes = tasks.reduce((sum, task, i) => sum + (done[index + ':' + i] ? 0 : task.minutes), 0);
  const first = Math.max(0, Math.min(index - 2, last - 4));
  const nodes = plan.days.slice(first, first + 5).map((day, offset) => {
    const number = first + offset;
    const completed = day.tasks.filter((_, i) => done[number + ':' + i]).length;
    return {
      number, topic: day.topic, selected: number === index, today: number === currentDay,
      completed, total: day.tasks.length, complete: completed === day.tasks.length,
      future: number > currentDay,
    };
  });
  const status = access === 'future' ? 'Starts ' + addDays(start, index)
    : access === 'past' ? 'Read only' : next < 0 ? 'Complete' : minutes + ' min left';
  const pathNames = new Set(plan.sources.filter(source => source.name.startsWith('Engineering path: ')).map(source => engineeringPaths.find(path => path.id === source.name.slice('Engineering path: '.length))?.title).filter(Boolean));
  const upcomingPaths = [];
  const seen = new Set();
  plan.days.slice(0, currentDay + 1).forEach(day => day.tasks.forEach(task => {
    if (pathNames.has(task.source)) seen.add(task.source);
  }));
  plan.days.forEach((day, dayIndex) => {
    if (dayIndex <= currentDay) return;
    day.tasks.forEach(task => {
      if (!task.source || seen.has(task.source)) return;
      if (!pathNames.has(task.source)) return;
      seen.add(task.source);
      upcomingPaths.push({ name: task.source, day: dayIndex, date: addDays(start, dayIndex), topic: day.topic });
    });
  });
  return { plans, entry, key, today, index, nodes, progress, tasks, next, status,
    editable: access === 'editable', custom: !curatedPlans.some(item => item.id === plan.id),
    scheduled: index === currentDay, sessionFocus, upcomingPaths };
}
