import { curatedPlans } from './catalog.js';
import { addDays, planDayAccess, planProgress, planSchedule } from './model.js';

export function activityWeek(summary) {
  const active = new Set(summary.activity.map(event => event.day));
  const weekday = new Date(summary.day + 'T12:00:00Z').getUTCDay();
  return Array.from({ length: 7 }, (_, index) => {
    const day = addDays(summary.day, index - (weekday + 6) % 7);
    return { day, active: active.has(day), today: day === summary.day };
  });
}

export function homeJourney(state, selection, now = new Date()) {
  const plans = state.enrollments.filter(item => !item.completedAt && planProgress(item).nextDay >= 0);
  const entry = plans.find(item => item.id === state.activePlan);
  if (!entry) return { plans };
  const { plan, done } = entry;
  const { currentDay, start } = planSchedule(entry, state.preferences.timezone, now);
  const last = plan.days.length - 1;
  const progress = planProgress(entry);
  const today = Math.max(0, Math.min(currentDay, last));
  const key = JSON.stringify([entry.id, currentDay]);
  const index = selection?.key === key && plan.days[selection.index] ? selection.index : today;
  const access = planDayAccess(plan, index, currentDay);
  const tasks = plan.days[index].tasks;
  const next = tasks.findIndex((_, i) => !done[index + ':' + i]);
  const minutes = tasks.reduce((sum, task, i) => sum + (done[index + ':' + i] ? 0 : task.minutes), 0);
  const first = Math.max(0, Math.min(index - 2, last - 4));
  const nodes = plan.days.slice(first, first + 5).map((day, offset) => {
    const number = first + offset;
    return {
      number, topic: day.topic, selected: number === index, today: number === currentDay,
      complete: day.tasks.every((_, i) => done[number + ':' + i]),
      future: number > currentDay,
    };
  });
  const status = access === 'future' ? 'Starts ' + addDays(start, index)
    : access === 'past' ? 'Read only' : next < 0 ? 'Complete' : minutes + ' min left';
  return { plans, entry, key, today, index, nodes, progress, tasks, next, status,
    editable: access === 'editable', custom: !curatedPlans.some(item => item.id === plan.id),
    scheduled: index === currentDay };
}
