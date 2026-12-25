import { useEffect, useState } from 'react';
import { Bell, CalendarDays, Check, Clock3, Coffee, Pencil, Plus, RotateCcw, Trash2, ArrowUp, ArrowDown, ChevronDown } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { kinds, planDayAccess, planSchedule, planTaskProblem } from '../shared/model.js';
import { activeLearningWindow, buildPlanSession, durationLabel, learningReminder, planSessionFocus, planSuggestions, routineFor, routinePresets, routineSummary, sessionBlockDone, taskIdentity, windowEnd } from '../shared/planning.js';
import { learningTask, planDisplayTitle } from '../shared/learning-flow.js';
import { LearningFlow } from './interview-prep.jsx';
import { Badge, Button, Empty, ErrorBox, External, Field, Panel, SectionTitle, Tabs, useApp, useSubmit } from './ui.jsx';
import './planning.css';
import './practice.css';

const days = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];
const presets = [30, 60, 120, 180, 300];
const dayNames = window => [1, 2, 3, 4, 5, 6, 0].filter(day => window.days.includes(day)).map(day => days[day]).join(', ');
const newWindow = () => ({ id: crypto.randomUUID(), days: [1, 2, 3, 4, 5], start: '19:00', minutes: 120, remind: false });

export function RoutineFields({ value, onChange }) {
  const change = (index, values) => onChange({ ...value, windows: value.windows.map((window, i) => i === index ? { ...window, ...values } : window) });
  return <div className="stack routine-fields">
    <p className="muted">Shared across your plans. Your pinned plan uses the next window. Existing goals and progress stay in their plans.</p>
    {value.windows.map((window, index) => <fieldset className="routine-window" key={window.id}>
      <legend>Learning window {index + 1}</legend>
      <div className="between"><div className="row routine-days" aria-label={'Days for window ' + (index + 1)}>{[1, 2, 3, 4, 5, 6, 0].map(day =>
        <Button type="button" key={day} kind={window.days.includes(day) ? 'selected' : ''} aria-pressed={window.days.includes(day)} onClick={() => change(index, { days: window.days.includes(day) ? window.days.filter(item => item !== day) : [...window.days, day] })}>{days[day]}</Button>)}</div>
        <Button type="button" aria-label={'Remove window ' + (index + 1)} onClick={() => onChange({ ...value, windows: value.windows.filter((_, i) => i !== index) })}><Trash2 size={15} /></Button></div>
      <div className="routine-time-fields">
        <Field label="Start time"><input type="time" value={window.start} required onChange={event => change(index, { start: event.target.value })} /></Field>
        <Field label="Hours"><input type="number" min="0" max="24" value={Math.floor(window.minutes / 60)} onChange={event => change(index, { minutes: Number(event.target.value) * 60 + window.minutes % 60 })} required /></Field>
        <Field label="Minutes"><input type="number" min="0" max="59" value={window.minutes % 60} onChange={event => change(index, { minutes: Math.floor(window.minutes / 60) * 60 + Number(event.target.value) })} required /></Field>
      </div>
      <div className="row">{presets.map(minutes => <Button type="button" key={minutes} kind={minutes === window.minutes ? 'selected' : ''} aria-pressed={minutes === window.minutes} onClick={() => change(index, { minutes })}>{durationLabel(minutes)}</Button>)}<small className="muted">Custom: edit hours and minutes above.</small></div>
      <p className="routine-end"><Clock3 size={16} /> Ends at {windowEnd(window)} · {durationLabel(window.minutes)}</p>
      <label className="routine-toggle"><span><Bell size={16} /> Remind me at window start<small>One reminder per enabled window.</small></span><input type="checkbox" checked={window.remind} onChange={event => change(index, { remind: event.target.checked })} /></label>
    </fieldset>)}
    {!value.windows.length && <p>Choose your own start time and duration. You can also start a plan session whenever you have time.</p>}
    <Button type="button" disabled={value.windows.length >= 14} onClick={() => onChange({ ...value, windows: [...value.windows, newWindow()] })}><Plus size={16} /> Add learning window</Button>
    <label className="routine-toggle"><span>Include relevant revision suggestions<small>Optional reviews within your available time.</small></span><input type="checkbox" checked={value.review} onChange={event => onChange({ ...value, review: event.target.checked })} /></label>
    <label className="routine-toggle"><span>Respect quiet hours</span><input type="checkbox" checked={value.quiet.enabled} onChange={event => onChange({ ...value, quiet: { ...value.quiet, enabled: event.target.checked } })} /></label>
    {value.quiet.enabled && <div className="form-grid"><Field label="Quiet hours start"><input type="time" required value={value.quiet.start} onChange={event => onChange({ ...value, quiet: { ...value.quiet, start: event.target.value } })} /></Field><Field label="Quiet hours end"><input type="time" required value={value.quiet.end} onChange={event => onChange({ ...value, quiet: { ...value.quiet, end: event.target.value } })} /></Field></div>}
  </div>;
}

export function AvailabilityPanel({ onSaved }) {
  const { state, act } = useApp();
  const [value, setValue] = useState(() => structuredClone(routineFor(state)));
  const [editing, setEditing] = useState(null);
  const summary = routineSummary(state, value);
  const pinned = state.enrollments.find(entry => entry.id === state.activePlan);
  const submit = useSubmit(async () => { await act({ type: 'learning-routine', values: value }, { message: 'Learning availability saved for your plans.' }); setEditing(null); onSaved?.(); });
  const add = preset => { const window = { ...(preset || newWindow()), id: crypto.randomUUID(), remind: false }; setValue(previous => ({ ...previous, windows: [...previous.windows, window] })); if (!preset) setEditing(window.id); };
  return <form className="availability-layout reference-availability" onSubmit={submit.submit}><div className="stack"><Panel><SectionTitle action={<Button type="button" disabled={value.windows.length >= 14} onClick={() => add()}><Plus size={14} /> Add learning window</Button>}>Study windows</SectionTitle><p className="muted availability-description">You can also start a flexible session anytime outside these windows.</p><div className="availability-quick-add"><small>Quick add:</small>{routinePresets.map(preset => <Button kind="text" type="button" key={preset.label} disabled={value.windows.length >= 14} onClick={() => add(preset)}>+ {preset.label}</Button>)}</div>
    <div className="stack">{value.windows.map((window, index) => <div key={window.id} className="availability-window-card"><div className="availability-window-summary"><span className="feature-icon"><Clock3 size={18} /></span><div><h3>{window.days.length === 5 && [1,2,3,4,5].every(day => window.days.includes(day)) ? 'Weekdays (Mon – Fri)' : dayNames(window) || 'Choose days'}</h3><small>{window.start} – {windowEnd(window)} · {state.preferences.timezone} · {window.minutes} min</small></div><Button type="button" onClick={() => setEditing(editing === window.id ? null : window.id)}>{editing === window.id ? 'Done' : 'Edit'}</Button><Button kind="text" type="button" aria-label={'Remove window ' + (index + 1)} onClick={() => setValue({ ...value, windows: value.windows.filter(item => item.id !== window.id) })}><Trash2 size={16} /></Button></div><div className="availability-window-editor" hidden={editing !== window.id}><RoutineFields value={{ ...value, windows: [window] }} onChange={next => setValue({ ...next, windows: value.windows.flatMap(item => item.id === window.id ? next.windows : [item]) })} /></div></div>)}{!value.windows.length && <Empty icon={Clock3} title="Add your first study window" detail="Use a quick-add shortcut or choose your own days and duration." />}</div>
    </Panel><Panel className="availability-preferences"><label className="routine-toggle"><span><strong>Include relevant revision suggestions</strong><small>Queue due spaced-repetition reviews within your available study time.</small></span><input type="checkbox" checked={value.review} onChange={e => setValue({ ...value, review: e.target.checked })} /></label><label className="routine-toggle"><span><strong>Respect quiet hours</strong><small>Mute session reminders during your sleep or focus hours.</small></span><input type="checkbox" checked={value.quiet.enabled} onChange={e => setValue({ ...value, quiet: { ...value.quiet, enabled: e.target.checked } })} /></label>{value.quiet.enabled && <div className="form-grid"><Field label="Quiet hours start"><input type="time" value={value.quiet.start} onChange={e => setValue({ ...value, quiet: { ...value.quiet, start: e.target.value } })} required /></Field><Field label="Quiet hours end"><input type="time" value={value.quiet.end} onChange={e => setValue({ ...value, quiet: { ...value.quiet, end: e.target.value } })} required /></Field></div>}<div className="between"><p className="muted">Reminders appear in your inbox while open, and via push in the mobile app.</p><Badge>Timezone: {state.preferences.timezone}</Badge></div></Panel><ErrorBox error={submit.error} /><Button className="availability-save" kind="primary" disabled={submit.pending}>Save availability</Button></div><aside><Panel className="availability-capacity"><small>WEEKLY CAPACITY</small><div><strong>{Math.round(summary.minutes / 6) / 10} hrs</strong><span> / week across {summary.windows} windows</span></div><hr /><small>Next scheduled session</small><h3>{summary.next} · {state.preferences.timezone}</h3><p>{pinned ? 'Pinned: ' + planDisplayTitle(pinned.plan) : 'Pin a plan to prioritize its next session.'}</p></Panel></aside></form>;
}

export function PlanningOverview() {
  const { state } = useApp();
  const routine = routineFor(state);
  const pinned = state.enrollments.find(entry => entry.id === state.activePlan);
  return <Panel className="planning-overview"><SectionTitle action={<Button to="/app/plans?availability=1" kind="text"><Pencil size={14} /> Edit availability</Button>}>Your learning availability</SectionTitle>
    <p className="muted">Shared across your plans</p>
    {routine.windows.length ? routine.windows.map(window => <div className="availability-summary" key={window.id}><CalendarDays size={18} /><div><strong>{window.start}–{windowEnd(window)}</strong><small>{dayNames(window)} · {durationLabel(window.minutes)}{window.remind ? ' · Reminder on' : ''}</small></div></div>) : <p>Choose a start time and any duration that works for you.</p>}
    <p>{pinned ? <>Next window’s plan: <strong>{planDisplayTitle(pinned.plan)}</strong></> : 'Pin a plan to choose what your next window is for.'}</p>
    {pinned && <Button to={'/app/plans?run=' + pinned.id + '&view=Today'}>View plan session</Button>}
  </Panel>;
}

export function PlanDayEditor({ entry, day, onClose }) {
  const { act } = useApp();
  const [revision] = useState(entry.editVersion ?? 0);
  const [topic, setTopic] = useState(entry.plan.days[day]?.topic ?? '');
  const [tasks, setTasks] = useState(() => entry.plan.days[day]?.tasks.map((task, index) => ({ ...task, id: taskIdentity(entry, day, index) })) ?? [{ id: crypto.randomUUID(), title: '', kind: 'Study', minutes: 15, source: '', page: '', url: '' }]);
  const completed = new Set((entry.plan.days[day]?.tasks ?? []).flatMap((_, index) => entry.done[`${day}:${index}`] ? [taskIdentity(entry, day, index)] : []));
  const change = (index, key, value) => setTasks(items => items.map((task, i) => i === index ? { ...task, [key]: value } : task));
  const move = (index, offset) => setTasks(items => { const next = [...items]; const destination = index + offset; [next[index], next[destination]] = [next[destination], next[index]]; return next; });
  const submit = useSubmit(async () => { await act({ type: 'plan-edit-day', id: entry.id, revision, day, topic, tasks }, { message: 'Plan day updated. Your progress has been preserved.' }); onClose(); });
  return <Panel className="plan-day-editor"><SectionTitle action={<Button type="button" onClick={onClose}>Cancel editing</Button>}>Edit day {day + 1}</SectionTitle>
    <p className="muted">Flexible plans let you edit today and future days. Completed activities stay in your history; reopen one before changing it.</p>
    <form className="form-stack" onSubmit={submit.submit}><Field label="Day topic"><input required maxLength={120} value={topic} onChange={event => setTopic(event.target.value)} /></Field>
      {tasks.map((task, index) => <fieldset key={task.id} className="editor-task"><legend>Activity {index + 1}{completed.has(task.id) ? ' · Completed' : ''}</legend>
        <div className="row"><Button type="button" aria-label={'Move activity ' + (index + 1) + ' earlier'} disabled={index === 0} onClick={() => move(index, -1)}><ArrowUp size={15} /></Button><Button type="button" aria-label={'Move activity ' + (index + 1) + ' later'} disabled={index === tasks.length - 1} onClick={() => move(index, 1)}><ArrowDown size={15} /></Button><Button type="button" disabled={tasks.length === 1 || completed.has(task.id)} onClick={() => setTasks(items => items.filter(item => item.id !== task.id))}><Trash2 size={15} /> Remove activity</Button></div>
        <div className="form-stack"><Field label="Activity title"><input value={task.title} required disabled={completed.has(task.id)} maxLength={240} onChange={event => change(index, 'title', event.target.value)} /></Field>
          <div className="form-grid"><Field label="Activity type"><select value={task.kind} disabled={completed.has(task.id)} onChange={event => change(index, 'kind', event.target.value)}>{kinds.map(kind => <option key={kind}>{kind}</option>)}</select></Field><Field label="Estimated minutes"><input type="number" min="1" max="240" required disabled={completed.has(task.id)} value={task.minutes} onChange={event => change(index, 'minutes', Number(event.target.value))} /></Field></div>
          <Field label="Resource URL"><input type="url" disabled={completed.has(task.id)} value={task.url ?? ''} onChange={event => change(index, 'url', event.target.value)} /></Field>
        </div></fieldset>)}
      <Button type="button" disabled={tasks.length >= 12} onClick={() => setTasks(items => [...items, { id: crypto.randomUUID(), title: '', kind: 'Study', minutes: 15, source: '', page: '', url: '' }])}><Plus size={15} /> Add activity</Button>
      <ErrorBox error={submit.error} /><Button kind="primary" disabled={submit.pending}>Save day changes</Button>
    </form></Panel>;
}

export function SuggestionsPanel({ entry, onChoose }) {
  const { state } = useApp();
  const suggestions = planSuggestions(state, entry);
  return <Panel><SectionTitle>Suggestions</SectionTitle><p className="muted">Optional reviews from your learning history. Preview before adding; your plan stays under your control.</p>
    {suggestions.length ? suggestions.map(suggestion => <div className="plan-suggestion" key={suggestion.type + suggestion.id}><Badge>Optional · {suggestion.minutes} min</Badge><h3>{suggestion.title}</h3><p className="muted">{suggestion.reason}</p><Button onClick={() => onChoose(suggestion)}>Preview in session</Button></div>) : <Empty title="No review suggestions right now" detail="Relevant due reviews will appear here. Continue the activities you planned." />}
  </Panel>;
}

export function PlanSession({ entry, review, clearReview }) {
  const { state, act, simple, pending } = useApp();
  const now = usePlanningClock();
  const window = activeLearningWindow(state, now);
  const fallback = state.preferences.interview ? state.preferences.dailyMinutes : routineFor(state).windows[0]?.minutes ?? state.preferences.dailyMinutes;
  const [budget, setBudget] = useState(window ? Math.min(window.remaining, fallback) : fallback);
  const session = state.planSessions?.find(item => item.enrollmentId === entry.id && ['active', 'paused'].includes(item.status));
  const preview = buildPlanSession(state, entry, Math.min(budget, window?.remaining ?? budget), now, review);
  const blocks = session?.blocks ?? preview.blocks;
  const focus = planSessionFocus(state, entry, now);
  const dayIndex = focus.day;
  const day = entry.plan.days[dayIndex];
  const submit = useSubmit(async () => act({ type: 'plan-session-start', id: entry.id, minutes: Math.min(budget, window?.remaining ?? budget), ...(review && { review: { type: review.type, id: review.id } }) }, { message: 'Plan session started. Progress saves to this plan.' }));
  const status = useSubmit(async next => act({ type: 'plan-session-state', id: entry.id, sessionId: session.id, status: next }, { message: next === 'ended' ? 'Session saved. Unfinished activities remain in your plan.' : 'Session ' + next + '.' }));
  return <Panel className="plan-session"><SectionTitle action={<Badge tone="violet">{entry.plan.mode === 'drip' ? 'Drip' : 'Flexible'}</Badge>}>{session ? session.status === 'paused' ? 'Your paused plan session' : 'Your plan session' : 'Today’s plan session'}</SectionTitle>
    <div className="session-day-heading"><small className="muted">{focus.catchUp ? 'Catch-up' : 'Today'} · Day {dayIndex + 1}</small><h3>{day.topic}</h3><p className="muted">{day.tasks.reduce((sum, task) => sum + task.minutes, 0)} min planned · {day.tasks.filter((_, task) => entry.done[`${dayIndex}:${task}`]).length} of {day.tasks.length} activities completed</p></div>
    {focus.catchUp && <p className="catch-up-note">Your calendar is on Day {focus.calendarDay + 1}. This session starts with unfinished Day {dayIndex + 1} activities to preserve concept → problem → explanation order. Each checklist item shows its plan day.</p>}
    <LearningFlow entry={entry} dayIndex={dayIndex} />
    <div className="session-window"><Clock3 size={21} /><div><strong>{window ? `${window.start}–${windowEnd(window)}` : 'Learn when you have time'}</strong><small>{window ? durationLabel(window.remaining) + ' remaining' : 'Choose a duration for this session.'} · Times in {state.preferences.timezone}</small></div><Button to="/app/plans?availability=1" kind="text">Edit availability</Button></div>
    {!session && <details className="session-duration"><summary>Session duration · {durationLabel(budget)} <ChevronDown size={14} /></summary><div className="row">{[30, 60, 120, 180, 300].map(minutes => <Button key={minutes} kind={budget === minutes ? 'selected' : ''} aria-pressed={budget === minutes} onClick={() => setBudget(minutes)}>{durationLabel(minutes)}</Button>)}</div><Field label="Session minutes (custom)"><input type="number" min="5" max="1440" value={budget} onChange={event => setBudget(Number(event.target.value))} /></Field></details>}
    {review && !session && <div className="notice"><span>Preview includes: {review.title}. Existing activities are fitted around this review.</span><Button onClick={clearReview}>Remove review</Button></div>}
    {session && <p className="muted">This session keeps the activities you selected. If you edit the plan, its current activity names and completion are used.</p>}
    <div className="between checklist-heading"><h3>Session checklist</h3><small className="muted">Check off items as you finish</small></div><div className="session-blocks">{blocks.map((block, blockIndex) => {
      if (block.kind === 'break') return <div className="session-block" key={'break-' + blockIndex}><Coffee size={19} /><div><strong>Take a break</strong><small>Session only · Pause whenever you need</small></div><span>{block.minutes} min</span></div>;
      if (block.kind === 'review') return <div className="session-block" key={block.type + block.id}><RotateCcw size={19} /><div><strong>{block.title}</strong><small>Revision · {session && sessionBlockDone(state, entry, block, session) ? 'Reviewed' : 'Optional recall'}</small></div><span>{block.minutes} min</span><Button to={block.path}>Open review</Button></div>;
      const index = entry.plan.days[block.day]?.tasks.findIndex((_, task) => taskIdentity(entry, block.day, task) === block.taskId) ?? -1;
      const originalTask = entry.plan.days[block.day]?.tasks[index];
      const task = originalTask && learningTask(entry.plan, block.day, originalTask, entry.id);
      if (!task) return <div className="session-block" key={block.taskId}><span className="muted">An activity was removed from the plan. End this session to rebuild it.</span></div>;
      const done = Boolean(entry.done[`${block.day}:${index}`]);
      const editable = planDayAccess(entry.plan, block.day, planSchedule(entry, state.preferences.timezone, now).currentDay) === 'editable';
      const problem = planTaskProblem(task);
      return <div className="session-block" key={block.taskId}><input type="checkbox" aria-label={'Complete ' + task.title} checked={done} disabled={!session || pending || !editable} onChange={event => simple({ type: 'plan-task', id: entry.id, day: block.day, task: index, taskId: block.taskId, completed: event.target.checked })} /><div><strong>{task.title}</strong><small>Day {block.day + 1} · {task.kind}{done ? ' · Complete' : ''}</small></div><span>{task.minutes} min</span>{task.url ? <External url={task.url}>Open</External> : problem ? <Button to={'/app/coding?problem=' + problem}>Open</Button> : (task.path || task.page) && <Button to={task.path || '/app/' + task.page}>Open</Button>}</div>;
    })}</div>
    {!blocks.length && <Empty title="No activity fits this session yet" detail="Try a longer duration, edit today’s activities, or open Schedule. Future progress opens on its date." />}
    <p className="muted">{session ? session.minutes : preview.minutes} min estimated, including breaks{!session && preview.spare > 0 ? ` · ${preview.spare} min left available` : ''}. Progress updates this plan.</p>
    <ErrorBox error={submit.error || status.error} />
    <div className="row">{!session ? <Button kind="primary" disabled={!blocks.length || submit.pending || budget < 5 || !Number.isFinite(budget)} onClick={submit.submit}>Start plan session</Button> : <><Button disabled={status.pending} onClick={() => status.submit(session.status === 'paused' ? 'active' : 'paused')}>{session.status === 'paused' ? 'Resume session' : 'Pause session'}</Button><Button kind="primary" disabled={status.pending} onClick={() => status.submit('ended')}>End & save session</Button></>}</div>
  </Panel>;
}

export function usePlanningClock() {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => { const update = () => setNow(new Date()); const timer = setInterval(update, 15000); window.addEventListener('focus', update); return () => { clearInterval(timer); window.removeEventListener('focus', update); }; }, []);
  return now;
}

export function PlanReminderCard() {
  const { state, act } = useApp();
  const navigate = useNavigate();
  const reminder = learningReminder(state, usePlanningClock());
  const submit = useSubmit(async action => act({ type: 'plan-reminder', windowKey: reminder.id, action }));
  if (!reminder) return null;
  return <section className="plan-reminder" aria-label="Plan reminder"><Bell size={20} /><div><strong>{reminder.title}</strong><p>{reminder.body}</p><div className="row"><Button kind="primary" onClick={() => navigate(reminder.path + '&view=Today')}>Open plan session</Button><Button disabled={submit.pending} onClick={() => submit.submit('snooze')}>In 15 min</Button><Button disabled={submit.pending} onClick={() => submit.submit('skip')}>Skip today</Button></div><ErrorBox error={submit.error} /></div></section>;
}
