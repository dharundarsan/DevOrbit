import { z } from 'zod';
import { problems } from './catalog.js';
import { neetcodeProblemById } from './neetcode.js';
import { distinctFlashcards } from './flashcard-identity.js';

const shortText = (max, min = 0) => z.string().trim().min(min).max(max);
const slug = z.string().regex(/^[a-z0-9][a-z0-9-]{0,79}$/).refine(value => !Object.hasOwn(Object.prototype, value));
const submissionId = z.union([z.string().regex(/^\d{1,24}$/), z.number().int().nonnegative()]).transform(String);
const verdict = shortText(80, 1).refine(value => !/^(pending|judging|queued|running)$/i.test(value));
const submission = z.object({
  id: submissionId.optional(), slug, title: shortText(240, 1), at: z.iso.datetime({ offset: true }), accepted: z.boolean(),
});
const providerSubmission = z.object({
  id: submissionId.optional(), titleSlug: slug, title: shortText(240, 1),
  timestamp: z.coerce.number().int().positive().max(253402300799), statusDisplay: verdict,
}).transform(row => ({
  id: row.id, slug: row.titleSlug, title: row.title, at: new Date(row.timestamp * 1000).toISOString(),
  accepted: row.statusDisplay.toLowerCase() === 'accepted',
}));
const submissionList = z.array(z.union([submission, providerSubmission])).min(1).max(1000);
export const revisionImport = z.union([submissionList, z.object({ submissions: submissionList }).transform(value => value.submissions)]);
export const revisionModes = ['Quick Recall', 'Deep Revision', 'Flashcards', 'Re-solve'];
export const revisionRatings = ['Again', 'Hard', 'Good', 'Easy'];
export const revisionViews = ['Suggested', 'My queue', 'Reviewed'];
export const revisionSessionSize = 10;
export const revisionActions = [
  z.object({ type: z.literal('revision-import'), submissions: revisionImport }),
  z.object({ type: z.literal('revision-add'), id: slug, title: shortText(240, 1).optional() }),
  z.object({ type: z.literal('revision-dismiss'), id: slug }),
  z.object({ type: z.literal('revision-note'), id: slug, notes: shortText(4000), question: shortText(300), answer: shortText(4000) })
    .refine(row => Boolean(row.question) === Boolean(row.answer), 'Enter both a flashcard question and an answer.'),
  z.object({ type: z.literal('revision-rate'), id: slug, mode: z.enum(revisionModes), rating: z.enum(revisionRatings), requestId: z.uuid() }),
  z.object({ type: z.literal('revision-digest'), enabled: z.boolean(), time: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/) }),
];

export function newRevision() {
  return { items: [], submissionIds: {}, fingerprints: {} };
}

const catalog = new Map(problems.map(problem => [problem.id, problem]));
const recall = {
  'two-sum': ['Hashing', 'What should your hash map contain when you visit a number?', 'Store earlier values and their indices. Look up target minus the current value before inserting it, so you never reuse the same index.'],
  'valid-anagram': ['Hashing', 'How can you compare the letters in two strings without sorting?', 'Reject unequal lengths. Count the letters in the first string, then subtract each letter in the second. A missing letter or a negative count rules out an anagram. Equal lengths and no deficits imply every count ends at zero.'],
  'longest-substring-without-repeating-characters': ['Sliding Window', 'How do you restore a window with no repeated characters?', 'Track the most recent position of each character. On a repeat, move the left boundary to the larger of its current position and one past the previous occurrence. This keeps the left edge from moving backwards on inputs like “abba”.'],
  'group-anagrams': ['Hashing', 'How can different permutations of the same letters share a key?', 'Sort the characters or use a fixed-length vector of character counts. Each equivalent key identifies one anagram group.'],
  'majority-element-ii': ['Boyer–Moore voting', 'Why can at most two distinct values appear more than n/3 times?', 'Three such values would require more than n slots. Voting narrows the set to two candidates, then a second pass verifies their frequencies.'],
  'trapping-rain-water': ['Two pointers', 'When can the lower side determine the water above its current position?', 'If its running maximum is no greater than the opposite running maximum, the lower side already determines the limiting height. Subtract the current height and advance that side.'],
  '3sum': ['Two pointers', 'Why does sorting let you move one pointer after checking a sum?', 'With one value fixed, moving left forward can only increase the sum, and moving right backward can only decrease it. Skip repeated values to avoid duplicate triplets.'],
};

export function revisionProblem(id, title) {
  const problem = neetcodeProblemById.get(id) ?? catalog.get(id);
  return {
    title: problem?.title ?? title ?? id.split('-').map(word => word.charAt(0).toUpperCase() + word.slice(1)).join(' '),
    topic: recall[id]?.[0] ?? problem?.topic ?? '',
    url: problem?.url || `https://leetcode.com/problems/${id}/`,
    provider: problem?.neetcodeOnly ? 'NeetCode' : 'LeetCode',
  };
}

export function revisionProblemId(input) {
  const value = input.trim().toLowerCase();
  const match = value.match(/^https:\/\/(?:www\.)?leetcode\.com\/problems\/([a-z0-9-]+)(?:\/(?:description|submissions|solutions|editorial))?\/?(?:[?#].*)?$/);
  return slug.safeParse(match?.[1] ?? value).data ?? '';
}

export function makeRevisionItem(id, title, status, day) {
  const problem = revisionProblem(id, title);
  return { id, title: problem.title, topic: problem.topic, status, ...(status === 'queued' && { due: day }), history: [] };
}

const fingerprint = row => `${row.slug}:${Math.floor(Date.parse(row.at) / 1000)}:${Number(row.accepted)}`;

export function practiceRevisionSnapshot(recent, accepted) {
  const matches = new Map(accepted.map(row => [fingerprint({ ...row, accepted: true }), row.id]));
  const snapshot = recent.flatMap(value => {
    const parsed = providerSubmission.safeParse(value);
    if (!parsed.success) return [];
    const row = parsed.data;
    return [{ ...row, id: row.id ?? matches.get(fingerprint(row)) }];
  });
  if (snapshot.length) return snapshot;
  return accepted.map(row => ({ ...row, accepted: true }));
}

export function ingestRevisionActivity(revision, submissions, { snapshot } = {}) {
  const items = new Map(revision.items.map(item => [item.id, item]));
  let added = 0;
  let suggested = 0;
  let possibleGap = false;
  if (snapshot && submissions.length) {
    const keys = submissions.map(fingerprint);
    const previous = revision.snapshot;
    possibleGap = previous?.handle === snapshot && !keys.some(key => previous.keys.includes(key));
    revision.snapshot = { handle: snapshot, keys };
  }
  for (const row of submissions) {
    const at = new Date(row.at).toISOString();
    const key = fingerprint(row);
    const idKey = row.id && `id:${row.id}`;
    if (idKey && Object.hasOwn(revision.submissionIds, idKey)) continue;
    const previous = revision.fingerprints[key];
    if (idKey) revision.submissionIds[idKey] = key;
    if (previous !== undefined && (!idKey || previous === false)) {
      if (idKey) revision.fingerprints[key] = true;
      continue;
    }
    revision.fingerprints[key] = Boolean(idKey);
    const existing = items.get(row.slug);
    const item = existing ?? makeRevisionItem(row.slug, row.title, 'suggested');
    if (!existing) {
      revision.items.push(item);
      items.set(row.slug, item);
      suggested++;
    }
    const activity = item.activity ?? { firstAt: at, latestAt: at, attempts: 0, accepted: false };
    activity.attempts++;
    if (at < activity.firstAt) activity.firstAt = at;
    if (at > activity.latestAt) activity.latestAt = at;
    activity.accepted ||= row.accepted;
    item.activity = activity;
    added++;
  }
  return { added, suggested, possibleGap };
}

export function revisionImportSummary({ added, suggested }) {
  return `${added} new ${added === 1 ? 'attempt' : 'attempts'} imported · ${suggested} new ${suggested === 1 ? 'suggestion' : 'suggestions'}`;
}

export function revisionOverview(state, today) {
  const items = state.revision?.items ?? [];
  const priority = (a, b) => Number(a.activity?.accepted ?? true) - Number(b.activity?.accepted ?? true) ||
    (b.activity?.attempts ?? 0) - (a.activity?.attempts ?? 0) ||
    (b.activity?.latestAt ?? '').localeCompare(a.activity?.latestAt ?? '') || a.title.localeCompare(b.title);
  const suggested = items.filter(item => item.status === 'suggested').sort(priority);
  const queue = items.filter(item => item.status === 'queued').sort((a, b) => a.due.localeCompare(b.due) || priority(a, b));
  const due = queue.filter(item => item.due <= today);
  const history = items.flatMap(item => item.history.map(review => ({ ...review, title: item.title, topic: item.topic, problemId: item.id })))
    .sort((a, b) => b.at.localeCompare(a.at));
  return { suggested, queue, due, history };
}

export function revisionCounts(state, today) {
  let revisionDue = 0;
  let revisionSuggested = 0;
  for (const item of state.revision?.items ?? []) {
    if (item.status === 'suggested') revisionSuggested++;
    else if (item.status === 'queued' && item.due <= today) revisionDue++;
  }
  return { revisionDue, revisionSuggested };
}

export function flashcardOverview(cards, today) {
  const unique = distinctFlashcards(cards);
  const due = unique.filter(card => card.due <= today).sort((a, b) => a.due.localeCompare(b.due));
  return { cards: unique, due };
}

// Keep the first round short. Reserve space for both kinds of recall when possible.
export function dailyRound(problems, cards) {
  const difficult = item => ['Again', 'Hard'].includes(item.history[0]?.rating);
  const prioritized = items => [...items].sort((a, b) =>
    a.due.localeCompare(b.due) || Number(difficult(b)) - Number(difficult(a)));
  const problem = prioritized(problems)[0];
  const entries = problem ? [{ type: 'problem', id: problem.id }] : [];
  const selected = prioritized(cards).slice(0, problem ? 2 : 5);
  entries.push(...selected.map(card => ({ type: 'card', id: card.id })));
  return { entries, minutes: (problem ? 3 : 0) + selected.length };
}

export function revisionRetention(history) {
  const topics = new Map();
  for (const review of history) {
    if (!review.topic) continue;
    const topic = topics.get(review.topic) ?? { name: review.topic, total: 0, confident: 0 };
    topic.total++;
    if (review.rating === 'Good' || review.rating === 'Easy') topic.confident++;
    topics.set(review.topic, topic);
  }
  return [...topics.values()].map(topic => ({ ...topic, percent: Math.round(topic.confident / topic.total * 100) }))
    .sort((a, b) => a.percent - b.percent || b.total - a.total || a.name.localeCompare(b.name));
}

export function revisionInterval(rating, previous = []) {
  if (rating === 'Again') return 1;
  if (rating === 'Hard') return 3;
  if (rating === 'Good') return previous[0]?.rating === 'Good' || previous[0]?.rating === 'Easy' ? 14 : 7;
  return previous[0]?.rating === 'Easy' ? 30 : 14;
}

export function revisionPrompt(item, mode) {
  const concept = recall[item.id];
  const note = item.notes || 'Compare your recall with a saved solution or add a note for the next review.';
  switch (mode) {
    case 'Deep Revision': return { question: 'Dry-run an example. What invariant, time and space complexity, and edge cases matter?', answer: [concept?.[2], note].filter(Boolean).join('\n\n') };
    case 'Flashcards': return { question: item.question || concept?.[1] || 'What insight makes the approach work?', answer: item.answer || concept?.[2] || note };
    case 'Re-solve': return { question: 'Solve the problem from scratch, then come back to rate your recall.' };
    default: return {
      question: item.question || concept?.[1] || 'Recall the algorithm and why it works before looking at your notes.',
      answer: [item.answer || concept?.[2], item.notes].filter(Boolean).join('\n\n') || note,
    };
  }
}

export const defaultRevisionDigest = { enabled: true, time: '21:00' };
