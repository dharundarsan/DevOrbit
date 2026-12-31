export const githubTopics = ['All topics','System Design','AI & Agents','Databases & Storage','Runtime & Compilers','UI Internals'];
export const githubQueries = ['open source', 'system design', 'agent framework', 'database storage', 'runtime compiler', 'react components'];
export const githubSuggestions = [
 {name:'pingcap/tidb',title:'TiDB Distributed SQL',description:'Open-source distributed NewSQL database. Great for studying Raft consensus, MVCC transactions, and cost-based query planners.',language:'Go',focus:'planner/core & raftstore'},
 {name:'bytedance/deer-flow',title:'DeerFlow Agent',description:'Multi-agent research framework combining web search, sandboxed Python execution, and structured report synthesis.',language:'Python',focus:'src/graph & tool router'},
 {name:'tokio-rs/tokio',title:'Tokio Async Runtime',description:'Work-stealing async runtime for Rust. Reference implementation for epoll/kqueue reactors and lock-free task queues.',language:'Rust',focus:'runtime/scheduler/multi_thread'},
 {name:'radix-ui/primitives',title:'Radix Primitives',description:'Unstyled WAI-ARIA compliant UI primitives. Gold standard for learning focus trapping, portals, and compound state.',language:'TypeScript',focus:'packages/react/focus-scope'},
];

export const radarViews = [['relevant', 'For you'], ['day', '24h growth'], ['week', '7d growth'], ['following', 'Following']];
export const followsRepo = (state, repo) => state.repoFollows?.some(item => item.repoId === repo.id) ?? false;
export function followAction(state, repo) {
  return { type: 'repo-follow', repoId: repo.id, name: repo.name, enabled: !followsRepo(state, repo) };
}

export function radarList(items, state, view) {
  const rows = new Map(items.map(repo => [repo.id, repo]));
  for (const { repoId, name } of state.repoFollows ?? []) {
    if (!rows.has(repoId)) rows.set(repoId, { id: repoId, name, pending: true });
  }
  const interests = [state.preferences.stack, ...(state.preferences.feed?.topics ?? []),
    ...state.enrollments.filter(item => !item.completedAt).map(item => item.plan.category)]
    .filter(Boolean).join(',').toLowerCase().split(/[,;|]+/).map(s => s.trim()).filter(Boolean);
  const ranked = [];
  for (const repo of rows.values()) {
    const followed = followsRepo(state, repo);
    if ((view === 'following' || repo.followedOnly) && !followed) continue;
    if ((view === 'day' || view === 'week') && !repo[view]) continue;
    const keywords = [repo.language, ...(repo.topics ?? []), ...repo.name.split('/')].filter(Boolean)
      .map(value => value.toLowerCase().replaceAll('-', ' '));
    const match = interests.find(value => keywords.includes(value));
    const recent = Date.parse(repo.observedAt) - Date.parse(repo.updatedAt) < 7 * 86400000;
    const gain = repo.day?.delta ?? (repo.week?.delta ?? 0) / 7;
    const score = (followed ? 4 : 0) + (match ? 3 : 0) + (recent ? 1 : 0) +
      Math.sign(gain) * Math.log10(1 + Math.abs(gain)) - (repo.archived ? 5 : 0);
    ranked.push({ ...repo, followed, match, score });
  }
  return ranked.sort((a, b) => (view === 'day' || view === 'week' ? b[view].delta - a[view].delta : b.score - a.score)
    || (Date.parse(b.updatedAt) || 0) - (Date.parse(a.updatedAt) || 0) || a.id - b.id);
}

export const radarDate = date => date ? new Date(date).toLocaleDateString('en-GB', {
  day: 'numeric', month: 'short', year: 'numeric',
}) : '';
export function growthText(repo) {
  const signed = value => (value > 0 ? '+' : '') + value;
  const values = [repo.day, repo.week].filter(Boolean).map(value =>
    signed(value.delta) + ' stars' + (value.percent == null ? '' : ' (' + signed(value.percent) + '%)') +
    ' in ' + (value.hours === 168 ? '7 days' : value.hours + 'h'));
  return values.join(' · ') || (repo.pending ? 'Awaiting an observation' : repo.firstObservation ? 'Recently discovered' : 'No comparable observation');
}

export function radarStatus(data) {
  const message = { live: 'Updated', partial: 'Some checks failed', cached: 'Cached results',
    'rate-limited': 'GitHub rate limit reached', unavailable: 'GitHub unavailable', refreshing: 'Refresh in progress' };
  return [message[data?.status], data?.updatedAt && new Date(data.updatedAt).toLocaleString()].filter(Boolean).join(' · ');
}
