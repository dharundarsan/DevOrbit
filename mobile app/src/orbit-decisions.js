import { decisionTasks, localDecision } from '../../shared/intelligence.js';
import { mentorMode } from '../../shared/mentor.js';
import { availablePlanTasks } from '../../shared/planning.js';
import { dailyRevision } from '../../shared/daily-revision.js';
import { localDay } from '../../shared/model.js';

const routes = {
  today: ['Today', 'TodayHome'], plans: ['Plans', 'Plans'], coding: ['Coding Practice', 'PracticeHome'],
  feed: ['Tech Feed', 'Feed'], vault: ['Knowledge Vault', 'Vault'], revision: ['Daily Revision', 'ReviewHome'],
  mentor: ['AI Mentor', 'Mentor'], github: ['GitHub Explore', 'GitHub'], battles: ['Battle Arena', 'Arena'],
};
const topics = { database: 'Databases', backend: 'Backend', frontend: 'Frontend', ai: 'AI', algorithms: 'Algorithms' };

export function suggestedTopic(state) {
  const groups = {};
  for (const note of state.notes) {
    const choice = localDecision('topics', [note.tag, note.title, note.body].join(' ')).choice;
    if (choice !== 'unknown') groups[choice] = (groups[choice] ?? 0) + 1;
  }
  const best = Object.entries(groups).sort((a, b) => b[1] - a[1])[0];
  return best && { choice: best[0], title: topics[best[0]], count: best[1] };
}

export function recommendation(task, choice, text, state, now) {
  if (!Object.hasOwn(decisionTasks[task].options, choice) || choice === 'unknown') return null;
  if (task === 'mentor') {
    const mode = mentorMode(choice === 'explain' ? 'tutor' : choice);
    return { title: mode.title, screen: 'Mentor', params: { initialMode: mode.id }, detail: 'Open AI Mentor with this mode selected. You decide what to send.' };
  }
  if (task === 'topics') return { title: topics[choice], screen: 'Vault', params: { area: choice }, detail: 'Explore matching notes in your Knowledge Vault.' };
  const [title, screen] = routes[choice];
  if (choice === 'today' || choice === 'plans') {
    const entry = state.enrollments.find(item => item.id === state.activePlan && !item.completedAt);
    const minutes = Number(/\b(\d{1,3})\s*[- ]?min/i.exec(text)?.[1]);
    const next = minutes && entry && availablePlanTasks(state, entry, now).find(item => item.minutes <= minutes);
    if (next) return { title: entry.plan.title + ' · Day ' + (next.day + 1), screen: 'PlanDetails',
      params: { enrollmentId: entry.id, day: next.day, task: next.task }, detail: next.title + ' · ' + next.minutes + ' min' };
  }
  if (choice === 'revision') {
    const { total, round } = dailyRevision(state, localDay(now, state.preferences.timezone));
    if (total > 1) return { title: 'Daily Revision · Mixed Queue', screen: 'MixedQueue', detail: 'Start with ' + round.entries.length + ' of ' + total + ' due.' };
  }
  return { title, screen, detail: decisionTasks.navigation.options[choice].split(': ')[1] };
}

export function needsClarification(answer, threshold) {
  return answer.choice === 'unknown' || answer.matches?.length > 1 ||
    (answer.confidence !== null && answer.confidence < threshold / 100);
}

export function alternatives(task, answer) {
  const keys = Object.keys(decisionTasks[task].options).filter(key => key !== 'unknown');
  if (answer.matches?.length > 1) return answer.matches;
  if (!answer.probabilities) return keys;
  return keys.sort((a, b) => answer.probabilities[b] - answer.probabilities[a]).slice(0, 3);
}

export async function decideCommand({ task, text, live, outage, api, signal }) {
  if (live && !outage) {
    try {
      const answer = await api('/intelligence/decide', { method: 'POST', data: { task, text, consent: true }, signal });
      const valid = value => Number.isFinite(value) && value >= 0 && value <= 1;
      const options = Object.keys(decisionTasks[task].options);
      const { probabilities, choice, confidence } = answer;
      if (options.includes(choice) && valid(confidence) && probabilities &&
          Object.keys(probabilities).length === options.length &&
          options.every(key => valid(probabilities[key]) && probabilities[key] <= probabilities[choice] + 0.000001) &&
          Math.abs(options.reduce((sum, key) => sum + probabilities[key], 0) - 1) <= 0.02) {
        return { choice, confidence, probabilities, source: 'Cloudflare Clef' };
      }
    } catch (error) {
      if (signal.aborted || error.status === 401) throw error;
    }
  }
  return { ...localDecision(task, text), fallback: live || outage, simulated: outage };
}
