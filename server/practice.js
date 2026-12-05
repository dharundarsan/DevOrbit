import { z } from 'zod';
import { AppError, leetcodeProgressSchema } from '../shared/model.js';
import { leetcodeSubmissions, leetcodeTotals } from '../shared/practice.js';
import { database, readWorkspace } from './store.js';

export const leetcodeHistoryPageSchema = z.coerce.number().int().nonnegative().max(1_000_000).default(0);
const historyPageSize = 50;

async function linkedLeetCodeHandle(owner) {
  const { connectors } = await readWorkspace(owner);
  return connectors.leetcode?.handle?.toLowerCase();
}

export async function readLeetCodeHistory(owner, slug, page) {
  const handle = await linkedLeetCodeHandle(owner);
  if (!handle) return { items: [], hasMore: false };
  const rows = await (await database()).collection('leetcode_history').find({ owner, handle, slug }, {
    projection: { _id: 0, owner: 0, handle: 0, solution: 0 },
  }).sort({ at: -1, id: -1 }).skip(page * historyPageSize).limit(historyPageSize + 1).toArray();
  return { items: rows.slice(0, historyPageSize), hasMore: rows.length > historyPageSize };
}

export async function readLeetCodeHistorySolution(owner, slug) {
  const handle = await linkedLeetCodeHandle(owner);
  if (!handle) return { solution: null };
  const row = await (await database()).collection('leetcode_history').findOne({ owner, handle, slug, status: 'Accepted', solution: { $exists: true } }, {
    sort: { at: -1, id: -1 }, projection: { id: 1, at: 1, solution: 1, _id: 0 },
  });
  return { solution: row ? { ...row.solution, submissionId: row.id, at: row.at.toISOString() } : null };
}

const calendarYear = 2024;
const query = `query PublicLeetCodeProfile($username: String!, $year: Int!, $limit: Int!) {
  matchedUser(username: $username) {
    username githubUrl linkedinUrl twitterUrl
    profile { realName userAvatar ranking reputation aboutMe company school websites skillTags }
    badges { id displayName icon creationDate }
    activeBadge { id displayName icon creationDate }
    submitStatsGlobal {
      acSubmissionNum { difficulty count submissions }
      totalSubmissionNum { difficulty count submissions }
    }
    userCalendar(year: $year) {
      activeYears streak totalActiveDays submissionCalendar
      dccBadges { timestamp badge { name icon } }
    }
    languageProblemCount { languageName problemsSolved }
    tagProblemCounts {
      fundamental { tagName tagSlug problemsSolved }
      intermediate { tagName tagSlug problemsSolved }
      advanced { tagName tagSlug problemsSolved }
    }
  }
  recentSubmissionList(username: $username, limit: $limit) { title titleSlug timestamp statusDisplay lang }
  recentAcSubmissionList(username: $username, limit: $limit) { id title titleSlug timestamp statusDisplay lang }
  userProfileUserQuestionProgressV2(userSlug: $username) {
    numAcceptedQuestions { difficulty count }
    numFailedQuestions { difficulty count }
    numUntouchedQuestions { difficulty count }
  }
  canSeeOtherSubmissionHistory(userSlug: $username)
  userContestRanking(username: $username) {
    attendedContestsCount rating globalRanking totalParticipants topPercentage badge { name }
  }
  userContestRankingHistory(username: $username) {
    attended rating ranking problemsSolved totalProblems finishTimeInSeconds contest { title startTime }
  }
}`;

export async function readLeetCodeProgress(handle) {
  let payload;
  try {
    const response = await fetch('https://leetcode.com/graphql', {
      method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json', Referer: 'https://leetcode.com' },
      body: JSON.stringify({ operationName: 'PublicLeetCodeProfile', query, variables: { username: handle, year: calendarYear, limit: 20 } }),
      credentials: 'omit', redirect: 'error', signal: AbortSignal.timeout(8500),
    });
    if (response.ok) payload = await response.json();
  } catch { /* The provider may be unavailable or time out. */ }

  const data = payload?.data;
  if (data?.matchedUser === null) throw new AppError(404, 'LeetCode could not find the linked profile. Check the username in Practice connectors.');
  const unavailable = () => new AppError(502, 'LeetCode public progress is currently unavailable. Try again later or mark problems solved in DevOrbit.');
  if (typeof data?.matchedUser?.username !== 'string' || data.matchedUser.username.toLowerCase() !== handle.toLowerCase()) throw unavailable();
  const { matchedUser, userProfileUserQuestionProgressV2, userContestRanking, userContestRankingHistory,
    canSeeOtherSubmissionHistory: historyVisible } = data;
  const submissionFields = ['recentSubmissionList', 'recentAcSubmissionList'];
  if (payload.errors?.some(error => historyVisible !== false || !submissionFields.includes(error.path?.[0]))) throw unavailable();
  if (historyVisible !== false && !submissionFields.every(field => Array.isArray(data[field]))) throw unavailable();
  const recentSubmissionList = historyVisible === false ? [] : data.recentSubmissionList;
  const recentAcSubmissionList = historyVisible === false ? [] : data.recentAcSubmissionList;
  const questions = recentSubmissionList.flatMap(row => {
    const verdict = typeof row?.statusDisplay === 'string' ? row.statusDisplay.trim().toLowerCase() : '';
    if (!verdict || /^(pending|judging|queued|running)$/.test(verdict)) return [];
    return [{ slug: row.titleSlug, title: row.title, status: verdict === 'accepted' ? 'Solved' : 'Practicing' }];
  });
  const progress = leetcodeProgressSchema.safeParse({
    handle, historyVisible, questions, totals: leetcodeTotals(userProfileUserQuestionProgressV2),
    submissions: leetcodeSubmissions(recentAcSubmissionList),
  });
  if (!progress.success) throw unavailable();
  return { ...progress.data, publicData: { calendarYear, matchedUser, recentSubmissionList, recentAcSubmissionList,
    userProfileUserQuestionProgressV2, userContestRanking, userContestRankingHistory } };
}
