import { addDays } from './model.js';
import { dailyRound, flashcardOverview, revisionOverview } from './revision.js';

export function dailyRevision(state, today) {
  const { due: problems, queue, suggested, history } = revisionOverview(state, today);
  const { cards, due: flashcards } = flashcardOverview(state.cards, today);
  const round = dailyRound(problems, flashcards);
  const total = problems.length + flashcards.length;
  const upcoming = [...queue, ...cards].map(item => item.due).filter(day => day > today).sort()[0];
  const week = Array.from({ length: 7 }, (_, index) => addDays(today, index - 6));
  const activity = Object.values(state.events).filter(row => row.type === 'Review' || row.type === 'Daily reading');
  const active = new Set(activity.map(row => row.day));
  const reviewed = activity.filter(row => row.day === today && row.type === 'Review').length;
  const note = state.notes.length ? state.notes[Math.abs(Date.parse(today) / 86400000) % state.notes.length] : null;
  return { problems, flashcards, round, total, upcoming, week, active, reviewed, note,
    suggested, hasProblemHistory: history.length > 0 };
}
