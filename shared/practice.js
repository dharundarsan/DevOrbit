import { AppError, leetcodeProgressSchema, neetcodeProgressSchema, problemSlug, validate } from './model.js';

const leetcodeStatuses = new Map([
  ['SOLVED', 'Solved'], ['AC', 'Solved'], ['ACCEPTED', 'Solved'],
  ['ATTEMPTED', 'Practicing'], ['NOTAC', 'Practicing'], ['NOT_AC', 'Practicing'],
]);
const leetcodeDifficulties = new Map([['EASY', 'Easy'], ['MEDIUM', 'Medium'], ['HARD', 'Hard']]);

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
  const personalAccepted = new Map();
  const submissionDetails = new Map();
  let signedIn = false;
  let totals;
  const collectQuestion = (row, slug = row?.titleSlug) => {
    if (!row || typeof slug !== 'string' || !problemSlug.test(slug) || Object.hasOwn(Object.prototype, slug)) return;
    const status = leetcodeStatuses.get(String(row.questionStatus ?? row.status).toUpperCase());
    if (!status) return;
    const previous = questions.get(slug);
    const difficulty = leetcodeDifficulties.get(String(row.difficulty).toUpperCase());
    questions.set(slug, {
      ...previous, slug, status: previous?.status === 'Solved' ? 'Solved' : status,
      ...(typeof row.title === 'string' && row.title.trim() ? { title: row.title } : {}),
      ...(difficulty ? { difficulty } : {}),
      ...(Array.isArray(row.topicTags) ? { topics: row.topicTags.map(tag => tag?.name).filter(name => typeof name === 'string' && name.trim()) } : {}),
    });
  };

  for (const { url, body, request } of harResponses(har, 'https://leetcode.com/graphql')) {
    const packets = Array.isArray(body) ? body : [body];
    const requests = request ?? { variables: parseJSON(url.searchParams.get('variables')) };
    for (const [index, packet] of packets.entries()) {
      if (!packet?.data || packet.errors?.length) continue;
      const { userStatus, problemsetQuestionListV2, recentAcSubmissionList, userProfileUserQuestionProgressV2,
        userProgressQuestionList, question, questionSubmissionList, submissionDetails: detail } = packet.data;
      if (userStatus?.isSignedIn) {
        if (!matches(userStatus.username)) throw new AppError(409, 'This capture includes activity from a different LeetCode account.');
        signedIn = true;
      }
      const variables = (Array.isArray(requests) ? requests[index] : requests)?.variables;
      for (const result of [problemsetQuestionListV2, userProgressQuestionList]) {
        if (Array.isArray(result?.questions)) for (const row of result.questions) collectQuestion(row);
      }
      if (question && typeof variables?.titleSlug === 'string' && (!question.titleSlug || question.titleSlug === variables.titleSlug)) {
        collectQuestion(question, variables.titleSlug);
      }
      if (matches(variables?.username) && Array.isArray(recentAcSubmissionList)) {
        for (const item of leetcodeSubmissions(recentAcSubmissionList)) submissions.set(item.id, item);
      }
      const personal = questionSubmissionList?.submissions;
      if (typeof variables?.questionSlug === 'string' && problemSlug.test(variables.questionSlug) &&
        !Object.hasOwn(Object.prototype, variables.questionSlug) && Array.isArray(personal) && (!variables.username || matches(variables.username))) {
        for (const item of personal) {
          if (item?.statusDisplay === 'Accepted' && /^\d{1,24}$/.test(String(item.id))) {
            personalAccepted.set(String(item.id), { slug: variables.questionSlug, timestamp: item.timestamp });
          }
        }
      }
      const detailId = String(variables?.submissionId ?? detail?.id ?? '');
      if (typeof detail?.code === 'string' && detail.code.trim() && /^\d{1,24}$/.test(detailId)) submissionDetails.set(detailId, detail);
      if (matches(variables?.userSlug)) totals = leetcodeTotals(userProfileUserQuestionProgressV2) ?? totals;
    }
  }
  if (!signedIn) throw new AppError(400, 'In the LeetCode capture, reload the site while signed in to the linked account.');
  for (const [id, owned] of personalAccepted) {
    if (submissions.has(id)) continue;
    const [submission] = leetcodeSubmissions([{ id, titleSlug: owned.slug, title: questions.get(owned.slug)?.title || owned.slug, timestamp: owned.timestamp }]);
    if (submission.at) submissions.set(id, submission);
  }
  for (const [id, detail] of submissionDetails) {
    const recent = submissions.get(id);
    const owned = recent ?? personalAccepted.get(id);
    const username = detail.user?.username;
    const status = detail.statusCode ?? detail.statusDisplay;
    const accepted = ['10', 'Accepted'].includes(String(status));
    if (username && !matches(username)) continue;
    if ((status != null && !accepted) || (!owned && (!matches(username) || !accepted))) continue;
    if (detail.id != null && String(detail.id) !== id) continue;
    const slug = owned?.slug ?? detail.question?.titleSlug;
    if (!slug || (detail.question?.titleSlug && detail.question.titleSlug !== slug)) continue;
    const language = detail.lang?.verboseName || detail.lang?.name;
    if (typeof language !== 'string' || !language.trim()) continue;
    const submission = recent ?? leetcodeSubmissions([{
      id, title: detail.question?.title || slug, titleSlug: slug, timestamp: detail.timestamp ?? owned?.timestamp,
    }])[0];
    if (submission.at) submissions.set(id, { ...submission, solution: { language, code: detail.code } });
  }
  if (!questions.size && !submissions.size) throw new AppError(400, 'This capture has no matched practice records. Open your profile or the problem’s Submissions tab while recording.');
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
        const neetcode = url.origin === 'https://neetcode.io' && url.pathname.match(/^\/problems\/([a-zA-Z0-9-]+)(?:\/question)?\/?$/);
        if (!leetcode && !neetcode) continue;
        const slug = leetcode ? leetcode[1] : 'neetcode-' + neetcode[1].toLowerCase();
        const question = questions.get(slug) ?? { slug, topic, native: Boolean(neetcode), solved: false, saved: false };
        if (operation === 'getCompletedProblems') question.solved = true;
        else question.saved = true;
        questions.set(slug, question);
      }
    }
  }
  return validate(neetcodeProgressSchema, [...questions.values()]);
}
