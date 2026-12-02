import { Suspense, lazy, useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ArrowRight, ArrowUpRight, Bookmark, BookOpen, ChevronDown, ChevronRight, CodeXml, Copy, ExternalLink, FileUp, GitBranch, Layers3, Link2, NotebookPen, Pin, Plus, RefreshCw, RotateCcw, Search, SlidersHorizontal, Sparkles, Star, Terminal, Trash2 } from 'lucide-react';
import { connectors, library, problems, roadmap, tracks } from '../shared/catalog.js';
import { neetcodeCollection, neetcodeCollections, neetcodeProblemById } from '../shared/neetcode.js';
import { leetcodeCapture, neetcodeCapture } from '../shared/practice.js';
import { localDay, practiceStatus, problemSlug, ratings, safeURL, solutionCodeLimit, statuses } from '../shared/model.js';
import { Badge, Button, Empty, ErrorBox, External, Field, Metric, Page, Panel, Progress, Remote, SectionTitle, SignInPrompt, Tabs, api, cls, dateText, downloadJSON, readJSON, useApp, useRemote, useSubmit } from './ui.jsx';

const confirm = message => window.confirm(message);
const id = () => globalThis.crypto.randomUUID();
const formValues = event => Object.fromEntries(new FormData(event.currentTarget));
const practiceProblem = id => ({ id, title: id.split('-').filter(Boolean).map(part => part[0].toUpperCase() + part.slice(1)).join(' '), topic: 'Personal practice', difficulty: '' });

const statusTone = status => status === 'Solved' ? 'green' : status === 'Practicing' ? 'amber' : '';
const practiceDifficulties = ['Easy', 'Medium', 'Hard'];
const practicePageSize = 50;
const notSynced = 'Not synced';
const CodeEditor = lazy(() => import('./code-editor.jsx'));

function trackerStatus(state, item) {
  const problem = neetcodeProblemById.get(item.id) ?? item;
  const status = practiceStatus(state.practice, problem);
  const record = state.practice[item.id];
  return status === statuses[0] && state.connectors.leetcode?.handle && !problem.neetcodeOnly &&
    !record?.neetcode?.native && !record?.attempts?.length ? notSynced : status;
}

function NeetCodeCollectionPicker({ value, onChange }) {
  return <Field label="NeetCode collection"><select value={value} onChange={event => onChange(event.target.value)}>
    {neetcodeCollections.map(collection => <option key={collection.id} value={collection.id}>{collection.name}</option>)}
  </select></Field>;
}

async function readPracticeHar(file) {
  if (file.size > 64_000_000) throw new Error('Choose a HAR file under 64 MB.');
  const text = await file.text();
  try { return JSON.parse(text.replace(/^\uFEFF/, '')); }
  catch { throw new Error('Choose a valid HAR file.'); }
}

function useLeetCodeHistorySync() {
  const { notify, refreshSession } = useApp();
  const [historySync, setHistorySync] = useState(null);
  useEffect(() => {
    const update = event => {
      const result = event.detail;
      if (!result || !['running', 'complete', 'error'].includes(result.status)) return;
      setHistorySync(result);
      if (result.status !== 'running') refreshSession().catch(error => notify(error.message));
    };
    document.addEventListener('devorbit:leetcode-history', update);
    return () => document.removeEventListener('devorbit:leetcode-history', update);
  }, [refreshSession, notify]);
  return historySync;
}

function LeetCodeHistoryStatus({ result }) {
  const { state, user } = useApp();
  return <div id="devorbit-leetcode-history" data-owner={user?.id} data-handle={state.connectors.leetcode?.handle}>
    {result?.status === 'running' && <p role="status">{result.expectedCode != null ?
      `Checking accepted source code. ${result.checkingCode}/${result.expectedCode} problems checked.` :
      `Syncing LeetCode history. ${result.count} submissions processed.`} Keep this tab open.</p>}
    {result?.status === 'complete' && <p role="status">Full LeetCode history synced. {result.count} submissions processed.</p>}
    {result?.status === 'complete' && result.codes != null && <p className="muted">Accepted code available for {result.codes} {result.codes === 1 ? 'problem' : 'problems'}.{result.missing > 0 && ` LeetCode did not return code for ${result.missing} ${result.missing === 1 ? 'problem' : 'problems'}.`}</p>}
    {result?.status === 'error' && <ErrorBox error={result.message} />}
  </div>;
}

function PracticeSync() {
  const { state, user, act, pending, notify } = useApp();
  const profile = state.connectors.leetcode;
  const last = profile?.lastSync;
  const totals = profile?.progressTotals;
  const neetcode = state.neetcodeSync;
  const historySync = useLeetCodeHistorySync();
  const [failures, setFailures] = useState([]);
  const sync = useSubmit(async event => {
    setFailures([]);
    const { leetcodeHar, neetcodeHar } = event.currentTarget.elements;
    const leetcodeFile = leetcodeHar.files[0];
    const neetcodeFile = neetcodeHar.files[0];
    const providers = [];
    if (profile?.handle || leetcodeFile) providers.push(['LeetCode', async () => {
      if (!profile?.handle) throw new Error('Link your LeetCode username in Practice connectors first.');
      const capture = leetcodeFile ? leetcodeCapture(await readPracticeHar(leetcodeFile), profile.handle) : undefined;
      // The extension cancels this event when it handles the full-history request.
      if (!capture && !document.dispatchEvent(new Event('devorbit:leetcode-start', { cancelable: true }))) return null;
      const { sync } = await act({ type: 'leetcode-sync', capture });
      leetcodeHar.value = '';
      if (!capture) return `${sync.addedSubmissions} new LeetCode submissions saved. Set up the sync extension to import full history and accepted code.`;
      return `${sync.problems} LeetCode problem records imported. ${sync.updatedSolutions ?? 0} accepted solutions updated.`;
    }]);
    if (neetcodeFile) providers.push(['NeetCode', async () => {
      const capture = neetcodeCapture(await readPracticeHar(neetcodeFile));
      const { sync } = await act({ type: 'neetcode-sync', capture });
      neetcodeHar.value = '';
      return `${sync.solved} completed and ${sync.saved} starred NeetCode problems saved.`;
    }]);
    if (!providers.length) throw new Error('Link your LeetCode profile or add a NeetCode capture to sync.');
    const results = await Promise.allSettled(providers.map(([, run]) => run()));
    const messages = results.flatMap(result => result.status === 'fulfilled' && result.value ? [result.value] : []);
    setFailures(results.flatMap((result, index) => result.status === 'rejected' ? [`${providers[index][0]} — ${result.reason.message}`] : []));
    if (messages.length) notify(messages.join(' '));
  });
  const busy = pending || sync.pending || historySync?.status === 'running';
  return <form className="provider-strip stack" onSubmit={sync.submit}>
    <div className="row">
      {!user ? <Button kind="primary" to="/login">Sign in to DevOrbit to sync</Button> : <>
        <Button kind="primary" disabled={busy}><RefreshCw size={15} /> {sync.pending || historySync?.status === 'running' ? 'Syncing practice…' : 'Sync practice'}</Button>
        {!profile?.handle && <Button to="/app/settings">Link LeetCode profile</Button>}
      </>}
    </div>
    <ErrorBox error={sync.error} />
    {failures.map(failure => <ErrorBox key={failure} error={failure} />)}
    {last && <p role="status" className="muted">LeetCode {last.source === 'capture' ? 'capture' : 'public sync'} · {dateText(last.at)} · {last.problems} problem records received.
      {last.historyVisible === false && ' Public submission history is private.'}
      {last.source === 'capture' && last.updatedSolutions > 0 && ` Accepted code updated for ${last.updatedSolutions} ${last.updatedSolutions === 1 ? 'problem' : 'problems'}.`}
      {totals && ` ${totals.attempted} attempted on LeetCode.`}</p>}
    {neetcode && <p role="status" className="muted">NeetCode capture · {dateText(neetcode.at)} · {neetcode.solved} completed and {neetcode.saved} starred.</p>}
    <LeetCodeHistoryStatus result={historySync} />
    {user && <details>
      <summary>Sync full LeetCode history</summary>
      <div className="form-stack import-box">
        <p className="muted">Install the extension once. Unzip the download, open Chrome or Edge’s Extensions page, enable Developer mode, and select Load unpacked.</p>
        <a className="button" href="/leetcode-sync.zip" download>Download LeetCode sync extension</a>
        <p className="muted">Sign in on LeetCode and link that username here. Reload Coding Practice after installing the extension, then select Sync practice to save your full submission history and latest accepted code for each problem.</p>
      </div>
    </details>}
    {user && <details>
      <summary>Add LeetCode or NeetCode captures</summary>
      <div className="form-stack import-box">
        <p className="muted">LeetCode syncs recent public progress from your linked profile. To import more statuses, record the Solved and Attempted pages while signed in.</p>
        <p className="muted">To sync code, start recording and reload LeetCode while signed in. Open each problem’s Submissions tab, then open your latest Accepted submission. Add the HAR here and select Sync practice.</p>
        <p className="muted">For NeetCode, sign in and record the Practice page. Export each capture as a sanitized HAR with response content. Choose the files below, then select Sync practice.</p>
        <div className="form-grid">
          <Field label="LeetCode HAR file"><input name="leetcodeHar" type="file" accept=".har,application/json" disabled={busy} /></Field>
          <Field label="NeetCode HAR file"><input name="neetcodeHar" type="file" accept=".har,application/json" disabled={busy} /></Field>
        </div>
      </div>
    </details>}
  </form>;
}

function LeetCodeProblemImport({ slug, onSync }) {
  const { state, user, act, pending, notify } = useApp();
  const handle = state.connectors.leetcode?.handle;
  const importer = useSubmit(async event => {
    const form = event.currentTarget;
    const file = formValues(event).capture;
    const capture = leetcodeCapture(await readPracticeHar(file), handle);
    const questions = capture.questions.filter(item => item.slug === slug);
    const submissions = capture.submissions.filter(item => item.slug === slug);
    if (!questions.length && !submissions.length) throw new Error('This capture has no LeetCode progress for this problem. Record its problem or Submissions page while signed in.');
    const { sync } = await act({ type: 'leetcode-sync', capture: { handle, questions, submissions } });
    form.reset();
    if (sync.updatedSolutions) onSync();
    notify(sync.updatedSolutions ? 'LeetCode status and accepted code saved.' : 'LeetCode status updated.');
  });
  if (!user) return null;
  if (!handle) return <Button to="/app/settings">Link LeetCode to sync progress</Button>;
  const busy = pending || importer.pending;
  return <details className="import-box">
    <summary>Sync LeetCode status or code</summary>
    <form className="form-stack" onSubmit={importer.submit}>
      <p className="muted">Start a Network recording, then reload the problem while signed in to LeetCode. Open Submissions for accepted history, or select the Accepted submission to include its code. Export a sanitized HAR with response content.</p>
      <div className="row"><External url={`https://leetcode.com/problems/${slug}/submissions/`}>Open LeetCode submissions</External></div>
      <Field label="LeetCode submission capture"><input name="capture" type="file" accept=".har,application/json" disabled={busy} required /></Field>
      <ErrorBox error={importer.error} />
      <Button kind="primary" disabled={busy}>{importer.pending ? 'Importing progress…' : 'Import LeetCode progress'}</Button>
    </form>
  </details>;
}

const blankSolution = { language: 'C#', code: '', complexity: '', explanation: '', mistakes: '' };

function SolutionPanel({ problem, record, nativeProblem, historySync }) {
  const { state, user, act, pending } = useApp();
  const [active, setActive] = useState('');
  const [draft, setDraft] = useState(null);
  const solutionKey = useRef(id());
  const remote = useRemote(user && state.connectors.leetcode?.handle && !nativeProblem ?
    `/practice/leetcode/history/${problem.id}/solution` : null, { revision: historySync?.status !== 'running' ? historySync : null });
  const synced = [remote.data?.solution, record.leetcode?.solution].filter(Boolean).sort((a, b) =>
    Date.parse(b.at) - Date.parse(a.at) || b.submissionId.localeCompare(a.submissionId, 'en', { numeric: true }))[0];
  const versions = record.solutions.map((item, index) => ({ ...item, label: `Version ${record.solutions.length - index}` }));
  if (synced) versions.push({ ...synced, id: `leetcode-${synced.submissionId}`, label: 'Accepted on LeetCode' });
  versions.sort((a, b) => Date.parse(b.at) - Date.parse(a.at));
  const view = versions.find(item => item.id === active) ?? versions[0];
  const editing = draft !== null || (!view && !remote.loading);
  const fields = draft ?? view ?? blankSolution;
  const change = (key, value) => setDraft(previous => ({ ...(previous || blankSolution), [key]: value }));
  const save = useSubmit(async () => {
    if (!editing) return;
    if (!fields.code.trim()) throw new Error('Enter code before saving a solution.');
    if (fields.code.length > solutionCodeLimit) throw new Error(`Use ${solutionCodeLimit.toLocaleString()} characters or fewer.`);
    const next = solutionKey.current;
    await act({ type: 'solution', id: problem.id, item: fields, requestId: next }, { message: 'Solution version saved.' });
    setActive(next);
    setDraft(null);
    solutionKey.current = id();
  });
  const beginEdit = () => setDraft({
    language: view.language, code: view.code, complexity: view.complexity ?? '', explanation: view.explanation ?? '', mistakes: view.mistakes ?? '',
  });

  return <Panel className="solution-panel">
    <SectionTitle action={view && !editing && <Button onClick={beginEdit} disabled={pending}>Edit</Button>}>Solution editor</SectionTitle>
    <form className="form-stack" onSubmit={save.submit}>
      {view && <Field label="View version"><select value={view.id} disabled={editing} onChange={event => setActive(event.target.value)}>
        {versions.map(item => <option key={item.id} value={item.id}>{item.label} · {item.language} · {dateText(item.at)}</option>)}
      </select></Field>}
      {editing && <div className="form-grid">
        <Field label="Language"><input name="language" value={fields.language} onChange={event => change('language', event.target.value)} maxLength={40} required /></Field>
        <Field label="Time and space complexity"><input name="complexity" value={fields.complexity} onChange={event => change('complexity', event.target.value)} placeholder="O(n) time, O(n) space" maxLength={250} /></Field>
      </div>}
      <div className="field"><span>Your code</span><Suspense fallback={<div className="skeleton" role="status" aria-label="Loading code editor"><i /><i /><i /></div>}>
        <CodeEditor key={editing ? 'edit' : view?.id || 'loading'} code={fields.code} language={fields.language} readOnly={!editing}
          autofocus={editing && Boolean(view)} onChange={code => change('code', code)} />
      </Suspense></div>
      {editing ? <>
        <Field label="Explanation"><textarea name="explanation" value={fields.explanation} onChange={event => change('explanation', event.target.value)} maxLength={4000} /></Field>
        <Field label="Mistakes and edge cases"><input name="mistakes" value={fields.mistakes} onChange={event => change('mistakes', event.target.value)} maxLength={3000} /></Field>
        <ErrorBox error={save.error} />
        <div className="row"><Button kind="primary" disabled={save.pending || pending}>Save solution version</Button>
          {view && <Button type="button" disabled={save.pending} onClick={() => { setDraft(null); save.setError(''); }}>Cancel</Button>}</div>
      </> : view && <>
        {view.complexity && <p className="muted">{view.complexity}</p>}{view.explanation && <p className="prewrap">{view.explanation}</p>}{view.mistakes && <p>{view.mistakes}</p>}
        {view.submissionId && <div className="row"><External url={`https://leetcode.com/submissions/detail/${view.submissionId}/`}>View accepted submission</External></div>}
      </>}
    </form>
    <ErrorBox error={remote.error} retry={remote.refresh} />
    {!nativeProblem && <LeetCodeProblemImport slug={problem.id} onSync={() => setActive('')} />}
  </Panel>;
}

function ProblemDetail({ problem, tab, onClose }) {
  const { state, user, act, simple, pending } = useApp();
  const record = state.practice[problem.id] ?? { status: statuses[0], attempts: [], solutions: [] };
  const neetcodeProblem = neetcodeProblemById.get(problem.id);
  const nativeProblem = neetcodeProblem?.neetcodeOnly || record.neetcode?.native;
  const status = practiceStatus(state.practice, neetcodeProblem ?? problem);
  const attemptKey = useRef(id());
  const [historyPage, setHistoryPage] = useState(0);
  const historySync = useLeetCodeHistorySync();
  const history = useRemote(user && state.connectors.leetcode?.handle && !nativeProblem ?
    `/practice/leetcode/history/${problem.id}?page=${historyPage}` : null, {
    revision: historySync?.status !== 'running' ? historySync : null,
  });
  const [attemptStatus, setAttemptStatus] = useState('');
  const attempt = useSubmit(async event => {
    const values = formValues(event);
    await act({ type: 'attempt', item: { ...values, id: problem.id, status: attemptStatus || status, minutes: Number(values.minutes) }, requestId: attemptKey.current }, { message: 'Attempt recorded.' });
    attemptKey.current = id();
  });
  const submissions = Object.entries(record.leetcode?.submissions ?? {}).sort(([, a], [, b]) => b.localeCompare(a));
  return <Page eyebrow="Coding Practice" title={problem.title} description={problem.topic || 'Personal practice'} action={<Button onClick={onClose}>Back to tracker</Button>}>
    <div className="stack"><Panel><div className="between"><div className="row">{problem.difficulty && <Badge>{problem.difficulty}</Badge>}<Badge tone={statusTone(status)}>{trackerStatus(state, problem)}</Badge></div>
      <Button onClick={() => simple({ type: 'problem-save', id: problem.id, saved: !record.saved })} aria-pressed={Boolean(record.saved)}><Bookmark size={15} /> {record.saved ? 'Saved' : 'Save problem'}</Button></div>
      <div className="row problem-links"><External url={problem.url || 'https://leetcode.com/problems/' + problem.id + '/'} kind="primary">Open on {nativeProblem ? 'NeetCode' : 'LeetCode'}</External><External url={neetcodeProblem?.neetcodeURL || connectors.neetcode.home}>{neetcodeProblem?.neetcodeURL ? 'Open on NeetCode' : 'NeetCode roadmap'}</External></div></Panel>
      <LeetCodeHistoryStatus result={historySync} />
      <div className="grid two">
        <Panel><SectionTitle>Log an attempt</SectionTitle><form className="form-stack" onSubmit={attempt.submit}>
          <div className="form-grid"><Field label="Platform"><select name="provider" defaultValue={tab === 'neetcode' || nativeProblem ? 'neetcode' : 'leetcode'}>{!nativeProblem && <option value="leetcode">LeetCode</option>}<option value="neetcode">NeetCode</option></select></Field><Field label="Status"><select name="status" value={attemptStatus || status} onChange={event => setAttemptStatus(event.target.value)}>{statuses.map(status => <option key={status}>{status}</option>)}</select></Field></div>
          <div className="form-grid"><Field label="Minutes spent"><input type="number" name="minutes" min={0} max={240} defaultValue="0" required /></Field><Field label="Confidence"><select name="confidence">{['Independent', 'With hints', 'Reviewed solution'].map(item => <option key={item}>{item}</option>)}</select></Field></div>
          <Field label="What did you learn?"><textarea name="notes" maxLength={4000} /></Field>
          <ErrorBox error={attempt.error} /><Button kind="primary" disabled={attempt.pending || pending}>Log attempt</Button>
        </form></Panel>
        <SolutionPanel problem={problem} record={record} nativeProblem={nativeProblem} historySync={historySync} />
      </div>
      <Panel><SectionTitle>Attempt history</SectionTitle>{record.attempts.map(item => <div className="list-row" key={item.id}><div><strong>{item.status} · {connectors[item.provider].name}</strong><small>{item.source === 'imported' ? 'Imported' : 'Self-reported'} · {item.confidence} · {item.minutes} min</small>{item.notes && <p>{item.notes}</p>}</div><time>{dateText(item.date || item.updatedAt)}</time></div>)}
      {history.data?.items?.length ? history.data.items.map(item => <div className="list-row" key={item.id}>
        <div><strong>{item.status} · LeetCode</strong><small>{[item.language, item.runtime, item.memory].filter(Boolean).join(' · ')}</small></div><time dateTime={item.at}>{dateText(item.at)}</time>
      </div>) : submissions.map(([id, at]) => <div className="list-row" key={id}><div><strong>Solved · LeetCode</strong><small>Accepted submission</small></div><time dateTime={at}>{dateText(at)}</time></div>)}
      {(historyPage > 0 || history.data?.hasMore) && <div className="row">
        <Button disabled={historyPage === 0 || history.loading} onClick={() => setHistoryPage(page => page - 1)}>Newer submissions</Button>
        <Button disabled={!history.data?.hasMore || history.loading} onClick={() => setHistoryPage(page => page + 1)}>Older submissions</Button>
      </div>}
      <ErrorBox error={history.error} retry={history.refresh} />
      {record.neetcode?.solved && <div className="list-row"><div><strong>Solved · NeetCode</strong><small>Imported completion</small></div></div>}
      {!history.loading && !history.data?.items?.length && !record.attempts.length && !submissions.length && !record.neetcode?.solved && <Empty title="No attempts logged" detail={record.leetcode?.status && `LeetCode reports this problem as ${record.leetcode.status.toLowerCase()}.`} />}</Panel>
    </div>
  </Page>;
}

export function Coding() {
  const { state, act } = useApp();
  const [params, setParams] = useSearchParams();
  const view = params.get('view');
  const tab = view === 'neetcode' || view === 'saved' ? view : 'leetcode';
  const collection = neetcodeCollection(params.get('collection'));
  const viewParams = tab === 'neetcode' ? { view: tab, collection: collection.id } : tab === 'saved' ? { view: tab } : {};
  const problemURL = id => '/app/coding?' + new URLSearchParams({ ...viewParams, problem: id });
  const [query, setQuery] = useState('');
  const [topic, setTopic] = useState(params.get('topic') || '');
  const [difficulty, setDifficulty] = useState('');
  const [status, setStatus] = useState('');
  const [showImport, setShowImport] = useState(false);
  const [displayLimit, setDisplayLimit] = useState(practicePageSize);
  const [sort, setSort] = useState('topic');
  const [showDesktopTools] = useState(() => window.matchMedia('(min-width: 601px)').matches);
  const importKey = useRef(id());
  const setTab = next => {
    setTopic('');
    setDisplayLimit(practicePageSize);
    setParams(next === 'leetcode' ? {} : { view: next });
  };
  const setCollection = id => {
    setTopic('');
    setDisplayLimit(practicePageSize);
    setParams({ view: 'neetcode', collection: id });
  };
  const personal = Object.entries(state.practice).filter(([slug]) => !problems.some(item => item.id === slug)).map(([slug, { leetcode, neetcode }]) => {
    const known = neetcodeProblemById.get(slug);
    if (known) return known;
    const titleSlug = neetcode?.native ? slug.slice('neetcode-'.length) : slug;
    const problem = practiceProblem(titleSlug);
    return { id: slug, title: leetcode?.title || problem.title, topic: leetcode?.topics?.[0] || neetcode?.topic || 'Imported',
      difficulty: leetcode?.difficulty || '', url: neetcode?.native ? `https://neetcode.io/problems/${titleSlug}/question` : undefined };
  });
  const all = [...problems, ...personal];
  const slug = params.get('problem');
  const roadmapProblem = neetcodeProblemById.get(slug);
  const active = (tab === 'neetcode' && roadmapProblem) || all.find(item => item.id === slug) || roadmapProblem ||
    (problemSlug.test(slug ?? '') && !Object.hasOwn(Object.prototype, slug) ? practiceProblem(slug) : null);
  const importForm = useSubmit(async event => {
    const values = formValues(event);
    const raw = await readJSON(values.records);
    const items = Array.isArray(raw) ? raw : raw.records;
    if (!Array.isArray(items)) throw new Error('Use an array of records or an object with a records array.');
    await act({ type: 'attempt-import', requestId: importKey.current, items: items.map(item => ({ ...item, id: item.id || item.slug, provider: item.provider || values.provider })) }, { message: 'Progress imported.' });
    importKey.current = id();
    setShowImport(false);
  });
  if (active) return <ProblemDetail key={active.id} problem={active} tab={tab} onClose={() => setParams(viewParams)} />;
  const solved = all.filter(item => trackerStatus(state, item) === 'Solved');
  const profileTotals = state.connectors.leetcode?.progressTotals;
  const trackerProblems = tab === 'neetcode' ? collection.problems : all;
  const problemStatus = item => trackerStatus(state, item);
  const statusFilters = state.connectors.leetcode?.handle ? [...statuses, notSynced] : statuses;
  const list = trackerProblems.filter(item => (tab !== 'saved' || state.practice[item.id]?.saved) && (!topic || item.topic === topic) && (!difficulty || item.difficulty === difficulty) &&
    (!query || item.title.toLowerCase().includes(query.toLowerCase())) && (!status || problemStatus(item) === status))
    .sort((a, b) => (sort === 'title' ? a.title.localeCompare(b.title) : a.topic.localeCompare(b.topic)));
  const visible = list.slice(0, displayLimit);
  return <Page eyebrow="Workspace" title="Coding Practice" description="Track LeetCode and NeetCode progress in one practice journal."
    action={<Button to="/app/settings" className="practice-connectors"><Link2 size={15} /> Practice connectors</Button>}>
    <div className="stack"><div className="grid four practice-metrics">
      <Metric title={profileTotals ? 'LeetCode solved' : 'Tracked solved'} value={profileTotals?.solved ?? solved.length}
        note={profileTotals ? 'Linked LeetCode profile' : 'Unique problems across both platforms'} icon={CodeXml} />
      {practiceDifficulties.map((value, index) => <Metric key={value} title={value}
        value={profileTotals ? profileTotals.solvedByDifficulty?.[value] ?? '—' : solved.filter(item => item.difficulty === value).length}
        note={profileTotals ? 'Solved on LeetCode' : 'Solved in the tracker'}
        icon={Terminal} tone={['green', 'amber', 'blue'][index]} />)}
    </div>
    {profileTotals && <small className="muted">{solved.length} solved in the tracker across both platforms.
      {!profileTotals.solvedByDifficulty && ' Select Sync practice to load the LeetCode difficulty breakdown.'}</small>}
    <Panel className="practice-tracker"><SectionTitle>Problem tracker</SectionTitle>
      <details className="practice-tools" open={showDesktopTools || params.get('sync') === '1'}>
      <summary><Link2 size={16} /> Platform links and sync <ChevronDown size={16} /></summary>
      <PracticeSync />
      {tab === 'leetcode' && <div className="row provider-strip"><External url={connectors.leetcode.signIn}>Sign in to LeetCode</External><External url={state.connectors.leetcode?.url || connectors.leetcode.home}>{state.connectors.leetcode?.url ? 'View LeetCode profile' : 'Browse LeetCode problems'}</External></div>}
      {tab === 'neetcode' && <div className="row provider-strip"><External url={connectors.neetcode.signIn}>Sign in to NeetCode</External><External url={collection.url}>Open on NeetCode</External></div>}
      <Button className="practice-import" aria-expanded={showImport} onClick={() => setShowImport(value => !value)}><FileUp size={15} /> Import progress</Button>
      {showImport && <form className="form-stack import-box" onSubmit={importForm.submit}><p className="muted">Import structured records you’re allowed to export. Imported progress is marked as imported.</p><div className="form-grid"><Field label="JSON records"><input type="file" name="records" accept=".json,application/json" required /></Field><Field label="Default platform"><select name="provider" defaultValue={tab === 'neetcode' ? 'neetcode' : 'leetcode'}><option value="leetcode">LeetCode</option><option value="neetcode">NeetCode</option></select></Field></div>
        <ErrorBox error={importForm.error} /><div className="row"><Button kind="primary" disabled={importForm.pending}>Import records</Button><Button type="button" onClick={() => downloadJSON('devorbit-progress-example.json', { records: [{ slug: 'two-sum', status: 'Solved', provider: 'leetcode', minutes: 25, confidence: 'Independent' }] })}>Download format example</Button></div></form>}
      </details>
      <Tabs items={[[ 'leetcode', 'LeetCode' ], [ 'neetcode', 'NeetCode' ], [ 'saved', 'Saved' ]]} value={tab} onChange={setTab} label="Practice views" />
      {tab === 'neetcode' && <div className="row provider-strip"><NeetCodeCollectionPicker value={collection.id} onChange={setCollection} />
        <span className="muted">{trackerProblems.filter(item => problemStatus(item) === 'Solved').length}/{trackerProblems.length} solved</span>
        <Button to={'/app/roadmaps?collection=' + collection.id}>View roadmap</Button></div>}
      <div className="practice-search"><label className="search-field"><Search size={17} /><input type="search" aria-label="Find a problem" placeholder="Find a problem…" value={query} onChange={e => setQuery(e.target.value)} /></label>
      <details className="practice-filter-options" open={showDesktopTools}>
        <summary><SlidersHorizontal size={16} /> Filters <ChevronDown size={15} /></summary>
        <div className="filter-row">
        <select aria-label="Pattern" value={topic} onChange={e => setTopic(e.target.value)}><option value="">All patterns</option>{[...new Set(trackerProblems.map(item => item.topic))].map(item => <option key={item}>{item}</option>)}</select>
        <select aria-label="Difficulty" value={difficulty} onChange={e => setDifficulty(e.target.value)}><option value="">Any difficulty</option>{['Easy', 'Medium', 'Hard'].map(item => <option key={item}>{item}</option>)}</select>
        <select aria-label="Status" value={status} onChange={e => setStatus(e.target.value)}><option value="">Any status</option>{statusFilters.map(item => <option key={item}>{item}</option>)}</select>
        <select aria-label="Sort" value={sort} onChange={e => setSort(e.target.value)}><option value="topic">Sort by pattern</option><option value="title">Sort by name</option></select></div>
      </details></div>
      {list.length ? <><div className="table-scroller practice-table"><table><thead><tr><th>Problem</th><th>Pattern</th><th>Difficulty</th><th>Status</th><th>Practice</th></tr></thead><tbody>{visible.map(item => {
        const status = problemStatus(item);
        return <tr key={item.id}><td><Link to={problemURL(item.id)}>{item.title}</Link></td><td>{item.topic}</td><td>{item.difficulty || '—'}</td><td><Badge tone={statusTone(status)}>{status}</Badge></td><td><Button to={problemURL(item.id)} kind="text">Open <ArrowUpRight size={14} /></Button></td></tr>;
      })}</tbody></table></div>
      <ul className="practice-cards">{visible.map(item => {
        const status = problemStatus(item);
        return <li key={item.id}><Link to={problemURL(item.id)}><span className="mini-icon"><CodeXml size={18} /></span><span className="practice-card-title"><strong>{item.title}</strong><small>{[item.topic, item.difficulty].filter(Boolean).join(' · ')}</small></span><Badge tone={statusTone(status)}>{status}</Badge><ChevronRight size={16} /></Link></li>;
      })}</ul>{list.length > visible.length && <div className="row"><small className="muted">Showing {visible.length} of {list.length} problems</small><Button onClick={() => setDisplayLimit(limit => limit + practicePageSize)}>Show more problems</Button></div>}</> : <Empty title="No problems match" detail="Try a different filter or save a problem to review later." />}
    </Panel></div>
  </Page>;
}

function NeetCodeRoadmapView({ collection, onChangeCollection }) {
  const { state } = useApp();
  const [topic, setTopic] = useState(collection.groups[0].topic);
  const groups = collection.groups.map(group => ({ ...group,
    solved: group.problems.filter(problem => practiceStatus(state.practice, problem) === 'Solved').length,
  }));
  const current = groups.find(group => group.topic === topic);
  const prerequisites = current.prerequisites.filter(parent => groups.some(group => group.topic === parent));
  const solved = groups.reduce((total, group) => total + group.solved, 0);
  const size = collection.problems.length;
  const practiceURL = '/app/coding?view=neetcode&collection=' + collection.id;
  return <div className="grid wide-left">
    <Panel className="stack">
      <SectionTitle action={<Button to={practiceURL + '&sync=1'}><RefreshCw size={15} /> Sync practice</Button>}>{collection.name}</SectionTitle>
      <NeetCodeCollectionPicker value={collection.id} onChange={onChangeCollection} />
      <div><strong>{solved}/{size} solved</strong><p className="muted">Matching LeetCode solves and imported NeetCode progress count toward this collection.</p><Progress value={Math.round(solved / size * 100)} /></div>
      <div className="grid two roadmap-grid">{groups.map(group => <button type="button" key={group.topic}
        className={cls('roadmap-node', topic === group.topic && 'selected')} onClick={() => setTopic(group.topic)} aria-pressed={topic === group.topic}>
        <strong>{group.topic}</strong><small>{group.solved}/{group.problems.length} solved</small><Progress value={Math.round(group.solved / group.problems.length * 100)} />
      </button>)}</div>
    </Panel>
    <div className="stack"><Panel>
      <SectionTitle>{current.topic}</SectionTitle>
      {prerequisites.length > 0 && <div className="row provider-strip"><span className="muted">Prerequisites</span>
        {prerequisites.map(parent => <Button type="button" key={parent} onClick={() => setTopic(parent)}>{parent}</Button>)}
      </div>}
      {current.problems.map(problem => {
        const status = trackerStatus(state, problem);
        return <Link key={problem.id} className="list-row" to={practiceURL + '&problem=' + problem.id}>
          <div><strong>{problem.title}</strong><small>{problem.difficulty}</small></div><Badge tone={statusTone(status)}>{status}</Badge>
        </Link>;
      })}
    </Panel><Panel><SectionTitle>NeetCode resources</SectionTitle><div className="row">
      <External url={collection.url}>Open {collection.name}</External><External url={connectors.neetcode.signIn}>Sign in to NeetCode</External>
      <External url="https://neetcode.io/practice/company-tagged">Company-tagged problems</External>
      <External url="https://neetcode.io/courses">Courses</External><External url="https://neetcode.io/cheatsheets">Cheat sheets</External>
    </div></Panel></div>
  </div>;
}

export function Roadmaps() {
  const { state } = useApp();
  const [params, setParams] = useSearchParams();
  const collection = neetcodeCollection(params.get('collection'));
  const [tab, setTab] = useState('NeetCode');
  const [selection, select] = useState(roadmap[0][0]);
  const current = roadmap.find(item => item[0] === selection);
  const linked = problems.filter(item => item.topic === selection);
  return <Page eyebrow="Workspace" title="Learning roadmaps" description="See how skills connect and choose what to learn next.">
    <Tabs items={['NeetCode', 'DSA patterns', 'Engineering paths']} value={tab} onChange={setTab} />
    {tab === 'NeetCode' ? <NeetCodeRoadmapView key={collection.id} collection={collection} onChangeCollection={id => setParams({ collection: id })} /> : tab === 'DSA patterns' ? <div className="grid wide-left"><Panel><SectionTitle>DSA topic map</SectionTitle><div className="grid two roadmap-grid">{roadmap.map(([topic, , parent]) => {
      const related = problems.filter(item => item.topic === topic);
      const done = related.filter(item => trackerStatus(state, item) === 'Solved').length;
      return <button className={cls('roadmap-node', selection === topic && 'selected')} key={topic} onClick={() => select(topic)} aria-pressed={selection === topic}><strong>{topic}</strong><small>{parent ? 'After ' + parent : 'Start here'} · {done}/{related.length} solved</small><Progress value={Math.round(done / related.length * 100)} /></button>;
    })}</div></Panel><div className="stack"><Panel><SectionTitle>{selection}</SectionTitle><p>{current[1]}</p>{current[2] && <p className="muted">Suggested prerequisite: {current[2]}</p>}{linked.map(item => <Link key={item.id} className="list-row" to={'/app/coding?problem=' + item.id}>{item.title}<ArrowRight size={15} /></Link>)}<External url={connectors.neetcode.home}>NeetCode roadmap</External></Panel></div></div> :
    <div className="grid three">{tracks.map(([name, detail, url]) => <Panel key={name} className="resource-card"><span className="feature-icon"><Layers3 size={21} /></span><h2>{name}</h2><p>{detail}</p><External url={url}>Open learning path</External></Panel>)}</div>}
  </Page>;
}

export function Vault() {
  const { state, act, simple } = useApp();
  const [query, setQuery] = useState('');
  const [editing, setEditing] = useState(null);
  const note = state.notes.find(item => item.id === editing);
  const save = useSubmit(async event => {
    await act({ type: 'note', id: note?.id, item: formValues(event) }, { message: 'Note saved.' }); setEditing(null);
  });
  const items = state.notes.filter(item => [item.title, item.tag, item.body].join(' ').toLowerCase().includes(query.toLowerCase())).slice().reverse();
  return <Page eyebrow="Personal learning" title="Knowledge vault" description="Keep your explanations, examples and trade-offs together."
    action={<Button kind="primary" onClick={() => setEditing('new')}><Plus size={16} /> New note</Button>}>
    <div className="stack">{editing && <Panel><SectionTitle>{note ? 'Edit note' : 'New note'}</SectionTitle><form className="form-stack" key={editing} onSubmit={save.submit}>
      <div className="form-grid"><Field label="Title"><input name="title" defaultValue={note?.title} maxLength={120} required /></Field><Field label="Topic"><input name="tag" defaultValue={note?.tag} maxLength={70} /></Field></div>
      <Field label="Explanation"><textarea name="body" defaultValue={note?.body} required maxLength={10000} /></Field><Field label="Code example"><textarea name="example" className="code-input" defaultValue={note?.example} maxLength={10000} /></Field>
      <Field label="Use cases and trade-offs"><textarea name="why" defaultValue={note?.why} maxLength={3000} /></Field><Field label="Source URL"><input name="url" type="url" defaultValue={note?.url} maxLength={1000} /></Field>
      <ErrorBox error={save.error} /><div className="row"><Button kind="primary" disabled={save.pending}>Save note</Button><Button type="button" onClick={() => setEditing(null)}>Cancel</Button></div>
    </form></Panel>}
    <div className="filter-row"><label className="search-field"><Search size={16} /><input aria-label="Search notes" placeholder="Search private notes…" value={query} onChange={e => setQuery(e.target.value)} /></label><Button onClick={() => downloadJSON('devorbit-notes.json', state.notes)}>Export notes</Button></div>
    {items.length ? items.map(item => <Panel key={item.id} className="note-card"><div className="between"><h2>{item.title}</h2>{item.tag && <Badge>{item.tag}</Badge>}</div>
      <p className="prewrap">{item.body}</p>{item.example && <pre className="code-block">{item.example}</pre>}{item.why && <p className="prewrap muted">{item.why}</p>}
      <div className="row"><Button onClick={() => setEditing(item.id)}>Edit note</Button><Button onClick={() => simple({ type: 'card', item: { front: item.title, back: item.body.slice(0, 6000), topic: item.tag, noteId: item.id } }, { message: 'Flashcard added to Daily Revision.' })}><Plus size={15} /> Make flashcard</Button><External url={safeURL(item.url)}>Source</External><Button kind="danger" onClick={() => confirm('Delete this private note?') && simple({ type: 'note-delete', id: item.id }, { message: 'Note deleted.' })}>Delete</Button></div></Panel>) :
    <Panel><Empty icon={NotebookPen} title={query ? 'No notes match' : 'Your vault is empty'} detail="Write down an explanation in your own words." /></Panel>}</div>
  </Page>;
}

export function Revision() {
  const { state, act, simple } = useApp();
  const [revealed, reveal] = useState('');
  const [editing, setEditing] = useState(null);
  const [tab, setTab] = useState('Due for review');
  const today = localDay(new Date(), state.preferences.timezone);
  const due = state.cards.filter(item => item.due <= today).sort((a, b) => a.due.localeCompare(b.due));
  const card = due[0];
  const edit = state.cards.find(item => item.id === editing);
  const save = useSubmit(async event => {
    await act({ type: 'card', id: edit?.id, item: formValues(event) }, { message: 'Flashcard saved.' }); setEditing(null);
  });
  const rate = rating => simple({ type: 'review', id: card.id, rating, requestId: id() }, { message: 'Review recorded.' });
  return <Page eyebrow="Personal learning" title="Daily revision" description="Recall what you learned and review it when it’s due." action={<Button kind="primary" onClick={() => setEditing('new')}><Plus size={17} /> New flashcard</Button>}>
    <Tabs items={['Due for review', 'All flashcards', 'Review history']} value={tab} onChange={setTab} />
    <div className="stack">
      {editing && <Panel><SectionTitle>{edit ? 'Edit flashcard' : 'New flashcard'}</SectionTitle><form key={editing} className="form-stack" onSubmit={save.submit}>
        <Field label="Question"><input name="front" required maxLength={300} defaultValue={edit?.front} /></Field><Field label="Answer"><textarea name="back" required maxLength={6000} defaultValue={edit?.back} /></Field><Field label="Topic"><input name="topic" maxLength={80} defaultValue={edit?.topic} /></Field>
        <ErrorBox error={save.error} /><div className="row"><Button kind="primary" disabled={save.pending}>Save card</Button><Button type="button" onClick={() => setEditing(null)}>Cancel</Button></div>
      </form></Panel>}
      {tab === 'Due for review' && <Panel className="flashcard">
        {card ? <><div className="between"><Badge tone="violet">{due.length} due</Badge>{card.topic && <Badge>{card.topic}</Badge>}</div><h2>{card.front}</h2>{revealed === card.id ?
          <><p className="prewrap answer">{card.back}</p><div className="row">{ratings.map(rating => <Button key={rating} onClick={() => rate(rating)}>{rating}</Button>)}</div></> :
          <Button kind="primary" onClick={() => reveal(card.id)}>Reveal answer <ArrowRight size={15} /></Button>}</> : <Empty icon={RotateCcw} title="You’re caught up" detail="Create a flashcard or return when your next review is due." />}
      </Panel>}
      {tab === 'All flashcards' && <Panel>{state.cards.length ? state.cards.map(item => <div className="list-row" key={item.id}><div><strong>{item.front}</strong><small>Due {dateText(item.due)} · {item.history.length} reviews</small></div><div className="row"><Button onClick={() => setEditing(item.id)}>Edit</Button><Button kind="danger" aria-label={'Delete ' + item.front} onClick={() => confirm('Delete this flashcard?') && simple({ type: 'card-delete', id: item.id }, { message: 'Flashcard deleted.' })}><Trash2 size={15} /></Button></div></div>) : <Empty title="No flashcards yet" />}</Panel>}
      {tab === 'Review history' && <Panel>{state.cards.some(item => item.history.length) ? state.cards.flatMap(item => item.history.map(row => ({ ...row, title: item.front }))).sort((a, b) => b.at.localeCompare(a.at)).slice(0, 40).map(item => <div className="list-row" key={item.id}><div><strong>{item.title}</strong><small>Rated {item.rating} · Next due {dateText(item.due)}</small></div><time>{dateText(item.at)}</time></div>) : <Empty title="No reviews recorded" />}</Panel>}
    </div>
  </Page>;
}

export function Projects() {
  const { state, act, simple } = useApp();
  const [editing, setEditing] = useState(null);
  const project = state.projects.find(item => item.id === editing);
  const columns = ['Backlog', 'In progress', 'Completed'];
  const save = useSubmit(async event => {
    await act({ type: 'project', id: project?.id, item: formValues(event) }, { message: 'Project saved.' }); setEditing(null);
  });
  return <Page eyebrow="Explore" title="Build projects" description="Apply what you learn and keep a record of what you built." action={<Button kind="primary" onClick={() => setEditing('new')}><Plus size={16} /> New project</Button>}>
    <div className="stack">{editing && <Panel><SectionTitle>{project ? 'Edit project' : 'New project'}</SectionTitle><form className="form-stack" onSubmit={save.submit} key={editing}>
      <div className="form-grid"><Field label="Title"><input name="title" required maxLength={120} defaultValue={project?.title} /></Field><Field label="Status"><select name="status" defaultValue={project?.status || 'Backlog'}>{columns.map(option => <option key={option}>{option}</option>)}</select></Field></div>
      <Field label="Goal"><textarea name="goal" maxLength={2000} defaultValue={project?.goal} /></Field><Field label="Repository or evidence URL"><input name="url" type="url" maxLength={1000} defaultValue={project?.url} /></Field><Field label="Learning reflection"><textarea name="reflection" maxLength={3000} defaultValue={project?.reflection} /></Field>
      <ErrorBox error={save.error} /><div className="row"><Button kind="primary" disabled={save.pending}>Save project</Button><Button type="button" onClick={() => setEditing(null)}>Cancel</Button></div>
    </form></Panel>}
    <div className="grid three">{columns.map(column => <Panel key={column}><SectionTitle>{column}</SectionTitle><div className="stack">{state.projects.filter(item => item.status === column).map(item => <div className="board-card" key={item.id}><h3>{item.title}</h3><p>{item.goal}</p><div className="row"><Button onClick={() => setEditing(item.id)}>Edit</Button><External url={safeURL(item.url)}>Evidence</External><Button kind="danger" aria-label={'Delete ' + item.title} onClick={() => confirm('Delete this project?') && simple({ type: 'project-delete', id: item.id }, { message: 'Project deleted.' })}><Trash2 size={15} /></Button></div></div>)}{!state.projects.some(item => item.status === column) && <Empty title="No projects here" />}</div></Panel>)}</div></div>
  </Page>;
}

export function Library() {
  const { state, act, simple } = useApp();
  const [show, setShow] = useState(false);
  const [query, setQuery] = useState('');
  const save = useSubmit(async event => {
    await act({ type: 'resource', item: { ...formValues(event), status: 'Not started' } }, { message: 'Resource added.' }); setShow(false);
  });
  const all = [...library.map(([title, type, url], index) => state.resources.find(item => item.id === 'curated-' + index) || { id: 'curated-' + index, title, type, url, status: 'Not started', notes: '' }), ...state.resources.filter(item => !item.id.startsWith('curated-'))];
  return <Page eyebrow="Explore" title="Learning library" description="Find reference material and keep track of what you’ve started." action={<Button kind="primary" onClick={() => setShow(value => !value)}><Plus size={16} /> Add resource</Button>}>
    <div className="stack">{show && <Panel><SectionTitle>New resource</SectionTitle><form className="form-stack" onSubmit={save.submit}>
      <div className="form-grid"><Field label="Title"><input name="title" required maxLength={150} /></Field><Field label="Type"><input name="type" placeholder="Book, documentation, talk…" maxLength={40} required /></Field></div><Field label="URL"><input name="url" type="url" required /></Field><Field label="Notes"><textarea name="notes" maxLength={3000} /></Field><ErrorBox error={save.error} /><Button kind="primary" disabled={save.pending}>Save resource</Button>
    </form></Panel>}
    <label className="search-field"><Search size={16} /><input aria-label="Find a resource" placeholder="Search resources…" value={query} onChange={e => setQuery(e.target.value)} /></label>
    <div className="grid three">{all.filter(item => [item.title, item.type].join(' ').toLowerCase().includes(query.toLowerCase())).map(item => <Panel key={item.id} className="resource-card"><div className="between"><span className="feature-icon"><BookOpen size={20} /></span><Badge>{item.type}</Badge></div><h2>{item.title}</h2><p>{item.notes}</p><Field label="Progress"><select value={item.status} onChange={event => simple({ type: 'resource', id: item.id, item: { ...item, status: event.target.value } })}>{['Not started', 'In progress', 'Completed'].map(value => <option key={value}>{value}</option>)}</select></Field><div className="row"><External url={safeURL(item.url)}>Open resource</External>{!item.id.startsWith('curated-') && <Button kind="danger" aria-label={'Remove ' + item.title} onClick={() => confirm('Remove this resource?') && simple({ type: 'resource-delete', id: item.id })}><Trash2 size={15} /></Button>}</div></Panel>)}</div></div>
  </Page>;
}

const suggestedRepos = [
  ['facebook/react', 'React', 'UI library'],
  ['donnemartin/system-design-primer', 'System Design Primer', 'Engineering reference'],
  ['nodejs/node', 'Node.js', 'JavaScript runtime'],
];
const repoURL = name => safeURL('https://github.com/' + name);

function SaveRepository({ name, saved, pinned, collections, memberships, onClose }) {
  const { act } = useApp();
  const dialog = useRef(null);
  useEffect(() => { dialog.current.showModal(); }, []);
  const save = useSubmit(async event => {
    const values = new FormData(event.currentTarget);
    const selected = values.getAll('collections');
    const newName = values.get('newCollection').trim();
    if (newName) selected.push(newName);
    const chosen = new Set(selected.map(label => label.toLowerCase()));
    const wasMember = new Set(memberships.map(label => label.toLowerCase()));
    const nextPinned = values.has('pinned');
    await act({
      type: 'repo', name, saved: true,
      addCollections: selected.filter(label => !wasMember.has(label.toLowerCase())),
      removeCollections: memberships.filter(label => !chosen.has(label.toLowerCase())),
      ...(nextPinned !== pinned && { pinned: nextPinned }),
    }, { message: saved ? 'Saved repository updated.' : 'Repository saved.' });
    dialog.current?.close();
  });

  return <dialog ref={dialog} className="panel repo-save-dialog" aria-labelledby="repo-save-title" onClose={onClose}
    onCancel={event => { if (save.pending) event.preventDefault(); }}>
    <h2 id="repo-save-title">{saved ? 'Edit saved repository' : 'Save repository'}</h2>
    <p className="muted">{name}</p>
    <form className="form-stack" onSubmit={save.submit}>
      {collections.length > 0 && <fieldset><legend>Collections</legend>{collections.map(({ name: label }) =>
        <label className="checkbox-field" key={label}><input type="checkbox" name="collections" value={label} defaultChecked={memberships.includes(label)} /><span>{label}</span></label>
      )}</fieldset>}
      <Field label="New collection name"><input name="newCollection" maxLength={60} placeholder="e.g. System design" /></Field>
      <label className="checkbox-field"><input type="checkbox" name="pinned" defaultChecked={pinned} /> Pin repository</label>
      <ErrorBox error={save.error} />
      <div className="row">
        <Button kind="primary" disabled={save.pending}>{save.pending ? 'Saving…' : 'Save repository'}</Button>
        <Button type="button" disabled={save.pending} onClick={() => dialog.current.close()}>Cancel</Button>
      </div>
    </form>
  </dialog>;
}

export function GithubExplore() {
  const { state, simple, pending } = useApp();
  const [request, setRequest] = useState('');
  const [editing, setEditing] = useState(null);
  const [filter, setFilter] = useState('');
  const remote = useRemote(request);
  const collections = state.repoCollections ?? [];
  const collection = collections.find(item => item.name === filter);
  const pins = new Set(state.pinnedRepos ?? []);
  const savedNames = new Map(state.repos.map(name => [name.toLowerCase(), name]));
  const visible = [...(collection?.repos ?? state.repos)].sort((a, b) => Number(pins.has(b)) - Number(pins.has(a)));
  const memberships = name => collections.filter(item => item.repos.includes(name)).map(item => item.name);
  const saveButton = name => {
    const saved = savedNames.get(name.toLowerCase());
    return <Button kind={saved ? 'selected' : undefined} aria-haspopup="dialog" disabled={pending}
      aria-label={(saved ? 'Edit saved repository ' : 'Save ') + name} onClick={() => setEditing(saved ?? name)}>
      <Bookmark size={15} /> {saved ? 'Saved' : 'Save'}
    </Button>;
  };

  return <Page eyebrow="Explore" title="GitHub Explore" description="Find public repositories and save projects worth studying.">
    <div className="stack">
      <Panel><form className="filter-row" onSubmit={event => { event.preventDefault(); setRequest('/github?' + new URLSearchParams(formValues(event))); }}>
        <label className="search-field"><Search size={17} /><input aria-label="Search GitHub repositories" name="q" placeholder="Repository name or technical topic…" minLength={2} maxLength={120} required /></label>
        <input aria-label="Language" name="language" placeholder="Language (optional)" maxLength={25} />
        <Button kind="primary">Search GitHub</Button>
      </form></Panel>
      <Panel>
        <SectionTitle action={collections.length > 0 && <select aria-label="Filter saved repositories by collection" value={collection?.name ?? ''} onChange={event => setFilter(event.target.value)}>
          <option value="">All repositories</option>
          {collections.map(item => <option key={item.name} value={item.name}>{item.name}</option>)}
        </select>}>Saved repositories</SectionTitle>
        {visible.length ? visible.map(name => {
          const pinned = pins.has(name);
          const labels = memberships(name);
          return <div className="list-row saved-repo" key={name}>
            <div>
              <External className="text" url={repoURL(name)}><strong>{name}</strong></External>
              {labels.length > 0 && <small>{labels.join(' · ')}</small>}
            </div>
            <div className="row">
              <Button kind={pinned ? 'selected' : undefined} disabled={pending} aria-label={(pinned ? 'Unpin ' : 'Pin ') + name}
                onClick={() => simple({ type: 'repo-pin', name, pinned: !pinned })}><Pin size={15} /> {pinned ? 'Unpin' : 'Pin'}</Button>
              <Button aria-haspopup="dialog" aria-label={'Edit collections for ' + name} disabled={pending} onClick={() => setEditing(name)}>Collections</Button>
              <Button kind="danger" aria-label={'Remove ' + name} disabled={pending}
                onClick={() => confirm('Remove this saved repository from all collections?') && simple({ type: 'repo', name, saved: false }, { message: 'Repository removed.' })}><Trash2 size={15} /></Button>
            </div>
          </div>;
        }) : <Empty title={collection ? 'No repositories in this collection' : 'No saved repositories yet'} />}
      </Panel>
      {!request && <div className="grid three">{suggestedRepos.map(([name, title, description]) => <Panel key={name} className="resource-card">
        <span className="feature-icon"><GitBranch size={21} /></span><h2>{title}</h2><p>{description}</p>
        <div className="row"><External url={repoURL(name)}>View repository</External>{saveButton(name)}</div>
      </Panel>)}</div>}
      <Remote remote={remote}>{result => result.items.length ? result.items.map(repo => <Panel key={repo.name}>
        <div className="between"><h2 className="repo-name">{repo.name}</h2><Badge><Star size={13} /> {repo.stars.toLocaleString()}</Badge></div>
        <p className="muted">{repo.description}</p>
        <div className="row">{repo.language && <Badge>{repo.language}</Badge>}{repo.license && <Badge>{repo.license}</Badge>}
          <small className="muted">Updated {dateText(repo.updatedAt)}</small><External url={repo.url}>Open GitHub</External>{saveButton(repo.name)}
        </div>
      </Panel>) : <Panel><Empty title="No repositories found" /></Panel>}</Remote>
    </div>
    {editing && <SaveRepository name={editing} saved={savedNames.has(editing.toLowerCase())} pinned={pins.has(editing)}
      collections={collections} memberships={memberships(editing)} onClose={() => setEditing(null)} />}
  </Page>;
}

const MentorMarkdown = lazy(() => import('react-markdown'));
const mentorMarkdownComponents = {
  h1: 'h3',
  h2: 'h3',
  pre: ({ children }) => <pre className="code-block" tabIndex={0}>{children}</pre>,
};

export function Mentor() {
  const { user, config } = useApp();
  const [answer, setAnswer] = useState('');
  const submit = useSubmit(async event => {
    const data = formValues(event);
    const result = await api('/mentor', { method: 'POST', data: { ...data, consent: data.consent === 'on' } });
    setAnswer(result.answer);
  });
  return <Page eyebrow="Personal learning" title="AI mentor" description="Ask for an explanation, a progressive hint, or feedback on a solution.">
    {!config.mentor ? <Panel><Empty icon={Sparkles} title="AI mentor is unavailable" detail="Cloudflare Workers AI needs to be configured on the server." /></Panel> : !user ? <SignInPrompt detail="The AI mentor is available to verified accounts." /> :
      <div className="stack"><Panel><form className="form-stack" onSubmit={submit.submit}><Field label="Teaching mode"><select name="mode">{['Technical tutor', 'Article explanation', 'DSA hints', 'Code reviewer', 'Revision assistant'].map(mode => <option key={mode}>{mode}</option>)}</select></Field>
        <Field label="Question or selected context"><textarea name="prompt" required maxLength={6000} placeholder="What would you like to understand?" /></Field><label className="checkbox-field"><input type="checkbox" name="consent" required defaultChecked /> Send the text in this form to Cloudflare Workers AI.</label>
        <ErrorBox error={submit.error} /><Button kind="primary" disabled={submit.pending}><Sparkles size={15} /> {submit.pending ? 'Waiting for mentor…' : 'Ask mentor'}</Button></form></Panel>
      {answer && <Panel><SectionTitle>Mentor response</SectionTitle><div className="mentor-answer">
        <Suspense fallback={<p className="muted" role="status">Formatting reply…</p>}>
          <MentorMarkdown skipHtml disallowedElements={['img']} components={mentorMarkdownComponents}>{answer}</MentorMarkdown>
        </Suspense>
      </div></Panel>}</div>}
  </Page>;
}
