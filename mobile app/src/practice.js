import { DiscardSheet, SyncStatus } from './SystemStates';
import RoadmapDesign from './RoadmapDesign';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Platform, ScrollView, Text, View } from 'react-native';
import { randomUUID } from 'expo-crypto';
import { Action, Badge, Copy, Surface, layout as s } from './native-design';
import { ReflectionSheet } from './practice-hub';
import { useIsFocused, usePreventRemove } from '@react-navigation/native';
import { connectors, problems } from '../../shared/catalog.js';
import { neetcodeCollection, neetcodeCollections, neetcodeProblemById } from '../../shared/neetcode.js';
import { localDay, practiceStatus, solutionCodeLimit, statuses } from '../../shared/model.js';
import { neetcodeCapture } from '../../shared/practice.js';
import { openLink, query } from './api';
import { pickJSON } from './files';
import { destination } from './workspace-links';
import { useRemote, useWorkspace } from './state';
import { useTheme } from './theme';
import { Actions, Body, Button, Empty, Field, IconButton, Muted, Notice, DesignPage as Page, Pill, Remote, Row, SearchField, Section, Segments, Select, Sheet, Title, useAction } from './ui';

const levels = ['Any difficulty', 'Easy', 'Medium', 'Hard'];
const providers = ['leetcode', 'neetcode'];
const titleOf = id => id.replace(/^(?:neetcode-)/, '').split('-').map(word => word[0]?.toUpperCase() + word.slice(1)).join(' ');
const codeFont = Platform.select({ ios: 'Menlo', android: 'monospace', default: 'Consolas, monospace' });
const sameDate = input => input ? new Date(input).toLocaleDateString() : '';

export function lookupProblem(state, id) {
  const known = neetcodeProblemById.get(id) ?? problems.find(item => item.id === id);
  if (known) return known;
  const record = state.practice[id];
  const source = record?.reflection?.url;
  const personal = !!record?.reflection && !record.leetcode && !record.neetcode && !/^https:\/\/([\w-]+\.)*(leetcode\.com|neetcode\.io)\//i.test(source);
  return {
    personal,
    id, title: state.practice[id]?.reflection?.title || state.practice[id]?.leetcode?.title || titleOf(id), topic: state.practice[id]?.reflection?.pattern || state.practice[id]?.neetcode?.topic || 'Personal practice',
    difficulty: state.practice[id]?.leetcode?.difficulty, neetcodeOnly: state.practice[id]?.neetcode?.native,
    url: personal ? source : source || (id.startsWith('neetcode-') ? `https://neetcode.io/problems/${id.slice(9)}/question` : `https://leetcode.com/problems/${id}/`),
  };
}

export function PracticeTrackerScreen({ navigation, route }) {
  const { state, act } = useWorkspace();
  const action = useAction();
  const [view, setView] = useState(route.params?.view ?? 'LeetCode');
  const [collectionId, setCollection] = useState('neetcode150');
  const [search, setSearch] = useState('');
  const [difficulty, setDifficulty] = useState(levels[0]);
  const [status, setStatus] = useState('Any status');
  const [topic, setTopic] = useState(route.params?.topic ?? 'Any topic');
  const [take, setTake] = useState(25);
  const [filter, setFilter] = useState(false);
  const collection = neetcodeCollection(collectionId);
  const records = state.practice;
  const all = useMemo(() => {
    const slugs = new Set([...problems.map(problem => problem.id), ...Object.keys(records)]);
    return [...slugs].map(id => lookupProblem(state, id));
  }, [records, state]);
  const source = view === 'NeetCode' ? collection.problems : view === 'Saved' ? all.filter(problem => state.practice[problem.id]?.saved) : all.filter(problem => !problem.neetcodeOnly && !problem.personal);
  const matches = source.filter(problem => `${problem.title} ${problem.topic}`.toLowerCase().includes(search.trim().toLowerCase())
    && (difficulty === levels[0] || difficulty === problem.difficulty) && (status === 'Any status' || practiceStatus(records, problem) === status)
    && (topic === 'Any topic' || problem.topic === topic));
  const completed = all.filter(problem => practiceStatus(records, problem) === 'Solved').length;
  const reset = () => { setSearch(''); setDifficulty(levels[0]); setStatus('Any status'); setTopic('Any topic'); setTake(25); };
  const next = problem => navigation.navigate('Problem', { id: problem.id, provider: view === 'NeetCode' ? 'neetcode' : 'leetcode' });
  const recommended = matches.find(problem => practiceStatus(records, problem) !== 'Solved');
  return <Page navigation={navigation} title="Practice tracker" contentStyle={[s.page, { gap: 16 }]}
    trailing={<IconButton name="repeat" label="Practice sync" onPress={() => navigation.navigate('PracticeSync')} />}>
    <Surface>
      <Copy kind="label" tone="accent">DEVORBIT TRACKER</Copy>
      <Copy heading kind="display">{completed} solved</Copy>
      <View style={s.wrap}>{levels.slice(1).map(level =>
        <Badge key={level}>{level} {all.filter(p => p.difficulty === level && practiceStatus(records, p) === 'Solved').length}</Badge>)}</View>
      <Copy tone="secondary">{all.filter(p => practiceStatus(records, p) === 'Practicing').length} practicing · {Object.values(records).filter(item => item.saved).length} saved</Copy>
    </Surface>
    {recommended && view === 'LeetCode' && !search && <Surface featured>
      <Copy kind="label" tone="accent">RECOMMENDED PROBLEM</Copy>
      <Copy heading kind="headline">{recommended.title}</Copy>
      <Copy tone="secondary">{recommended.topic} · {recommended.difficulty ?? 'Practice'}</Copy>
      <Action primary onPress={() => next(recommended)} icon="arrow">Open problem</Action>
    </Surface>}
    <Segments items={['LeetCode', 'NeetCode', 'Saved']} value={view} onChange={value => { setView(value); setTake(25); setTopic('Any topic'); }} />
    {view === 'NeetCode' && <Select label="NeetCode collection" items={neetcodeCollections.map(item => item.id)} value={collection.id}
      onChange={value => { setCollection(value); setTopic('Any topic'); setTake(25); }} format={id => neetcodeCollection(id).name} />}
    <SearchField placeholder="Find a problem" value={search} onChangeText={value => { setSearch(value); setTake(25); }} />
    <Actions><Button variant="secondary" icon="filter" onPress={() => setFilter(true)}>Filters</Button>
      <Button variant="quiet" onPress={reset}>Reset filters</Button></Actions>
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
  const { state, act, setFeedback } = useWorkspace();
  const id = route.params?.id;
  const problem = lookupProblem(state, id);
  const status = practiceStatus(state.practice, problem);
  const record = state.practice[id];
  const [editing, setEditing] = useState(false);
  const reflection = record?.reflection;
  const revision = state.revision?.items.find(item => item.id === id && item.status === 'queued');
  const last = record?.attempts?.[0];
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
    requestId.current ??= randomUUID();
    await act({ type: 'attempt', requestId: requestId.current, item: { id, provider, status: outcome, minutes: Number(minutes), confidence, notes, ...(date.trim() && { date: date.trim() }) } });
    requestId.current = null;
    setAttemptOpen(false); setNotes(''); setDate('');
    navigation.navigate('AttemptHistory', { id });
  });
  return <Page contentStyle={s.page} navigation={navigation} title="Problem" trailing={<IconButton name="save" label={record?.saved ? 'Remove saved problem' : 'Save problem'} selected={Boolean(record?.saved)}
    onPress={() => action.run(async () => {
      const saved = !record?.saved;
      await act({ type: 'problem-save', id, saved });
      setFeedback?.({ message: saved ? 'Problem bookmarked' : 'Bookmark removed', undo: { type: 'problem-save', id, saved: !saved } });
    })} />}
    dock={problem.personal ? <Action primary onPress={() => setEditing(true)}>Update reflection</Action> : <Button icon="plus" onPress={() => { action.setError(''); setAttemptOpen(true); }}>Log attempt</Button>}>
    <View style={s.stack}>
      <View style={s.wrap}>{problem.difficulty && <Badge>{problem.difficulty}</Badge>}<Copy kind="label" tone="accent">{reflection?.pattern || problem.topic}</Copy></View>
      <Copy heading kind="display">{reflection?.title || problem.title}</Copy>
      <Copy tone="secondary">{status} · {record?.attempts?.length ?? 0} attempts{last ? ' · Last ' + (last.date || sameDate(last.updatedAt)) : ''}</Copy>
    </View>
    <Surface>
      <Copy kind="label" tone="accent">Revision status</Copy>
      <Copy kind="title">{revision ? revision.due <= localDay(new Date(), state.preferences.timezone) ? 'Due now' : 'Queued · ' + revision.due : 'Not in queue'}</Copy>
      {revision ? <Action icon="review" onPress={() => destination(navigation, 'ReviewHome')}>Open revision</Action>
        : <Action icon="plus" disabled={action.busy} onPress={() => action.run(() => act({ type: 'revision-add', id, title: problem.title }))}>Add to revision</Action>}
    </Surface>
    <Surface>
      <View style={s.row}>
        <Copy heading kind="title" style={s.grow}>Notes & mistakes</Copy>
        <Action compact onPress={() => setEditing(true)}>Edit reflection</Action>
      </View>
      <Copy tone="secondary">{reflection?.invariant || last?.notes || 'Capture your approach, complexity and edge cases.'}</Copy>
      {!!reflection?.gotcha && <Copy>{reflection.gotcha}</Copy>}
      {!!reflection && <Copy kind="small" tone="accent">{[reflection.time, reflection.space, reflection.struggle].filter(Boolean).join(' · ')}</Copy>}
    </Surface>
    {editing && <ReflectionSheet target={{ id, title: problem.title, pattern: problem.topic, url: problem.url, revision, reflection }} onClose={() => setEditing(false)} />}
    {action.error && !attemptOpen && <Notice error>{action.error}</Notice>}
    <Section title="Your practice">
      <Row icon="history" title="Attempt history" description={`${record?.attempts?.length ?? 0} logged attempts`} onPress={() => navigation.navigate('AttemptHistory', { id })} />
      <Row icon="code" title="Solution versions" description={(record?.solutions?.length ?? 0) + ' saved · Compare versions'} onPress={() => navigation.navigate('Solutions', { id })} />
      <Row icon="mentor" title="Ask for a hint" description="Get a nudge before looking at a solution" onPress={() => navigation.navigate('Mentor', { topic: problem.title })} />
    </Section>
    {record?.solutions?.[0] && <Surface>
      <Copy kind="label" tone="accent">Latest solution · {record.solutions[0].language}</Copy>
      <Copy kind="mono" numberOfLines={5}>{record.solutions[0].code}</Copy>
      <Action icon="pen" onPress={() => navigation.navigate('SolutionEdit', { id, template: record.solutions[0] })}>Open editor</Action>
    </Surface>}
    {!!problem.url && <Section title="Problem description">
      <Copy kind="small" tone="secondary">Read the full problem, examples and constraints at the source.</Copy>
      {problem.url && <Row icon="external" title={'Open on ' + (problem.neetcodeOnly ? 'NeetCode' : problem.url.includes('leetcode.com/') ? 'LeetCode' : 'problem site')} onPress={() => action.run(() => openLink(problem.url))} />}
      {!problem.personal && !problem.neetcodeOnly && <Row icon="external" title="NeetCode" onPress={() => action.run(() => openLink(problem.neetcodeURL || connectors.neetcode.home))} />}
    </Section>}
    {attemptOpen && <Sheet title="Log attempt" onClose={() => { if (!action.busy) setAttemptOpen(false); }} dock={<Button icon="check" busy={action.busy} onPress={save}>Save attempt</Button>}>
      {!problem.personal && !problem.neetcodeOnly && <Select inline label="Provider" value={provider} items={providers} onChange={setProvider} format={key => connectors[key].name} />}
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
  const linked = Boolean(user && state.connectors.leetcode?.handle && !problem.personal && !problem.neetcodeOnly);
  const remote = useRemote(linked ? query(`/practice/leetcode/history/${encodeURIComponent(id)}`, { page }) : null, { enabled: focus });
  const fallback = Object.entries(record?.leetcode?.submissions ?? {}).map(([id, at]) => ({ id, at, status: 'Accepted' }));
  const synced = remote.data?.items?.length ? remote.data.items : page === 0 ? fallback : [];
  return <Page contentStyle={s.page} navigation={navigation} title="Attempt history">
    <Copy heading kind="headline">{problem.title}</Copy>
    <Copy kind="label" tone="accent">{record?.attempts?.length ?? 0} logged attempts</Copy>
    <Section title="Personal attempts">{record?.attempts?.length ? record.attempts.map(item => <Surface key={item.id}>
      <Row icon="pen" title={`${item.status} · ${connectors[item.provider].name}`} description={`${item.source === 'imported' ? 'Imported' : 'Self-reported'} · ${item.minutes} min · ${item.confidence}`} />
      {item.notes ? <Body>{item.notes}</Body> : null}<Muted>{item.date || sameDate(item.updatedAt)}</Muted>
    </Surface>) : <Muted>Attempts you log appear here.</Muted>}</Section>
    <Action icon="code" onPress={() => navigation.navigate('Solutions', { id })}>View solution versions</Action>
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

// Compare the changed region in linear time, even for large pasted solutions.
function CodeChanges({ before, after }) {
  const oldLines = before.split('\n'), newLines = after.split('\n');
  let start = 0, end = 0;
  const min = Math.min(oldLines.length, newLines.length);
  while (start < min && oldLines[start] === newLines[start]) start++;
  while (end < min - start && oldLines.at(-1 - end) === newLines.at(-1 - end)) end++;
  if (before === after) return <Copy>Identical code</Copy>;
  return <View style={s.stack}>
    <Copy kind="label">Changed region from line {start + 1} · compared with selected version</Copy>
    <ScrollView horizontal><View>
      <Copy selectable kind="mono" tone="danger">{oldLines.slice(start, oldLines.length - end).map(line => '− ' + line).join('\n')}</Copy>
      <Copy selectable kind="mono" tone="success">{newLines.slice(start, newLines.length - end).map(line => '+ ' + line).join('\n')}</Copy>
    </View></ScrollView>
  </View>;
}

export function SolutionsScreen({ navigation, route }) {
  const { state, user } = useWorkspace();
  const id = route.params.id;
  const problem = lookupProblem(state, id);
  const record = state.practice[id];
  const focused = useIsFocused();
  const remote = useRemote(user && state.connectors.leetcode?.handle && !problem.personal && !problem.neetcodeOnly ? `/practice/leetcode/history/${encodeURIComponent(id)}/solution` : null, { enabled: focused });
  const synced = [record?.leetcode?.solution, remote.data?.solution].filter(Boolean).sort((a, b) => Date.parse(b.at) - Date.parse(a.at))[0];
  const versions = (record?.solutions ?? []).map((entry, i, items) => ({ ...entry, label: `Version ${items.length - i}` }));
  if (synced) versions.unshift({ ...synced, id: `accepted-${synced.submissionId}`, label: 'Accepted on LeetCode' });
  const [selected, setSelected] = useState('');
  const [compare, setCompare] = useState(null);
  const newest = record?.solutions?.[0]?.id;
  const previous = useRef(newest);
  useEffect(() => {
    if (newest && newest !== previous.current) {
      setSelected(newest);
      setCompare(null);
    }
    previous.current = newest;
  }, [newest]);
  const displayed = versions.find(version => version.id === selected) ?? versions[0];
  const action = useAction();
  return <Page contentStyle={s.page} navigation={navigation} title="Solutions" dock={<Button icon="plus" onPress={() => navigation.navigate('SolutionEdit', { id })}>New solution version</Button>}>
    <Copy heading kind="headline">{problem.title}</Copy>
    <Copy kind="label" tone="accent">{versions.length} solution versions</Copy>
    <Remote result={remote}>{() => null}</Remote>
    {displayed ? <><Select label="Compare versions" value={displayed.id} items={versions.map(version => version.id)} onChange={key => { setSelected(key); setCompare(null); }}
      format={id => { const version = versions.find(item => item.id === id); return `${version.label} · ${version.language}`; }} />
      <Surface>
        <View style={s.wrap}><Badge>{displayed.language}</Badge><Copy kind="small">{sameDate(displayed.at)}</Copy></View>
        <ScrollView horizontal><CodeView code={displayed.code} /></ScrollView>
      </Surface>
      {versions.length > 1 && <View style={s.stack}>
        <Copy heading kind="title">Version history</Copy>
        {versions.filter(item => item.id !== displayed.id).map(item => <Surface key={item.id}>
          <Copy kind="title">{item.label} · {item.language}</Copy>
          <Copy kind="small" tone="secondary">{[sameDate(item.at), item.complexity].filter(Boolean).join(' · ')}</Copy>
          <View style={s.wrap}>
            <Action compact onPress={() => setCompare(compare === item.id ? null : item.id)}>{compare === item.id ? 'Hide diff' : 'View diff'}</Action>
            <Action compact onPress={() => navigation.navigate('SolutionEdit', { id, template: item })}>Restore as new version</Action>
          </View>
          {compare === item.id && <CodeChanges before={item.code} after={displayed.code} />}
        </Surface>)}
      </View>}
      {displayed.complexity && <Pill>{displayed.complexity}</Pill>}
      {displayed.explanation && <Section title="Reasoning"><Body>{displayed.explanation}</Body></Section>}
      {displayed.mistakes && <Section title="Edge cases"><Body>{displayed.mistakes}</Body></Section>}
      <Actions>
        <Button variant="secondary" icon="copy" onPress={() => navigation.navigate('SolutionEdit', { id, template: displayed })}>Use as starting point</Button>
        {displayed.submissionId && <Button variant="quiet" icon="external" onPress={() => action.run(() => openLink(`https://leetcode.com/submissions/detail/${displayed.submissionId}/`))}>View accepted submission</Button>}
      </Actions>
    </> : <Empty icon="code" title="No saved solutions" description="Add a version with code and your explanation." />}
    {!problem.personal && !problem.neetcodeOnly && <Button variant="secondary" icon="external" onPress={() => action.run(() => openLink(`https://leetcode.com/problems/${id}/submissions/`))}>View LeetCode submissions</Button>}
    {action.error && <Notice error>{action.error}</Notice>}
  </Page>;
}

export function SolutionEditScreen({ navigation, route }) {
  const { act, state } = useWorkspace();
  const { id, template } = route.params;
  const [form, setForm] = useState(() => Object.fromEntries(Object.entries(emptySolution).map(([key, value]) => [key, template?.[key] ?? value])));
  const requestId = useRef(null);
  const action = useAction();
  const initial = useRef(form);
  const [exit, setExit] = useState(null);
  const [saved, setSaved] = useState(false);
  const dirty = Object.keys(emptySolution).some(key => initial.current[key] !== form[key]);
  usePreventRemove(dirty && !saved, ({ data }) => setExit(data.action));
  useEffect(() => { if (saved) navigation.goBack(); }, [saved, navigation]);
  const field = (key, label, props) => <Field label={label} value={form[key]} onChangeText={value => setForm(current => ({ ...current, [key]: value }))} {...props} />;
  return <Page contentStyle={s.page} navigation={navigation} title="Edit solution" dock={<Button icon="check" busy={action.busy} onPress={() => action.run(async () => {
    requestId.current ??= randomUUID();
    await act({ type: 'solution', id, item: form, requestId: requestId.current }); setSaved(true);
  })}>Save version</Button>}>
    <Copy heading kind="headline">{lookupProblem(state, id).title}</Copy>
    <Copy kind="label" tone="accent">{dirty ? 'Unsaved changes' : template ? 'Save a new copy · original preserved' : 'New solution version'}</Copy>
    {exit && <DiscardSheet onClose={() => setExit(null)} onDiscard={() => navigation.dispatch(exit)}>
      Discard your solution edits?
    </DiscardSheet>}
    {field('language', 'Language', { maxLength: 40 })}{field('complexity', 'Time and space complexity', { maxLength: 250 })}
    {field('code', 'Your code', { multiline: true, spellCheck: false, autoCorrect: false, maxLength: solutionCodeLimit, style: { fontFamily: codeFont, minHeight: 240, lineHeight: 21, textAlignVertical: 'top' } })}
    <Copy kind="mono" tone="secondary">{form.code.split('\n').length} lines · {form.code.length}/{solutionCodeLimit} characters</Copy>
    {field('explanation', 'Explanation', { multiline: true, maxLength: 4000 })}{field('mistakes', 'Mistakes and edge cases', { multiline: true, maxLength: 3000 })}
    {action.error && <Notice error>{action.error}</Notice>}
  </Page>;
}

export function PracticeSyncScreen({ navigation }) {
  const { state, user, act } = useWorkspace();
  const action = useAction();
  const [message, setMessage] = useState('');
  const [handle, setHandle] = useState('');
  const [syncing, setSyncing] = useState(false);
  const [syncError, setSyncError] = useState(false);
  const [captureOpen, setCaptureOpen] = useState(false);
  const [selection, setSelection] = useState(null);
  const linked = state.connectors.leetcode;
  const closeCapture = () => {
    setSelection(null);
    setCaptureOpen(false);
  };
  const choose = () => action.run(async () => {
    setSelection(null);
    const file = await pickJSON(64_000_000);
    if (!file) return;
    setSelection({ name: file.name, capture: neetcodeCapture(file.data) });
  });
  const sync = capture => action.run(async () => {
    setMessage('');
    setSyncError(false);
    setSyncing(true);
    try {
      const { sync: summary } = await act(capture ? { type: 'neetcode-sync', capture } : { type: 'leetcode-sync' });
    setMessage(capture ? `${summary.solved} completions and ${summary.saved} saved problems imported.`
      : `LeetCode public profile saved. ${summary.problems} tracked problems synced.`);
      if (capture) closeCapture();
    } catch (error) {
      setSyncError(!capture);
      throw error;
    } finally { setSyncing(false); }
  });
  return <Page contentStyle={s.page} navigation={navigation} title="Practice sync">
    <Surface featured>
      <Copy kind="label" tone="accent">LEETCODE PUBLIC PROFILE</Copy>
      <Copy heading kind="headline">{syncing ? 'Synchronizing…' : syncError ? 'Synchronization failed' : message ? 'Synchronization complete' :
        linked?.handle ? 'Connected @' + linked.handle : 'Connect your LeetCode username'}</Copy>
      {syncing && !captureOpen && <SyncStatus>Fetching recent LeetCode submissions…</SyncStatus>}
      <Copy tone="secondary">Import public stats and recent submissions without sharing your password or cookies.</Copy>
      {user && !linked?.handle && <>
        <Field label="Public LeetCode username" value={handle} onChangeText={setHandle} autoCorrect={false} maxLength={80} />
        <Action primary disabled={!handle.trim() || action.busy} onPress={() => action.run(async () => {
          await act({ type: 'connector', provider: 'leetcode', value: handle.trim() });
          setHandle('');
        })}>Link public profile</Action>
      </>}
      {user && linked?.handle && <Action primary icon="repeat" disabled={action.busy} onPress={() => sync()}>
        {syncError ? 'Retry synchronization' : 'Sync public LeetCode progress'}
      </Action>}
    </Surface>
    {!user && <Notice icon="lock">Sign in to sync or import provider results.</Notice>}
    {message && <Notice icon="done">{message}</Notice>}{action.error && !captureOpen && <Notice error>{action.error}</Notice>}
    <Section title="Connections"><Row icon="link" title="LeetCode" description={linked?.handle || 'Link a profile to begin'} onPress={() => navigation.navigate('Connections')} />
      <Row icon="link" title="NeetCode" description={state.connectors.neetcode?.handle || 'Optional provider profile'} onPress={() => navigation.navigate('Connections')} />
      {linked?.lastSync && <Muted>{`Last LeetCode sync ${sameDate(linked.lastSync.at)} · ${linked.lastSync.problems} records`}</Muted>}
      {linked?.lastSync?.revisionSuggestions > 0 && <Row icon="review" title={`${linked.lastSync.revisionSuggestions} new revision suggestions`} onPress={() => destination(navigation, 'ReviewHome')} />}
      {linked?.lastSync?.possibleRevisionGap && <Notice>The latest submission window may have gaps. Import older activity from Revision.</Notice>}
      {state.neetcodeSync && <Muted>{`Last NeetCode import ${sameDate(state.neetcodeSync.at)} · ${state.neetcodeSync.solved} completed`}</Muted>}
    </Section>
    {!user && <Button icon="lock" onPress={() => navigation.navigate('SignIn')}>Sign in</Button>}
    <Section title="Import progress">
      <Row icon="upload" title="Import a NeetCode capture" description="Preview a sanitized HAR file before uploading"
        onPress={() => { action.setError(''); setCaptureOpen(true); }} />
    </Section>
    {captureOpen && <Sheet title="Import NeetCode capture" onClose={() => { if (!action.busy) closeCapture(); }} dock={<Button icon="upload" busy={action.busy} disabled={!user || !selection}
      onPress={() => sync(selection.capture)}>Import and sync</Button>}>
      {syncing && <SyncStatus>Importing NeetCode progress…</SyncStatus>}
      <Body>Choose a sanitized HAR file with response content. Preview the records before syncing them to your account.</Body>
      {!user && <Notice icon="lock">Sign in before choosing a capture.</Notice>}
      {selection && <><Notice icon="done">{selection.name} selected</Notice><Muted>{selection.capture.length} solved or saved problems</Muted></>}
      <Button variant="secondary" icon="folder" disabled={!user || action.busy} onPress={choose}>{selection ? 'Choose a different file' : 'Choose HAR file'}</Button>
      {action.error && <Notice error>{action.error}</Notice>}
    </Sheet>}
  </Page>;
}

export function RoadmapsScreen({ navigation, route }) { return <RoadmapDesign navigation={navigation} initialPath={route.params?.path}/>; }

export { NativePracticeHub as PracticeScreen } from './practice-hub';
