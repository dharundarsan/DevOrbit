import { createHash } from 'node:crypto';
import { z } from 'zod';
import { AppError, leetcodeProgressSchema } from '../shared/model.js';
import { leetcodeSubmissions, leetcodeTotals } from '../shared/practice.js';
import { database, mutateWorkspace, readWorkspace } from './store.js';

export const leetcodeHistoryPageSchema = z.coerce.number().int().nonnegative().max(1_000_000).default(0);
const historyPageSize = 50;
const historyKey = (owner, handle, id) => createHash('sha256').update(JSON.stringify([owner, handle, id])).digest('hex');

async function linkedLeetCodeHandle(owner) {
  const { connectors } = await readWorkspace(owner);
  return connectors.leetcode?.handle?.toLowerCase();
}

export async function saveLeetCodeHistory(owner, batch) {
  if (batch.owner !== owner) throw new AppError(409, 'Your DevOrbit account changed. Restart the LeetCode sync.');
  const handle = batch.handle.toLowerCase();
  const questions = new Map();
  for (const { slug, title, status } of batch.submissions) {
    if (status === 'Pending' || questions.get(slug)?.status === 'Solved') continue;
    questions.set(slug, { slug, title, status: status === 'Accepted' ? 'Solved' : 'Practicing' });
  }
  await mutateWorkspace(owner, { type: 'leetcode-sync', capture: { handle, questions: [...questions.values()] } }, {
    account: true, historyBatch: true,
  });
  const history = (await database()).collection('leetcode_history');
  const rows = [...new Map(batch.submissions.map(row => [row.id, row])).values()];
  const operations = rows.map(row => ({
    updateOne: {
      filter: { _id: historyKey(owner, handle, row.id) },
      update: { $set: { ...row, at: new Date(row.at), owner, handle } }, upsert: true,
    },
  }));
  await history.bulkWrite(operations, { ordered: false });
  const accepted = rows.filter(row => row.status === 'Accepted').map(row => historyKey(owner, handle, row.id));
  const withCode = accepted.length ? await history.distinct('id', { _id: { $in: accepted }, solution: { $exists: true } }) : [];
  return { received: operations.length, withCode };
}

export async function readLeetCodeHistory(owner, slug, page) {
  const handle = await linkedLeetCodeHandle(owner);
  if (!handle) return { items: [], hasMore: false };
  const rows = await (await database()).collection('leetcode_history').find({ owner, handle, slug }, {
    projection: { _id: 0, owner: 0, handle: 0, solution: 0 },
  }).sort({ at: -1, id: -1 }).skip(page * historyPageSize).limit(historyPageSize + 1).toArray();
  return { items: rows.slice(0, historyPageSize), hasMore: rows.length > historyPageSize };
}

export async function saveLeetCodeHistorySolutions(owner, batch) {
  if (batch.owner !== owner) throw new AppError(409, 'Your DevOrbit account changed. Restart the LeetCode sync.');
  const handle = await linkedLeetCodeHandle(owner);
  if (handle !== batch.handle.toLowerCase()) throw new AppError(409, 'Your linked LeetCode profile changed. Restart the sync.');
  const operations = batch.solutions.map(({ id, slug, ...solution }) => ({
    updateOne: { filter: { _id: historyKey(owner, handle, id), slug, status: 'Accepted' }, update: { $set: { solution } } },
  }));
  const result = await (await database()).collection('leetcode_history').bulkWrite(operations, { ordered: false });
  if (result.matchedCount !== operations.length) throw new AppError(409, 'Sync the accepted submission history before adding its code.');
  return { received: result.matchedCount };
}

export async function readLeetCodeHistorySolution(owner, slug) {
  const handle = await linkedLeetCodeHandle(owner);
  if (!handle) return { solution: null };
  const row = await (await database()).collection('leetcode_history').findOne({ owner, handle, slug, status: 'Accepted', solution: { $exists: true } }, {
    sort: { at: -1, id: -1 }, projection: { id: 1, at: 1, solution: 1, _id: 0 },
  });
  return { solution: row ? { ...row.solution, submissionId: row.id, at: row.at.toISOString() } : null };
}

const query = `query practiceProgress($username: String!, $limit: Int!) {
  matchedUser(username: $username) { username }
  userProfileUserQuestionProgressV2(userSlug: $username) {
    numAcceptedQuestions { count difficulty }
    numFailedQuestions { count difficulty }
  }
  canSeeOtherSubmissionHistory(userSlug: $username)
  recentAcSubmissionList(username: $username, limit: $limit) { id title titleSlug timestamp }
}`;

export async function readLeetCodeProgress(handle) {
  let payload;
  try {
    const response = await fetch('https://leetcode.com/graphql/', {
      method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ operationName: 'practiceProgress', query, variables: { username: handle, limit: 20 } }),
      redirect: 'error', signal: AbortSignal.timeout(8500),
    });
    if (response.ok) payload = await response.json();
  } catch { /* The provider may be unavailable or time out. */ }

  const data = payload?.data;
  if (data?.matchedUser === null) throw new AppError(404, 'LeetCode could not find the linked profile. Check the username in Practice connectors.');
  const unavailable = () => new AppError(502, 'LeetCode progress is currently unavailable. Try again or import a capture.');
  if (payload?.errors?.length || data?.matchedUser?.username?.toLowerCase() !== handle.toLowerCase()) throw unavailable();
  const historyVisible = data.canSeeOtherSubmissionHistory;
  if (historyVisible !== false && !Array.isArray(data.recentAcSubmissionList)) throw unavailable();
  const progress = leetcodeProgressSchema.safeParse({
    handle, historyVisible, totals: leetcodeTotals(data.userProfileUserQuestionProgressV2),
    submissions: historyVisible === false ? [] : leetcodeSubmissions(data.recentAcSubmissionList),
  });
  if (!progress.success) throw unavailable();
  return progress.data;
}
