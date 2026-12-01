import { AppError, leetcodeProgressSchema } from '../shared/model.js';
import { leetcodeSubmissions, leetcodeTotals } from '../shared/practice.js';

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
