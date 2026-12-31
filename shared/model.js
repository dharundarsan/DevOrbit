import { z } from 'zod';
import { engineeringPaths, pathPlanAction, pathSchedule, combinePathSchedule } from './engineering-paths.js';
import { connectors, curatedPlans, focusTasks, problems, library } from './catalog.js';
import { ingestRevisionActivity, makeRevisionItem, newRevision, practiceRevisionSnapshot, revisionActions, revisionCounts, revisionInterval } from './revision.js';
import { activeLearningWindow, buildPlanSession, learningRoutineSchema, taskIdentity } from './planning.js';
import { interviewSchema } from './interview-prep.js';
import { projectFields } from './projects.js';
import { mentorActions, mentorLimits } from './mentor.js';
import { distinctFlashcards, linkedCardKey } from './flashcard-identity.js';
import { dailyReading, readingCardId, readingKey } from './daily-reading.js';

export class AppError extends Error {
  constructor(status, message, code = 'request_failed') {
    super(message);
    this.status = status;
    this.code = code;
  }
}

export const required = (max, min = 1) => z.string().trim().min(min).max(max);
export const optional = max => z.string().trim().max(max).default('');
export const handleSchema = z.string().trim().toLowerCase().regex(/^[a-z0-9][a-z0-9_-]{2,29}$/, 'Use 3–30 letters, digits, hyphens or underscores.');
export const safeURL = value => {
  try {
    const url = new URL(value);
    if (/^https?:$/.test(url.protocol) && !url.username && !url.password) return url.href;
  } catch { /* Invalid input. */ }
  return '';
};
const url = optional(1000).refine(value => !value || safeURL(value), 'Use an HTTP or HTTPS URL.');
const id = z.string().regex(/^[a-zA-Z0-9_-]{1,80}$/);
export const problemSlug = /^[a-z0-9][a-z0-9-]{0,79}$/;
const connectorHandle = /^[a-z0-9][a-z0-9_.-]{0,79}$/i;
const requestId = z.uuid();
const list = (schema, max) => z.array(schema).max(max).default([]);
const boolean = z.boolean();
export const categories = ['Balanced', 'Coding', 'Backend', 'System design', 'Databases', 'AI', 'Open source', 'Reading', 'Custom'];
export const levels = ['All levels', 'Beginner', 'Beginner to intermediate', 'Intermediate', 'Advanced'];
export const kinds = ['Read', 'Study', 'Practice', 'Build', 'Review', 'Quiz'];
export const planModes = ['flexible', 'drip'];
export const pages = ['today', 'plans', 'feed', 'reels', 'coding', 'roadmaps', 'projects', 'vault', 'revision', 'library', 'github', 'mentor'];
export const statuses = ['Not started', 'Practicing', 'Solved'];
export const ratings = ['Again', 'Hard', 'Good', 'Easy'];

export function practiceStatus(practice, problem) {
  const records = [practice[problem.id], problem.neetcodeSlug && practice[`neetcode-${problem.neetcodeSlug.toLowerCase()}`]];
  if (records.some(record => record?.status === 'Solved' || record?.leetcode?.status === 'Solved' || record?.neetcode?.solved ||
    Object.keys(record?.leetcode?.submissions ?? {}).length)) return 'Solved';
  if (records.some(record => record?.status === 'Practicing' || record?.leetcode?.status === 'Practicing')) return 'Practicing';
  return statuses[0];
}
const taskSchema = z.object({
  id: id.optional(),
  kind: z.enum(kinds), title: required(240), minutes: z.number().int().min(1).max(240), source: optional(120), url,
  page: z.union([z.enum(pages), z.literal('')]).default(''),
});
export const planSchema = z.object({
  title: required(120), desc: optional(500), goal: optional(250), category: z.enum(categories), level: z.enum(levels),
  mode: z.enum(planModes).default('flexible'),
  icon: optional(30), sources: list(z.object({ name: required(120), url: url.refine(Boolean) }), 30),
  days: z.array(z.object({ topic: required(120), tasks: z.array(taskSchema).min(1).max(12) })).min(1).max(90),
});
const noteSchema = z.object({ category: z.string().trim().max(70).optional(), title: required(120), body: required(10000), tag: optional(70), example: optional(10000), why: optional(3000), url });
const cardSchema = z.object({ front: required(300), back: required(6000), topic: optional(80), noteId: id.optional() });
const projectSchema = z.object({ title: required(120), goal: optional(2000), status: z.enum(['Backlog', 'In progress', 'Completed']), url, reflection: optional(3000), ...projectFields });
const resourceSchema = z.object({ title: required(150), type: required(40), url, status: z.enum(['Not started', 'In progress', 'Completed']), notes: optional(3000), author:optional(150), bookmark:optional(150), length:optional(100), tags:z.array(required(60)).max(20).default([]), chapters:z.array(required(150)).max(100).default([]), minutes:z.number().int().min(0).max(100000).default(0) });
const repoName = required(200);
const collectionNames = z.array(required(60)).default([]);
export const practiceReflectionSchema = z.object({
  title: required(240), url, pattern: optional(120), invariant: optional(1000),
  time: optional(120), space: optional(120), gotcha: optional(1500),
  struggle: z.enum(['Solved solo', 'Needed hint', 'Looked up']).default('Solved solo'),
});
const problemSchema = z.object({
  id: z.string().regex(problemSlug), status: z.enum(statuses), provider: z.enum(['leetcode', 'neetcode']),
  minutes: z.number().int().min(0).max(240).default(0), confidence: z.enum(['Independent', 'With hints', 'Reviewed solution']).default('Independent'),
  notes: optional(4000), date: z.iso.date().optional(),
});
const syncedProblemSlug = z.string().regex(problemSlug).refine(value => !Object.hasOwn(Object.prototype, value));
const leetcodeSubmissionId = z.string().regex(/^\d{1,24}$/);
export const solutionCodeLimit = 100000;
const solutionCode = z.string().max(solutionCodeLimit).refine(code => Boolean(code.trim()), 'Code is required.');
const problemCount = z.number().int().nonnegative();
export const leetcodeProgressSchema = z.object({
  handle: z.string().regex(connectorHandle),
  questions: z.array(z.object({
    slug: syncedProblemSlug, title: required(240).optional(), status: z.enum(['Practicing', 'Solved']),
  })).max(10000).default([]),
  submissions: z.array(z.object({
    id: leetcodeSubmissionId, slug: syncedProblemSlug, title: required(240), at: z.iso.datetime(),
  })).max(10000).default([]),
  totals: z.object({
    solved: problemCount, attempted: problemCount,
    solvedByDifficulty: z.object({ Easy: problemCount, Medium: problemCount, Hard: problemCount }).optional(),
  }).refine(totals => !totals.solvedByDifficulty || Object.values(totals.solvedByDifficulty)
    .reduce((sum, count) => sum + count, 0) === totals.solved, 'Difficulty counts must add up to solved.').optional(),
  historyVisible: boolean.optional(),
});
export const neetcodeProgressSchema = z.array(z.object({
  slug: syncedProblemSlug, topic: required(80), native: boolean.default(false), solved: boolean, saved: boolean,
}).refine(row => (row.solved || row.saved) && (!row.native || /^neetcode-[a-z0-9]/.test(row.slug)))).max(10000);
const solutionSchema = z.object({ language: required(40), code: solutionCode,
  explanation: optional(4000), complexity: optional(250), mistakes: optional(3000) });
export const timezoneSchema = required(80).refine(value => {
  try { new Intl.DateTimeFormat('en', { timeZone: value }); return true; }
  catch { return false; }
}, 'Choose an IANA timezone.');
const briefingTime = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/);
const prefsSchema = z.object({
  timezone: timezoneSchema,
  dailyMinutes: z.number().int().min(5).max(1440),
  interview: interviewSchema.optional(),
  learningRoutine: learningRoutineSchema.optional(),
  goals: optional(250), stack: optional(250), experience: z.enum(['', 'Beginner', 'Intermediate', 'Advanced']).default(''),
});
const planVersion = z.number().int().positive();
const dated = z.iso.datetime();
const draftSnapshot = planSchema.extend({ id, version: planVersion, origin: z.enum(['custom', 'imported']), updatedAt: dated });
const planSnapshot = planSchema.extend({
  id, version: planVersion, origin: z.enum(['curated', 'custom', 'imported', 'community']),
  author: required(80).optional(), reflection: required(2000).optional(),
});
const enrollmentSnapshot = z.object({
  id, plan: planSnapshot, startedAt: dated, startDay: z.iso.date().optional(), timezone: timezoneSchema.optional(),
  editVersion: z.number().int().nonnegative().optional(),
  done: z.record(z.string().regex(/^(0|[1-9]\d?):(0|[1-9]\d?)$/), dated),
}).refine(entry => Object.keys(entry.done).every(key => {
  const [day, task] = key.split(':').map(Number);
  return Boolean(entry.plan.days[day]?.tasks[task]);
}), 'Completed tasks must be part of the plan.');
const savedAttempt = problemSchema.omit({ id: true }).extend({
  id: z.string().regex(/^[a-f0-9-]{36}(:\d{1,3})?$/i), updatedAt: dated, source: z.enum(['self_reported', 'imported']),
});
const guestPractice = z.object({
  reflection: practiceReflectionSchema.optional(),
  status: z.enum(statuses), saved: boolean,
  attempts: list(savedAttempt, 100), solutions: list(solutionSchema.extend({ id: requestId, at: dated }), 30),
});
export const guestProgressSchema = z.object({
  timezone: timezoneSchema, activePlan: id.nullable(),
  learningRoutine: learningRoutineSchema.optional(),
  drafts: list(draftSnapshot, 25), enrollments: list(enrollmentSnapshot, 30),
  notes: list(noteSchema.extend({ id, updatedAt: dated }), 150),
  practice: z.record(syncedProblemSlug, guestPractice).refine(rows => Object.keys(rows).length <= 500, 'Use at most 500 practice records.'),
});
const withType = (type, fields = {}) => z.object({ type: z.literal(type), ...fields });
export const maxArticleReactions = 100;
export const articleReactionSchema = z.object({ id: z.string().regex(/^[a-f0-9]{28}$/), value: z.enum(['saved', 'liked']), enabled: boolean });
export const actionSchema = z.discriminatedUnion('type', [
  ...mentorActions,
  withType('path-plan', pathPlanAction),
  withType('briefing-preferences', { enabled: boolean, time: briefingTime, quietStart: briefingTime,
    quietEnd: briefingTime, topics: z.array(required(80)).max(12) }),
  withType('feed-preferences', { topics: z.array(required(120)).max(50),
    sources: z.array(required(100)).max(30), muted: z.array(required(100)).max(50) }),
  withType('preferences', { values: prefsSchema }),
  withType('learning-routine', { values: learningRoutineSchema }),
  withType('plan-edit-day', { id, revision: z.number().int().nonnegative(), day: z.number().int().min(0).max(89),
    topic: required(120), tasks: z.array(taskSchema.extend({ id })).min(1).max(12) }),
  withType('plan-session-start', { id, minutes: z.number().int().min(5).max(1440), review: z.object({ type: z.enum(['flashcard', 'revision']), id }).optional() }),
  withType('plan-session-state', { id, sessionId: id, status: z.enum(['paused', 'active', 'ended']) }),
  withType('plan-reminder', { windowKey: required(120), action: z.enum(['snooze', 'skip', 'dismiss']) }),
  withType('guest-import', { owner: requestId, progress: guestProgressSchema }),
  withType('connector', { provider: z.enum(['leetcode', 'neetcode', 'github']), value: optional(1000) }),
  z.strictObject({ type: z.literal('leetcode-sync') }),
  withType('neetcode-sync', { capture: neetcodeProgressSchema }),
  withType('focus', { id, completed: boolean }),
  withType('adopt', { id }), withType('activate', { id }), withType('pause', { id }), withType('abandon', { id }),
  withType('plan-task', { id, day: z.number().int().min(0).max(89), task: z.number().int().min(0).max(11), taskId: id.optional(), completed: boolean }),
  withType('draft', { id: id.optional(), version: planVersion.optional(), plan: planSchema, routine: learningRoutineSchema.optional(), imported: boolean.default(false) }),
  withType('draft-delete', { id }),
  withType('attempt', { item: problemSchema, requestId }),
  withType('practice-reflection', { id: syncedProblemSlug, values: practiceReflectionSchema, solved: boolean.default(true) }),
  withType('attempt-import', { items: z.array(problemSchema).min(1).max(200), requestId }),
  withType('problem-save', { id, saved: boolean }),
  withType('solution', { id, item: solutionSchema, requestId }),
  withType('note', { id: id.optional(), item: noteSchema }), withType('note-delete', { id }),
  withType('card', { id: id.optional(), item: cardSchema }), withType('card-delete', { id }),
  withType('review', { id, rating: z.enum(ratings), requestId }),
  withType('revision-read', { day: z.iso.date(), lessonId: id, choice: z.number().int().min(0).max(2) }),
  withType('revision-bookmark', { day: z.iso.date(), lessonId: id }),
  ...revisionActions,
  withType('article', { id: z.string().regex(/^[a-z0-9_-]{1,80}$/), value: z.enum(['saved', 'liked', 'read', 'hidden']), enabled: boolean }),
  withType('article-reactions', { owner: z.uuid(), changes: z.array(articleReactionSchema).min(1).max(maxArticleReactions) }),
  withType('article-open', { id: z.string().regex(/^[a-z0-9_-]{1,80}$/) }),
  withType('project', { id: id.optional(), item: projectSchema }), withType('project-delete', { id }),
  withType('resource', { id: id.optional(), item: resourceSchema }), withType('resource-delete', { id }),
  withType('library-entry', { id:id.optional(), resourceId:id, kind:z.enum(['Highlight','Note']), chapter:required(150), body:required(6000), tags:z.array(required(60)).max(20), vault:boolean, revision:boolean }),
  withType('library-sync', { resourceId:id }),
  withType('library-entry-delete', { id }),
  withType('repo', { name: repoName, saved: boolean, addCollections: collectionNames, removeCollections: collectionNames, pinned: boolean.optional(), note: z.string().trim().max(1000).optional() }),
  withType('repo-collection', { name: required(60) }),
  withType('repo-follow', { repoId: z.number().int().positive(), name: z.string().regex(/^[a-z0-9-]{1,39}\/(?!\.{1,2}$)[a-z0-9_.-]{1,100}$/i), enabled: boolean }),
  withType('repo-pin', { name: repoName, pinned: boolean }),
]);

export function validate(schema, value) {
  const parsed = schema.safeParse(value);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    const message = issue.path.length ? `${issue.path.join('.')}: ${issue.message}` : issue.message;
    throw new AppError(400, message, 'invalid_input');
  }
  return parsed.data;
}

export function normalizeConnector(provider, value) {
  if (!value) return null;
  if (provider === 'github') {
    const raw = value.trim().replace(/^@/, '');
    let handle = raw;
    if (raw.startsWith('https://')) {
      try {
        const url = new URL(raw);
        if (url.hostname !== 'github.com' || url.port || url.username || url.password || url.search || url.hash || !/^\/[^/]+\/?$/.test(url.pathname)) throw new Error();
        handle = url.pathname.split('/')[1];
      } catch { throw new AppError(400, 'Enter a GitHub username or a direct HTTPS profile URL.'); }
    }
    if (!/^[a-z0-9](?:[a-z0-9-]{0,37}[a-z0-9])?$/i.test(handle) || handle.includes('--')) throw new AppError(400, 'Enter a valid GitHub username or a direct HTTPS profile URL.');
    return { handle, url: `https://github.com/${handle}`, mode: 'manual' };
  }
  if (connectorHandle.test(value)) return {
    handle: value, url: provider === 'leetcode' ? `https://leetcode.com/u/${value}/` : '', mode: 'manual',
  };
  const normalized = safeURL(value);
  const hostname = new URL(connectors[provider].home).hostname;
  if (normalized) {
    const parsed = new URL(normalized);
    if (parsed.protocol === 'https:' && !parsed.port && [hostname, `www.${hostname}`].includes(parsed.hostname)) {
      const parts = parsed.pathname.split('/').filter(Boolean);
      if (provider === 'leetcode' && parts[0] === 'u' && parts.length === 2 && connectorHandle.test(parts[1])) {
        return { handle: parts[1], url: `https://leetcode.com/u/${parts[1]}/`, mode: 'manual' };
      }
      if (provider === 'neetcode' && parts.length && parts.every(part => connectorHandle.test(part))) {
        return { handle: parts.at(-1), url: `${parsed.origin}${parsed.pathname}`, mode: 'manual' };
      }
    }
  }
  throw new AppError(400, `Enter a ${connectors[provider].name} username or a direct HTTPS profile URL.`);
}

export function localDay(date, timezone) {
  const parts = new Intl.DateTimeFormat('en', { timeZone: timezone, year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(date);
  const field = key => parts.find(part => part.type === key).value;
  return `${field('year')}-${field('month')}-${field('day')}`;
}

export function addDays(day, offset) {
  const date = new Date(`${day}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + offset);
  return date.toISOString().slice(0, 10);
}

export function newWorkspace(timezone = 'UTC') {
  return {
    version: 0, preferences: { timezone, dailyMinutes: 60, goals: '', stack: '', experience: '' },
    connectors: {}, focus: {}, enrollments: [], activePlan: null, drafts: [], practice: {}, notes: [], cards: [], projects: [],
    resources: [], repos: [], repoCollections: [], pinnedRepos: [], articles: {}, events: {}, xp: {}, imports: [], revision: newRevision(), mentorSessions: [],
  };
}

function newEntries(entries, existing) {
  const seen = new Set(existing.map(entry => entry.id));
  return entries.filter(entry => {
    if (seen.has(entry.id)) return false;
    seen.add(entry.id);
    return true;
  });
}

export function guestProgressToImport(guest, current) {
  const practice = {};
  for (const [slug, record] of Object.entries(guest.practice)) {
    const existing = current.practice[slug];
    const saved = record.saved && !existing?.saved;
    const attempts = newEntries(record.attempts, existing?.attempts ?? []);
    const solutions = newEntries(record.solutions, existing?.solutions ?? []);
    const reflection = record.reflection && !existing?.reflection ? record.reflection : undefined;
    if (saved || attempts.length || solutions.length || reflection) practice[slug] = { status: record.status, saved, attempts, solutions, ...(reflection && { reflection }) };
  }
  return {
    timezone: guest.timezone, activePlan: guest.activePlan,
    ...(guest.learningRoutine && !current.preferences.learningRoutine && { learningRoutine: guest.learningRoutine }),
    drafts: newEntries(guest.drafts, current.drafts), enrollments: newEntries(guest.enrollments, current.enrollments),
    notes: newEntries(guest.notes, current.notes), practice,
  };
}

export function countGuestProgress(progress) {
  const records = Object.values(progress.practice);
  return {
    plans: progress.enrollments.length, drafts: progress.drafts.length, notes: progress.notes.length,
    ...(progress.learningRoutine && { learningAvailability: 1 }),
    attempts: records.reduce((total, record) => total + record.attempts.length, 0),
    solutions: records.reduce((total, record) => total + record.solutions.length, 0),
    savedProblems: records.filter(record => record.saved).length,
    ...(records.some(record => record.reflection) && { reflections: records.filter(record => record.reflection).length }),
  };
}

export function planProgress(enrollment) {
  let total = 0, completed = 0, completedDays = 0, nextDay = -1;
  enrollment.plan.days.forEach((day, dayIndex) => {
    const done = day.tasks.filter((_, taskIndex) => enrollment.done[`${dayIndex}:${taskIndex}`]).length;
    total += day.tasks.length;
    completed += done;
    if (done === day.tasks.length) completedDays++;
    else if (nextDay < 0) nextDay = dayIndex;
  });
  return { total, completed, completedDays, nextDay, percent: total ? Math.round(completed / total * 100) : 0 };
}

export function planSchedule(enrollment, workspaceTimezone, now = new Date()) {
  const timezone = enrollment.timezone ?? workspaceTimezone;
  const start = enrollment.startDay ?? localDay(new Date(enrollment.startedAt), timezone);
  const today = localDay(now, timezone);
  return { start, currentDay: (Date.parse(today) - Date.parse(start)) / 86_400_000 };
}

export function assertPathPreviewDay(previewDay, timezone, now = new Date()) {
  if (previewDay !== localDay(now, timezone)) {
    throw new AppError(409, 'The scheduling date changed. Review the updated schedule and confirm again.', 'path_preview_expired');
  }
}

export function planDayAccess(plan, dayIndex, currentDay) {
  if (dayIndex > currentDay) return 'future';
  if (dayIndex < currentDay && plan.mode === 'drip') return 'past';
  return 'editable';
}

const normalizeTitle = title => title.trim().toLowerCase().replace(/\s+/g, ' ');

export function planTaskProblem(task) {
  if (task.kind !== 'Practice') return '';
  const url = safeURL(task.url);
  if (url) {
    const { hostname, pathname } = new URL(url);
    const [, section, slug] = pathname.split('/');
    if (['leetcode.com', 'www.leetcode.com'].includes(hostname) && section === 'problems' && problemSlug.test(slug ?? '')) return slug;
  }
  if (task.page === 'coding') {
    const title = normalizeTitle(task.title).replace(/^solve /, '');
    return problems.find(problem => normalizeTitle(problem.title) === title)?.id ?? '';
  }
  return '';
}

export function overlappingPlanTasks(plan, enrollments) {
  const titleKey = task => `${task.kind}:${normalizeTitle(task.title)}`;
  const incoming = plan.days.flatMap(day => day.tasks);
  return enrollments.flatMap(entry => {
    if (entry.plan.id === plan.id || entry.completedAt) return [];
    const existing = entry.plan.days.flatMap(day => day.tasks);
    const titles = new Set(existing.map(titleKey));
    const problemIds = new Set(existing.map(planTaskProblem).filter(Boolean));
    const matches = [...new Set(incoming.filter(task => titles.has(titleKey(task)) || problemIds.has(planTaskProblem(task))).map(task => task.title))];
    return matches.length ? [{ id: entry.id, title: entry.plan.title, matches }] : [];
  });
}

function resourceKey(value) {
  const url = safeURL(value);
  if (!url) return '';
  const { origin, pathname, search } = new URL(url);
  return origin + pathname.replace(/\/$/, '') + search;
}

export function reviewSchedule(stage, rating, today) {
  const intervals = [2, 3, 7, 14, 30];
  if (rating === 'Again') return { stage: 0, due: addDays(today, 1) };
  if (rating === 'Hard') return { stage, due: addDays(today, Math.min(stage + 1, 3)) };
  const index = Math.min(stage + (rating === 'Easy' ? 1 : 0), intervals.length - 1);
  return { stage: Math.min(index + 1, intervals.length - 1), due: addDays(today, intervals[index]) };
}

export function summarize(workspace, date = new Date(), range = 7) {
  const day = localDay(date, workspace.preferences.timezone);
  const activity = Object.values(workspace.events).filter(event => event.day >= addDays(day, -(range - 1)));
  const activeDates = new Set(Object.values(workspace.events).map(event => event.day));
  let streak = 0;
  let cursor = activeDates.has(day) ? day : addDays(day, -1);
  while (activeDates.has(cursor)) { streak++; cursor = addDays(cursor, -1); }
  return {
    day, streak, activity: activity.sort((a, b) => b.at.localeCompare(a.at)),
    articles: Object.values(workspace.articles).filter(item => item.read).length,
    solved: Object.keys(workspace.practice).filter(id => practiceStatus(workspace.practice, { id }) === 'Solved').length,
    due: distinctFlashcards(workspace.cards).filter(card => card.due <= day).length,
    ...revisionCounts(workspace, day),
    minutes: activity.reduce((sum, item) => sum + (item.minutes || 0), 0),
  };
}

const libraryResource = id => {const match=/^curated-(\d+)$/.exec(id);const item=match&&library[Number(match[1])];return item?{title:item[0],type:item[1],url:item[2]}:null;};
const missing = label => { throw new AppError(404, `${label} not found.`); };
function upsert(items, itemId, item, limit = 150) {
  const existing = items.find(entry => entry.id === itemId);
  if (existing) Object.assign(existing, item);
  else {
    if (items.length >= limit) throw new AppError(409, `This list has reached its ${limit}-item limit.`);
    items.push({ id: itemId, ...item });
  }
}

export function applyAction(current, input, options = {}) {
  const action = validate(actionSchema, input);
  const state = structuredClone(current);
  const now = options.now ?? new Date();
  const at = now.toISOString();
  const day = localDay(now, state.preferences.timezone);
  const key = () => globalThis.crypto.randomUUID();
  const result = {};
  const revision = () => state.revision ??= newRevision();
  const revisionItem = () => revision().items.find(item => item.id === action.id) ?? missing('Revision problem');
  const event = (eventKey, type, title, minutes = 0, source = 'self_reported') => {
    state.events[eventKey] ??= { type, title, minutes, source, at, day, timezone: state.preferences.timezone };
  };
  const award = (eventKey, kind, points, cap) => {
    if (!options.rankable) return;
    const ledger = state.xp ??= {};
    if (Object.hasOwn(ledger, eventKey)) return;
    const utcDay = at.slice(0, 10);
    const total = Object.values(ledger).reduce((sum, item) => sum + (item.kind === kind && item.utcDay === utcDay ? item.points : 0), 0);
    ledger[eventKey] = { kind, points: total < cap ? points : 0, at, utcDay, ruleVersion: 1 };
  };
  const enrollment = () => state.enrollments.find(entry => entry.id === action.id) ?? missing('Enrollment');
  const updatePlanCompletion = entry => {
    if (planProgress(entry).nextDay < 0) {
      entry.completedAt ??= at;
      if (state.activePlan === entry.id) state.activePlan = null;
    } else delete entry.completedAt;
  };
  const completePlanTask = (entry, dayIndex, taskIndex, task) => {
    const taskKey = `${dayIndex}:${taskIndex}`;
    entry.done[taskKey] ??= at;
    event(`plan:${entry.id}:${task.id ?? taskKey}`, 'Plan task', task.title);
  };
  const completeLinkedTasks = matches => {
    for (const entry of state.enrollments) {
      if (entry.completedAt) continue;
      const { currentDay } = planSchedule(entry, state.preferences.timezone, now);
      let changed = false;
      entry.plan.days.forEach((scheduled, dayIndex) => {
        if (planDayAccess(entry.plan, dayIndex, currentDay) !== 'editable') return;
        scheduled.tasks.forEach((task, taskIndex) => {
          if (!entry.done[`${dayIndex}:${taskIndex}`] && matches(task)) {
            completePlanTask(entry, dayIndex, taskIndex, task);
            changed = true;
          }
        });
      });
      if (changed) updatePlanCompletion(entry);
    }
  };
  const solvedProblems = new Set();
  const practice = (problemId, syncing = false) => {
    if (Object.hasOwn(Object.prototype, problemId)) throw new AppError(400, 'Invalid problem slug.');
    if (!syncing && !Object.hasOwn(state.practice, problemId) && Object.values(state.practice).filter(record =>
      (!record.leetcode && !record.neetcode) || (record.saved && !record.neetcode?.saved) || record.attempts.length || record.solutions.length).length >= 500) {
      throw new AppError(409, 'Your tracker has reached its 500-problem limit.');
    }
    return state.practice[problemId] ??= { status: 'Not started', attempts: [], solutions: [], saved: false };
  };
  const attempt = (item, attemptId, source) => {
    if (item.date && item.date > day) throw new AppError(400, 'An attempt date cannot be in the future.');
    const record = practice(item.id);
    if (record.attempts.some(entry => entry.id === attemptId)) return;
    if (record.attempts.length >= 100) throw new AppError(409, 'This problem has reached its 100-attempt limit.');
    record.status = item.status;
    record.attempts.unshift({ ...item, id: attemptId, updatedAt: at, source });
    if (item.status !== 'Not started' && !revision().items.some(entry => entry.id === item.id)) {
      revision().items.push(makeRevisionItem(item.id, undefined, 'suggested'));
    }
    if (item.status === 'Solved') solvedProblems.add(item.id);
    event(`attempt:${attemptId}`, 'Practice', problems.find(problem => problem.id === item.id)?.title || item.id, item.minutes, source);
  };

  switch (action.type) {
    case 'mentor-turn': {
      const sessions = state.mentorSessions ??= [];
      let session = sessions.find(item => item.id === action.sessionId);
      if (session?.turns.some(turn => turn.id === action.turnId)) { result.id = session.id; break; }
      if (!session && sessions.length >= mentorLimits.sessions) throw new AppError(409, 'Recent-session history is full. Remove an older session before starting another.');
      if (session && session.turns.length >= mentorLimits.turns) throw new AppError(409, 'This session is full. Start a new session to continue.');
      if (!session) {
        session = { id: action.sessionId, title: action.question.replace(/\s+/g, ' ').slice(0, 80), createdAt: at, turns: [] };
        sessions.push(session);
      }
      session.turns.push({ id: action.turnId, mode: action.mode, question: action.question, answer: action.answer, context: action.context, at });
      session.updatedAt = at;
      sessions.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
      result.id = session.id;
      break;
    }
    case 'mentor-session-delete': state.mentorSessions = (state.mentorSessions ?? []).filter(item => item.id !== action.id); break;
    case 'briefing-preferences':
      state.preferences.briefing = { enabled: action.enabled, time: action.time, quietStart: action.quietStart,
        quietEnd: action.quietEnd, topics: action.topics };
      break;
    case 'feed-preferences':
      state.preferences.feed = { topics: action.topics, sources: action.sources, muted: action.muted };
      break;
    case 'preferences': state.preferences = { ...state.preferences, ...action.values }; break;
    case 'path-plan': {
      const path = engineeringPaths.find(item => item.id === action.pathId && item.version === action.pathVersion);
      if (!path) throw new AppError(409, 'This syllabus changed. Reopen it before scheduling.');
      let days;
      try { days = pathSchedule(path, action.activities, action.pace, action.split); }
      catch (error) { throw new AppError(400, error.message); }
      days.forEach(item => item.tasks.forEach(task => {task.id=key();}));
      let entry;
      if (action.target) {
        entry = state.enrollments.find(item => item.id === action.target) ?? missing('Enrollment');
        if (action.previewDay || action.placement === 'together') assertPathPreviewDay(action.previewDay, entry.timezone ?? state.preferences.timezone, now);
        if ((entry.editVersion ?? 0) !== action.revision) throw new AppError(409, 'Your plan changed. Reopen the schedule preview.');
        if (state.planSessions?.some(session => session.enrollmentId === entry.id && ['active','paused'].includes(session.status))) throw new AppError(409, 'End your current plan session before editing its schedule.');
        const source = 'Engineering path: ' + path.id;
        if (entry.plan.sources.some(item => item.name === source)) throw new AppError(409, 'This path is already in your plan. Edit the existing activities in Plans.');
        if (entry.plan.sources.length >= 30) throw new AppError(400, 'This plan already has 30 sources. Create a new plan.');
        const current = planSchedule(entry, state.preferences.timezone, now).currentDay;
        if (current > entry.plan.days.length) throw new AppError(409, 'This plan ended before today. Create a new plan for this path.');
        const offset = entry.plan.days.length;
        if (action.placement === 'together') {
          try { entry.plan.days = combinePathSchedule(entry.plan.days, days, action.pace, action.split, current).days; }
          catch (error) { throw new AppError(400, error.message); }
        } else {
        if (offset + days.length > 90) throw new AppError(400, 'The combined plan exceeds 90 days. Use a new plan or increase the pace.');
        entry.plan.days.push(...days);
        }
        entry.plan.sources.push({name:source,url:path.url});
        entry.plan.mode = 'flexible';
        entry.editVersion = (entry.editVersion ?? 0) + 1;
        delete entry.completedAt;
      } else {
        if (action.previewDay || action.placement === 'together') assertPathPreviewDay(action.previewDay, state.preferences.timezone, now);
        if (state.enrollments.length >= 30) throw new AppError(409, 'You can keep up to 30 enrollments.');
        entry = {id:key(),plan:{id:key(),version:1,origin:'custom',title:path.title,desc:path.description,goal:'Complete the selected engineering syllabus.',category:path.category,level:path.level,mode:'flexible',icon:'',sources:[{name:'Engineering path: '+path.id,url:path.url}],days},done:{},startedAt:at,startDay:day,timezone:state.preferences.timezone};
        state.enrollments.unshift(entry);
      }
      state.activePlan = entry.id;
      result.id=entry.id;
      break;
    }
    case 'learning-routine': state.preferences.learningRoutine = action.values; break;
    case 'plan-edit-day': {
      const entry = enrollment();
      if (entry.plan.mode !== 'flexible') throw new AppError(409, 'Only Flexible plans allow editing the enrolled schedule.');
      if ((entry.editVersion ?? 0) !== action.revision) throw new AppError(409, 'This plan changed elsewhere. Reopen the editor before saving.');
      if (action.day > entry.plan.days.length) throw new AppError(400, 'Add new plan days in order.');
      const oldDay = entry.plan.days[action.day] ?? { topic: '', tasks: [] };
      const ids = new Set(action.tasks.map(task => task.id));
      if (ids.size !== action.tasks.length) throw new AppError(400, 'Each activity must have a unique ID.');
      entry.plan.days.forEach((day, dayIndex) => day.tasks.forEach((task, taskIndex) => {
        const identity = taskIdentity(entry, dayIndex, taskIndex);
        if (dayIndex !== action.day && ids.has(identity)) throw new AppError(400, 'An activity cannot belong to two days.');
        if (dayIndex === action.day && entry.done[`${dayIndex}:${taskIndex}`]) {
          const saved = action.tasks.find(item => item.id === identity);
          if (!saved || ['title', 'kind', 'minutes', 'url', 'source', 'page'].some(field => (saved[field] ?? '') !== (task[field] ?? ''))) {
            throw new AppError(409, 'Completed activities are kept in your history. Reopen an activity before changing or removing it.');
          }
        }
      }));
      // Upgrade old snapshots before reordering; completion and activity history follow IDs, not positions.
      entry.plan.days.forEach((day, dayIndex) => day.tasks.forEach((task, taskIndex) => {
        const identity = taskIdentity(entry, dayIndex, taskIndex);
        const oldKey = `plan:${entry.id}:${dayIndex}:${taskIndex}`;
        const nextKey = `plan:${entry.id}:${identity}`;
        if (state.events[oldKey]) { state.events[nextKey] ??= state.events[oldKey]; delete state.events[oldKey]; }
        task.id = identity;
      }));
      const completed = new Map(oldDay.tasks.map((task, index) => [task.id, entry.done[`${action.day}:${index}`]]));
      Object.keys(entry.done).filter(key => key.startsWith(action.day + ':')).forEach(key => delete entry.done[key]);
      action.tasks.forEach((task, index) => { if (completed.get(task.id)) entry.done[`${action.day}:${index}`] = completed.get(task.id); });
      entry.plan.days[action.day] = { topic: action.topic, tasks: action.tasks };
      entry.editVersion = (entry.editVersion ?? 0) + 1;
      updatePlanCompletion(entry);
      break;
    }
    case 'plan-session-start': {
      const entry = enrollment();
      const window = activeLearningWindow(state, now);
      if (window && action.minutes > window.remaining) throw new AppError(409, `Only ${window.remaining} minutes remain in your window. Shorten the session.`);
      const existing = (state.planSessions ?? []).find(item => item.enrollmentId === entry.id && ['active', 'paused'].includes(item.status));
      if (existing) { result.id = existing.id; existing.status = 'active'; break; }
      const session = buildPlanSession(state, entry, action.minutes, now, action.review);
      if (!session.blocks.some(item => item.kind !== 'break')) throw new AppError(409, 'No activity fits this time budget. Edit the plan or choose a longer session.');
      result.id = key();
      state.planSessions = [{ ...session, id: result.id, enrollmentId: entry.id, startedAt: at, status: 'active', windowKey: window?.key ?? null }, ...(state.planSessions ?? [])].slice(0, 100);
      break;
    }
    case 'plan-session-state': {
      enrollment();
      const session = state.planSessions?.find(item => item.id === action.sessionId && item.enrollmentId === action.id) ?? missing('Session');
      if (session.status === 'ended') throw new AppError(409, 'This session has ended. Start a new session from your plan.');
      session.status = action.status;
      session.updatedAt = at;
      break;
    }
    case 'plan-reminder': {
      const window = activeLearningWindow(state, now);
      if (!window || window.key !== action.windowKey) throw new AppError(409, 'This learning window has ended or changed.');
      const prefs = state.planReminderState ??= { responses: {} };
      if (action.action === 'skip') prefs.skipDay = day;
      prefs.responses ??= {};
      prefs.responses[window.key] = { action: action.action, ...(action.action === 'snooze' && { until: new Date(+now + 15 * 60000).toISOString() }) };
      Object.keys(prefs.responses).filter(key => key.slice(0, 10) < addDays(day, -7)).forEach(key => delete prefs.responses[key]);
      break;
    }
    case 'guest-import': {
      if (!options.account) throw new AppError(401, 'Sign in to copy guest progress.');
      const incoming = guestProgressToImport(action.progress, state);
      if (incoming.learningRoutine) state.preferences.learningRoutine = incoming.learningRoutine;
      if (!Object.values(countGuestProgress(incoming)).some(Boolean)) return { state: current };
      const importedEvent = (eventKey, type, title, timestamp, timezone, minutes = 0, source = 'self_reported') => {
        state.events[eventKey] ??= { type, title, at: timestamp, timezone, day: localDay(new Date(timestamp), timezone), minutes, source };
      };
      for (const note of incoming.notes) upsert(state.notes, note.id, note);
      for (const draft of incoming.drafts) upsert(state.drafts, draft.id, draft, 25);
      if (state.enrollments.length + incoming.enrollments.length > 30) throw new AppError(409, 'You can keep up to 30 enrollments.');
      for (const entry of incoming.enrollments) {
        const timezone = entry.timezone ?? incoming.timezone;
        const completions = Object.entries(entry.done);
        for (const [taskKey, timestamp] of completions) {
          const [dayIndex, taskIndex] = taskKey.split(':').map(Number);
          importedEvent(`plan:${entry.id}:${taskKey}`, 'Plan task', entry.plan.days[dayIndex].tasks[taskIndex].title, timestamp, timezone);
        }
        if (planProgress(entry).nextDay < 0) entry.completedAt = completions.map(([, timestamp]) => timestamp).sort().at(-1);
        else if (entry.id === incoming.activePlan) state.activePlan ??= entry.id;
        entry.timezone = timezone;
        state.enrollments.push(entry);
      }
      for (const [slug, record] of Object.entries(incoming.practice)) {
        const target = practice(slug);
        if (record.reflection) target.reflection = record.reflection;
        if (target.attempts.length + record.attempts.length > 100) throw new AppError(409, 'This problem has reached its 100-attempt limit.');
        if (target.solutions.length + record.solutions.length > 30) throw new AppError(409, 'This problem has reached its 30-solution limit.');
        if ((record.attempts.length || record.reflection) && statuses.indexOf(record.status) > statuses.indexOf(target.status)) target.status = record.status;
        if (record.saved) target.saved = true;
        target.attempts = [...target.attempts, ...record.attempts].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
        target.solutions = [...target.solutions, ...record.solutions].sort((a, b) => b.at.localeCompare(a.at));
        const title = problems.find(problem => problem.id === slug)?.title ?? slug;
        for (const item of record.attempts) importedEvent(`attempt:${item.id}`, 'Practice', title, item.updatedAt, incoming.timezone, item.minutes, item.source);
      }
      break;
    }
    case 'connector': {
      const connection = normalizeConnector(action.provider, action.value);
      const previous = state.connectors[action.provider];
      if (connection) state.connectors[action.provider] = {
        ...(previous?.handle?.toLowerCase() === connection.handle.toLowerCase() ? previous : {}), ...connection, updatedAt: at,
      };
      else delete state.connectors[action.provider];
      break;
    }
    case 'leetcode-sync': {
      if (!options.account) throw new AppError(401, 'Sign in to DevOrbit to sync practice progress.');
      const progress = options.leetcodeProgress;
      const connection = state.connectors.leetcode;
      if (!progress || connection?.handle?.toLowerCase() !== progress.handle.toLowerCase()) {
        throw new AppError(409, 'The linked LeetCode profile changed. Sync again.');
      }
      const synced = new Set();
      const recordProgress = (slug, status) => {
        const record = practice(slug, true);
        synced.add(slug);
        if (status === 'Solved') {
          record.status = status;
          solvedProblems.add(slug);
        } else if (record.status === 'Not started') record.status = status;
        const details = record.leetcode ??= {};
        if (status === 'Solved' || !details.status) details.status = status;
        return details;
      };
      for (const { slug, status, ...details } of progress.questions) Object.assign(recordProgress(slug, status), details);
      let addedSubmissions = 0;
      for (const submission of progress.submissions) {
        const details = recordProgress(submission.slug, 'Solved');
        details.title ??= submission.title;
        const entries = details.submissions ??= {};
        if (!Object.hasOwn(entries, submission.id)) {
          entries[submission.id] = submission.at;
          addedSubmissions++;
        }
      }
      if (progress.totals) connection.progressTotals = progress.totals;
      if (progress.publicData) connection.publicData = progress.publicData;
      const recent = progress.publicData?.recentSubmissionList ?? [];
      const snapshot = practiceRevisionSnapshot(recent, progress.submissions);
      const activity = ingestRevisionActivity(revision(), snapshot, { snapshot: progress.handle.toLowerCase() });
      result.sync = connection.lastSync = {
        at, source: 'public', problems: synced.size, addedSubmissions,
        revisionSuggestions: activity.suggested, ...(activity.possibleGap && { possibleRevisionGap: true }),
        ...(progress.historyVisible === false ? { historyVisible: false } : {}),
      };
      break;
    }
    case 'neetcode-sync': {
      if (!options.account) throw new AppError(401, 'Sign in to DevOrbit to sync practice progress.');
      const solved = new Set();
      const saved = new Set();
      for (const { slug, topic, native, solved: completed, saved: starred } of action.capture) {
        const sharedId = native ? options.neetcodeIdBySlug?.get(slug.slice('neetcode-'.length)) : undefined;
        const problemId = sharedId ?? slug;
        const record = practice(problemId, true);
        const details = record.neetcode ??= { topic, native: native && problemId === slug };
        if (completed) {
          record.status = 'Solved';
          details.solved = true;
          solved.add(problemId);
          solvedProblems.add(problemId);
        }
        if (starred) {
          record.saved = true;
          details.saved = true;
          saved.add(problemId);
        }
      }
      result.sync = state.neetcodeSync = { at, solved: solved.size, saved: saved.size };
      break;
    }
    case 'focus': {
      const task = focusTasks.find(item => item[0] === action.id) ?? missing('Daily task');
      const list = state.focus[day] ??= {};
      if (action.completed) {
        list[action.id] ??= at;
        event(`focus:${day}:${action.id}`, 'Daily focus', task[1]);
      } else delete list[action.id];
      break;
    }
    case 'adopt': {
      const plan = [...curatedPlans, ...state.drafts, ...(options.publication ? [options.publication] : [])].find(item => item.id === action.id) ?? missing('Plan');
      let entry = state.enrollments.find(item => item.plan.id === plan.id && item.plan.version === plan.version && planProgress(item).nextDay >= 0);
      if (!entry) {
        if (state.enrollments.length >= 30) throw new AppError(409, 'You can keep up to 30 enrollments.');
        entry = { id: key(), plan: structuredClone(plan), done: {}, startedAt: at, startDay: day, timezone: state.preferences.timezone };
        entry.plan.days.forEach(day => day.tasks.forEach(task => { task.id = key(); }));
        state.enrollments.unshift(entry);
      }
      state.activePlan ??= entry.id;
      result.id = entry.id;
      break;
    }
    case 'activate': if (planProgress(enrollment()).nextDay >= 0) state.activePlan = action.id; break;
    case 'pause': enrollment(); if (state.activePlan === action.id) state.activePlan = null; break;
    case 'abandon': enrollment(); state.enrollments = state.enrollments.filter(item => item.id !== action.id); if (state.activePlan === action.id) state.activePlan = null; break;
    case 'plan-task': {
      const entry = enrollment();
      const task = entry.plan.days[action.day]?.tasks[action.task] ?? missing('Plan task');
      if (action.taskId && action.taskId !== taskIdentity(entry, action.day, action.task)) throw new AppError(409, 'This activity moved. Refresh your plan before updating it.');
      const { start, currentDay } = planSchedule(entry, state.preferences.timezone, now);
      const access = planDayAccess(entry.plan, action.day, currentDay);
      if (access === 'future') throw new AppError(409, 'This plan day is scheduled for ' + addDays(start, action.day) + '.');
      if (access === 'past') throw new AppError(409, 'Past days in Drip plans are read-only.');
      if (action.completed) completePlanTask(entry, action.day, action.task, task);
      else delete entry.done[`${action.day}:${action.task}`];
      updatePlanCompletion(entry);
      break;
    }
    case 'draft': {
      const draft = action.id ? state.drafts.find(item => item.id === action.id) ?? missing('Draft') : undefined;
      if (draft && draft.version !== action.version) throw new AppError(409, 'This draft changed in another tab. Reopen it before saving.');
      if (action.routine) state.preferences.learningRoutine = action.routine;
      result.id = draft?.id ?? key();
      upsert(state.drafts, result.id, { ...action.plan, origin: draft?.origin ?? (action.imported ? 'imported' : 'custom'), version: (draft?.version ?? 0) + 1, updatedAt: at }, 25);
      break;
    }
    case 'draft-delete': state.drafts = state.drafts.filter(item => item.id !== action.id); break;
    case 'practice-reflection': {
      const record = practice(action.id);
      record.reflection = action.values;
      if (action.solved) {
        record.status = 'Solved';
        solvedProblems.add(action.id);
        event(`reflection:${action.id}`, 'Practice', action.values.title, 0, 'self_reported');
      }
      if (!revision().items.some(item => item.id === action.id)) revision().items.push(makeRevisionItem(action.id, action.values.title, 'suggested'));
      const review = revision().items.find(item => item.id === action.id);
      const reflection = action.values;
      review.title = reflection.title;
      if (reflection.pattern) review.topic = reflection.pattern;
      if (reflection.invariant || reflection.gotcha) {
        review.question = `Explain the approach and key edge case for ${reflection.title}.`.slice(0, 300);
        review.answer = [reflection.invariant, reflection.time && `Time: ${reflection.time}`, reflection.space && `Space: ${reflection.space}`, reflection.gotcha].filter(Boolean).join('\n\n');
      }
      break;
    }
    case 'attempt': attempt(action.item, action.requestId, 'self_reported'); break;
    case 'attempt-import': {
      if (state.imports.includes(action.requestId)) break;
      action.items.forEach((item, index) => attempt(item, `${action.requestId}:${index}`, 'imported'));
      state.imports.push(action.requestId);
      if (state.imports.length > 200) state.imports.shift();
      break;
    }
    case 'problem-save': practice(action.id).saved = action.saved; break;
    case 'solution': {
      const solutions = practice(action.id).solutions;
      if (solutions.some(item => item.id === action.requestId)) break;
      if (solutions.length >= 30) throw new AppError(409, 'This problem has reached its 30-solution limit.');
      solutions.unshift({ ...action.item, id: action.requestId, at });
      break;
    }
    case 'note': result.id = action.id ?? key(); upsert(state.notes, result.id, { ...action.item, updatedAt: at }); break;
    case 'note-delete':
      state.notes = state.notes.filter(item => item.id !== action.id);
      (state.libraryEntries??[]).forEach(entry=>{if('library-'+entry.id===action.id)entry.vault=false;});
      state.cards.forEach(card => { if (card.noteId === action.id) delete card.noteId; });
      break;
    case 'card': {
      if (action.item.noteId && !state.notes.some(item => item.id === action.item.noteId)) missing('Note');
      if (!action.id && action.item.noteId) {
        const existing = distinctFlashcards(state.cards).find(card => linkedCardKey(card) === linkedCardKey(action.item));
        if (existing) { result.id = existing.id; break; }
      }
      const card = state.cards.find(item => item.id === action.id);
      result.id = card?.id ?? key();
      upsert(state.cards, result.id, card ? action.item : { ...action.item, due: day, stage: 0, history: [] });
      break;
    }
    case 'card-delete':
      state.cards = state.cards.filter(item => item.id !== action.id);
      (state.libraryEntries??[]).forEach(entry=>{if('recall-'+entry.id===action.id)entry.revision=false;});
      break;
    case 'review': {
      const card = state.cards.find(item => item.id === action.id) ?? missing('Flashcard');
      if (card.history.some(item => item.id === action.requestId)) break;
      if (card.due > day) throw new AppError(409, `This flashcard is next due on ${card.due}.`);
      const previousDue = card.due;
      const schedule = reviewSchedule(card.stage, action.rating, day);
      Object.assign(card, schedule);
      card.history.unshift({ id: action.requestId, rating: action.rating, due: card.due, at });
      if (card.history.length > 200) card.history.pop();
      event(`review:${card.id}:${day}`, 'Review', card.front);
      award(`review:${card.id}:${previousDue}`, 'Review', 10, 50);
      break;
    }
    case 'revision-read':
    case 'revision-bookmark': {
      const lesson = dailyReading(state, day);
      if (action.day !== day || action.lessonId !== lesson.id) {
        throw new AppError(409, 'Your daily reading changed. Refresh to see today’s question.');
      }
      const readKey = readingKey(day);
      if (action.type === 'revision-read') {
        if (!state.events[readKey]) {
          event(readKey, 'Daily reading', lesson.title);
          Object.assign(state.events[readKey], { lessonId: lesson.id, choice: action.choice });
        }
        break;
      }
      if (!state.events[readKey]) throw new AppError(409, 'Answer today’s question before saving it.');
      result.id = readingCardId(lesson);
      // A repeat visit must preserve edits, review dates and history.
      if (!state.cards.some(card => card.id === result.id)) {
        upsert(state.cards, result.id, {
          front: lesson.question, back: lesson.choices[lesson.answer] + '\n\n' + lesson.why,
          topic: lesson.topic, due: addDays(day, 1), stage: 0, history: [],
        });
      }
      break;
    }
    case 'revision-import': {
      result.revision = ingestRevisionActivity(revision(), action.submissions);
      break;
    }
    case 'revision-add': {
      const item = revision().items.find(entry => entry.id === action.id);
      if (!item) revision().items.push(makeRevisionItem(action.id, action.title, 'queued', day));
      else if (item.status !== 'queued') {
        item.status = 'queued';
        item.due ??= day;
      }
      break;
    }
    case 'revision-dismiss': revisionItem().status = 'dismissed'; break;
    case 'revision-note': {
      const { notes, question, answer } = action;
      Object.assign(revisionItem(), { notes, question, answer });
      break;
    }
    case 'revision-rate': {
      const item = revisionItem();
      if (item.history.some(review => review.id === action.requestId)) break;
      if (item.status !== 'queued' || item.due > day) throw new AppError(409, 'This problem is no longer due. Reopen the revision queue.');
      const previousDue = item.due;
      item.due = addDays(day, revisionInterval(action.rating, item.history));
      item.history.unshift({ id: action.requestId, mode: action.mode, rating: action.rating, due: item.due, at });
      if (item.history.length > 200) item.history.pop();
      event(`revision:${item.id}:${day}`, 'Review', item.title);
      award(`revision:${item.id}:${previousDue}`, 'Review', 10, 50);
      break;
    }
    case 'revision-digest': revision().digest = { enabled: action.enabled, time: action.time }; break;
    case 'article-open': {
      if (!options.rankable || Object.hasOwn(Object.prototype, action.id)) throw new AppError(403, 'Opening activity must come from the original source link.');
      const article = state.articles[action.id] ??= {};
      article.openedAt ??= at;
      break;
    }
    case 'article': {
      if (Object.hasOwn(Object.prototype, action.id)) throw new AppError(400, 'Invalid article ID.');
      const article = state.articles[action.id] ??= {};
      article[action.value] = action.enabled;
      if (action.value === 'read' && action.enabled) {
        event(`read:${action.id}`, 'Reading', options.articleTitle || 'Marked an article as read');
        if (article.openedAt) award(`read:${action.id}`, 'Reading', 5, 25);
        const url = resourceKey(options.articleURL);
        if (url) completeLinkedTasks(task => task.kind === 'Read' && resourceKey(task.url) === url);
      }
      break;
    }
    case 'article-reactions': {
      for (const { id, value, enabled } of action.changes) (state.articles[id] ??= {})[value] = enabled;
      break;
    }
    case 'project': {
      const projectId = action.id ?? key();
      const previous = state.projects.find(item => item.id === projectId);
      if (action.id && !previous) missing('Project');
      if (action.item.planId && !state.enrollments.some(item => item.id === action.item.planId)) throw new AppError(404, 'Linked plan not found.');
      result.id = projectId;
      upsert(state.projects, projectId, { ...previous, ...action.item, createdAt: previous?.createdAt ?? at, updatedAt: at });
      if (action.item.status === 'Completed') {
        event(`project:${projectId}`, 'Project', action.item.title);
        const url = resourceKey(action.item.url);
        completeLinkedTasks(task => (task.kind === 'Build' || task.page === 'projects') &&
          ((url && resourceKey(task.url) === url) || (!task.url && normalizeTitle(task.title) === normalizeTitle(action.item.title))));
      }
      break;
    }
    case 'project-delete': state.projects = state.projects.filter(item => item.id !== action.id); break;
    case 'resource': {
      upsert(state.resources, action.id ?? key(), action.item);
      if (action.item.status === 'Completed') {
        const url = resourceKey(action.item.url);
        if (url) completeLinkedTasks(task => ['Read', 'Study'].includes(task.kind) && resourceKey(task.url) === url);
      }
      break;
    }
    case 'library-entry':
    case 'library-sync': {
      const resource=state.resources.find(r=>r.id===action.resourceId)??libraryResource(action.resourceId);
      if(!resource) missing('Resource');
      const entries=state.libraryEntries??=[];
      let rows;
      if(action.type==='library-entry'){
        const existing=entries.find(e=>e.id===action.id);
        if(action.id&&!existing) missing('Library entry');
        if(existing&&existing.resourceId!==action.resourceId) throw new AppError(409,'This note belongs to another resource.');
        result.id=existing?.id??key();
        upsert(entries,result.id,{resourceId:action.resourceId,kind:action.kind,chapter:action.chapter,body:action.body,tags:action.tags,vault:action.vault,revision:action.revision,updatedAt:at},300);
        rows=[entries.find(e=>e.id===result.id)];
      }else rows=entries.filter(e=>e.resourceId===action.resourceId);
      for(const row of rows){
        const noteId='library-'+row.id,cardId='recall-'+row.id;
        if(action.type==='library-sync') row.vault=true;
        if(row.vault)upsert(state.notes,noteId,{title:(resource.title+' · '+row.chapter).slice(0,120),body:row.body,tag:row.tags.join(', ').slice(0,70),url:resource.url,example:'',why:'',updatedAt:at});
        else state.notes=state.notes.filter(n=>n.id!==noteId);
        if(row.revision){
          const old=state.cards.find(c=>c.id===cardId);
          if(old&&!row.vault)delete old.noteId;
          upsert(state.cards,cardId,{front:('Recall '+resource.title+' · '+row.chapter).slice(0,300),back:row.body,topic:row.chapter.slice(0,80),...(row.vault?{noteId}:{}),due:old?.due??day,stage:old?.stage??0,history:old?.history??[]});
        }else state.cards=state.cards.filter(c=>c.id!==cardId);
      }
      break;
    }
    case 'library-entry-delete': {
      state.libraryEntries=(state.libraryEntries??[]).filter(e=>e.id!==action.id);
      state.notes=state.notes.filter(n=>n.id!=='library-'+action.id);
      state.cards=state.cards.filter(c=>c.id!=='recall-'+action.id);
      break;
    }
    case 'resource-delete':
      state.resources = state.resources.filter(item => item.id !== action.id);
      for(const entry of state.libraryEntries??[])if(entry.resourceId===action.id){state.notes=state.notes.filter(n=>n.id!=='library-'+entry.id);state.cards=state.cards.filter(c=>c.id!=='recall-'+entry.id);}
      state.libraryEntries=(state.libraryEntries??[]).filter(e=>e.resourceId!==action.id);
      break;
    case 'repo-follow': {
      const follows = (state.repoFollows ?? []).filter(item => item.repoId !== action.repoId);
      if (action.enabled) {
        if (follows.length >= 20) throw new AppError(409, 'You can follow up to 20 repositories.');
        follows.push({ repoId: action.repoId, name: action.name });
      }
      state.repoFollows = follows;
      break;
    }
    case 'repo-collection': {
      const collections = state.repoCollections ??= [];
      if (!collections.some(item => item.name.toLowerCase() === action.name.toLowerCase())) {
        if (collections.length >= 30) throw new AppError(400, 'You can keep up to 30 collections.');
        collections.push({name:action.name,repos:[]});
      }
      break;
    }
    case 'repo':
    case 'repo-pin': {
      const repoKey = action.name.toLowerCase();
      const matches = name => name.toLowerCase() === repoKey;
      const existing = state.repos.find(matches);
      const name = existing ?? action.name;
      const collections = state.repoCollections ??= [];
      const pins = state.pinnedRepos ??= [];
      if (action.type === 'repo') {
        if (!action.saved) {
          state.repoStudyNotes = (state.repoStudyNotes ?? []).filter(item => !matches(item.name));
          state.repos = state.repos.filter(item => !matches(item));
          state.pinnedRepos = pins.filter(item => !matches(item));
          for (const collection of collections) collection.repos = collection.repos.filter(item => !matches(item));
          break;
        }
        if (!existing) state.repos.push(name);
        if (action.note !== undefined) {
          state.repoStudyNotes = (state.repoStudyNotes ?? []).filter(item => !matches(item.name));
          if (action.note) state.repoStudyNotes.push({name,note:action.note});
        }
        const added = new Map();
        for (const label of action.addCollections) {
          const collectionKey = label.toLowerCase();
          if (!added.has(collectionKey)) added.set(collectionKey, label);
        }
        const removed = new Set(action.removeCollections.map(item => item.toLowerCase()));
        for (const collection of collections) {
          const collectionKey = collection.name.toLowerCase();
          if (added.delete(collectionKey)) {
            if (!collection.repos.some(matches)) collection.repos.push(name);
          } else if (removed.has(collectionKey)) collection.repos = collection.repos.filter(item => !matches(item));
        }
        for (const label of added.values()) collections.push({ name: label, repos: [name] });
      } else if (!existing) missing('Saved repository');
      if (action.pinned === false) state.pinnedRepos = pins.filter(item => !matches(item));
      if (action.pinned && !pins.some(matches)) pins.push(name);
      break;
    }
  }
  if (solvedProblems.size) completeLinkedTasks(task => solvedProblems.has(planTaskProblem(task)));
  state.version++;
  return { state, ...result };
}
