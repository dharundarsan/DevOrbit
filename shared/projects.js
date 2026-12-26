import { z } from 'zod';

export const projectStatuses = ['Backlog', 'In progress', 'Completed'];
export const projectTracks = ['Backend', 'Frontend', 'System Design', 'Full Stack', 'DevOps', 'AI', 'Other'];
export const projectDifficulties = ['Beginner', 'Intermediate', 'Advanced'];
export const popularStacks = ['Go', 'PostgreSQL', 'Redis', 'TypeScript', 'React', 'Node', 'C#', 'Python'];
const text = max => z.string().trim().max(max);
const identity = z.string().regex(/^[a-zA-Z0-9_-]{1,80}$/);
const webURL = text(1000).refine(value => {
  try { const url = new URL(value); return /^https?:$/.test(url.protocol) && !url.username && !url.password; } catch { return false; }
}, 'Use a complete HTTP or HTTPS URL.');
export const projectFields = {
  techStack: z.array(text(40).min(1)).max(16).optional(),
  track: z.enum(projectTracks).optional(), difficulty: z.enum(projectDifficulties).optional(),
  estimatedHours: z.number().min(0).max(10000).optional(), hoursLogged: z.number().min(0).max(100000).optional(),
  notes: text(6000).optional(), planId: z.union([identity, z.literal('')]).optional(),
  milestones: z.array(z.object({ id: identity, title: text(240).min(1), description: text(500).default(''),
    hours: z.number().min(0).max(1000), completed: z.boolean() })).max(100)
    .refine(items => new Set(items.map(item => item.id)).size === items.length, 'Milestones need unique IDs.').optional(),
  references: z.array(z.object({ id: identity, title: text(150).min(1), url: webURL })).max(30)
    .refine(items => new Set(items.map(item => item.id)).size === items.length, 'References need unique IDs.').optional(),
};

export const blankProject = () => ({ title: '', goal: '', status: 'Backlog', url: '', reflection: '', techStack: [],
  track: 'Backend', difficulty: 'Intermediate', estimatedHours: 0, hoursLogged: 0, notes: '', planId: '', milestones: [], references: [] });
export function projectItem(project) {
  const defaults = blankProject();
  return Object.fromEntries(Object.keys(defaults).map(key => [key, project?.[key] ?? defaults[key]]));
}
export const projectProgress = project => {
  const total = project.milestones?.length ?? 0;
  const completed = project.milestones?.filter(item => item.completed).length ?? 0;
  return { total, completed, percent: total ? Math.round(completed / total * 100) : 0 };
};
export function githubRepository(value) {
  try {
    const url = new URL(value);
    const parts = url.pathname.split('/').filter(Boolean);
    if (url.protocol !== 'https:' || url.hostname !== 'github.com' || url.username || url.password || parts.length !== 2 ||
        !parts.every(part => /^[a-zA-Z0-9_.-]+$/.test(part))) return '';
    return parts.join('/').replace(/\.git$/, '');
  } catch { return ''; }
}
export function projectStats(projects) {
  const active = projects.filter(item => item.status === 'In progress');
  const steps = active.map(projectProgress);
  return { active: active.length, completed: projects.filter(item => item.status === 'Completed').length,
    backlog: projects.filter(item => item.status === 'Backlog').length, repos: new Set(projects.map(item => githubRepository(item.url)).filter(Boolean)).size,
    hours: projects.reduce((sum, item) => sum + (item.hoursLogged ?? 0), 0),
    steps: steps.reduce((sum, item) => sum + item.completed, 0), total: steps.reduce((sum, item) => sum + item.total, 0) };
}
export function filterProjects(projects, { query = '', status = 'All', stack = 'All stacks', track = 'All skill tracks' } = {}) {
  const words = query.toLowerCase().trim().split(/\s+/).filter(Boolean);
  return projects.filter(project => {
    const content = [project.title, project.goal, project.track, ...(project.techStack ?? [])].join(' ').toLowerCase();
    return words.every(word => content.includes(word)) && (status === 'All' || project.status === status) &&
      (stack === 'All stacks' || project.techStack?.includes(stack)) && (track === 'All skill tracks' || project.track === track);
  });
}
export const hoursLabel = value => `${Number(Number(value || 0).toFixed(1))}h`;

const templates = [
  ['rate-limiter', 'Distributed Rate Limiter', 'System Design', ['Go', 'Redis', 'Lua'],
    'Token-bucket middleware with atomic Redis Lua scripts, per-tenant burst quotas, and sliding-window fallback under high concurrency.',
    [['Write atomic Redis Lua token bucket script', 'Verify single-roundtrip refill + burst cap with EVALSHA'], ['Build HTTP middleware with per-tenant quota headers', 'Return X-RateLimit-Remaining and Retry-After on 429'], ['Add in-memory fallback when Redis is unreachable', 'Fail-open vs fail-closed config per route'], ['Run k6 concurrency benchmark (10k RPS)', 'Document p99 latency and Redis memory footprint in README']]],
  ['cli-sync', 'DevOrbit CLI & Streak Sync', 'Backend', ['TypeScript', 'Node'],
    'Terminal companion that logs study sessions and syncs GitHub commits to Today.',
    [['Define CLI commands and local session storage', 'Keep commands useful while offline'], ['OAuth device flow & token store', 'Use the supported authorization flow'], ['Import sessions and reconcile timestamps', 'Preserve time zones and prevent duplicates'], ['Webhook retry queue for offline logs', 'Test retries and duplicate delivery'], ['Package the CLI and document setup', 'Include a working example']]],
  ['markdown-editor', 'Collaborative Markdown Editor', 'Frontend', ['React', 'CRDT'],
    'Conflict-free real-time sync with presence cursors and an offline IndexedDB cache.',
    [['Build the editor and local persistence', 'Restore drafts after a refresh'], ['Merge concurrent edits', 'Test disconnected clients'], ['Broadcast live selection cursors', 'Keep presence separate from document state'], ['Test reconnect and document trade-offs', 'Explain your conflict resolution strategy']]],
  ['query-visualizer', 'Postgres Query Plan Visualizer', 'Backend', ['C#', 'PostgreSQL'],
    'Interactive EXPLAIN ANALYZE tree highlighting sequential scans and index costs.',
    [['Parse a query plan', 'Accept an example JSON plan'], ['Render the plan tree', 'Show the relationship between operations'], ['Highlight expensive operations', 'Explain estimated and actual rows'], ['Compare plans before and after an index', 'Keep the comparison readable'], ['Document and publish a demo', 'Include limitations and representative data']]],
  ['webhook-relay', 'Event-Driven Webhook Relay', 'Backend', ['Go', 'PostgreSQL', 'Redis'],
    'Durable webhook delivery service with exponential backoff, dead-letter queue, and HMAC signature verification.',
    [['Design webhook jobs table & idempotency key schema', 'Define the request and delivery contracts'], ['Implement worker pool with exponential backoff & jitter', 'Test failure and retry behavior'], ['Add dead-letter replay endpoint & HMAC signing', 'Use established signing libraries and verify interoperability']]],
];
export const projectTemplates = templates.map(([id, title, track, techStack, goal, steps]) => ({ id, title, track, techStack, goal,
  milestones: steps.map(([title, description], index) => ({ id: `${id}-${index}`, title, description, hours: id === 'webhook-relay' && index === 1 ? 2 : 1.5, completed: false })) }));
export function projectFromTemplate(templateId) {
  const template = projectTemplates.find(item => item.id === templateId);
  if (!template) return blankProject();
  const { id: unused, ...item } = template;
  return { ...blankProject(), ...structuredClone(item), estimatedHours: item.milestones.reduce((sum, step) => sum + step.hours, 0) };
}
export function suggestedProjectSteps(project) {
  const templates = {
    Backend: ['Define API contracts and data model', 'Implement the service and persistence', 'Test retries, validation and failure cases', 'Document setup and operational trade-offs'],
    Frontend: ['Define the user flow and component structure', 'Implement state and data loading', 'Test accessibility, loading and error states', 'Measure performance and document decisions'],
    'System Design': ['Write requirements and capacity estimates', 'Design the core data flow and storage', 'Exercise failure modes and concurrency', 'Benchmark the solution and explain trade-offs'],
  };
  const titles = templates[project.track] ?? ['Define scope and acceptance criteria', 'Build a small working version', 'Test edge cases and failure modes', 'Document the solution and lessons learned'];
  const existing = new Set((project.milestones ?? []).map(item => item.title.toLowerCase()));
  return titles.filter(title => !existing.has(title.toLowerCase())).map(title => ({ id: globalThis.crypto.randomUUID(), title, description: '', hours: 1, completed: false }));
}
