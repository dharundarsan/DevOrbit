import React, { useState } from 'react';
import { ScrollView, View } from 'react-native';
import { curatedPlans } from '../../shared/catalog.js';
import { planProgress, planSchedule } from '../../shared/model.js';
import { drills, drillModes, emptyReflection, practiceRows, practicePlanStats, practiceSubmissions, practiceSections, practiceTarget } from '../../shared/practice-experience.js';
import { useWorkspace } from './state';
import { Actions, Body, Button, Empty, Field, Metrics, Muted, Notice, DesignPage as Page, Pill, Progress, Row, Section, Select, Sheet, ThemeSwitch, Title, useAction } from './ui';
import { PlanHeading, PlanSurface, PlanTabs } from './plan-ui';

function ReflectionSheet({ target, onClose }) {
  const { act } = useWorkspace();
  const [value, setValue] = useState({ ...emptyReflection, ...target, ...target.reflection });
  const [queue, setQueue] = useState(Boolean(target.revision));
  const action = useAction();
  const change = (key, next) => setValue(previous => ({ ...previous, [key]: next }));
  return <Sheet title="Post-solve reflection" onClose={onClose} dock={<Button busy={action.busy} onPress={() => action.run(async () => { await act({ type: 'practice-reflection', id: target.id, values: value }); if (queue && !target.revision) await act({ type: 'revision-add', id: target.id, title: value.title }); onClose(); })}>Save reflection</Button>}>
    <Field label="Problem title" value={value.title} onChangeText={text => change('title', text)} maxLength={240} />
    {[['pattern', 'Core pattern', 120], ['invariant', 'Pattern / invariant', 1000], ['time', 'Time complexity', 120], ['space', 'Space complexity', 120], ['gotcha', 'Key edge case / gotcha', 1500]].map(([key, label, max]) => <Field key={key} label={label} value={value[key]} onChangeText={text => change(key, text)} maxLength={max} multiline={key === 'gotcha'} />)}
    <Select label="Initial struggle tag" items={['Solved solo', 'Needed hint', 'Looked up']} value={value.struggle} onChange={text => change('struggle', text)} />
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
  return <><ScrollView horizontal showsHorizontalScrollIndicator={false}><View style={{ minWidth: 500 }}><PlanTabs items={drillModes.map(mode => [mode, mode])} value={mode} onChange={setMode} /></View></ScrollView>
    <PlanSurface><Actions><Pill>{mode}</Pill><Muted>{drill.minutes} min</Muted></Actions><Title compact subtitle={drill.prompt}>{drill.title}</Title><Body>Select the {mode === 'Pattern ID' ? 'core pattern' : 'best answer'}</Body>
      {drill.choices.map((choice, index) => <Button variant={selected === index ? 'primary' : 'secondary'} key={choice} icon={selected === index ? 'check' : undefined} onPress={() => setSelected(index)}>{choice}</Button>)}
      {mode === 'Pattern ID' && <><Body>Target complexity</Body><Actions>{['O(n) / O(n)', 'O(n log n) / O(1)', 'O(n²) / O(1)'].map(value => <Button key={value} variant={complexity === value ? 'primary' : 'secondary'} onPress={() => setComplexity(value)}>{value}</Button>)}</Actions></>}
      <Row title="Promote tricky drills to Smart Revision" trailing={<ThemeSwitch accessibilityLabel="Promote drill" value={promote} onValueChange={setPromote} />} />
      {revealed ? <Notice icon="book">{selected === drill.answer && (mode !== 'Pattern ID' || complexity === 'O(n) / O(n)') ? 'Correct approach. ' : 'Review the approach. '}{drill.explanation}</Notice> : <Button busy={action.busy} disabled={selected === null || (mode === 'Pattern ID' && !complexity)} onPress={() => action.run(async () => { if (promote) { await act({ type: 'practice-reflection', id: 'drill-' + drill.id, solved: false, values: { ...emptyReflection, title: drill.title, pattern: mode, invariant: drill.explanation, time: drill.complexity, struggle: selected === drill.answer && (mode !== 'Pattern ID' || complexity === 'O(n) / O(n)') ? 'Solved solo' : 'Needed hint' } }); await act({ type: 'revision-add', id: 'drill-' + drill.id, title: drill.title }); } setRevealed(true); })}>Reveal breakdown</Button>}
      {action.error && <Notice error>{action.error}</Notice>}
    </PlanSurface><Section title="Up next in drills">{drills.filter(item => item.mode !== mode).map(item => <Row key={item.id} title={item.title} description={`${item.mode} · ${item.minutes} min`} icon="practice" onPress={() => setMode(item.mode)} />)}</Section></>;
}

export function NativePracticeHub({ navigation }) {
  const { state, act } = useWorkspace();
  const action = useAction();
  const [section, setSection] = useState('overview');
  const [input, setInput] = useState('');
  const [target, setTarget] = useState(null);
  const [pattern, setPattern] = useState('All patterns');
  const [revision, setRevision] = useState('All');
  const [mode, setMode] = useState('Pattern ID');
  const [difficulty, setDifficulty] = useState('All difficulties');
  const rows = practiceRows(state);
  const due = rows.filter(row => row.due);
  const pinned = state.enrollments.find(entry => entry.id === state.activePlan);
  const day = pinned ? Math.max(0, Math.min(planSchedule(pinned, state.preferences.timezone).currentDay, pinned.plan.days.length - 1)) : 0;
  const quickLog = () => action.run(async () => { const next = practiceTarget(input); setTarget(rows.find(row => row.id === next.id) || next); });
  const logRows = list => list.length ? list.map(row => <PlanSurface key={row.id + (row.submissionId || '')}><PlanHeading title={row.title} detail={`${row.pattern} · ${row.difficulty || row.status}`} onPress={() => setTarget(row)} icon={section === 'overview' ? null : 'code'} badge={row.revision ? row.due ? 'Due' : 'Queued' : undefined} />{row.at && <Muted>Accepted · {new Date(row.at).toLocaleDateString()}</Muted>}{section !== 'overview' && row.reflection?.invariant && <Body>Invariant: {row.reflection.invariant}</Body>}{section !== 'overview' && row.reflection?.gotcha && <Muted>Gotcha: {row.reflection.gotcha}</Muted>}{section !== 'overview' && row.reflection && <Muted>{`${row.reflection.time} / ${row.reflection.space} · ${row.reflection.struggle}`}</Muted>}{section !== 'overview' && <Actions><Button variant="quiet" onPress={() => setTarget(row)}>Reflect</Button>{!row.revision && <Button variant="quiet" busy={action.busy} onPress={() => action.run(() => act({ type: 'revision-add', id: row.id, title: row.title }))}>+ Revise</Button>}<Button variant="quiet" onPress={() => navigation.navigate('Problem', { id: row.id })}>Open problem</Button></Actions>}</PlanSurface>) : <Empty icon="book" title="Your practice log starts here" description="Log an external solve or browse the problem tracker." />;
  const plan = pinned && <PlanSurface><View style={{ flexDirection: 'row', justifyContent: 'space-between' }}><Muted style={{ color: '#D0BCFF', fontSize: 10, fontFamily: 'GeistMedium' }}>{`ACTIVE PLAN · DAY ${day + 1}/${pinned.plan.days.length}`}</Muted><Muted>{practicePlanStats(state, pinned).due} due</Muted></View><Body style={{ fontFamily: 'SpaceGrotesk', fontSize: 16 }}>{pinned.plan.title}</Body><View style={{ borderTopWidth: 1, borderTopColor: '#494454', paddingTop: 8, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}><Muted>{`${practicePlanStats(state, pinned).practiced} practiced · ${practicePlanStats(state, pinned).queued} in revision`}</Muted><Button variant="quiet" onPress={() => navigation.navigate('PlanDetails', { enrollmentId: pinned.id })}>Open plan</Button></View></PlanSurface>;
  const titles = { overview: 'Practice', log: 'Problem & pattern log', drills: 'Quick drills', plans: 'Practice plans', progress: 'LeetCode progress' };
  const shortLabels = ['Overview', 'Problem Log', 'Quick Drills', 'Plans', 'LeetCode'];
  return <Page title={titles[section]} trailing={<Button icon="plus" style={{ borderRadius: 999 }} onPress={() => setSection('overview')}>Quick log</Button>}>
    <ScrollView horizontal showsHorizontalScrollIndicator={false}><View style={{ minWidth: 480 }}><PlanTabs pills items={practiceSections.map(([id], index) => [id, shortLabels[index]])} value={section} onChange={setSection} /></View></ScrollView>
    {section === 'overview' && <PlanSurface highlighted><View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}><Body style={{ fontFamily: 'SpaceGrotesk', fontSize: 16 }}>10-second quick log</Body><Muted style={{ fontFamily: 'SpaceMono', fontSize: 10 }}>Auto-dedupe</Muted></View><Field labelHidden label="Problem URL or title" value={input} onChangeText={setInput} placeholder="Paste URL or problem title" /><Button icon="plus" busy={action.busy} onPress={quickLog}>Log & reflect</Button></PlanSurface>}
    {action.error && <Notice error>{action.error}</Notice>}
    {section === 'overview' && <><Row icon="review" title={`${due.length} items due in Smart Revision`} description="Quick retrieval checks · No IDE needed" onPress={() => navigation.getParent()?.navigate('Review', { screen: 'ReviewHome' })} />{plan || <Button variant="secondary" onPress={() => navigation.navigate('Plans')}>Explore practice plans</Button>}<Section title="3–5 min mobile drills" action={<Button variant="quiet" onPress={() => setSection('drills')}>See all</Button>}><ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 12 }}>{[drills[0], drills[2]].map(drill => <PlanSurface key={drill.id} style={{ width: 256 }}><Actions><Pill>{drill.mode}</Pill><Muted>{drill.minutes} min</Muted></Actions><PlanHeading title={drill.mode === 'Pattern ID' ? 'Monotonic Stack vs. Window' : 'Break this LRU cache'} detail={drill.mode === 'Pattern ID' ? 'Pick the invariant from constraints.' : 'A quick cache edge-case check.'} icon={null} /><Button variant="secondary" onPress={() => { setMode(drill.mode); setSection('drills'); }}>Start drill</Button></PlanSurface>)}</ScrollView></Section><Section title="Recent solves">{logRows(rows.slice(0, 3))}</Section><Button variant="secondary" icon="code" onPress={() => navigation.navigate('PracticeTracker')}>Browse problem tracker</Button></>}
    {section === 'log' && <><ScrollView horizontal showsHorizontalScrollIndicator={false}><PlanTabs pills items={[["All", `All (${rows.length})`], ["Due", `Due (${due.length})`], ["Queued", "Queued"]]} value={revision} onChange={setRevision} /></ScrollView><ScrollView horizontal showsHorizontalScrollIndicator={false}><PlanTabs pills items={['All patterns', ...new Set(rows.map(row => row.pattern))].map(value => [value, value])} value={pattern} onChange={setPattern} /></ScrollView>{logRows(rows.filter(row => (pattern === 'All patterns' || row.pattern === pattern) && (difficulty === 'All difficulties' || row.difficulty === difficulty) && (revision === 'All' || (revision === 'Due' ? row.due : revision === 'Queued' ? row.revision : !row.revision))))}<Button variant="quiet" onPress={() => navigation.navigate('PracticeTracker')}>Browse problem tracker</Button></>}
    {section === 'drills' && <NativeDrill key={mode} {...{ mode, setMode }} />}
    {section === 'plans' && <>{plan}<Section title="More practice tracks">{curatedPlans.filter(plan => ['Coding', 'System design'].includes(plan.category)).map(plan => <PlanSurface key={plan.id}><PlanHeading title={plan.title} detail={`${plan.category} · ${plan.days.length} days`} icon="map" /><Muted>{plan.desc}</Muted><Button variant="secondary" onPress={() => navigation.navigate('PlanDetails', { planId: plan.id })}>Open track</Button></PlanSurface>)}</Section><Section title="Pattern progress matrix">{[...new Set(rows.map(row => row.pattern))].map(pattern => { const list = rows.filter(row => row.pattern === pattern); return <Row key={pattern} title={pattern} description={`${list.filter(row => row.status === 'Solved').length}/${list.length} practiced · ${list.filter(row => row.revision).length} in Revision`} />; })}{!rows.length && <Muted>Log your first solve to build your pattern progress.</Muted>}</Section></>}
    {section === 'progress' && <><Metrics items={[[state.connectors.leetcode?.progressTotals?.solved ?? '—', 'Total solved'], ...['Easy', 'Medium', 'Hard'].map(level => [state.connectors.leetcode?.progressTotals?.solvedByDifficulty?.[level] ?? '—', level])]} /><Muted>{rows.filter(row => row.status === 'Solved').length} solved in the tracker across both platforms.</Muted><Button icon="repeat" onPress={() => navigation.navigate('PracticeSync')}>Refresh stats & sync</Button><Section title="Past submissions">{logRows(practiceSubmissions(state))}</Section></>}
    <Button variant="quiet" icon="link" onPress={() => navigation.navigate('PracticeSync')}>Practice connectors</Button>
    {target && <ReflectionSheet key={target.id} target={target} onClose={() => setTarget(null)} />}
  </Page>;
}
