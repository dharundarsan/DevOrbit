import React, { useMemo, useRef, useState } from 'react';
import { Platform, Text, View } from 'react-native';
import { setStringAsync } from 'expo-clipboard';
import { useIsFocused } from '@react-navigation/native';
import { connectors, problems, roadmap, tracks } from '../../shared/catalog.js';
import { neetcodeCollection, neetcodeCollections, neetcodeProblemById } from '../../shared/neetcode.js';
import { localDay, practiceStatus, solutionCodeLimit, statuses } from '../../shared/model.js';
import { leetcodeCapture, neetcodeCapture } from '../../shared/practice.js';
import { desktopPracticeURL, openLink, query } from './api';
import { pickJSON } from './files';
import { HeaderTools, destination } from './learning';
import { useRemote, useWorkspace } from './state';
import { useTheme } from './theme';
import { Actions, Body, Button, Card, Empty, Field, Hero, Icon, IconButton, Label, Metrics, Muted, Notice, Page, Pill, Progress, Remote, Row, SearchField, Section, Segments, Select, Sheet, Title, useAction } from './ui';

const levels = ['Any difficulty', 'Easy', 'Medium', 'Hard'];
const providers = ['leetcode', 'neetcode'];
const titleOf = id => id.replace(/^(?:neetcode-)/, '').split('-').map(word => word[0]?.toUpperCase() + word.slice(1)).join(' ');
const codeFont = Platform.select({ ios: 'Menlo', android: 'monospace', default: 'Consolas, monospace' });
const sameDate = input => input ? new Date(input).toLocaleDateString() : '';

export function lookupProblem(state, id) {
  return neetcodeProblemById.get(id) ?? problems.find(item => item.id === id) ?? {
    id, title: state.practice[id]?.leetcode?.title || titleOf(id), topic: state.practice[id]?.neetcode?.topic || 'Personal practice',
    difficulty: state.practice[id]?.leetcode?.difficulty, neetcodeOnly: state.practice[id]?.neetcode?.native,
    url: id.startsWith('neetcode-') ? `https://neetcode.io/problems/${id.slice(9)}/question` : `https://leetcode.com/problems/${id}/`,
  };
}

export function PracticeScreen({ navigation, route }) {
  const { state, act } = useWorkspace();
  const action = useAction();
  const [view, setView] = useState(route.params?.view ?? 'LeetCode');
  const [collectionId, setCollection] = useState('neetcode150');
  const [search, setSearch] = useState('');
  const [difficulty, setDifficulty] = useState(levels[0]);
  const [status, setStatus] = useState('Any status');
  const [topic, setTopic] = useState('Any topic');
  const [take, setTake] = useState(25);
  const [filter, setFilter] = useState(false);
  const collection = neetcodeCollection(collectionId);
  const records = state.practice;
  const all = useMemo(() => {
    const slugs = new Set([...problems.map(problem => problem.id), ...Object.keys(records)]);
    return [...slugs].map(id => lookupProblem(state, id));
  }, [records, state]);
  const source = view === 'NeetCode' ? collection.problems : view === 'Saved' ? all.filter(problem => state.practice[problem.id]?.saved) : all.filter(problem => !problem.neetcodeOnly);
  const matches = source.filter(problem => `${problem.title} ${problem.topic}`.toLowerCase().includes(search.trim().toLowerCase())
    && (difficulty === levels[0] || difficulty === problem.difficulty) && (status === 'Any status' || practiceStatus(records, problem) === status)
    && (topic === 'Any topic' || problem.topic === topic));
  const completed = all.filter(problem => practiceStatus(records, problem) === 'Solved').length;
  const lcTotal = state.connectors.leetcode?.progressTotals?.solved;
  const next = problem => navigation.navigate('Problem', { id: problem.id, provider: view === 'NeetCode' ? 'neetcode' : 'leetcode' });
  const recommended = source.find(problem => practiceStatus(records, problem) !== 'Solved');
  return <Page main trailing={<HeaderTools navigation={navigation} />}>
    <Title subtitle="Log attempts, compare solutions, and return to problems worth revisiting.">Coding Practice</Title>
    <Metrics items={[[lcTotal ?? completed, lcTotal != null ? 'LeetCode solved' : 'Tracked solves'], [all.filter(problem => practiceStatus(records, problem) === 'Practicing').length, 'Practicing'], [Object.values(records).filter(item => item.saved).length, 'Saved']]} />
    {recommended && view === 'LeetCode' && !search && <Hero label="Recommended problem" title={recommended.title} description={`${recommended.topic} · ${recommended.difficulty ?? 'Practice'}`} icon="code">
      <Button onPress={() => next(recommended)} icon="arrow">Open problem</Button></Hero>}
    <Segments items={['LeetCode', 'NeetCode', 'Saved']} value={view} onChange={value => { setView(value); setTake(25); setTopic('Any topic'); }} />
    {view === 'NeetCode' && <Select label="NeetCode collection" items={neetcodeCollections.map(item => item.id)} value={collection.id}
      onChange={value => { setCollection(value); setTopic('Any topic'); setTake(25); }} format={id => neetcodeCollection(id).name} />}
    <SearchField placeholder="Find a problem" value={search} onChangeText={value => { setSearch(value); setTake(25); }} />
    <Actions><Button variant="secondary" icon="filter" onPress={() => setFilter(true)}>Filters</Button>
      <Button variant="quiet" icon="link" onPress={() => navigation.navigate('PracticeSync')}>Practice sync</Button></Actions>
    {action.error && <Notice error>{action.error}</Notice>}
    <Section title={view === 'Saved' ? 'Saved problems' : `${matches.length} problems`}>
      {matches.slice(0, take).map(problem => <Row key={problem.id} icon="terminal" title={problem.title} description={`${problem.topic} · ${problem.difficulty ?? 'Unrated'}`}
        trailing={practiceStatus(records, problem)} onPress={() => next(problem)} />)}
      {!matches.length && <Empty icon="practice" title="No matching problems" description="Try a different filter or save a problem to revisit it." />}
      {matches.length > take && <Button variant="secondary" onPress={() => setTake(take + 25)}>Show more problems</Button>}
    </Section>
    {filter && <Sheet title="Practice filters" onClose={() => setFilter(false)} dock={<Button onPress={() => { setTake(25); setFilter(false); }}>Apply filters</Button>}>
      <Select inline label="Difficulty" items={levels} value={difficulty} onChange={setDifficulty} />
      <Select inline label="Status" items={['Any status', ...statuses]} value={status} onChange={setStatus} />
      <Select inline label="Topic" items={['Any topic', ...new Set(source.map(problem => problem.topic).filter(Boolean))]} value={topic} onChange={setTopic} />
    </Sheet>}
  </Page>;
}

export function ProblemScreen({ navigation, route }) {
  const { state, act } = useWorkspace();
  const id = route.params?.id;
  const problem = lookupProblem(state, id);
  const status = practiceStatus(state.practice, problem);
  const record = state.practice[id];
  const [attemptOpen, setAttemptOpen] = useState(false);
  const [provider, setProvider] = useState(problem.neetcodeOnly ? 'neetcode' : route.params?.provider || 'leetcode');
  const [outcome, setOutcome] = useState(status === 'Not started' ? 'Practicing' : status);
  const [minutes, setMinutes] = useState('15');
  const [confidence, setConfidence] = useState('Independent');
  const [notes, setNotes] = useState('');
  const [date, setDate] = useState('');
  const requestId = useRef(null);
  const action = useAction();
  const save = () => action.run(async () => {
    requestId.current ??= globalThis.crypto.randomUUID();
    await act({ type: 'attempt', requestId: requestId.current, item: { id, provider, status: outcome, minutes: Number(minutes), confidence, notes, ...(date.trim() && { date: date.trim() }) } });
    requestId.current = null;
    setAttemptOpen(false); setNotes(''); setDate('');
    navigation.navigate('AttemptHistory', { id });
  });
  return <Page navigation={navigation} title="Problem" trailing={<IconButton name="save" label={record?.saved ? 'Remove saved problem' : 'Save problem'} selected={Boolean(record?.saved)}
    onPress={() => action.run(() => act({ type: 'problem-save', id, saved: !record?.saved }))} />}
    dock={<Button icon="plus" onPress={() => { action.setError(''); setAttemptOpen(true); }}>Log attempt</Button>}>
    <Title compact label={problem.topic} subtitle="Keep the reasoning that made the solution click.">{problem.title}</Title>
    <Actions>{problem.difficulty && <Pill>{problem.difficulty}</Pill>}<Pill>{status}</Pill></Actions>
    {action.error && !attemptOpen && <Notice error>{action.error}</Notice>}
    <Section title="Your practice">
      <Row icon="history" title="Attempt history" description={`${record?.attempts?.length ?? 0} logged attempts`} onPress={() => navigation.navigate('AttemptHistory', { id })} />
      <Row icon="code" title="Solution versions" description="Compare saved and accepted solutions" onPress={() => navigation.navigate('Solutions', { id })} />
      <Row icon="mentor" title="Ask for a hint" description="Get a nudge before looking at a solution" onPress={() => navigation.navigate('Mentor', { topic: problem.title })} />
    </Section>
    <Section title="Practice providers">
      <Row icon="external" title={`Open on ${problem.neetcodeOnly ? 'NeetCode' : 'LeetCode'}`} onPress={() => action.run(() => openLink(problem.url))} />
      {!problem.neetcodeOnly && <Row icon="external" title="NeetCode" onPress={() => action.run(() => openLink(problem.neetcodeURL || connectors.neetcode.home))} />}
    </Section>
    {attemptOpen && <Sheet title="Log attempt" onClose={() => { if (!action.busy) setAttemptOpen(false); }} dock={<Button icon="check" busy={action.busy} onPress={save}>Save attempt</Button>}>
      {!problem.neetcodeOnly && <Select inline label="Provider" value={provider} items={providers} onChange={setProvider} format={key => connectors[key].name} />}
      <Select inline label="Outcome" value={outcome} items={statuses} onChange={setOutcome} />
      <Field label="Minutes spent" value={minutes} onChangeText={setMinutes} keyboardType="number-pad" maxLength={3} />
      <Select inline label="Confidence" value={confidence} items={['Independent', 'With hints', 'Reviewed solution']} onChange={setConfidence} />
      <Field label="Attempt date (optional)" placeholder="YYYY-MM-DD" value={date} onChangeText={setDate} maxLength={10} />
      <Field label="What did you learn?" value={notes} onChangeText={setNotes} multiline maxLength={4000} />
      {action.error && <Notice error>{action.error}</Notice>}
    </Sheet>}
  </Page>;
}

export function AttemptHistoryScreen({ navigation, route }) {
  const { state, user } = useWorkspace();
  const id = route.params.id;
  const problem = lookupProblem(state, id);
  const record = state.practice[id];
  const [page, setPage] = useState(0);
  const focus = useIsFocused();
  const linked = Boolean(user && state.connectors.leetcode?.handle && !problem.neetcodeOnly);
  const remote = useRemote(linked ? query(`/practice/leetcode/history/${encodeURIComponent(id)}`, { page }) : null, { enabled: focus });
  const fallback = Object.entries(record?.leetcode?.submissions ?? {}).map(([id, at]) => ({ id, at, status: 'Accepted' }));
  const synced = remote.data?.items?.length ? remote.data.items : page === 0 ? fallback : [];
  return <Page navigation={navigation} title="Attempt history">
    <Title compact subtitle={problem.title}>Attempt history</Title>
    <Section title="Personal attempts">{record?.attempts?.length ? record.attempts.map(item => <Card key={item.id}>
      <Row icon="pen" title={`${item.status} · ${connectors[item.provider].name}`} description={`${item.source === 'imported' ? 'Imported' : 'Self-reported'} · ${item.minutes} min · ${item.confidence}`} />
      {item.notes ? <Body>{item.notes}</Body> : null}<Muted>{item.date || sameDate(item.updatedAt)}</Muted>
    </Card>) : <Muted>Attempts you log appear here.</Muted>}</Section>
    <Section title="Provider history">
      <Remote result={remote}>{() => null}</Remote>
      {synced.map(item => <Row key={item.id} icon={item.status === 'Accepted' ? 'done' : 'history'} title={`${item.status} · LeetCode`}
        description={[sameDate(item.at), item.language, item.runtime, item.memory].filter(Boolean).join(' · ')} />)}
      {record?.neetcode?.solved && <Row icon="done" title="Solved · NeetCode" description="Imported completion" />}
      {!synced.length && !record?.neetcode?.solved && !remote.loading && <Muted>No synced submissions for this view.</Muted>}
      <Actions>{page > 0 && <Button variant="secondary" onPress={() => setPage(page - 1)}>Newer submissions</Button>}
        {remote.data?.hasMore && <Button variant="secondary" onPress={() => setPage(page + 1)}>Older submissions</Button>}</Actions>
    </Section>
  </Page>;
}

const emptySolution = { language: 'JavaScript', complexity: '', code: '', explanation: '', mistakes: '' };
const highlighted = /("(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|\b(?:function|return|const|let|var|for|while|if|else|new|def|class|import|from|public|static|int|void|try|catch|async|await|true|false|null)\b|\b\d+(?:\.\d+)?\b)/g;
function CodeView({ code }) {
  const { color } = useTheme();
  return <Text selectable accessibilityLabel="Solution code" style={{ color: color.code, fontFamily: codeFont, lineHeight: 21, fontSize: 13 }}>
    {code.split(highlighted).map((part, i) => i % 2 ? <Text key={i} style={{ color: /^['"\d]/.test(part) ? color.literal : color.keyword }}>{part}</Text> : part)}
  </Text>;
}

export function SolutionsScreen({ navigation, route }) {
  const { state, user } = useWorkspace();
  const id = route.params.id;
  const problem = lookupProblem(state, id);
  const record = state.practice[id];
  const focused = useIsFocused();
  const remote = useRemote(user && state.connectors.leetcode?.handle && !problem.neetcodeOnly ? `/practice/leetcode/history/${encodeURIComponent(id)}/solution` : null, { enabled: focused });
  const synced = [record?.leetcode?.solution, remote.data?.solution].filter(Boolean).sort((a, b) => Date.parse(b.at) - Date.parse(a.at))[0];
  const versions = (record?.solutions ?? []).map((entry, i, items) => ({ ...entry, label: `Version ${items.length - i}` }));
  if (synced) versions.unshift({ ...synced, id: `accepted-${synced.submissionId}`, label: 'Accepted on LeetCode' });
  const [selected, setSelected] = useState('');
  const displayed = versions.find(version => version.id === selected) ?? versions[0];
  const action = useAction();
  return <Page navigation={navigation} title="Solutions" dock={<Button icon="plus" onPress={() => navigation.navigate('SolutionEdit', { id })}>New solution version</Button>}>
    <Title compact subtitle={problem.title}>Solution versions</Title>
    <Remote result={remote}>{() => null}</Remote>
    {displayed ? <><Select label="Compare versions" value={displayed.id} items={versions.map(version => version.id)} onChange={setSelected}
      format={id => { const version = versions.find(item => item.id === id); return `${version.label} · ${version.language}`; }} />
      <Card emphasized><Label>{displayed.language}</Label><CodeView code={displayed.code} /></Card>
      {displayed.complexity && <Pill>{displayed.complexity}</Pill>}
      {displayed.explanation && <Section title="Reasoning"><Body>{displayed.explanation}</Body></Section>}
      {displayed.mistakes && <Section title="Edge cases"><Body>{displayed.mistakes}</Body></Section>}
      <Actions>
        <Button variant="secondary" icon="copy" onPress={() => navigation.navigate('SolutionEdit', { id, template: displayed })}>Use as starting point</Button>
        {displayed.submissionId && <Button variant="quiet" icon="external" onPress={() => action.run(() => openLink(`https://leetcode.com/submissions/detail/${displayed.submissionId}/`))}>View accepted submission</Button>}
      </Actions>
    </> : <Empty icon="code" title="No saved solutions" description="Add a version with code and your explanation." />}
    {!problem.neetcodeOnly && <Button variant="secondary" icon="repeat" onPress={() => navigation.navigate('PracticeSync', { slug: id })}>Sync LeetCode status or code</Button>}
    {action.error && <Notice error>{action.error}</Notice>}
  </Page>;
}

export function SolutionEditScreen({ navigation, route }) {
  const { act, state } = useWorkspace();
  const { id, template } = route.params;
  const [form, setForm] = useState(() => Object.fromEntries(Object.entries(emptySolution).map(([key, value]) => [key, template?.[key] ?? value])));
  const requestId = useRef(null);
  const action = useAction();
  const field = (key, label, props) => <Field label={label} value={form[key]} onChangeText={value => setForm(current => ({ ...current, [key]: value }))} {...props} />;
  return <Page navigation={navigation} title="Edit solution" dock={<Button icon="check" busy={action.busy} onPress={() => action.run(async () => {
    requestId.current ??= globalThis.crypto.randomUUID();
    await act({ type: 'solution', id, item: form, requestId: requestId.current }); navigation.goBack();
  })}>Save version</Button>}>
    <Title compact subtitle={lookupProblem(state, id).title}>New solution version</Title>
    {field('language', 'Language', { maxLength: 40 })}{field('complexity', 'Time and space complexity', { maxLength: 250 })}
    {field('code', 'Your code', { multiline: true, autoCorrect: false, maxLength: solutionCodeLimit, style: { fontFamily: codeFont, minHeight: 215 } })}
    {field('explanation', 'Explanation', { multiline: true, maxLength: 4000 })}{field('mistakes', 'Mistakes and edge cases', { multiline: true, maxLength: 3000 })}
    {action.error && <Notice error>{action.error}</Notice>}
  </Page>;
}

export function PracticeSyncScreen({ navigation, route }) {
  const { state, user, act } = useWorkspace();
  const action = useAction();
  const [message, setMessage] = useState('');
  const [captureOpen, setCaptureOpen] = useState(false);
  const [provider, setProvider] = useState('leetcode');
  const [selection, setSelection] = useState(null);
  const linked = state.connectors.leetcode;
  const slug = route.params?.slug;
  const ready = Boolean(user && (provider === 'neetcode' || linked?.handle));
  const closeCapture = () => {
    setSelection(null);
    setCaptureOpen(false);
  };
  const choose = () => action.run(async () => {
    const file = await pickJSON(64_000_000);
    if (!file) return;
    setSelection(null);
    let capture = provider === 'leetcode' ? leetcodeCapture(file.data, linked.handle) : neetcodeCapture(file.data);
    if (slug && provider === 'leetcode') {
      capture = { handle: capture.handle, questions: capture.questions.filter(item => item.slug === slug), submissions: capture.submissions.filter(item => item.slug === slug) };
      if (!capture.questions.length && !capture.submissions.length) throw new Error('This capture does not contain progress for the selected problem.');
    }
    setSelection({ name: file.name, capture });
  });
  const sync = (source, capture) => action.run(async () => {
    const result = await act({ type: source === 'neetcode' ? 'neetcode-sync' : 'leetcode-sync', ...(capture && { capture }) });
    const summary = result.sync;
    setMessage(source === 'neetcode' ? `${summary.solved} completions and ${summary.saved} saved problems imported.`
      : `${summary.problems} problem records synced. ${summary.updatedSolutions ?? 0} accepted solutions updated.`);
    if (capture) closeCapture();
  });
  const captureCount = selection && (provider === 'leetcode'
    ? `${selection.capture.questions.length} problem records · ${selection.capture.submissions.length} submissions`
    : `${selection.capture.length} solved or saved problems`);
  return <Page navigation={navigation} title="Practice sync"><Title compact subtitle="Bring provider progress into your practice journal.">Practice sync</Title>
    {!user && <Notice icon="lock">Sign in to sync or import provider results.</Notice>}
    {message && <Notice icon="done">{message}</Notice>}{action.error && !captureOpen && <Notice error>{action.error}</Notice>}
    <Section title="Connections"><Row icon="link" title="LeetCode" description={linked?.handle || 'Link a profile to begin'} onPress={() => navigation.navigate('Connections')} />
      <Row icon="link" title="NeetCode" description={state.connectors.neetcode?.handle || 'Optional provider profile'} onPress={() => navigation.navigate('Connections')} />
      {linked?.lastSync && <Muted>{`Last LeetCode sync ${sameDate(linked.lastSync.at)} · ${linked.lastSync.problems} records`}</Muted>}
      {state.neetcodeSync && <Muted>{`Last NeetCode import ${sameDate(state.neetcodeSync.at)} · ${state.neetcodeSync.solved} completed`}</Muted>}
    </Section>
    {!user && <Button icon="lock" onPress={() => navigation.navigate('SignIn')}>Sign in</Button>}
    <Section title="Import progress">
      {user && !slug && <Button icon="repeat" busy={action.busy} disabled={!linked?.handle} onPress={() => sync('leetcode')}>Sync public LeetCode progress</Button>}
      <Row icon="upload" title={slug ? 'Import this problem’s capture' : 'Import a capture'} description="Preview a sanitized HAR file before uploading"
        onPress={() => { action.setError(''); setProvider('leetcode'); setCaptureOpen(true); }} />
      <Row icon="desktop" title="Set up full history" description="Continue on desktop with the LeetCode extension" onPress={() => navigation.navigate('ExtensionSetup')} />
    </Section>
    {captureOpen && <Sheet title="Import capture" onClose={() => { if (!action.busy) closeCapture(); }} dock={<Button icon="upload" busy={action.busy} disabled={!ready || !selection}
      onPress={() => sync(provider, selection.capture)}>Import and sync</Button>}>
      <Body>Choose a sanitized HAR file with response content. Preview the records before syncing them to your account.</Body>
      <Select inline label="Provider" value={provider} items={slug ? ['leetcode'] : providers} format={item => connectors[item].name}
        onChange={value => { setProvider(value); setSelection(null); action.setError(''); }} />
      {!ready && <Notice icon="lock">{user ? 'Link a LeetCode profile before choosing a capture.' : 'Sign in before choosing a capture.'}</Notice>}
      {selection && <><Notice icon="done">{selection.name} selected</Notice><Muted>{captureCount}</Muted></>}
      <Button variant="secondary" icon="folder" disabled={!ready || action.busy} onPress={choose}>{selection ? 'Choose a different file' : 'Choose HAR file'}</Button>
      {action.error && <Notice error>{action.error}</Notice>}
    </Sheet>}
  </Page>;
}

export function ExtensionSetupScreen({ navigation }) {
  const { state } = useWorkspace();
  const [copied, setCopied] = useState(false);
  const action = useAction();
  const destination = desktopPracticeURL || 'the DevOrbit website’s Coding Practice page';
  return <Page navigation={navigation} title="Full history">
    <Hero icon="desktop" label="LeetCode" title="Set up full history" description="Install the DevOrbit sync extension in Chrome or Edge on your computer." />
    <Section title="On desktop">
      <Row icon="download" title="Download the extension" description="Open Coding Practice and expand Sync full LeetCode history" />
      <Row icon="folder" title="Load the unpacked extension" description="Unzip the download, then use Developer mode on the browser’s Extensions page" />
      <Row icon="repeat" title="Run practice sync" description="Sign in to LeetCode, link the same username in DevOrbit, then sync from Coding Practice" />
    </Section>
    {state.connectors.leetcode?.lastSync && <Notice icon="history">Last synced {sameDate(state.connectors.leetcode.lastSync.at)}</Notice>}
    <Button icon="copy" busy={action.busy} onPress={() => action.run(async () => {
      if (!await setStringAsync(`On desktop, visit ${destination}. Download and unzip the DevOrbit sync extension, load it unpacked in Chrome or Edge, then run practice sync with your linked LeetCode account.`)) throw new Error('Clipboard access is unavailable.');
      setCopied(true);
    })}>Copy setup reminder</Button>
    {desktopPracticeURL ? <Button variant="quiet" icon="external" onPress={() => action.run(() => openLink(desktopPracticeURL))}>Open Coding Practice on the web</Button> : null}
    {copied && <Notice icon="done">Setup reminder copied.</Notice>}
    {action.error && <Notice error>{action.error}</Notice>}
  </Page>;
}

export function RoadmapsScreen({ navigation }) {
  const { state } = useWorkspace();
  const [mode, setMode] = useState('NeetCode');
  const [id, setId] = useState('neetcode150');
  const [topic, setTopic] = useState(null);
  const action = useAction();
  const collection = neetcodeCollection(id);
  const topicRow = (name, description, items) => <View key={name} style={{ gap: 6 }}>
    <Row icon="map" title={name} description={description} selected={topic === name} onPress={() => setTopic(topic === name ? null : name)} />
    {topic === name && !!items.length && <Card>{items.map(problem => <Row key={problem.id} title={problem.title} description={problem.difficulty}
      trailing={practiceStatus(state.practice, problem)} onPress={() => navigation.navigate('Problem', { id: problem.id, provider: mode === 'NeetCode' ? 'neetcode' : 'leetcode' })} />)}</Card>}
  </View>;
  return <Page navigation={navigation} title="Roadmaps"><Title subtitle="Find the next topic and the skills it builds on.">Learning Roadmaps</Title>
    <Segments items={['NeetCode', 'DSA patterns', 'Engineering']} value={mode} onChange={value => { setMode(value); setTopic(null); }} />
    {mode === 'NeetCode' && <>
      <Select label="Collection" value={id} items={neetcodeCollections.map(item => item.id)} onChange={value => { setId(value); setTopic(null); }} format={value => neetcodeCollection(value).name} />
      {collection.groups.map(group => topicRow(group.topic, `${group.problems.filter(problem => practiceStatus(state.practice, problem) === 'Solved').length}/${group.problems.length} solved${group.prerequisites.length ? ` · After ${group.prerequisites.join(', ')}` : ''}`, group.problems))}
      <Button variant="secondary" icon="external" onPress={() => action.run(() => openLink(collection.url))}>Open on NeetCode</Button>
    </>}
    {mode === 'DSA patterns' && roadmap.map(([name, description, previous]) => topicRow(name, previous ? `${description} After ${previous}.` : description, problems.filter(problem => problem.topic === name)))}
    {mode === 'Engineering' && tracks.map(([name, description, url]) => <Row key={name} icon="map" title={name} description={description} onPress={() => action.run(() => openLink(url))} />)}
    {action.error && <Notice error>{action.error}</Notice>}
  </Page>;
}
