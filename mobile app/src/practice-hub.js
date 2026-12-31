import { destination } from './workspace-links';
import React, { useRef, useState } from 'react';
import { ScrollView, View } from 'react-native';
import { curatedPlans } from '../../shared/catalog.js';
import { randomUUID } from 'expo-crypto';
import { planSessionFocus } from '../../shared/planning.js';
import { Action, Badge, Copy, Surface, Tap, layout as s, useColors, useWorkspaceClock } from './native-design';
import { planProgress, practiceReflectionSchema, validate } from '../../shared/model.js';
import { drills, drillModes, emptyReflection, practiceRows, practicePlanStats, practiceSubmissions, practiceSections, practiceTarget } from '../../shared/practice-experience.js';
import { useWorkspace } from './state';
import { Actions, Icon, IconButton, Body, Button, Empty, Field, Muted, Notice, DesignPage as Page, Pill, Progress, Row, Section, Select, Sheet, ThemeSwitch, Title, useAction } from './ui';
import { PlanSurface } from './plan-ui';

export function ReflectionSheet({ target, onClose, onSaved }) {
  const { act } = useWorkspace();
  const [value, setValue] = useState(() => Object.fromEntries(Object.keys(emptyReflection).map(key =>
    [key, target.reflection?.[key] ?? target[key] ?? emptyReflection[key]])));
  const [queue, setQueue] = useState(Boolean(target.revision));
  const [minutes, setMinutes] = useState('15');
  const [result, setResult] = useState(target.reflection?.struggle === 'Needed hint' ? 'With hint' : 'Solved');
  const [attemptId] = useState(() => randomUUID());
  const action = useAction();
  const log = Boolean(onSaved);
  const change = (key, next) => setValue(previous => ({ ...previous, [key]: next }));
  const save = () => action.run(async () => {
    const values = validate(practiceReflectionSchema, value);
    const solved = result !== 'Attempted';
    if (log && target.provider) {
      if (!/^\d+$/.test(minutes) || Number(minutes) > 240) throw new Error('Enter 0 to 240 whole minutes.');
      await act({ type: 'attempt', requestId: attemptId, item: {
        id: target.id, provider: target.provider, minutes: Number(minutes),
        status: solved ? 'Solved' : 'Practicing', notes: [values.invariant, values.gotcha].filter(Boolean).join('\n'),
        confidence: values.struggle === 'Looked up' ? 'Reviewed solution' : values.struggle === 'Needed hint' ? 'With hints' : 'Independent',
      } });
    }
    await act({ type: 'practice-reflection', id: target.id, values, solved: log && solved });
    if (queue && !target.revision) await act({ type: 'revision-add', id: target.id, title: values.title });
    if (log) onSaved({ title: values.title, queue, provider: target.provider });
    onClose();
  });
  return <Sheet title={log ? 'Log & reflect' : 'Edit reflection'} onClose={() => !action.busy && onClose()}
    dock={<Action primary disabled={action.busy} onPress={save}>Save reflection</Action>}>
    {log && <>
      <Copy kind="label" tone="accent">{target.provider ? 'Attempt result' : 'Personal log · reflection only'}</Copy>
      <View style={s.wrap}>{['Solved', 'With hint', 'Attempted'].map(option => <Action key={option} compact
        primary={option === result} onPress={() => {
          setResult(option);
          change('struggle', option === 'With hint' ? 'Needed hint' : 'Solved solo');
        }}>{option}</Action>)}</View>
      {target.provider && <Field label="Minutes spent" keyboardType="number-pad" maxLength={3} value={minutes} onChangeText={setMinutes} />}
    </>}
    <Field label="Problem title" value={value.title} onChangeText={text => change('title', text)} maxLength={240} />
    {[['pattern', 'Core pattern', 120], ['invariant', 'Pattern / invariant', 1000], ['time', 'Time complexity', 120], ['space', 'Space complexity', 120], ['gotcha', 'Key edge case / gotcha', 1500]].map(([key, label, max]) => <Field key={key} label={label} value={value[key]} onChangeText={text => change(key, text)} maxLength={max} multiline={key === 'gotcha'} />)}
    <Select label="Initial struggle tag" items={['Solved solo', 'Needed hint', 'Looked up']} value={value.struggle} onChange={text => {
      change('struggle', text);
      if (result !== 'Attempted') setResult(text === 'Needed hint' ? 'With hint' : 'Solved');
    }} />
    <Row title="Include in Smart Revision" trailing={<ThemeSwitch accessibilityLabel="Include in Smart Revision" value={queue} disabled={Boolean(target.revision)} onValueChange={setQueue} />} />
    {action.error && <Notice error>{action.error}</Notice>}
  </Sheet>;
}

function NativeDrill({ mode, setMode }) {
  const { act } = useWorkspace();
  const action = useAction();
  const drill = drills.find(item => item.mode === mode) || drills[0];
  const [selected, setSelected] = useState(null);
  const [complexity, setComplexity] = useState(null);
  const [revealed, setRevealed] = useState(false);
  const [promote, setPromote] = useState(false);
  return <>
    <View style={s.wrap}>{drillModes.map(label => <Action compact key={label} primary={label === mode} onPress={() => setMode(label)}>{label}</Action>)}</View>
    <PlanSurface><Actions><Pill>{mode}</Pill><Muted>{drill.minutes} min</Muted></Actions><Title compact subtitle={drill.prompt}>{drill.title}</Title><Body>Select the {mode === 'Pattern ID' ? 'core pattern' : 'best answer'}</Body>
      {drill.choices.map((choice, index) => <Button variant={selected === index ? 'primary' : 'secondary'} key={choice} icon={selected === index ? 'check' : undefined} disabled={revealed} onPress={() => setSelected(index)}>{choice}</Button>)}
      {mode === 'Pattern ID' && <><Body>Target complexity</Body><Actions>{['O(n) / O(n)', 'O(n log n) / O(1)', 'O(n²) / O(1)'].map(value => <Button key={value} variant={complexity === value ? 'primary' : 'secondary'} disabled={revealed} onPress={() => setComplexity(value)}>{value}</Button>)}</Actions></>}
      <Row title="Promote tricky drills to Smart Revision" trailing={<ThemeSwitch disabled={revealed} accessibilityLabel="Promote drill" value={promote} onValueChange={setPromote} />} />
      {revealed ? <Notice icon="book">{selected === drill.answer && (mode !== 'Pattern ID' || complexity === 'O(n) / O(n)') ? 'Correct approach. ' : 'Review the approach. '}{drill.explanation}</Notice> : <Button busy={action.busy} disabled={selected === null || (mode === 'Pattern ID' && !complexity)} onPress={() => action.run(async () => { if (promote) { await act({ type: 'practice-reflection', id: 'drill-' + drill.id, solved: false, values: { ...emptyReflection, title: drill.title, pattern: mode, invariant: drill.explanation, time: drill.complexity, struggle: selected === drill.answer && (mode !== 'Pattern ID' || complexity === 'O(n) / O(n)') ? 'Solved solo' : 'Needed hint' } }); await act({ type: 'revision-add', id: 'drill-' + drill.id, title: drill.title }); } setRevealed(true); })}>Reveal breakdown</Button>}
      {revealed && <Action onPress={() => { setSelected(null); setComplexity(null); setRevealed(false); }}>Try again</Action>}
      {action.error && <Notice error>{action.error}</Notice>}
    </PlanSurface><Section title="Up next in drills">{drills.filter(item => item.mode !== mode).map(item => <Row key={item.id} title={item.title} description={`${item.mode} · ${item.minutes} min`} icon="practice" onPress={() => setMode(item.mode)} />)}</Section></>;
}

function PracticeTabs({ section, onChange }) {
  const c = useColors();
  const tabs = useRef(null);
  const offsets = useRef({});
  const labels = ['Overview', 'Problem Log', 'Quick Drills', 'Plans', 'LeetCode'];
  return <ScrollView horizontal ref={tabs} showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
    {practiceSections.map(([id], index) => <Tap key={id} accessibilityState={{ selected: id === section }}
      onLayout={event => { offsets.current[id] = event.nativeEvent.layout.x; }}
      onPress={() => {
        tabs.current?.scrollTo({ x: Math.max(0, offsets.current[id] - 90), animated: false });
        onChange(id);
      }}
      style={{ paddingHorizontal: 12, borderBottomWidth: 2, borderColor: id === section ? c.accent : c.edge }}>
      <Copy kind="label" tone={id === section ? 'accent' : 'secondary'}>{labels[index]}</Copy>
    </Tap>)}
  </ScrollView>;
}

function QuickLog({ rows, navigation, onClose, onLogged }) {
  const [input, setInput] = useState('');
  const [target, setTarget] = useState(null);
  const [saved, setSaved] = useState(null);
  let next, error;
  const text = input.trim();
  if (text) {
    try {
      if (/^(www\.|\w+:\/\/|https?:|\S+\.\w+\/)/i.test(text) && !/^https:\/\//i.test(text)) {
        throw new Error('Use an HTTPS problem URL.');
      }
      if (/^https:\/\//i.test(text)) {
        const url = new URL(text);
        if (url.username || url.password || (/(^|\.)(leetcode\.com|neetcode\.io)$/.test(url.hostname) && !/^\/problems\/[^/]+/.test(url.pathname))) {
          throw new Error('Paste a direct problem link.');
        }
      }
      next = practiceTarget(text);
    } catch (failure) { error = failure.message; }
  }
  const duplicate = next && rows.find(row => row.id === next.id || (next.url && row.reflection?.url === next.url));
  const custom = next && !next.url && !duplicate;
  const problemTitle = custom ? text.slice(0, 240) : next?.title;
  const url = next?.url || duplicate?.reflection?.url;
  const host = url && new URL(url).hostname;
  const provider = /(^|\.)neetcode\.io$/.test(host) ? 'neetcode' : /(^|\.)leetcode\.com$/.test(host) ? 'leetcode' : null;
  const open = () => {
    setTarget({ ...next, title: problemTitle, ...duplicate, url: url || '', provider });
  };
  if (target) return <ReflectionSheet target={target} onClose={() => setTarget(null)} onSaved={result => {
    setSaved(result); setInput(''); onLogged();
  }} />;
  const reset = () => { setSaved(null); setInput(''); };
  const content = saved ? <>
    <Copy kind="title" tone="success" accessibilityLiveRegion="polite">{saved.title} logged</Copy>
    <Copy>Added to Problem Log{saved.queue ? ' · Enrolled in Daily Revision' : ''}</Copy>
    <Action primary onPress={() => { reset(); onClose?.(); }}>Back to Practice</Action>
    <Action onPress={reset}>Log another problem</Action>
  </> : <>
    <Field labelHidden label="Problem URL or title" placeholder="Paste URL or problem title" value={input}
      autoCorrect={false} onChangeText={setInput} maxLength={1000} />
    {error ? <>
      <Notice error>Unrecognized problem URL. {error}</Notice>
      <Action onPress={reset}>Enter title manually</Action>
    </> : duplicate ? <>
      <Copy kind="title" tone="warning">Duplicate problem detected</Copy>
      <Copy>{duplicate.title} is already in your Problem Log. Your previous attempts and revision schedule will stay saved.</Copy>
      <Action onPress={() => { onClose?.(); navigation.navigate('Problem', { id: duplicate.id }); }}>View existing</Action>
    </> : next ? <Copy tone="success" kind="action">{problemTitle}</Copy>
      : onClose && <Copy kind="small" tone="secondary">Enter a LeetCode, NeetCode, Codeforces or custom HTTPS link, or a problem title.</Copy>}
    <Action icon="bolt" primary disabled={!next} onPress={open}>{duplicate ? provider ? 'Log new attempt' : 'Update reflection' : 'Log & reflect'}</Action>
  </>;
  return onClose ? <Sheet title={saved ? saved.provider ? 'Attempt logged' : 'Reflection saved' : '10-second quick log'} onClose={onClose}>{content}</Sheet>
    : <Surface featured><Copy heading kind="title">10-second quick log</Copy>{content}</Surface>;
}

export function NativePracticeHub({ navigation }) {
  const { state, act } = useWorkspace();
  const action = useAction();
  const [section, setSection] = useState('overview');
  const [quick, setQuick] = useState(false);
  const [target, setTarget] = useState(null);
  const [pattern, setPattern] = useState('All patterns');
  const [revision, setRevision] = useState('All');
  const [mode, setMode] = useState('Pattern ID');
  const [difficulty, setDifficulty] = useState('All difficulties');
  const [limit, setLimit] = useState(20);
  const now = useWorkspaceClock();
  const rows = practiceRows(state);
  const due = rows.filter(row => row.due);
  const solved = rows.filter(row => row.status === 'Solved').length;
  const pinned = state.enrollments.find(entry => entry.id === state.activePlan);
  const focus = pinned && planSessionFocus(state, pinned, now);
  const stats = pinned && practicePlanStats(state, pinned);
  const progress = pinned && planProgress(pinned);
  const connector = state.connectors.leetcode;
  const openSync = () => navigation.navigate('PracticeSync');
  const tracker = () => navigation.navigate('PracticeTracker');
  const reset = () => { setPattern('All patterns'); setDifficulty('All difficulties'); setRevision('All'); };
  const logRows = list => list.length ? <>
    {list.slice(0, limit).map(row => <Surface key={row.id + (row.submissionId || '')}>
      <View style={s.row}>
        <Tap style={[s.grow, { alignItems: 'stretch' }]} accessibilityLabel={row.title} onPress={() => navigation.navigate('Problem', { id: row.id })}>
          <Copy kind="title">{row.title}</Copy>
          <Copy kind="small" tone="secondary">{[row.pattern, row.difficulty, row.status].filter(Boolean).join(' · ')}</Copy>
        </Tap>
        <Badge>{row.due ? 'Due now' : row.revision ? 'Queued' : 'Not in queue'}</Badge>
      </View>
      {row.at && <Copy kind="small">Accepted · {new Date(row.at).toLocaleDateString()}</Copy>}
      {section !== 'overview' && <>
        {!!row.reflection?.invariant && <Copy>{row.reflection.invariant}</Copy>}
        {!!row.reflection?.gotcha && <Copy tone="secondary">Gotcha · {row.reflection.gotcha}</Copy>}
        {row.reflection && <Copy kind="small">{[row.reflection.time, row.reflection.space, row.reflection.struggle].filter(Boolean).join(' · ')}</Copy>}
        <View style={s.wrap}>
          <Action compact onPress={() => navigation.navigate('Problem', { id: row.id })}>Open problem</Action>
          <Action compact onPress={() => setTarget(row)}>Reflect</Action>
          {!row.revision && <Action compact disabled={action.busy} onPress={() => action.run(() => act({ type: 'revision-add', id: row.id, title: row.title }))}>+ Revise</Action>}
        </View>
      </>}
    </Surface>)}
    {list.length > limit && <Action onPress={() => setLimit(limit + 20)}>Show more</Action>}
  </> : <Empty icon="book" title={section === 'progress' ? 'No synced submissions' : rows.length ? 'No matching problems' : 'Your practice log starts here'}
    description={rows.length ? 'Try another view or log a new attempt.' : 'Log an external solve or browse the problem tracker.'} />;
  const plan = pinned && <Surface>
    <View style={s.wrap}><Badge>Active practice plan</Badge><Copy kind="small">Day {focus.day + 1} of {pinned.plan.days.length} · Cal Day {focus.calendarDay + 1}</Copy></View>
    <Copy kind="title">{pinned.plan.title}</Copy>
    <Copy tone="secondary">{pinned.plan.days[focus.day].topic} · {progress.completed}/{progress.total} tasks ({progress.percent}%)</Copy>
    <Progress value={progress.percent} />
    <Copy kind="small">{stats.practiced}/{stats.total} practiced · {stats.queued} in revision · {stats.due} due</Copy>
    {section === 'plans' && stats.completed.length > 0 && <Action disabled={action.busy} onPress={() => action.run(async () => {
      for (const row of stats.completed) await act({ type: 'revision-add', id: row.id, title: row.title });
    })}>Enroll completed in Revision ({stats.completed.length})</Action>}
    <Action onPress={() => navigation.navigate('PlanDetails', { enrollmentId: pinned.id, day: focus.day })}>Open plan</Action>
  </Surface>;
  const visible = rows.filter(row => (pattern === 'All patterns' || row.pattern === pattern)
    && (difficulty === 'All difficulties' || row.difficulty === difficulty)
    && (revision === 'All' || (revision === 'Due now' ? row.due : revision === 'Queued' ? row.revision : !row.revision)));
  const scroll = useRef(null);
  const change = id => { setSection(id); setLimit(20); scroll.current?.scrollTo({ y: 0, animated: false }); };
  return <Page main title="Practice" scrollRef={scroll} contentStyle={[s.page, { gap: 16, paddingTop: 4 }]}
    trailing={<><IconButton label="Sync practice" name="repeat" onPress={openSync} />
      <Action compact primary icon="bolt" onPress={() => setQuick(true)}>Quick log</Action></>}>
    <PracticeTabs section={section} onChange={change} />
    {action.error && <Notice error>{action.error}</Notice>}
    {section === 'overview' && <>
      {!quick && <QuickLog rows={rows} navigation={navigation} onLogged={reset} />}
      <View style={s.row}>
        <Tap style={[s.grow, { alignItems: 'stretch' }]} onPress={() => navigation.navigate('ReviewHome')}>
          <Surface><Icon name="review" /><Copy kind="label">Due for revision</Copy><Copy kind="headline">{due.length} due</Copy><Copy tone="accent" kind="label">Start review →</Copy></Surface>
        </Tap>
        <Tap style={[s.grow, { alignItems: 'stretch' }]} onPress={tracker}>
          <Surface><Icon name="chart" /><Copy kind="label">Tracker stats</Copy><Copy kind="headline">{solved} solved</Copy><Copy tone="accent" kind="label">View tracker →</Copy></Surface>
        </Tap>
      </View>
      {plan || <Action icon="plan" onPress={() => destination(navigation, 'Plans')}>Explore practice plans</Action>}
      <View style={s.row}><Copy heading kind="title" style={s.grow}>Suggested quick drills</Copy>
        <Action compact onPress={() => change('drills')}>All 4 modes</Action></View>
      {drills.slice(0, 2).map(item => <Row key={item.id} icon="watch" title={item.title}
        description={item.mode + ' · ' + item.minutes + ' min'} onPress={() => { setMode(item.mode); change('drills'); }} />)}
      <Action icon="code" onPress={tracker}>Browse problem tracker</Action>
      <Copy heading kind="title">Recent practice log</Copy>{logRows(rows.slice(0, 3))}
    </>}
    {section === 'log' && <>
      <View style={s.wrap}>{['All', 'Due now', 'Queued', 'Not in queue'].map(label =>
        <Action compact key={label} primary={revision === label} onPress={() => setRevision(label)}>{label}</Action>)}</View>
      <Select label="Pattern" value={pattern} items={['All patterns', ...new Set(rows.map(row => row.pattern))]} onChange={setPattern} />
      <Select label="Difficulty" value={difficulty} items={['All difficulties', 'Easy', 'Medium', 'Hard']} onChange={setDifficulty} />
      <View style={s.row}><Copy kind="title" style={s.grow}>{visible.length} {visible.length === 1 ? 'problem' : 'problems'}</Copy><Action compact onPress={reset}>Reset filters</Action></View>
      {logRows(visible)}<Action onPress={tracker}>Browse problem tracker</Action>
    </>}
    {section === 'drills' && <NativeDrill key={mode} {...{ mode, setMode }} />}
    {section === 'plans' && <>{plan}
      <Copy heading kind="title">Explore additional tracks</Copy>
      {curatedPlans.filter(item => ['Coding', 'System design'].includes(item.category)).map(item => {
        const entry = state.enrollments.find(e => e.plan.id === item.id && !e.completedAt);
        return <Surface key={item.id}>
          <Copy kind="label" tone="accent">{item.category} · {item.days.length} days</Copy>
          <Copy kind="title">{item.title}</Copy><Copy tone="secondary">{item.desc}</Copy>
          <Action onPress={() => navigation.navigate('PlanDetails', entry ? { enrollmentId: entry.id } : { planId: item.id })}>{entry ? 'Open workspace' : 'Open track'}</Action>
        </Surface>;
      })}
      <Section title="Pattern progress matrix">{[...new Set(rows.map(row => row.pattern))].map(key => {
        const list = rows.filter(row => row.pattern === key);
        return <Row key={key} title={key} description={list.filter(row => row.status === 'Solved').length + '/' + list.length + ' solved · ' + list.filter(row => row.revision).length + ' in revision'} />;
      })}{!rows.length && <Muted>Log your first solve to build your pattern progress.</Muted>}</Section>
    </>}
    {section === 'progress' && <>
      <Surface>
        <Copy kind="label" tone="accent">{connector?.handle ? '@' + connector.handle : 'LeetCode public profile'}</Copy>
        <Copy heading kind="display">{connector?.progressTotals?.solved ?? '—'} solved</Copy>
        <View style={s.wrap}>{['Easy','Medium','Hard'].map(level => <Badge key={level}>{level} {connector?.progressTotals?.solvedByDifficulty?.[level] ?? '—'}</Badge>)}</View>
        <Action primary icon="repeat" onPress={openSync}>Refresh stats & sync</Action>
      </Surface>
      <Row title="DevOrbit tracker" description={solved + ' solved in your practice log'} onPress={() => change('log')} />
      <Copy heading kind="title">Recent submissions & suggestions</Copy>{logRows(practiceSubmissions(state))}
    </>}
    <Action icon="link" onPress={openSync}>Practice connectors</Action>
    {quick && <QuickLog rows={rows} navigation={navigation} onLogged={reset} onClose={() => setQuick(false)} />}
    {target && <ReflectionSheet key={target.id} target={target} onClose={() => setTarget(null)} />}
  </Page>;
}
