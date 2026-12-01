import { AppError, leetcodeProgressSchema, neetcodeProgressSchema, validate } from './model.js';

export function leetcodeTotals(progress) {
  const accepted = progress?.numAcceptedQuestions;
  const failed = progress?.numFailedQuestions;
  const counts = rows => Array.isArray(rows) && rows.every(row => Number.isSafeInteger(row?.count) && row.count >= 0);
  if (!counts(accepted) || !counts(failed)) return undefined;
  const sum = rows => rows.find(row => row.difficulty === 'ALL')?.count ?? rows.reduce((total, row) => total + row.count, 0);
  const solved = sum(accepted);
  const solvedByDifficulty = {
    Easy: accepted.find(row => row.difficulty === 'EASY')?.count,
    Medium: accepted.find(row => row.difficulty === 'MEDIUM')?.count,
    Hard: accepted.find(row => row.difficulty === 'HARD')?.count,
  };
  const breakdown = Object.values(solvedByDifficulty);
  const complete = breakdown.every(Number.isSafeInteger) && breakdown.reduce((total, count) => total + count, 0) === solved;
  return { solved, attempted: sum(failed), ...(complete ? { solvedByDifficulty } : {}) };
}

export function leetcodeSubmissions(rows) {
  return rows.map(row => {
    const time = new Date(Number(row?.timestamp) * 1000);
    return {
      id: String(row?.id), slug: row?.titleSlug, title: row?.title,
      at: Number.isFinite(time.getTime()) && time.getTime() > 0 ? time.toISOString() : null,
    };
  });
}

function parseJSON(text) {
  try { return JSON.parse(text); }
  catch { return undefined; }
}

function responseJSON(content) {
  if (content?.encoding !== 'base64') return parseJSON(content?.text);
  try {
    return parseJSON(new TextDecoder().decode(Uint8Array.from(atob(content.text), char => char.charCodeAt(0))));
  } catch { return undefined; }
}

function* harResponses(har, endpoint) {
  const entries = har?.log?.entries;
  if (!Array.isArray(entries)) throw new AppError(400, 'Choose a HAR file exported with response content.');
  for (const entry of entries) {
    const { request, response } = entry ?? {};
    if (typeof request?.url !== 'string') continue;
    const url = URL.parse(request.url);
    if (!url || url.origin + url.pathname.replace(/\/$/, '') !== endpoint || response?.status !== 200) continue;
    const body = responseJSON(response.content);
    if (body) yield { url, body, request: parseJSON(request.postData?.text) };
  }
}

export function leetcodeCapture(har, handle) {
  const matches = name => typeof name === 'string' && name.toLowerCase() === handle.toLowerCase();
  const questions = new Map();
  const submissions = new Map();
  let signedIn = false;
  let totals;

  for (const { url, body, request } of harResponses(har, 'https://leetcode.com/graphql')) {
    const packets = Array.isArray(body) ? body : [body];
    const requests = request ?? { variables: parseJSON(url.searchParams.get('variables')) };
    for (const [index, packet] of packets.entries()) {
      if (!packet?.data || packet.errors?.length) continue;
      const { userStatus, problemsetQuestionListV2, recentAcSubmissionList, userProfileUserQuestionProgressV2 } = packet.data;
      if (userStatus?.isSignedIn) {
        if (!matches(userStatus.username)) throw new AppError(409, 'This capture includes activity from a different LeetCode account.');
        signedIn = true;
      }
      const rows = problemsetQuestionListV2?.questions;
      for (const row of Array.isArray(rows) ? rows : []) {
        if (row?.status !== 'SOLVED' && row?.status !== 'ATTEMPTED') continue;
        if (questions.get(row.titleSlug)?.status === 'Solved' && row.status === 'ATTEMPTED') continue;
        questions.set(row.titleSlug, {
          slug: row.titleSlug, title: row.title, status: row.status === 'SOLVED' ? 'Solved' : 'Practicing',
          difficulty: { EASY: 'Easy', MEDIUM: 'Medium', HARD: 'Hard' }[row.difficulty] ?? row.difficulty,
          topics: Array.isArray(row.topicTags) ? row.topicTags.map(tag => tag?.name) : [],
        });
      }
      const variables = (Array.isArray(requests) ? requests[index] : requests)?.variables;
      if (matches(variables?.username) && Array.isArray(recentAcSubmissionList)) {
        for (const item of leetcodeSubmissions(recentAcSubmissionList)) submissions.set(item.id, item);
      }
      if (matches(variables?.userSlug)) totals = leetcodeTotals(userProfileUserQuestionProgressV2) ?? totals;
    }
  }
  if (!signedIn) throw new AppError(400, 'In the LeetCode capture, reload the site while signed in to the linked account.');
  if (!questions.size && !submissions.size) throw new AppError(400, 'This capture has no solved or attempted problems. Open your profile or the filtered Problems list while recording.');
  return validate(leetcodeProgressSchema, { handle, questions: [...questions.values()], submissions: [...submissions.values()], totals });
}

export function neetcodeCapture(har) {
  const snapshots = {};
  for (const { body, request } of harResponses(har, 'https://neetcode.io/api/callableFunctionHttp')) {
    const operation = request?.data?.functionId;
    if (operation !== 'getCompletedProblems' && operation !== 'getStarredProblems') continue;
    const groups = body.data;
    if (groups && typeof groups === 'object' && !Array.isArray(groups) && Object.values(groups).every(Array.isArray)) {
      snapshots[operation] = groups;
    }
  }
  if (!Object.keys(snapshots).length) throw new AppError(400, 'This capture has no NeetCode progress. Sign in on NeetCode and open Practice while recording.');

  const questions = new Map();
  for (const [operation, groups] of Object.entries(snapshots)) {
    for (const [topic, links] of Object.entries(groups)) {
      for (const link of links) {
        if (typeof link !== 'string') continue;
        const url = URL.parse(link);
        if (!url || url.username || url.password) continue;
        const leetcode = url.origin === 'https://leetcode.com' && url.pathname.match(/^\/problems\/([a-z0-9-]+)\/?$/);
        const neetcode = url.origin === 'https://neetcode.io' && url.pathname.match(/^\/problems\/([a-z0-9-]+)(?:\/question)?\/?$/);
        if (!leetcode && !neetcode) continue;
        const slug = leetcode ? leetcode[1] : 'neetcode-' + neetcode[1];
        const question = questions.get(slug) ?? { slug, topic, native: Boolean(neetcode), solved: false, saved: false };
        if (operation === 'getCompletedProblems') question.solved = true;
        else question.saved = true;
        questions.set(slug, question);
      }
    }
  }
  return validate(neetcodeProgressSchema, [...questions.values()]);
}
