// Resolve the old roadmap task at display time as well as for new enrollments.
// Saved task identities, positions and completion timestamps stay intact.
export function learningTask(plan, dayIndex, task, enrollmentId) {
  if (plan.days[dayIndex]?.topic === 'Hash map counting' && task.kind === 'Study' &&
      task.url === 'https://neetcode.io/roadmap') {
    return { ...task, title: 'Study hash map counting', source: 'Hello Algorithms · Hash tables',
      url: 'https://www.hello-algo.com/en/chapter_hashing/hash_map/' };
  }
  if (task.kind === 'Review' && task.title === 'Explain the invariant, time/space complexity, and one edge case') {
    const practice = plan.days[dayIndex]?.tasks.find(item => item.kind === 'Practice');
    const problem = /^https:\/\/leetcode.com\/problems\/([a-z0-9-]+)\//.exec(practice?.url ?? '')?.[1];
    if (problem) return { ...task, path: '/app/coding?' + new URLSearchParams({ section: 'log', reflect: problem,
      ...(enrollmentId && { run: enrollmentId, day: String(dayIndex) }) }) };
  }
  return task;
}

export function planDisplayTitle(plan) {
  const match = /^(\d+)-Day (.+)$/.exec(plan.title);
  return match && Number(match[1]) !== plan.days.length ? `${match[2]} · ${plan.days.length} days` : plan.title;
}

export function planDurationNote(plan) {
  const match = /^(\d+)-Day /i.exec(plan.title);
  if (!match || Number(match[1]) === plan.days.length) return '';
  const original = Number(match[1]);
  const extra = plan.days.length - original;
  return `Originally ${original} days. Your schedule now has ${plan.days.length} days${extra > 0 ? ` (${extra} added ${extra === 1 ? 'day' : 'days'})` : ''}. All scheduled activities are included in this count.`;
}
