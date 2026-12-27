import { Table, TableBody, TableCell, TableContainer, TableHead, TableRow, Accordion, AccordionSummary, AccordionDetails, Alert, Box, FormControl, FormLabel, InputBase, Button as MuiButton, Chip as MuiChip, Icon as MuiIcon, Link as MuiLink, NativeSelect, Paper, Skeleton, ToggleButton, ToggleButtonGroup, Typography } from '@mui/material';
import { Suspense, lazy, useRef, useState } from 'react';
import { Link as RouterLink, useSearchParams } from 'react-router-dom';

import { connectors, problems } from '../shared/catalog.js';
import { neetcodeCollection, neetcodeCollections, neetcodeProblemById } from '../shared/neetcode.js';
import { neetcodeCapture } from '../shared/practice.js';
import { practiceStatus, problemSlug, solutionCodeLimit, statuses } from '../shared/model.js';
import { dateText, downloadJSON, readJSON, useApp, useRemote, useSubmit } from './ui.jsx';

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
  return <FormControl component="label" className="field"><Typography component="span" variant="inherit">{"NeetCode collection"}</Typography><NativeSelect disableUnderline value={value} onChange={event => onChange(event.target.value)}>
    {neetcodeCollections.map(collection => <option key={collection.id} value={collection.id}>{collection.name}</option>)}
  </NativeSelect></FormControl>;
}

async function readPracticeHar(file) {
  if (file.size > 64_000_000) throw new Error('Choose a HAR file under 64 MB.');
  const text = await file.text();
  try { return JSON.parse(text.replace(/^\uFEFF/, '')); }
  catch { throw new Error('Choose a valid HAR file.'); }
}

export function PracticeSync() {
  const { state, user, act, pending, notify } = useApp();
  const profile = state.connectors.leetcode;
  const last = profile?.lastSync?.source === 'public' ? profile.lastSync : null;
  const totals = profile?.progressTotals;
  const neetcode = state.neetcodeSync;
  const [failures, setFailures] = useState([]);
  const sync = useSubmit(async event => {
    setFailures([]);
    const { neetcodeHar } = event.currentTarget.elements;
    const neetcodeFile = neetcodeHar.files[0];
    const providers = [];
    if (profile?.handle) providers.push(['LeetCode', async () => {
      const { sync } = await act({ type: 'leetcode-sync' });
      return `LeetCode public profile saved. ${sync.problems} tracked ${sync.problems === 1 ? 'problem' : 'problems'} synced.`;
    }]);
    if (neetcodeFile) providers.push(['NeetCode', async () => {
      const capture = neetcodeCapture(await readPracticeHar(neetcodeFile));
      const { sync } = await act({ type: 'neetcode-sync', capture });
      neetcodeHar.value = '';
      return `${sync.solved} completed and ${sync.saved} starred NeetCode problems saved.`;
    }]);
    if (!providers.length) throw new Error('Link your LeetCode profile or add a NeetCode capture to sync.');
    const results = await Promise.allSettled(providers.map(([, run]) => run()));
    const messages = results.flatMap(result => result.status === 'fulfilled' ? [result.value] : []);
    setFailures(results.flatMap((result, index) => result.status === 'rejected' ? [`${providers[index][0]} — ${result.reason.message}`] : []));
    if (messages.length) notify(messages.join(' '));
  });
  const busy = pending || sync.pending;
  return <Box component="form" className="provider-strip stack" onSubmit={sync.submit}>
    <Box className="row">
      {!user ? <MuiButton variant="contained" className="button primary" component={RouterLink} to="/login">Sign in to DevOrbit to sync</MuiButton> : <>
        <MuiButton variant="contained" className="button primary" type="submit" disabled={busy}><MuiIcon aria-hidden="true" sx={{ fontSize: 15 }}>{'refresh'}</MuiIcon> {sync.pending ? 'Syncing practice…' : 'Sync practice'}</MuiButton>
        {!profile?.handle && <MuiButton variant="outlined" className="button" component={RouterLink} to="/app/settings">Link LeetCode profile</MuiButton>}
      </>}
    </Box>
    {user && <Typography component="small" variant="inherit" className="muted">Sync saves your public LeetCode profile and recent submissions using your linked username.</Typography>}
    {sync.error ? <Alert severity="error" className="error">{sync.error}</Alert> : null}
    {failures.map(failure => ((failure) ? <Alert severity="error" className="error">{failure}</Alert> : null))}
    {last && <Typography component="p" variant="inherit" role="status" className="muted">LeetCode public sync · {dateText(last.at)} · {last.problems} problem records received.
      {last.historyVisible === false && ' Public submission history is private.'}
      {last.revisionSuggestions > 0 && <> <MuiLink component={RouterLink} underline="none" to="/app/revision">{last.revisionSuggestions} new revision suggestions</MuiLink>.</>}
      {last.possibleRevisionGap && ' The latest submission window may have gaps. Import older activity from Revision.'}
      {totals && ` ${totals.attempted} attempted on LeetCode.`}</Typography>}
    {neetcode && <Typography component="p" variant="inherit" role="status" className="muted">NeetCode capture · {dateText(neetcode.at)} · {neetcode.solved} completed and {neetcode.saved} starred.</Typography>}
    {user && <Accordion><AccordionSummary expandIcon={<MuiIcon aria-hidden="true">{'expand_more'}</MuiIcon>}>Add a NeetCode capture</AccordionSummary><AccordionDetails sx={{ p: 0 }}>
      <Box className="form-stack import-box">
        <Typography component="p" variant="inherit" className="muted">Sign in on NeetCode and record the Practice page. Choose a sanitized HAR with response content, then select Sync practice.</Typography>
        <FormControl component="label" className="field"><Typography component="span" variant="inherit">{"NeetCode HAR file"}</Typography><InputBase name="neetcodeHar" type="file" disabled={busy} slotProps={{ input: { "accept": ".har,application/json" } }} /></FormControl>
      </Box>
    </AccordionDetails></Accordion>}
  </Box>;
}

const blankSolution = { language: 'C#', code: '', complexity: '', explanation: '', mistakes: '' };

function SolutionPanel({ problem, record, nativeProblem }) {
  const { state, user, act, pending } = useApp();
  const [active, setActive] = useState('');
  const [draft, setDraft] = useState(null);
  const solutionKey = useRef(id());
  const remote = useRemote(user && state.connectors.leetcode?.handle && !nativeProblem ?
    `/practice/leetcode/history/${problem.id}/solution` : null);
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

  return <Paper component="section" elevation={0} className="panel solution-panel">
    <Box className="section-title"><Typography component="h2" variant="inherit">Solution editor</Typography>{view && !editing && <MuiButton variant="outlined" className="button" type="submit" onClick={beginEdit} disabled={pending}>Edit</MuiButton>}</Box>
    <Box component="form" className="form-stack" onSubmit={save.submit}>
      {view && <FormControl component="label" className="field"><Typography component="span" variant="inherit">{"View version"}</Typography><NativeSelect disableUnderline value={view.id} disabled={editing} onChange={event => setActive(event.target.value)}>
        {versions.map(item => <option key={item.id} value={item.id}>{item.label} · {item.language} · {dateText(item.at)}</option>)}
      </NativeSelect></FormControl>}
      {editing && <Box className="form-grid">
        <FormControl component="label" className="field"><Typography component="span" variant="inherit">{"Language"}</Typography><InputBase name="language" value={fields.language} onChange={event => change('language', event.target.value)} required slotProps={{ input: { "maxLength": 40 } }} /></FormControl>
        <FormControl component="label" className="field"><Typography component="span" variant="inherit">{"Time and space complexity"}</Typography><InputBase name="complexity" value={fields.complexity} onChange={event => change('complexity', event.target.value)} placeholder="O(n) time, O(n) space" slotProps={{ input: { "maxLength": 250 } }} /></FormControl>
      </Box>}
      <Box className="field"><Box component="span">Your code</Box><Suspense fallback={<Skeleton variant="rounded" animation="wave" height={70} role="status" aria-label="Loading" />}>
        <CodeEditor key={editing ? 'edit' : view?.id || 'loading'} code={fields.code} language={fields.language} readOnly={!editing}
          autofocus={editing && Boolean(view)} onChange={code => change('code', code)} />
      </Suspense></Box>
      {editing ? <>
        <FormControl component="label" className="field"><Typography component="span" variant="inherit">{"Explanation"}</Typography><InputBase multiline name="explanation" value={fields.explanation} onChange={event => change('explanation', event.target.value)} slotProps={{ input: { "maxLength": 4000 } }} /></FormControl>
        <FormControl component="label" className="field"><Typography component="span" variant="inherit">{"Mistakes and edge cases"}</Typography><InputBase name="mistakes" value={fields.mistakes} onChange={event => change('mistakes', event.target.value)} slotProps={{ input: { "maxLength": 3000 } }} /></FormControl>
        {save.error ? <Alert severity="error" className="error">{save.error}</Alert> : null}
        <Box className="row"><MuiButton variant="contained" className="button primary" type="submit" disabled={save.pending || pending}>Save solution version</MuiButton>
          {view && <MuiButton variant="outlined" className="button" type="button" disabled={save.pending} onClick={() => { setDraft(null); save.setError(''); }}>Cancel</MuiButton>}</Box>
      </> : view && <>
        {view.complexity && <Typography component="p" variant="inherit" className="muted">{view.complexity}</Typography>}{view.explanation && <Typography component="p" variant="inherit" className="prewrap">{view.explanation}</Typography>}{view.mistakes && <Typography component="p" variant="inherit">{view.mistakes}</Typography>}
        {view.submissionId && <Box className="row">{<MuiButton variant="outlined" href={`https://leetcode.com/submissions/detail/${view.submissionId}/`} className="button" target="_blank" rel="noopener noreferrer">View accepted submission<MuiIcon aria-hidden="true" sx={{ fontSize: 13 }}>{'open_in_new'}</MuiIcon></MuiButton>}</Box>}
      </>}
    </Box>
    {remote.error ? <Alert severity="error" className="error" action={remote.refresh ? <MuiButton color="inherit" onClick={remote.refresh}>Retry</MuiButton> : null}>{remote.error}</Alert> : null}
    {!nativeProblem && (<MuiButton variant="outlined" href={`https://leetcode.com/problems/${problem.id}/submissions/`} className="button" target="_blank" rel="noopener noreferrer">View LeetCode submissions<MuiIcon aria-hidden="true" sx={{ fontSize: 13 }}>{'open_in_new'}</MuiIcon></MuiButton>)}
  </Paper>;
}

function ProblemDetail({ problem, tab, onClose }) {
  const { state, user, act, simple, pending } = useApp();
  const record = state.practice[problem.id] ?? { status: statuses[0], attempts: [], solutions: [] };
  const neetcodeProblem = neetcodeProblemById.get(problem.id);
  const nativeProblem = neetcodeProblem?.neetcodeOnly || record.neetcode?.native;
  const provider = tab === 'neetcode' || nativeProblem ? 'neetcode' : 'leetcode';
  const status = practiceStatus(state.practice, neetcodeProblem ?? problem);
  const attemptKey = useRef(id());
  const [historyPage, setHistoryPage] = useState(0);
  const history = useRemote(user && state.connectors.leetcode?.handle && !nativeProblem ?
    `/practice/leetcode/history/${problem.id}?page=${historyPage}` : null);
  const [attemptStatus, setAttemptStatus] = useState('');
  const attempt = useSubmit(async event => {
    const markSolved = event.type === 'click';
    const values = markSolved ? { provider, status: 'Solved' } : { ...formValues(event), status: attemptStatus || status };
    const item = { ...values, id: problem.id, minutes: Number(values.minutes ?? 0) };
    await act({ type: 'attempt', item, requestId: attemptKey.current }, { message: markSolved ? 'Problem marked solved.' : 'Attempt recorded.' });
    if (markSolved) setAttemptStatus('');
    attemptKey.current = id();
  });
  const submissions = Object.entries(record.leetcode?.submissions ?? {}).sort(([, a], [, b]) => b.localeCompare(a));
  return <> <Box component="header" className="page-heading"><Box><Typography component="div" variant="inherit" className="eyebrow">{"Practice"}</Typography><Typography component="h1" variant="inherit">{problem.title}</Typography><Typography component="p" variant="inherit">{problem.topic || 'Personal practice'}</Typography></Box>{<MuiButton variant="outlined" className="button" type="submit" onClick={onClose}>Back to tracker</MuiButton>}</Box>
    <Box className="stack"><Paper component="section" elevation={0} className="panel"><Box className="between"><Box className="row">{problem.difficulty && <MuiChip size="small" className="badge" label={<> {problem.difficulty}</>} />}<MuiChip size="small" className={"badge " + (statusTone(status))} label={<> {trackerStatus(state, problem)}</>} /></Box>
      <ToggleButton value="toggle" className="button" type="submit" onClick={() => simple({ type: 'problem-save', id: problem.id, saved: !record.saved })} selected={Boolean(record.saved)}><MuiIcon aria-hidden="true" sx={{ fontSize: 15 }}>{'bookmark_border'}</MuiIcon> {record.saved ? 'Saved' : 'Save problem'}</ToggleButton></Box>
      <Box className="row problem-links">{(problem.url || 'https://leetcode.com/problems/' + problem.id + '/') && <MuiButton variant="outlined" href={problem.url || 'https://leetcode.com/problems/' + problem.id + '/'} className="button primary" target="_blank" rel="noopener noreferrer">Open on {nativeProblem ? 'NeetCode' : 'LeetCode'}<MuiIcon aria-hidden="true" sx={{ fontSize: 13 }}>{'open_in_new'}</MuiIcon></MuiButton>}{(neetcodeProblem?.neetcodeURL || connectors.neetcode.home) && <MuiButton variant="outlined" href={neetcodeProblem?.neetcodeURL || connectors.neetcode.home} className="button" target="_blank" rel="noopener noreferrer">{neetcodeProblem?.neetcodeURL ? 'Open on NeetCode' : 'NeetCode roadmap'}<MuiIcon aria-hidden="true" sx={{ fontSize: 13 }}>{'open_in_new'}</MuiIcon></MuiButton>}
        {state.revision?.items.some(item => item.id === problem.id && item.status === 'queued') ? <MuiButton variant="outlined" className="button" component={RouterLink} to="/app/revision">Open revision</MuiButton>
          : <MuiButton variant="outlined" className="button" type="submit" disabled={pending} onClick={() => simple({ type: 'revision-add', id: problem.id, title: problem.title }, { message: 'Added to your revision queue.' })}>Add to revision</MuiButton>}
        {status !== 'Solved' && <MuiButton variant="outlined" className="button" type="submit" onClick={attempt.submit} disabled={attempt.pending || pending}>Mark solved</MuiButton>}</Box></Paper>
      <Box className="grid two">
        <Paper component="section" elevation={0} className="panel"><Box className="section-title"><Typography component="h2" variant="inherit">Log an attempt</Typography></Box><Box component="form" className="form-stack" onSubmit={attempt.submit}>
          <Box className="form-grid"><FormControl component="label" className="field"><Typography component="span" variant="inherit">{"Platform"}</Typography><NativeSelect disableUnderline name="provider" defaultValue={provider}>{!nativeProblem && <option value="leetcode">LeetCode</option>}<option value="neetcode">NeetCode</option></NativeSelect></FormControl><FormControl component="label" className="field"><Typography component="span" variant="inherit">{"Status"}</Typography><NativeSelect disableUnderline name="status" value={attemptStatus || status} onChange={event => setAttemptStatus(event.target.value)}>{statuses.map(status => <option key={status}>{status}</option>)}</NativeSelect></FormControl></Box>
          <Box className="form-grid"><FormControl component="label" className="field"><Typography component="span" variant="inherit">{"Minutes spent"}</Typography><InputBase type="number" name="minutes" defaultValue="0" required slotProps={{ input: { "min": 0, "max": 240 } }} /></FormControl><FormControl component="label" className="field"><Typography component="span" variant="inherit">{"Confidence"}</Typography><NativeSelect disableUnderline name="confidence">{['Independent', 'With hints', 'Reviewed solution'].map(item => <option key={item}>{item}</option>)}</NativeSelect></FormControl></Box>
          <FormControl component="label" className="field"><Typography component="span" variant="inherit">{"What did you learn?"}</Typography><InputBase multiline name="notes" slotProps={{ input: { "maxLength": 4000 } }} /></FormControl>
          {attempt.error ? <Alert severity="error" className="error">{attempt.error}</Alert> : null}<MuiButton variant="contained" className="button primary" type="submit" disabled={attempt.pending || pending}>Log attempt</MuiButton>
        </Box></Paper>
        <SolutionPanel problem={problem} record={record} nativeProblem={nativeProblem} />
      </Box>
      <Paper component="section" elevation={0} className="panel"><Box className="section-title"><Typography component="h2" variant="inherit">Attempt history</Typography></Box>{record.attempts.map(item => <Box className="list-row" key={item.id}><Box><Typography component="strong" variant="inherit">{item.status} · {connectors[item.provider].name}</Typography><Typography component="small" variant="inherit">{item.source === 'imported' ? 'Imported' : 'Self-reported'} · {item.confidence} · {item.minutes} min</Typography>{item.notes && <Typography component="p" variant="inherit">{item.notes}</Typography>}</Box><Box component="time">{dateText(item.date || item.updatedAt)}</Box></Box>)}
      {history.data?.items?.length ? history.data.items.map(item => <Box className="list-row" key={item.id}>
        <Box><Typography component="strong" variant="inherit">{item.status} · LeetCode</Typography><Typography component="small" variant="inherit">{[item.language, item.runtime, item.memory].filter(Boolean).join(' · ')}</Typography></Box><Box component="time" dateTime={item.at}>{dateText(item.at)}</Box>
      </Box>) : submissions.map(([id, at]) => <Box className="list-row" key={id}><Box><Typography component="strong" variant="inherit">Solved · LeetCode</Typography><Typography component="small" variant="inherit">Accepted submission</Typography></Box><Box component="time" dateTime={at}>{dateText(at)}</Box></Box>)}
      {(historyPage > 0 || history.data?.hasMore) && <Box className="row">
        <MuiButton variant="outlined" className="button" type="submit" disabled={historyPage === 0 || history.loading} onClick={() => setHistoryPage(page => page - 1)}>Newer submissions</MuiButton>
        <MuiButton variant="outlined" className="button" type="submit" disabled={!history.data?.hasMore || history.loading} onClick={() => setHistoryPage(page => page + 1)}>Older submissions</MuiButton>
      </Box>}
      {history.error ? <Alert severity="error" className="error" action={history.refresh ? <MuiButton color="inherit" onClick={history.refresh}>Retry</MuiButton> : null}>{history.error}</Alert> : null}
      {record.neetcode?.solved && <Box className="list-row"><Box><Typography component="strong" variant="inherit">Solved · NeetCode</Typography><Typography component="small" variant="inherit">Imported completion</Typography></Box></Box>}
      {!history.loading && !history.data?.items?.length && !record.attempts.length && !submissions.length && !record.neetcode?.solved && <Box className="empty"><Typography component="strong" variant="inherit">{"No attempts logged"}</Typography>{(record.leetcode?.status && `LeetCode reports this problem as ${record.leetcode.status.toLowerCase()}.`) && <Typography component="p" variant="inherit">{record.leetcode?.status && `LeetCode reports this problem as ${record.leetcode.status.toLowerCase()}.`}</Typography>}</Box>}</Paper>
    </Box>
  </>;
}

export function CodingTracker() {
  const { state, act } = useApp();
  const [params, setParams] = useSearchParams();
  const view = params.get('view');
  const tab = view === 'neetcode' || view === 'saved' ? view : 'leetcode';
  const collection = neetcodeCollection(params.get('collection'));
  const viewParams = tab === 'neetcode' ? { view: tab, collection: collection.id } : tab === 'saved' ? { view: tab } : { view: 'leetcode' };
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
    setParams({ view: next });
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
    const reflection = state.practice[slug]?.reflection;
    return { id: slug, title: reflection?.title || leetcode?.title || problem.title, topic: reflection?.pattern || leetcode?.topics?.[0] || neetcode?.topic || 'Imported',
      difficulty: leetcode?.difficulty || '', url: reflection?.url || (neetcode?.native ? `https://neetcode.io/problems/${titleSlug}/question` : undefined) };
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
  return <> <Box component="header" className="page-heading"><Box><Typography component="div" variant="inherit" className="eyebrow">{"Workspace"}</Typography><Typography component="h1" variant="inherit">{"Practice"}</Typography><Typography component="p" variant="inherit">{"Track LeetCode and NeetCode progress in one practice journal."}</Typography></Box>{<MuiButton variant="outlined" className="button practice-connectors" component={RouterLink} to="/app/settings"><MuiIcon aria-hidden="true" sx={{ fontSize: 15 }}>{'link'}</MuiIcon> Practice connectors</MuiButton>}</Box>
    <Box className="stack"><Box className="grid four practice-metrics">
      <Paper component="section" elevation={0} className="panel metric"><Box className="metric-top"><Typography component="span" variant="inherit">{profileTotals ? 'LeetCode solved' : 'Tracked solved'}</Typography><Box component="span" className="metric-icon violet"><MuiIcon aria-hidden="true" sx={{ fontSize: 16 }}>{"code"}</MuiIcon></Box></Box><Typography component="strong" variant="inherit">{profileTotals?.solved ?? solved.length}</Typography><Typography component="small" variant="inherit">{profileTotals ? 'Linked LeetCode profile' : 'Unique problems across both platforms'}</Typography></Paper>
      {practiceDifficulties.map((value, index) => <Paper component="section" elevation={0} className="panel metric" key={value}><Box className="metric-top"><Typography component="span" variant="inherit">{value}</Typography><Box component="span" className={"metric-icon " + (['green', 'amber', 'blue'][index])}><MuiIcon aria-hidden="true" sx={{ fontSize: 16 }}>{"terminal"}</MuiIcon></Box></Box><Typography component="strong" variant="inherit">{profileTotals ? profileTotals.solvedByDifficulty?.[value] ?? '—' : solved.filter(item => item.difficulty === value).length}</Typography><Typography component="small" variant="inherit">{profileTotals ? 'Solved on LeetCode' : 'Solved in the tracker'}</Typography></Paper>)}
    </Box>
    {profileTotals && <Typography component="small" variant="inherit" className="muted">{solved.length} solved in the tracker across both platforms.
      {!profileTotals.solvedByDifficulty && ' Select Sync practice to load the LeetCode difficulty breakdown.'}</Typography>}
    <Paper component="section" elevation={0} className="panel practice-tracker"><Box className="section-title"><Typography component="h2" variant="inherit">Problem tracker</Typography></Box>
      <Accordion className="practice-tools" defaultExpanded={showDesktopTools || params.get('sync') === '1'}><AccordionSummary><MuiIcon aria-hidden="true" sx={{ fontSize: 16 }}>{'link'}</MuiIcon> Platform links and sync <MuiIcon aria-hidden="true" sx={{ fontSize: 16 }}>{'expand_more'}</MuiIcon></AccordionSummary><AccordionDetails sx={{ p: 0 }}>
      <PracticeSync />
      {tab === 'leetcode' && <Box className="row provider-strip">{(connectors.leetcode.signIn) && <MuiButton variant="outlined" href={connectors.leetcode.signIn} className="button" target="_blank" rel="noopener noreferrer">Sign in to LeetCode<MuiIcon aria-hidden="true" sx={{ fontSize: 13 }}>{'open_in_new'}</MuiIcon></MuiButton>}{(state.connectors.leetcode?.url || connectors.leetcode.home) && <MuiButton variant="outlined" href={state.connectors.leetcode?.url || connectors.leetcode.home} className="button" target="_blank" rel="noopener noreferrer">{state.connectors.leetcode?.url ? 'View LeetCode profile' : 'Browse LeetCode problems'}<MuiIcon aria-hidden="true" sx={{ fontSize: 13 }}>{'open_in_new'}</MuiIcon></MuiButton>}</Box>}
      {tab === 'neetcode' && <Box className="row provider-strip">{(connectors.neetcode.signIn) && <MuiButton variant="outlined" href={connectors.neetcode.signIn} className="button" target="_blank" rel="noopener noreferrer">Sign in to NeetCode<MuiIcon aria-hidden="true" sx={{ fontSize: 13 }}>{'open_in_new'}</MuiIcon></MuiButton>}{(collection.url) && <MuiButton variant="outlined" href={collection.url} className="button" target="_blank" rel="noopener noreferrer">Open on NeetCode<MuiIcon aria-hidden="true" sx={{ fontSize: 13 }}>{'open_in_new'}</MuiIcon></MuiButton>}</Box>}
      <MuiButton variant="outlined" className="button practice-import" type="submit" aria-expanded={showImport} onClick={() => setShowImport(value => !value)}><MuiIcon aria-hidden="true" sx={{ fontSize: 15 }}>{'upload_file'}</MuiIcon> Import progress</MuiButton>
      {showImport && <Box component="form" className="form-stack import-box" onSubmit={importForm.submit}><Typography component="p" variant="inherit" className="muted">Import structured records you’re allowed to export. Imported progress is marked as imported.</Typography><Box className="form-grid"><FormControl component="label" className="field"><Typography component="span" variant="inherit">{"JSON records"}</Typography><InputBase type="file" name="records" required slotProps={{ input: { "accept": ".json,application/json" } }} /></FormControl><FormControl component="label" className="field"><Typography component="span" variant="inherit">{"Default platform"}</Typography><NativeSelect disableUnderline name="provider" defaultValue={tab === 'neetcode' ? 'neetcode' : 'leetcode'}><option value="leetcode">LeetCode</option><option value="neetcode">NeetCode</option></NativeSelect></FormControl></Box>
        {importForm.error ? <Alert severity="error" className="error">{importForm.error}</Alert> : null}<Box className="row"><MuiButton variant="contained" className="button primary" type="submit" disabled={importForm.pending}>Import records</MuiButton><MuiButton variant="outlined" className="button" type="button" onClick={() => downloadJSON('devorbit-progress-example.json', { records: [{ slug: 'two-sum', status: 'Solved', provider: 'leetcode', minutes: 25, confidence: 'Independent' }] })}>Download format example</MuiButton></Box></Box>}
      </AccordionDetails></Accordion>
      <ToggleButtonGroup exclusive aria-label="Practice views" className="tabs" value={tab} onChange={(_, next) => { if (next !== null) (setTab)(next); }}>{([[ 'leetcode', 'LeetCode' ], [ 'neetcode', 'NeetCode' ], [ 'saved', 'Saved' ]]).map(item => { const [key, label] = Array.isArray(item) ? item : [item, item]; return <ToggleButton key={key} value={key} className={key === tab ? "tab selected" : "tab"}>{label}</ToggleButton>; })}</ToggleButtonGroup>
      {tab === 'neetcode' && <Box className="row provider-strip"><NeetCodeCollectionPicker value={collection.id} onChange={setCollection} />
        <Box component="span" className="muted">{trackerProblems.filter(item => problemStatus(item) === 'Solved').length}/{trackerProblems.length} solved</Box>
        <MuiButton variant="outlined" className="button" component={RouterLink} to={'/app/roadmaps?collection=' + collection.id}>View roadmap</MuiButton></Box>}
      <Box className="practice-search"><FormLabel component="label" className="search-field"><MuiIcon aria-hidden="true" sx={{ fontSize: 17 }}>{'search'}</MuiIcon><InputBase type="search" placeholder="Find a problem…" value={query} onChange={e => setQuery(e.target.value)} slotProps={{ input: { "aria-label": "Find a problem" } }} /></FormLabel>
      <Accordion className="practice-filter-options" defaultExpanded={showDesktopTools}><AccordionSummary><MuiIcon aria-hidden="true" sx={{ fontSize: 16 }}>{'tune'}</MuiIcon> Filters <MuiIcon aria-hidden="true" sx={{ fontSize: 15 }}>{'expand_more'}</MuiIcon></AccordionSummary><AccordionDetails sx={{ p: 0 }}>
        <Box className="filter-row">
        <NativeSelect disableUnderline value={topic} onChange={e => setTopic(e.target.value)} inputProps={{ "aria-label": "Pattern" }}><option value="">All patterns</option>{[...new Set(trackerProblems.map(item => item.topic))].map(item => <option key={item}>{item}</option>)}</NativeSelect>
        <NativeSelect disableUnderline value={difficulty} onChange={e => setDifficulty(e.target.value)} inputProps={{ "aria-label": "Difficulty" }}><option value="">Any difficulty</option>{['Easy', 'Medium', 'Hard'].map(item => <option key={item}>{item}</option>)}</NativeSelect>
        <NativeSelect disableUnderline value={status} onChange={e => setStatus(e.target.value)} inputProps={{ "aria-label": "Status" }}><option value="">Any status</option>{statusFilters.map(item => <option key={item}>{item}</option>)}</NativeSelect>
        <NativeSelect disableUnderline value={sort} onChange={e => setSort(e.target.value)} inputProps={{ "aria-label": "Sort" }}><option value="topic">Sort by pattern</option><option value="title">Sort by name</option></NativeSelect></Box>
      </AccordionDetails></Accordion></Box>
      {list.length ? <><TableContainer className="table-scroller practice-table"><Table><TableHead><TableRow><TableCell>Problem</TableCell><TableCell>Pattern</TableCell><TableCell>Difficulty</TableCell><TableCell>Status</TableCell><TableCell>Practice</TableCell></TableRow></TableHead><TableBody>{visible.map(item => {
        const status = problemStatus(item);
        return <TableRow key={item.id}><TableCell><MuiLink component={RouterLink} underline="none" to={problemURL(item.id)}>{item.title}</MuiLink></TableCell><TableCell>{item.topic}</TableCell><TableCell>{item.difficulty || '—'}</TableCell><TableCell><MuiChip size="small" className={"badge " + (statusTone(status))} label={<> {status}</>} /></TableCell><TableCell><MuiButton variant="text" className="button text" component={RouterLink} to={problemURL(item.id)}>Open <MuiIcon aria-hidden="true" sx={{ fontSize: 14 }}>{'north_east'}</MuiIcon></MuiButton></TableCell></TableRow>;
      })}</TableBody></Table></TableContainer>
      <Box component="ul" className="practice-cards">{visible.map(item => {
        const status = problemStatus(item);
        return <Box component="li" key={item.id}><MuiLink component={RouterLink} underline="none" to={problemURL(item.id)}><Box component="span" className="mini-icon"><MuiIcon aria-hidden="true" sx={{ fontSize: 18 }}>{'code'}</MuiIcon></Box><Box component="span" className="practice-card-title"><Typography component="strong" variant="inherit">{item.title}</Typography><Typography component="small" variant="inherit">{[item.topic, item.difficulty].filter(Boolean).join(' · ')}</Typography></Box><MuiChip size="small" className={"badge " + (statusTone(status))} label={<> {status}</>} /><MuiIcon aria-hidden="true" sx={{ fontSize: 16 }}>{'chevron_right'}</MuiIcon></MuiLink></Box>;
      })}</Box>{list.length > visible.length && <Box className="row"><Typography component="small" variant="inherit" className="muted">Showing {visible.length} of {list.length} problems</Typography><MuiButton variant="outlined" className="button" type="submit" onClick={() => setDisplayLimit(limit => limit + practicePageSize)}>Show more problems</MuiButton></Box>}</> : <Box className="empty"><Typography component="strong" variant="inherit">{"No problems match"}</Typography><Typography component="p" variant="inherit">{"Try a different filter or save a problem to review later."}</Typography></Box>}
    </Paper></Box>
  </>;
}

export { default as Roadmaps } from './roadmap-design.jsx';

export { default as Vault } from './vault-design.jsx';

export { Revision } from './daily-revision.jsx';

export { default as Projects } from './projects-design.jsx';

export { default as Library } from './library-design.jsx';

export { default as GithubExplore } from './github-design.jsx';

export { default as Mentor } from './mentor-design.jsx';

export { PracticeHub as Coding } from './practice-hub.jsx';
