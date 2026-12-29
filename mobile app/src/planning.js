import React, { useEffect, useState } from 'react';
import { View } from 'react-native';
import * as Crypto from 'expo-crypto';
import { kinds, planDayAccess, planSchedule, planTaskProblem } from '../../shared/model.js';
import { activeLearningWindow, buildPlanSession, durationLabel, learningReminder, planSuggestions, routineFor, routinePresets, routineSummary, taskIdentity, windowEnd } from '../../shared/planning.js';
import { WorkspaceHeader } from './plan-ui';
import { Action, Badge, Copy, Surface, layout as styles } from './native-design';
import { useWorkspace } from './state';
import { enableRevisionPush, disableRevisionPush, useRevisionPushStatus } from './revision-push';
import { Actions, Body, Button, Card, Empty, Field, Muted, Notice, DesignPage as Page, Row, Section, Segments, Select, ThemeSwitch, Title, useAction } from './ui';

const days = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];
const newWindow = () => ({ id: Crypto.randomUUID(), days: [1, 2, 3, 4, 5], start: '19:00', minutes: 120, remind: false });
export function MobileRoutineFields({ value, onChange, compact = false }) {
  const [editing, setEditing] = useState(null);
  const change = (index, values) => onChange({ ...value, windows: value.windows.map((window, i) => index === i ? { ...window, ...values } : window) });
  return <>
    {!compact && <Notice>Shared across your plans. Your pinned plan uses the next window.</Notice>}
    <Actions>{routinePresets.map(preset => <Button key={preset.label} variant="secondary" disabled={value.windows.length >= 14} onPress={() => onChange({ ...value, windows: [...value.windows, { ...preset, id: Crypto.randomUUID(), remind: false }] })}>+ {preset.label}</Button>)}</Actions>
    {value.windows.map((window, index) => <Surface key={window.id}>
      {compact && <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}><View style={{ flex: 1 }}><Body style={{ fontFamily: 'GeistSemiBold' }}>{window.days.map(day => days[day]).join(', ')}</Body><Muted style={{ fontFamily: 'SpaceMono', fontSize: 10 }}>{`${window.start} – ${windowEnd(window)} · ${window.minutes} min`}</Muted></View><Button variant="secondary" onPress={() => setEditing(editing === window.id ? null : window.id)}>{editing === window.id ? 'Done' : 'Edit'}</Button></View>}
      <View style={{ gap: 12, display: !compact || editing === window.id ? 'flex' : 'none' }}><Body>Learning window {index + 1}</Body>
      <Actions>{[1, 2, 3, 4, 5, 6, 0].map(day => <Button key={day} variant={window.days.includes(day) ? 'primary' : 'secondary'} onPress={() => change(index, { days: window.days.includes(day) ? window.days.filter(item => item !== day) : [...window.days, day] })}>{days[day]}</Button>)}</Actions>
      <Field label="Start time (HH:MM)" value={window.start} maxLength={5} onChangeText={start => change(index, { start })} />
      <Actions><View style={{ flex: 1 }}><Field label="Hours" keyboardType="number-pad" value={String(Math.floor(window.minutes / 60))} onChangeText={text => change(index, { minutes: Number(text) * 60 + window.minutes % 60 })} /></View><View style={{ flex: 1 }}><Field label="Minutes" keyboardType="number-pad" value={String(window.minutes % 60)} onChangeText={text => change(index, { minutes: Math.floor(window.minutes / 60) * 60 + Number(text) })} /></View></Actions>
      <Segments label="Duration shortcuts" items={[30, 60, 120, 180, 300].map(minutes => [minutes, durationLabel(minutes)])} value={window.minutes} onChange={minutes => change(index, { minutes })} />
      <Muted>Custom durations: edit hours and minutes above.</Muted>
      <Notice icon="time">Ends at {windowEnd(window)}</Notice>
      <Row title="Remind at window start" description="One reminder per enabled window" trailing={<ThemeSwitch accessibilityLabel={'Reminder for window ' + (index + 1)} value={window.remind} onValueChange={remind => change(index, { remind })} />} />
      <Button variant="quiet" icon="trash" onPress={() => onChange({ ...value, windows: value.windows.filter((_, i) => index !== i) })}>Remove window</Button></View>
    </Surface>)}
    <Button variant="secondary" icon="plus" disabled={value.windows.length >= 14} onPress={() => { const next = newWindow(); onChange({ ...value, windows: [...value.windows, next] }); setEditing(next.id); }}>Add learning window</Button>
    <Row title="Review in my session" description="Relevant due reviews stay optional" trailing={<ThemeSwitch accessibilityLabel="Include review suggestions" value={value.review} onValueChange={review => onChange({ ...value, review })} />} />
    <Row title="Quiet hours" trailing={<ThemeSwitch accessibilityLabel="Quiet hours" value={value.quiet.enabled} onValueChange={enabled => onChange({ ...value, quiet: { ...value.quiet, enabled } })} />} />
    {value.quiet.enabled && <><Field label="Quiet hours start (HH:MM)" value={value.quiet.start} maxLength={5} onChangeText={start => onChange({ ...value, quiet: { ...value.quiet, start } })} /><Field label="Quiet hours end (HH:MM)" value={value.quiet.end} maxLength={5} onChangeText={end => onChange({ ...value, quiet: { ...value.quiet, end } })} /></>}
  </>;
}

export function PlanAvailabilityScreen({ navigation }) {
  const { state, act, api, user, config } = useWorkspace();
  const [value, setValue] = useState(() => structuredClone(routineFor(state)));
  const [push, setPush] = useRevisionPushStatus(user?.id);
  const action = useAction();
  return <Page navigation={navigation} title="Learning availability" contentStyle={styles.page} dock={<Button busy={action.busy} onPress={() => action.run(async () => { await act({ type: 'learning-routine', values: value }); navigation.goBack(); })}>Save availability</Button>}>
    <Surface featured><Copy kind="label" tone="accent">Shared across all active plans</Copy><Copy heading kind="title">Weekly capacity</Copy><Title compact subtitle={routineSummary(state, value).next}>{`${Math.round(routineSummary(state, value).minutes / 6) / 10} hrs / week`}</Title><Muted>{`Across ${routineSummary(state, value).windows} study windows · ${state.preferences.timezone}`}</Muted></Surface>
    <Section title="Study windows"><MobileRoutineFields compact value={value} onChange={setValue} /></Section>
    <Muted>Times use {state.preferences.timezone}. Change timezone in Settings.</Muted>
    {user && config.revisionPush ? <Row icon="bell" title="Mobile push" description="Uses your existing DevOrbit notification registration" trailing={<ThemeSwitch accessibilityLabel="Mobile learning push" value={push} disabled={action.busy} onValueChange={enabled => action.run(async () => { await (enabled ? enableRevisionPush : disableRevisionPush)(api, user.id); setPush(enabled); })} />} /> : <Muted>{user ? 'Background push is unavailable on this server. Your reminder still appears in the app.' : 'Reminders appear in the app. Sign in to enable background push.'}</Muted>}
    {action.error && <Notice error>{action.error}</Notice>}
  </Page>;
}

export function MobilePlanningOverview({ navigation }) {
  const { state } = useWorkspace();
  const windows = routineFor(state).windows;
  return <Card><Row icon="time" title="Your learning availability" description="Shared across your plans" onPress={() => navigation.navigate('PlanAvailability')} />
    {windows.length ? windows.map(window => <Muted key={window.id}>{window.days.map(day => days[day]).join(', ')} · {window.start}–{windowEnd(window)} · {durationLabel(window.minutes)}</Muted>) : <Muted>Choose a start time and any duration.</Muted>}
  </Card>;
}

export function PlanEditDayScreen({ navigation, route }) {
  const { state, act } = useWorkspace();
  const entry = state.enrollments.find(item => item.id === route.params.enrollmentId);
  if (!entry || entry.plan.mode !== 'flexible' || route.params.day > entry.plan.days.length || route.params.day >= 90) return <Page navigation={navigation} title="Edit plan"><Empty title="This day cannot be edited" /></Page>;
  return <DayEditor key={entry.id + ':' + route.params.day} {...{ navigation, entry }} day={route.params.day} act={act} />;
}
function DayEditor({ navigation, entry, day, act }) {
  const [revision] = useState(entry.editVersion ?? 0);
  const [topic, setTopic] = useState(entry.plan.days[day]?.topic ?? '');
  const [tasks, setTasks] = useState(() => entry.plan.days[day]?.tasks.map((task, index) => ({ ...task, id: taskIdentity(entry, day, index) })) ?? [{ id: Crypto.randomUUID(), title: '', kind: 'Study', minutes: 15, source: '', page: '', url: '' }]);
  const completed = new Set((entry.plan.days[day]?.tasks ?? []).flatMap((_, index) => entry.done[`${day}:${index}`] ? [taskIdentity(entry, day, index)] : []));
  const action = useAction();
  const change = (index, values) => setTasks(items => items.map((task, i) => index === i ? { ...task, ...values } : task));
  const move = (index, offset) => setTasks(items => { const next = [...items]; [next[index], next[index + offset]] = [next[index + offset], next[index]]; return next; });
  return <Page navigation={navigation} title={`Edit day ${day + 1}`} dock={<Button busy={action.busy} onPress={() => action.run(async () => { await act({ type: 'plan-edit-day', id: entry.id, revision, day, topic, tasks }); navigation.goBack(); })}>Save day changes</Button>}>
    <Notice>Flexible plans let you edit today and future days. Reopen completed activities before changing them.</Notice>
    <Field label="Day topic" value={topic} maxLength={120} onChangeText={setTopic} />
    {tasks.map((task, index) => <Card key={task.id}>
      <Body>Activity {index + 1}{completed.has(task.id) ? ' · Completed' : ''}</Body>
      <Field label="Activity title" value={task.title} editable={!completed.has(task.id)} maxLength={240} onChangeText={title => change(index, { title })} />
      {!completed.has(task.id) && <><Select label="Activity type" value={task.kind} items={kinds} onChange={kind => change(index, { kind })} /><Field label="Estimated minutes" value={String(task.minutes)} keyboardType="number-pad" onChangeText={text => change(index, { minutes: Number(text) })} /><Field label="Resource URL" value={task.url ?? ''} keyboardType="url" onChangeText={url => change(index, { url })} /></>}
      <Actions><Button variant="secondary" disabled={index === 0} onPress={() => move(index, -1)}>Move up</Button><Button variant="secondary" disabled={index === tasks.length - 1} onPress={() => move(index, 1)}>Move down</Button></Actions>
      <Button variant="quiet" disabled={tasks.length === 1 || completed.has(task.id)} onPress={() => setTasks(items => items.filter(item => item.id !== task.id))}>Remove activity</Button>
    </Card>)}
    <Button variant="secondary" icon="plus" disabled={tasks.length >= 12} onPress={() => setTasks(items => [...items, { id: Crypto.randomUUID(), title: '', kind: 'Study', minutes: 15, url: '', source: '', page: '' }])}>Add activity</Button>
    {action.error && <Notice error>{action.error}</Notice>}
  </Page>;
}

function useClock() {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => { const timer = setInterval(() => setNow(new Date()), 15000); return () => clearInterval(timer); }, []);
  return now;
}
export function MobilePlanReminder({ navigation }) {
  const { state, act } = useWorkspace();
  const reminder = learningReminder(state, useClock());
  const action = useAction();
  if (!reminder) return null;
  return <Card emphasized><Body>{reminder.title}</Body><Muted>{reminder.body}</Muted>
    <Button onPress={() => navigation.navigate('PlanSession', { enrollmentId: reminder.enrollmentId })}>Open plan session</Button>
    <Actions><Button variant="secondary" busy={action.busy} onPress={() => action.run(() => act({ type: 'plan-reminder', windowKey: reminder.id, action: 'snooze' }))}>In 15 min</Button><Button variant="quiet" busy={action.busy} onPress={() => action.run(() => act({ type: 'plan-reminder', windowKey: reminder.id, action: 'skip' }))}>Skip today</Button></Actions>
    {action.error && <Notice error>{action.error}</Notice>}
  </Card>;
}

export function Session({ navigation, entry, notice, view, setView, budget, setBudget, review, setReview, openTask, clone }) {
  const { state, act } = useWorkspace();
  const now = useClock();
  const window = activeLearningWindow(state, now);
  const [custom, setCustom] = useState(false);
  const minutes = budget ?? window?.remaining ?? routineFor(state).windows[0]?.minutes ?? state.preferences.dailyMinutes;
  const valid = Number.isInteger(Number(minutes)) && Number(minutes) >= 5 && Number(minutes) <= 1440;
  const available = valid ? Math.min(Number(minutes), window?.remaining ?? 1440) : 0;
  const action = useAction();
  const session = state.planSessions?.find(item => item.enrollmentId === entry.id && ['active', 'paused'].includes(item.status));
  const preview = buildPlanSession(state, entry, available, now, review);
  const blocks = session?.blocks ?? preview.blocks;
  const suggestions = planSuggestions(state, entry, now);
  const summary = routineSummary(state, routineFor(state), now);
  const proposed = preview.blocks.find(block => block.kind === 'review');
  return <Page navigation={navigation} title={view === 'Today' ? 'Plan session' : view} contentStyle={[styles.page, { gap: 16 }]} dock={view === 'Today' && (!session ? <Button busy={action.busy} disabled={!blocks.length || available < 5} onPress={() => action.run(() => act({ type: 'plan-session-start', id: entry.id, minutes: available, ...(proposed && { review: { id: proposed.id, type: proposed.type } }) }))}>Start plan session</Button> : <Actions><Button variant="secondary" busy={action.busy} onPress={() => action.run(() => act({ type: 'plan-session-state', id: entry.id, sessionId: session.id, status: session.status === 'paused' ? 'active' : 'paused' }))}>{session.status === 'paused' ? 'Resume' : 'Pause'}</Button><Button busy={action.busy} onPress={() => action.run(() => act({ type: 'plan-session-state', id: entry.id, sessionId: session.id, status: 'ended' }))}>End & save</Button></Actions>)}>
    <WorkspaceHeader entry={entry} pinned={state.activePlan === entry.id} view={view} onChange={setView} />
    {notice && <Notice error>{notice}</Notice>}
    {view === 'Settings' ? <>
      <Surface>
        <Copy heading kind="title">Plan details</Copy>
        <Copy>{entry.plan.category} · {entry.plan.level} · {entry.plan.mode === 'drip' ? 'Drip' : 'Flexible'}</Copy>
        {!!entry.plan.goal && <Copy tone="secondary">{entry.plan.goal}</Copy>}
        <Action icon="copy" onPress={clone}>Clone as draft</Action>
        {!entry.completedAt && <Action icon="pin" disabled={action.busy} onPress={() => action.run(() => act({
          type: state.activePlan === entry.id ? 'pause' : 'activate', id: entry.id }))}>
          {state.activePlan === entry.id ? 'Unpin from Today' : 'Pin to Today'}
        </Action>}
      </Surface>
      <Surface>
        <Copy kind="title" heading>Study windows</Copy>
        <Copy>{summary.next} · {state.preferences.dailyMinutes} min/day target</Copy>
        {routineFor(state).windows.map(item => <Copy key={item.id} kind="small" tone="secondary">{item.days.map(d => days[d]).join(', ')} · {item.start}–{windowEnd(item)}</Copy>)}
        <Copy tone="secondary">Optional revision suggestions are {routineFor(state).review ? 'on' : 'off'}. Catch-up follows completed tasks.</Copy>
        <Action icon="time" onPress={() => navigation.navigate('PlanAvailability')}>Time & reminders</Action>
      </Surface>
    </> : view === 'Suggestions' ? <>
      <Copy heading kind="headline">Revision suggestions</Copy>
      <Copy tone="secondary">Optional reviews never block your plan progress.</Copy>
      {session && <Notice>End the current session before adding a review to a new one.</Notice>}
      {suggestions.map(item => <Surface key={item.type + item.id}>
        <Copy kind="mono" tone="accent">{item.type === 'flashcard' ? 'Flashcard' : 'Practice'} · {item.minutes} min</Copy>
        <Copy kind="title">{item.title}</Copy><Copy tone="secondary">{item.reason}</Copy>
        <Action disabled={!!session} onPress={() => { setReview(item); setView('Today'); }}>Preview in session</Action>
      </Surface>)}
      {!suggestions.length && <Empty title="No due review suggestions" description="Relevant due flashcards and practice problems appear here." />}
    </> : <>
      <View style={styles.wrap}><Copy heading kind="headline">{session ? 'Plan session' : 'Session builder'}</Copy>
        <Badge>{session?.status ?? (entry.plan.mode === 'drip' ? 'Drip' : 'Flexible')}</Badge></View>
      <Action icon="time" onPress={() => navigation.navigate('PlanAvailability')}>
        {window ? window.start + '–' + windowEnd(window) + ' · ' + window.remaining + ' min left' : summary.next}
      </Action>
      {!session && <View style={styles.stack}>
        <View style={[styles.wrap, { gap: 4 }]}>{[30, 45, 60].map(n =>
          <Action compact key={n} primary={!custom && Number(minutes) === n} accessibilityState={{ selected: !custom && Number(minutes) === n }}
            style={{ paddingHorizontal: 8, flexGrow: 1 }} onPress={() => { setCustom(false); setBudget(n); }}>{n} min</Action>)}
          <Action compact style={{ paddingHorizontal: 8, flexGrow: 1 }} primary={custom}
            onPress={() => setCustom(!custom)}>Custom</Action>
        </View>
        {(custom || ![30, 45, 60].includes(Number(minutes))) && <>
          <Field label="Custom session minutes" keyboardType="number-pad" value={String(minutes)} onChangeText={setBudget} />
          <View style={styles.wrap}>{[120, 180, 300].map(n => <Action compact key={n} primary={Number(minutes) === n}
            onPress={() => setBudget(n)}>{durationLabel(n)}</Action>)}</View>
        </>}
        {!valid ? <Notice error>Enter 5 to 1,440 whole minutes.</Notice> : available < minutes &&
          <Notice>Limited to {available} minutes remaining in your study window.</Notice>}
      </View>}
      {review && !session && <Surface><Copy>{proposed ? 'Preview includes ' + review.title : 'This review is no longer due or does not fit this session.'}</Copy>
        <Action onPress={() => setReview(null)}>Remove suggestion</Action></Surface>}
      <Copy heading kind="title">Session checklist · {session?.minutes ?? preview.minutes} min</Copy>
      {blocks.map((block, blockIndex) => {
        if (block.kind === 'break') return <Row key={'break' + blockIndex} icon="time" title="Take a break" description="Session only" trailing={`${block.minutes} min`} />;
        if (block.kind === 'review') return <Row key={block.id} icon="review" title={block.title} description={`Revision · ${block.minutes} min`} onPress={() => navigation.navigate(block.type === 'flashcard' ? 'ReviewSession' : 'SmartRevisionSession', { ids: [block.id] })} />;
        const index = entry.plan.days[block.day]?.tasks.findIndex((_, task) => taskIdentity(entry, block.day, task) === block.taskId) ?? -1;
        const task = entry.plan.days[block.day]?.tasks[index];
        if (!task) return <Notice key={block.taskId}>An activity changed. End this session to rebuild it.</Notice>;
        const done = Boolean(entry.done[`${block.day}:${index}`]);
        const editable = planDayAccess(entry.plan, block.day, planSchedule(entry, state.preferences.timezone, now).currentDay) === 'editable';
        const problem = planTaskProblem(task);
        return <Surface key={block.taskId}>
          <View style={styles.row}>
            <View style={styles.grow}>
              <Copy kind="label" tone={done ? 'success' : 'accent'}>Day {block.day + 1} · {task.kind}{done ? ' · Complete' : ''}</Copy>
              <Copy kind="title">{task.title}</Copy>
            </View>
            <Copy kind="mono">{task.minutes}m</Copy>
          </View>
          {(task.url || task.page || problem) && <Action icon="external" onPress={() => action.run(() => openTask(block.day, index))}>Open resource</Action>}
          {session && <Button variant="secondary" disabled={!editable} busy={action.busy} onPress={() => action.run(() => act({ type: 'plan-task', id: entry.id, day: block.day, task: index, taskId: block.taskId, completed: !done }))}>{done ? 'Reopen activity' : 'Mark complete'}</Button>}
        </Surface>;
      })}
      {!blocks.length && <Empty title="No activity fits yet" description="Try a longer session, or edit your plan activities." />}
      <Surface featured><Copy kind="title">Total session time · {session?.minutes ?? preview.minutes} min</Copy>
        <Copy kind="small" tone="secondary">Includes breaks. Progress updates this plan.</Copy></Surface>
      <Button variant="quiet" onPress={() => setView('Schedule')}>Browse schedule & edit activities</Button>
    </>}
    {action.error && <Notice error>{action.error}</Notice>}
  </Page>;
}
