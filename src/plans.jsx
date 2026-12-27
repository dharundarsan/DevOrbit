import { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowDown, ArrowDownToLine, ArrowLeft, ArrowRight, ArrowUp, BookOpen, CalendarDays, Check, ChevronDown, ChevronRight, Clock3, CodeXml, Copy, Ellipsis, FileUp, Flame, Layers3, LockKeyhole, Newspaper, NotebookPen, Pin, PinOff, Plus, RotateCcw, Search, Settings2, Sparkles, Target, Trash2 } from 'lucide-react';
import { curatedPlans, focusTasks } from '../shared/catalog.js';
import { addDays, categories, kinds, levels, overlappingPlanTasks, planDayAccess, planModes, planProgress, planSchedule, planSchema, planTaskProblem, safeURL, summarize, validate } from '../shared/model.js';
import { Badge, Button, Empty, ErrorBox, External, Field, Metric, Page, Panel, Progress, Remote, SectionTitle, Tabs, api, cls, dateText, downloadJSON, readJSON, useApp, useRemote, useSubmit } from './ui.jsx';
import { planSessionFocus, routineFor, taskIdentity } from '../shared/planning.js';
import { learningTask, planDisplayTitle, planDurationNote } from '../shared/learning-flow.js';
import { InterviewSetup, LearningFlow, RolePreparation } from './interview-prep.jsx';
import { AvailabilityPanel, PlanDayEditor, PlanningOverview, PlanSession, RoutineFields, SuggestionsPanel } from './planning.jsx';
import './plans.css';
import { activityWeek, homeJourney } from '../shared/home.js';
import { dailyReading, readingKey } from '../shared/daily-reading.js';
import './home.css';

const PlanPage = props => <div className="plans-redesign"><Page {...props} /></div>;

const dateHeading = day => new Date(day + 'T12:00:00').toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' });
const meanMinutes = plan => Math.round(plan.days.flatMap(day => day.tasks).reduce((n, task) => n + task.minutes, 0) / plan.days.length);
const planPath = (key, value, day) => '/app/plans?' + new URLSearchParams({ [key]: value, ...(day == null ? {} : { day }) });
const planIcon = { Balanced: Target, Coding: CodeXml, Backend: Layers3, 'System design': Layers3, Databases: Layers3, AI: Sparkles, Reading: Newspaper, 'Open source': CodeXml, Custom: CalendarDays };
const taskIcon = { Read: Newspaper, Study: BookOpen, Practice: CodeXml, Build: Layers3, Review: RotateCcw, Quiz: Target };
const modeLabel = { flexible: 'Flexible', drip: 'Drip' };
const planDayIndex = (plan, index) => Math.min(Math.max(index, 0), plan.days.length - 1);
const modeDescription = { flexible: 'Edit today and future days to suit your goals. Complete today or catch up on earlier days.', drip: 'You can update today. Earlier days are read-only.' };

function usePlanClock() {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const update = () => setNow(new Date());
    const timer = setInterval(update, 15_000);
    window.addEventListener('focus', update);
    return () => { clearInterval(timer); window.removeEventListener('focus', update); };
  }, []);
  return now;
}

function PlanTags({ plan }) {
  return <div className="row plan-tags"><Badge>{plan.category}</Badge><Badge>{plan.level}</Badge><Badge tone="violet">{modeLabel[plan.mode ?? 'flexible']}</Badge><Badge>{meanMinutes(plan)} min/day</Badge></div>;
}

function TaskRow({ title, label, minutes, checked, toggle, page, path, url, practice, Icon = BookOpen, disabled }) {
  return <div className="task-row">
    {toggle ? <button type="button" disabled={disabled} className={cls('check-button', checked && 'checked')} aria-label={(checked ? 'Reopen ' : 'Complete ') + title} aria-pressed={Boolean(checked)} onClick={toggle}>{checked && <Check size={14} />}</button> : <span className={cls('mini-icon', checked && 'task-done')}>{checked ? <Check size={16} /> : <Icon size={16} />}</span>}
    <div className="task-label"><strong>{title}</strong>{label && <small>{label}{checked && !toggle ? ' · Completed' : ''}</small>}</div>
    <span className="task-time">{minutes} min</span>
    <div className="row task-links">{practice && <Button kind="text" to={'/app/coding?problem=' + practice}>Log practice<span className="sr-only"> for {title}</span></Button>}
      {safeURL(url) ? <External url={safeURL(url)} kind="icon-link">Open<span className="sr-only"> {title}</span></External> : (path || page) && !practice ? <Link title={'Open ' + title} aria-label={'Open ' + title} className="icon-button" to={path || '/app/' + page}><ChevronRight size={17} /></Link> : null}</div>
  </div>;
}




export function Today() {
  const { state, user, accountName, simple, pending } = useApp();
  const now = usePlanClock();
  const [selection, selectDay] = useState(null);
  const summary = summarize(state, now);
  const week = activityWeek(summary);
  const { plans, entry, key, today, index, nodes, progress, tasks, next, status, editable, scheduled, custom, sessionFocus, upcomingPaths = [] } = homeJourney(state, selection, now, { followSession: true });
  const checklist = state.focus[summary.day] ?? {};
  const day = entry?.plan.days[index];
  const sessionDay = entry && sessionFocus.day === index;
  const choose = index => selectDay({ key, index });
  const taskPanel = useRef(null);
  const focus = focusTasks.filter(([id]) => id !== 'review' || summary.due > 0);
  const remaining = focus.filter(([id]) => !checklist[id]);
  const switcher = <div className="home-controls">
    <Button kind="text" aria-pressed={!entry} onClick={() => selectDay(entry ? { focus: true } : null)}>
      {entry ? 'Daily Focus' : 'Back to plan'}
    </Button>
    <select className="home-picker" aria-label="Active plan" disabled={pending}
      value={entry?.id ?? ''} onChange={event => {
        selectDay(null);
        simple({ type: 'activate', id: event.target.value });
      }}>
      {!entry && <option value="" disabled>Choose a plan</option>}
      {plans.map(item => <option key={item.id} value={item.id}>{planDisplayTitle(item.plan)}</option>)}
    </select>
  </div>;
  return <Page eyebrow={dateHeading(summary.day)} title={user ? 'Good to see you, ' + accountName.split(' ')[0] : 'Your daily workspace'}
    action={plans.length ? switcher : <Button to="/app/settings?tab=Preferences"><Settings2 size={18} /> Customize plan</Button>}>
    <InterviewSetup today={summary.day} entry={entry} sessionFocus={sessionFocus} />
    <div className="home-grid">
      <Panel className="journey">
        <SectionTitle action={entry && <strong>{progress.completedDays} of {entry.plan.days.length} done</strong>}>
          {entry ? custom ? 'Project milestones' : 'Your learning path' : 'Explore plans'}
        </SectionTitle>
        {entry ? <div className="home-map">
          {nodes.map(({ number, topic, selected, complete, completed, total, future, today }, position) =>
            <button type="button" key={number} aria-pressed={selected} className={cls('home-node', complete && 'finished', !custom && number % 2 && 'bend')}
              onClick={() => { choose(number); taskPanel.current.focus({ preventScroll: true }); taskPanel.current.scrollIntoView({ block: 'nearest' }); }}>
              {position > 0 && <i className={cls('connector', nodes[position - 1].complete && 'solid')} />}
              <span className="home-dot" style={{ '--portion': (100 * completed / total) + '%' }}>{complete ? <Check /> : future ? <LockKeyhole /> : <CodeXml />}</span>
              <span><small>Day {number + 1}{today && ' · Today'}{completed > 0 && (' · ' + completed + '/' + total + ' done')}</small>{topic}</span>
            </button>)}
        </div> : <>
          <p className="muted">Choose a learning path or build a plan around your own goal.</p>
          {curatedPlans.slice(0, 3).map(plan => <Link className="shortcut" key={plan.id} to={planPath('plan', plan.id)}>
            <CalendarDays size={18} /><span><strong>{plan.title}</strong><small>{plan.days.length} days · {plan.level}</small></span><ChevronRight size={16} />
          </Link>)}
          <Button to="/app/plans?tab=Discover+plans" kind="primary">Find a plan <ArrowRight size={16} /></Button>
        </>}
      </Panel>
      <Panel className="home-tasks">
        <div className="home-line"><strong>{day ? 'Day ' + (index + 1) + ' of ' + entry.plan.days.length + (scheduled ? ' · Today' : '') : 'Today’s focus'}</strong>
          {day ? status : remaining.reduce((sum, task) => sum + task[3], 0) + ' min left'}</div>
        <h2 ref={taskPanel} tabIndex={-1}>{day?.topic ?? 'Daily practice'}</h2>
        <p className="muted">{entry ? planDisplayTitle(entry.plan) : 'Read, practice and review at your own pace.'}</p>
        {entry && sessionFocus.catchUp && <p className="catch-up-note"><strong>Catch-up first: Day {sessionFocus.day + 1} · {entry.plan.days[sessionFocus.day].topic}.</strong> Your calendar is on Day {today + 1}. Sessions continue unfinished activities in order so you keep their prerequisites.</p>}
        {entry && <LearningFlow entry={entry} dayIndex={index} />}
        <div className="task-list">{day ? tasks.map((task, i) =>
          <TaskRow key={i} {...learningTask(entry.plan, index, task, entry.id)} label={task.kind === 'Study' ? 'Concept' : task.kind === 'Practice' ? 'Problem' : task.kind === 'Review' ? 'Explanation & recall' : task.kind} checked={entry.done[index + ':' + i]} disabled={pending} practice={editable && planTaskProblem(task)}
            toggle={editable ? () => simple({ type: 'plan-task', id: entry.id, day: index, task: i, taskId: taskIdentity(entry, index, i), completed: !entry.done[index + ':' + i] }) : undefined} />) :
          focus.map(([id, title, label, minutes, page]) => <TaskRow key={id} {...{ title, label, minutes, page }} checked={checklist[id]} disabled={pending} toggle={() => simple({ type: 'focus', id, completed: !checklist[id] })} />)}</div>
        {entry ? <div className="stack">
          <Button kind="primary" to={planPath('run', entry.id, index) + (editable && sessionDay ? '&view=Today' : '&view=Schedule')}>
            {editable && sessionDay && next >= 0 ? `Continue Day ${index + 1} session` : `View Day ${index + 1} schedule`} <ArrowRight size={16} /></Button>
          {index !== sessionFocus.day ? <Button kind="text" onClick={() => selectDay(null)}>Back to next session</Button> : index !== today && <Button kind="text" onClick={() => choose(today)}>View calendar Day {today + 1}</Button>}
        </div> : remaining.length > 0 && <Button kind="primary" to={'/app/' + remaining[0][4]}>{remaining[0][1]} <ArrowRight size={16} /></Button>}
      </Panel>
      <Panel><RolePreparation />
        {upcomingPaths.map(path => <Link key={path.name} className="shortcut" to={planPath('run', entry.id, path.day) + '&view=Schedule'}>
          <Layers3 size={18} /><span><strong>{path.name}</strong><small>Starts {dateText(path.date)} · {path.topic}</small></span><ChevronRight size={16} /></Link>)}
        {plans.filter(item => item !== entry).map(item => <Link key={item.id} className="shortcut" to={planPath('run', item.id)}>
          <CalendarDays size={18} /><span><strong>{planDisplayTitle(item.plan)}</strong><small>{planProgress(item).completedDays} days complete</small></span><ChevronRight size={16} /></Link>)}
        <Link className="shortcut" to="/app/coding"><CodeXml size={18} /><span><strong>Practice a problem</strong><small>{summary.solved} solved</small></span><ChevronRight size={16} /></Link>
        <Link className="shortcut" to="/app/feed"><Newspaper size={18} /><span><strong>Tech Feed</strong><small>{summary.articles} articles read</small></span><ChevronRight size={16} /></Link>
      </Panel>
      <Panel><SectionTitle action={<small>{week.filter(d => d.active).length} active days</small>}>This week</SectionTitle>
        <div className="home-week">{week.map(({ day, active, today }, i) => <div key={day} aria-current={today ? 'date' : undefined}>
          {'Mon Tue Wed Thu Fri Sat Sun'.split(' ')[i]}<time dateTime={day} className={active ? 'logged' : ''}>{Number(day.slice(-2))}</time></div>)}</div>
        <Link className="shortcut" to="/app/analytics"><Flame size={18} />{summary.streak} day streak · {summary.minutes} min in 7 days</Link>
        <Link className="shortcut" to="/app/revision"><BookOpen size={18} /><span>
          <strong>Daily revision · {summary.revisionDue + summary.due} due</strong>
          <small>{state.events[readingKey(summary.day)] ? 'Daily read complete' : '2 min read · ' + dailyReading(state, summary.day).title}</small>
        </span><ChevronRight size={16} /></Link>
      </Panel>
    </div>
  </Page>;
}

function PlanCard({ plan, entry, action }) {
  const { state } = useApp();
  const Icon = planIcon[plan.category] || CalendarDays;
  const progress = entry && planProgress(entry);
  const next = entry && plan.days.flatMap((day, d) => day.tasks.map((task, t) => ({ ...task, done: entry.done[d + ':' + t] }))).find(task => !task.done);
  return <Panel className={cls('plan-card', entry && 'enrolled-card', entry?.id === state.activePlan && 'pinned-card')}>
    <div className="track-card-heading"><span className="feature-icon"><Icon size={22} /></span><div><h2>{planDisplayTitle(plan)}</h2><div className="track-subtitle">{plan.category} · {plan.level}{entry && <span className="desktop-label"> · {meanMinutes(plan)} min/day</span>}</div></div>{entry && <Badge tone="violet">{entry.id === state.activePlan ? 'Pinned' : entry.completedAt ? 'Completed' : 'Enrolled'}</Badge>}{!entry && <small className="track-category">{plan.category} · {plan.days.length} days</small>}</div>
    {planDurationNote(plan) && <p className="plan-duration-note">{planDurationNote(plan)}</p>}
    <p className="track-description">{plan.desc || plan.goal}</p>
    {entry && <div className="track-progress"><div className="between"><small>Calendar day {Math.max(1, Math.min(planSchedule(entry, state.preferences.timezone).currentDay + 1, plan.days.length))} of {plan.days.length} · {progress.completed} of {progress.total} tasks</small><strong>{progress.percent}%</strong></div><Progress value={progress.percent} /></div>}
    <div className="card-footer"><small>{entry && next ? 'Next: ' + next.title : !entry ? meanMinutes(plan) + ' min/day' : plan.origin === 'community' ? plan.author : ''}</small>{action}</div>
  </Panel>;
}

function UpNext({ entry }) {
  const { state } = useApp();
  const now = usePlanClock();
  if (!entry || entry.completedAt) return null;
  const schedule = planSchedule(entry, state.preferences.timezone, now);
  const focus = planSessionFocus(state, entry, now);
  const index = focus.day;
  const day = entry.plan.days[index];
  const remaining = day.tasks.filter((_, task) => !entry.done[index + ':' + task]);
  return <section className="plan-up-next"><div><span className="up-next-label"><span /> {focus.catchUp ? 'Catch-up in your pinned plan' : 'Up next in your pinned plan'} · {dateText(addDays(schedule.start, index))}</span><h2>Day {index + 1}: {day.topic} <span>— {planDisplayTitle(entry.plan)}</span></h2><p>{remaining.length ? remaining.length + ' activities queued: ' + remaining.map(task => `${learningTask(entry.plan, index, task).title} (${task.minutes} min)`).join(', ') : 'All activities for this day are complete.'}</p></div><div className="row"><Button kind="text" to={planPath('run', entry.id, index) + '&view=Schedule'}>View schedule</Button><Button kind="primary" to={planPath('run', entry.id) + '&view=Today'}><ArrowRight size={16} /> {focus.session ? 'Resume' : 'Start'} Day {index + 1} session</Button></div></section>;
}

const blankTask = () => ({ kind: 'Study', title: '', minutes: 15, url: '', source: '', page: '' });
const blankDay = () => ({ topic: '', tasks: [blankTask()] });
const blankPlan = () => ({ title: '', desc: '', goal: '', category: 'Custom', level: 'All levels', mode: 'flexible', icon: '', sources: [], days: [blankDay()] });
const move = (list, from, to) => { if (to >= 0 && to < list.length) { const [item] = list.splice(from, 1); list.splice(to, 0, item); } };
const planExport = (plan, filename = 'devorbit-plan.json') => downloadJSON(filename, { format: 'devgrowth-plan-v1', plan: { ...validate(planSchema, plan), author: plan.author || 'DevOrbit', ...(plan.reflection ? { reflection: plan.reflection } : {}) } });
const importExample = {
  ...blankPlan(), title: 'JavaScript practice', desc: 'Practice arrays and hash maps.', goal: 'Solve a problem using a hash map.',
  days: [{ topic: 'Hash maps', tasks: [{ kind: 'Practice', title: 'Solve Two Sum', minutes: 25, url: 'https://leetcode.com/problems/two-sum/', page: 'coding' }] }],
};
const caution = text => window.confirm(text);

function Builder({ source, draft, imported, onExit, onSaved, onStarted }) {
  const { act, state } = useApp();
  const [plan, setPlan] = useState(() => source ? structuredClone(source) : blankPlan());
  const [dayIndex, setDayIndex] = useState(0);
  const [dirty, setDirty] = useState(false);
  const [routine, setRoutine] = useState(() => structuredClone(routineFor(state)));
  const modify = callback => { const next = structuredClone(plan); callback(next); setPlan(next); setDirty(true); };
  const day = plan.days[dayIndex];
  const form = useSubmit(async event => {
    const start = event?.nativeEvent?.submitter?.value === 'start';
    const result = await act({ type: 'draft', id: draft?.id, version: draft?.version, plan, imported, routine }, { message: 'Plan draft saved.' });
    if (start) { const adopted = await act({ type: 'adopt', id: result.id }); onStarted(adopted.id); }
    else onSaved(result.id);
  });
  return <PlanPage eyebrow="Plans / Builder" title={draft ? 'Edit plan draft' : imported ? 'Review imported plan' : 'Build a learning plan'} description="Set your goal, structure each day into bite-sized tasks, and preview your schedule live."
    action={<Button onClick={() => (!dirty || caution('Leave without saving your changes?')) && onExit()}><ArrowLeft size={15} /> Back to plans</Button>}>
    <form className="plan-builder-layout" onSubmit={form.submit}><div className="stack builder-fields">
      <Panel className="builder-basics"><SectionTitle>1. Plan basics</SectionTitle><div className="form-stack"><div className="form-grid"><Field label="Title"><input value={plan.title} onChange={e => modify(item => { item.title = e.target.value; })} required maxLength={120} /></Field><Field label="Category"><select value={plan.category} onChange={e => modify(item => { item.category = e.target.value; })}>{categories.map(option => <option key={option}>{option}</option>)}</select></Field><Field label="Level"><select value={plan.level} onChange={e => modify(item => { item.level = e.target.value; })}>{levels.map(option => <option key={option}>{option}</option>)}</select></Field><Field label="Learning goal"><input value={plan.goal ?? ''} maxLength={250} onChange={e => modify(item => { item.goal = e.target.value; })} /></Field></div><details className="builder-extra"><summary>Additional plan details</summary><Field label="Description"><textarea value={plan.desc ?? ''} maxLength={500} onChange={e => modify(item => { item.desc = e.target.value; })} /></Field></details></div></Panel>
      <Panel><SectionTitle action={<Button type="button" disabled={plan.days.length >= 90} onClick={() => { modify(item => item.days.push(blankDay())); setDayIndex(plan.days.length); }}><Plus size={15} /> Add day</Button>}>2. Daily schedule</SectionTitle>
        <div className="day-selector">{plan.days.map((item, index) => <Button type="button" kind={index === dayIndex ? 'selected' : ''} key={index} onClick={() => setDayIndex(index)}>Day {index + 1} · {item.tasks.reduce((sum, task) => sum + task.minutes, 0)} min</Button>)}</div>
        <div className="form-stack"><div className="between"><h3>Day {dayIndex + 1} · {day.tasks.reduce((sum, task) => sum + task.minutes, 0)} min</h3>
          <div className="row"><Button type="button" title="Move day earlier" aria-label="Move day earlier" disabled={dayIndex === 0} onClick={() => { modify(item => move(item.days, dayIndex, dayIndex - 1)); setDayIndex(dayIndex - 1); }}><ArrowUp size={16} /></Button><Button type="button" title="Move day later" aria-label="Move day later" disabled={dayIndex === plan.days.length - 1} onClick={() => { modify(item => move(item.days, dayIndex, dayIndex + 1)); setDayIndex(dayIndex + 1); }}><ArrowDown size={16} /></Button>
            <Button type="button" disabled={plan.days.length >= 90} onClick={() => { modify(item => item.days.splice(dayIndex + 1, 0, day)); setDayIndex(dayIndex + 1); }}><Copy size={15} /> Duplicate</Button><Button type="button" disabled={plan.days.length === 1} onClick={() => { if (caution('Remove this day and its tasks?')) { modify(item => item.days.splice(dayIndex, 1)); setDayIndex(Math.max(0, dayIndex - 1)); } }}><Trash2 size={15} /> Remove day</Button></div></div>
          {day.tasks.reduce((sum, task) => sum + task.minutes, 0) > state.preferences.dailyMinutes && <div className="notice">This day exceeds your {state.preferences.dailyMinutes}-minute budget.</div>}
          <Field label="Day topic"><input value={day.topic} onChange={e => modify(item => { item.days[dayIndex].topic = e.target.value; })} required maxLength={120} /></Field>
          {day.tasks.map((task, index) => {
            const update = (key, value) => modify(item => { item.days[dayIndex].tasks[index][key] = value; });
            return <div className="editor-task form-stack" key={index}><div className="between"><strong>Task {index + 1}</strong><div className="row task-quick-fields"><select aria-label="Type" value={task.kind} onChange={e => update('kind', e.target.value)}>{kinds.map(option => <option key={option}>{option}</option>)}</select><label><input aria-label="Minutes" type="number" value={task.minutes} onChange={e => update('minutes', Number(e.target.value))} min={1} max={240} required /> min</label></div></div>
              <div className="task-input-grid"><Field label="Task title"><input placeholder="Task title" value={task.title} onChange={e => update('title', e.target.value)} required maxLength={240} /></Field><Field label="Resource URL"><input placeholder="Resource URL (optional)" type="url" value={task.url || ''} onChange={e => update('url', e.target.value)} /></Field></div>
              <details className="builder-extra task-extra"><summary>Task options</summary><div className="row"><Button type="button" aria-label="Move task earlier" disabled={index === 0} onClick={() => modify(item => move(item.days[dayIndex].tasks, index, index - 1))}><ArrowUp size={15} /></Button><Button type="button" aria-label="Move task later" disabled={index === day.tasks.length - 1} onClick={() => modify(item => move(item.days[dayIndex].tasks, index, index + 1))}><ArrowDown size={15} /></Button><Button type="button" aria-label="Remove task" disabled={day.tasks.length === 1} onClick={() => caution('Remove this task?') && modify(item => item.days[dayIndex].tasks.splice(index, 1))}><Trash2 size={15} /></Button></div><Field label="Source"><input value={task.source || ''} maxLength={120} onChange={e => update('source', e.target.value)} /></Field></details>
            </div>;
          })}
          <Button type="button" disabled={day.tasks.length >= 12} onClick={() => modify(item => item.days[dayIndex].tasks.push(blankTask()))}><Plus size={16} /> Add task</Button>
        </div>
      </Panel>
      <Panel className="builder-resources"><SectionTitle action={<Button type="button" disabled={(plan.sources?.length ?? 0) >= 30} onClick={() => modify(item => { (item.sources ??= []).push({ name: '', url: '' }); })}><Plus size={16} /> Add source</Button>}>Learning resources</SectionTitle>
        <div className="stack">{(plan.sources ?? []).map((source, index) => <div className="source-edit" key={index}><Field label="Title"><input value={source.name} required onChange={e => modify(item => { item.sources[index].name = e.target.value; })} /></Field><Field label="URL"><input type="url" value={source.url} required onChange={e => modify(item => { item.sources[index].url = e.target.value; })} /></Field><Button type="button" aria-label="Remove source" onClick={() => modify(item => item.sources.splice(index, 1))}><Trash2 size={15} /></Button></div>)}</div>
      </Panel>
      <Panel className="builder-pace"><SectionTitle>3. Pace & reminders</SectionTitle><Field label="Plan type"><select value={plan.mode ?? 'flexible'} onChange={e => modify(item => { item.mode = e.target.value; })}>{planModes.map(mode => <option key={mode} value={mode}>{modeLabel[mode]}</option>)}</select></Field><RoutineFields value={routine} onChange={value => { setRoutine(value); setDirty(true); }} /><small className="muted">Times use {state.preferences.timezone}. Availability is shared across your enrolled plans.</small></Panel>
      <ErrorBox error={form.error} /><div className="row builder-submit"><Button type="submit" disabled={form.pending}>Save draft</Button><Button type="submit" value="start" kind="primary" disabled={form.pending}>Save & start plan</Button></div></div>
      <aside className="builder-preview"><Panel><SectionTitle>Live card preview</SectionTitle><span className="feature-icon"><CalendarDays size={24} /></span><small className="muted">{plan.days.length} days · {meanMinutes(plan)} min avg</small><h2>{plan.title || 'Your learning plan'}</h2><div className="track-subtitle">{plan.category} · {plan.level} · {modeLabel[plan.mode ?? 'flexible']}</div><p>{plan.goal || plan.desc || 'Set a goal and build a daily practice that fits your schedule.'}</p><div className="between"><small>{plan.days.flatMap(day => day.tasks).length} tasks total</small><Badge tone="violet">Private draft</Badge></div></Panel><Panel><Sparkles size={22} /><h3>Need a faster start?</h3><p>Clone an existing DevOrbit track and customize the days and tasks to fit your goal.</p><Button type="button" to="/app/plans?tab=Discover+plans">Browse tracks <ArrowRight size={15} /></Button></Panel></aside>
    </form>
  </PlanPage>;
}

function PlanSchedule({ plan, entry, progress, initialDay, navigateDay, compact = false }) {
  const { state, simple, pending } = useApp();
  const now = usePlanClock();
  const schedule = entry ? planSchedule(entry, state.preferences.timezone, now) : null;
  const [selected, setSelected] = useState(0);
  const [editing, setEditing] = useState(false);
  const [adding, setAdding] = useState(false);
  const [inspected, setInspected] = useState(null);
  const [showCalendar] = useState(() => window.matchMedia('(min-width: 601px)').matches);
  const details = useRef(null);
  const dayIndex = planDayIndex(plan, navigateDay ? initialDay ?? schedule?.currentDay ?? 0 : selected);
  const day = plan.days[dayIndex];
  const stats = plan.days.map((item, index) => ({
    total: item.tasks.length,
    completed: entry ? item.tasks.filter((_, taskIndex) => entry.done[index + ':' + taskIndex]).length : 0,
    minutes: item.tasks.reduce((sum, task) => sum + task.minutes, 0),
    access: schedule ? planDayAccess(plan, index, schedule.currentDay) : 'preview',
    today: index === schedule?.currentDay,
    date: schedule ? addDays(schedule.start, index) : '',
  }));
  const selectedStats = stats[dayIndex];
  const overviewIndex = inspected ?? dayIndex;
  const overview = stats[overviewIndex];
  const choose = index => {
    setEditing(false);
    setInspected(null);
    if (navigateDay) navigateDay(index);
    else setSelected(index);
  };
  const openDay = index => {
    choose(index);
    if (details.current.getBoundingClientRect().top > window.innerHeight - 100) details.current.scrollIntoView({ block: 'start' });
  };
  return <Panel className={cls('plan-schedule', compact && 'compact-schedule')}>
    <SectionTitle action={<div className="row"><Badge tone="violet">Day {dayIndex + 1} of {plan.days.length}</Badge>{entry?.plan.mode === 'flexible' && <Button disabled={plan.days.length >= 90} onClick={() => setAdding(value => !value)}><Plus size={15} /> Add plan day</Button>}</div>}>{entry ? 'Plan workspace' : 'Preview schedule'}</SectionTitle>
    {adding && <PlanDayEditor entry={entry} day={plan.days.length} onClose={() => setAdding(false)} />}
    {entry && <div className="schedule-progress"><Progress value={progress.percent} /><small className="muted">{progress.completedDays} of {plan.days.length} days complete · {progress.completed} of {progress.total} tasks · {progress.percent}%</small></div>}
    <details className="schedule-calendar" open={compact || showCalendar}>
      <summary><CalendarDays size={17} /> Browse schedule <ChevronDown size={16} /></summary>
      <div className="schedule-grid" role="group" aria-label="Schedule days" onPointerLeave={() => setInspected(null)}>
      {stats.map((item, index) => {
        const complete = entry && item.completed === item.total;
        const status = item.today ? 'Today' : item.access === 'future' ? 'Upcoming' : item.access === 'past' ? 'Read-only' : '';
        return <Button key={index} className={cls('schedule-day', complete && 'day-complete', item.today && 'day-current', item.access === 'future' && 'day-future')}
          aria-label={['Day ' + (index + 1), plan.days[index].topic, status, complete && 'completed'].filter(Boolean).join(', ')}
          aria-pressed={index === dayIndex} aria-current={item.today ? 'date' : undefined}
          onPointerEnter={() => setInspected(index)} onFocus={() => setInspected(index)} onBlur={() => setInspected(null)} onClick={() => openDay(index)}>
          <span>{compact ? 'D' : 'Day '}{index + 1}</span>{entry && <span className="day-tile-status" aria-hidden="true">{complete ? <Check size={13} /> : item.today ? 'Now' : item.access === 'future' ? compact ? index === schedule.currentDay + 1 ? 'Next' : '' : <LockKeyhole size={12} /> : item.completed + '/' + item.total}</span>}
        </Button>;
      })}
      </div>
      <div className="schedule-overview" role="status" aria-label="Day overview">
        <div><small className="muted">Day {overviewIndex + 1}{overview.date ? ' · ' + dateText(overview.date) : ''}</small><strong>{plan.days[overviewIndex].topic}</strong></div>
        <div className="row"><Badge tone={entry && overview.completed === overview.total ? 'green' : ''}>{entry ? overview.completed + ' of ' + overview.total + ' tasks complete' : overview.total + (overview.total === 1 ? ' task' : ' tasks')}</Badge><Badge><Clock3 size={13} /> {overview.minutes} min planned</Badge></div>
      </div>
    </details>
    <div className="plan-day-details" ref={details} hidden={compact}>
      <div className="between"><h3>{day.topic}</h3><div className="row">{selectedStats.today && <Badge tone="violet">Today</Badge>}{entry && selectedStats.completed === selectedStats.total && <Badge tone="green"><Check size={13} /> Day complete</Badge>}{entry?.plan.mode === 'flexible' && <Button onClick={() => setEditing(value => !value)}>{editing ? 'Close editor' : 'Edit this day'}</Button>}</div></div>
      <small className="plan-day-meta muted">{selectedStats.date && dateText(selectedStats.date) + ' · '}{selectedStats.minutes} min planned</small>
      {selectedStats.access === 'future' && <p className="plan-access muted"><LockKeyhole size={14} /> Progress opens on {dateText(selectedStats.date)}.{entry?.plan.mode === 'flexible' && ' You can edit these activities now.'}</p>}
      {selectedStats.access === 'past' && <p className="plan-access muted"><LockKeyhole size={14} /> Earlier days in Drip plans are read-only.</p>}
      <div className="task-list">{day.tasks.map((task, index) => {
        const checked = entry?.done[dayIndex + ':' + index];
        const editable = selectedStats.access === 'editable';
        const resource = learningTask(plan, dayIndex, task, entry?.id);
        return <TaskRow key={index} {...resource} Icon={taskIcon[task.kind]} label={task.kind + (resource.source ? ' · ' + resource.source : '')} disabled={pending} checked={checked}
          practice={editable && planTaskProblem(task)} toggle={editable ? () => simple({ type: 'plan-task', id: entry.id, day: dayIndex, task: index, taskId: taskIdentity(entry, dayIndex, index), completed: !checked }) : undefined} />;
      })}</div>
      {editing && <PlanDayEditor key={dayIndex} entry={entry} day={dayIndex} onClose={() => setEditing(false)} />}
    </div>
    {!compact && <div className="between plan-pagination"><Button disabled={dayIndex === 0} onClick={() => choose(dayIndex - 1)}><ArrowLeft size={15} /> Previous day</Button><Button disabled={dayIndex === plan.days.length - 1} onClick={() => choose(dayIndex + 1)}>Next day <ArrowRight size={15} /></Button></div>}
  </Panel>;
}

function PlanDetail({ plan, entry, initialDay, navigateDay, initialView, navigateView, isPublic }) {
  const { state, user, act, simple, pending, notify } = useApp();
  const navigate = useNavigate();
  const progress = entry ? planProgress(entry) : null;
  const [showPublish, setShowPublish] = useState(false);
  const [published, setPublished] = useState('');
  const [view, changeView] = useState(initialView ?? (initialDay != null ? 'Schedule' : 'Today'));
  const setView = next => { changeView(next); navigateView?.(next); };
  useEffect(() => { if (initialView) changeView(initialView); }, [initialView]);
  const [review, setReview] = useState(null);
  const isPinned = entry && state.activePlan === entry.id;
  const overlaps = entry ? [] : overlappingPlanTasks(plan, state.enrollments);
  const adopt = useSubmit(async () => {
    const result = await act({ type: 'adopt', id: plan.id }, { publication: isPublic ? plan : undefined, message: 'Plan added to your workspace.' });
    navigate(planPath('run', result.id), { replace: true });
  });
  const share = useSubmit(async event => {
    const reflection = String(new FormData(event.currentTarget).get('reflection'));
    const result = await api('/publications', { method: 'POST', data: { id: entry.id, reflection } });
    setPublished(result.id); setShowPublish(false); notify('Plan published.');
  });
  const manage = useSubmit(async () => {
    if (!caution('Unpublish this plan? Existing learners will keep their copies.')) return;
    await api('/publications/' + published, { method: 'DELETE' });
    notify('Plan unpublished.'); setPublished('');
  });
  return <PlanPage eyebrow={isPublic ? 'Community plan' : entry ? 'Plans / My plans' : 'Plans / Preview'} title={planDisplayTitle(plan)} meta={<PlanTags plan={plan} />} description={plan.desc || plan.goal}
    action={<div className="row plan-actions"><Button to="/app/plans"><ArrowLeft size={15} /> All plans</Button>
      {!entry && <Button kind="primary" disabled={adopt.pending} onClick={adopt.submit}>Start this plan <ArrowRight size={15} /></Button>}
      <details className="menu-anchor plan-options" onKeyDown={event => {
        if (event.key === 'Escape' && event.currentTarget.open) {
          event.currentTarget.open = false;
          event.currentTarget.firstElementChild.focus();
        }
      }}>
        <summary className="button" aria-label="Plan options" title="Plan options"><Ellipsis size={18} /></summary>
        <div className="popover plan-menu"><div className="popover-title">Plan details</div>
          {plan.goal && <p>{plan.goal}</p>}
          <p>{modeDescription[plan.mode ?? 'flexible']}</p>
          {isPublic && <p className="prewrap"><strong>{plan.author}</strong> · Creator-completed, self-reported<br />{plan.reflection}</p>}
          {entry && progress.nextDay >= 0 && <Button disabled={pending} onClick={() => simple({ type: isPinned ? 'pause' : 'activate', id: entry.id }, { message: isPinned ? 'Plan unpinned from Today.' : 'Plan pinned to Today.' })}>{isPinned ? <PinOff size={15} /> : <Pin size={15} />}{isPinned ? 'Unpin from Today' : 'Pin to Today'}</Button>}
          <Button onClick={() => planExport(plan)}><ArrowDownToLine size={15} /> Export schedule</Button>
          <Button to={planPath('clone', plan.id)}><Copy size={15} /> Clone as draft</Button>
          {entry && progress.nextDay < 0 && user && !published && <Button onClick={event => { event.currentTarget.closest('details').open = false; setShowPublish(true); }}>Publish completed plan</Button>}
          {published && <><Button to={'/plans/' + published}>Visit published plan</Button><Button onClick={manage.submit} disabled={manage.pending}>Unpublish</Button></>}
          {entry && <Button kind="danger" disabled={pending} onClick={async () => { if (caution('Remove this enrollment and its saved progress?')) { try { await act({ type: 'abandon', id: entry.id }); navigate('/app/plans'); } catch (error) { notify(error.message); } } }}><Trash2 size={15} /> Remove enrollment</Button>}
          {plan.sources?.length > 0 && <><div className="popover-title plan-menu-resources">Learning resources</div>{plan.sources.map((source, index) => <External key={index} url={safeURL(source.url)}>{source.name}</External>)}</>}
        </div>
      </details>
    </div>}>
    <div className="stack">
      <ErrorBox error={adopt.error} /><ErrorBox error={manage.error} />
      {planDurationNote(plan) && <p className="catch-up-note">{planDurationNote(plan)}</p>}
      {overlaps.length > 0 && <div className="notice plan-overlap"><strong>Shared tasks in your plans</strong><p>You can still start this plan. Use these overlaps to plan your time.</p>
        <ul>{overlaps.map(item => <li key={item.id}><Link className="inline-link" to={planPath('run', item.id)}>{item.title}</Link> · {item.matches.length} shared {item.matches.length === 1 ? 'task' : 'tasks'}, including {item.matches.slice(0, 2).join(' and ')}</li>)}</ul>
      </div>}
      {showPublish && <Panel><form className="form-stack" onSubmit={share.submit}><Field label="Public reflection"><textarea autoFocus name="reflection" minLength={20} maxLength={1200} required placeholder="What worked, what you learned, and any prerequisites…" /></Field><p className="muted">Your schedule and reflection will be public. Your private learning records stay in your workspace.</p><ErrorBox error={share.error} /><div className="row"><Button kind="primary" disabled={share.pending}>Confirm publication</Button><Button type="button" onClick={() => setShowPublish(false)}>Cancel</Button></div></form></Panel>}
      {entry ? <><div className="workspace-progress"><div className="between"><span>{progress.completedDays} of {plan.days.length} days · {progress.completed}/{progress.total} tasks</span><strong>{progress.percent}% complete</strong></div><Progress value={progress.percent} /></div><Tabs items={['Today', 'Schedule', 'Suggestions', 'Settings']} value={view} onChange={setView} label="Plan workspace views" />
        {view === 'Today' && <div className="plan-workspace-layout"><div className="stack"><PlanSession {...{ entry, review }} clearReview={() => setReview(null)} /><Button onClick={() => setView('Schedule')}>Browse schedule & edit activities</Button></div><aside className="stack workspace-sidebar"><PlanSchedule {...{ plan, entry, progress, navigateDay }} initialDay={initialDay ?? planSessionFocus(state, entry).day} compact /><Panel><div className="row"><Sparkles size={20} /><h3>Spaced-repetition reviews</h3></div><p className="muted">Keep what you learn. Find optional recall activities based on your completed work.</p><Button kind="text" onClick={() => setView('Suggestions')}>View review suggestions <ArrowRight size={15} /></Button></Panel></aside></div>}
        {view === 'Schedule' && <PlanSchedule {...{ plan, entry, progress, initialDay, navigateDay }} />}
        {view === 'Suggestions' && <SuggestionsPanel entry={entry} onChoose={suggestion => { setReview(suggestion); setView('Today'); }} />}
        {view === 'Settings' && <><Panel><SectionTitle>Plan details</SectionTitle><p>{plan.goal || plan.desc}</p><p className="muted">{modeDescription[plan.mode]}</p><Button to={planPath('clone', plan.id)}>Clone as draft</Button></Panel><AvailabilityPanel /></>}
      </> : <PlanSchedule {...{ plan, entry, progress, initialDay, navigateDay }} />}
    </div>
  </PlanPage>;
}

export function Plans() {
  const { state, user, act, notify } = useApp();
  const [params, setParams] = useSearchParams();
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('');
  const [level, setLevel] = useState('');
  const [duration, setDuration] = useState('');
  const [budget, setBudget] = useState('');
  const [imported, setImported] = useState(null);
  const tab = params.get('tab') || 'My plans';
  const drafts = state.drafts;
  const run = state.enrollments.find(entry => entry.id === params.get('run'));
  const preview = [...curatedPlans, ...drafts].find(plan => plan.id === params.get('plan'));
  const draft = drafts.find(plan => plan.id === params.get('edit'));
  const clone = params.get('clone');
  const localClone = [...curatedPlans, ...drafts, ...state.enrollments.map(item => item.plan)].find(plan => plan.id === clone);
  const community = useRemote(tab === 'Community' ? '/publications' : null);
  const myPublications = useRemote(tab === 'Created by me' && user ? '/my-publications' : null);
  const remoteClone = useRemote(clone && !localClone ? '/publications/' + encodeURIComponent(clone) : null);
  const importForm = useSubmit(async event => {
    const file = new FormData(event.currentTarget).get('plan');
    const raw = await readJSON(file);
    if (raw?.format !== 'devgrowth-plan-v1') throw new Error('Choose a DevOrbit plan export or use the import template.');
    setImported(validate(planSchema, raw.plan));
    setParams({ new: '1' });
  });
  const dismiss = () => { setImported(null); setParams({ tab: 'Created by me' }); };
  const save = id => { setImported(null); setParams({ plan: id }); };
  const dayNumber = params.has('day') ? Math.floor(Number(params.get('day'))) || 0 : undefined;
  const goDay = (key, id) => day => setParams(previous => { const next = new URLSearchParams(previous); next.set(key, id); next.set('day', String(day)); if (key === 'run') next.set('view', 'Schedule'); return next; });
  if (params.has('availability')) return <PlanPage eyebrow="Plans / Time & reminders" title="Your learning availability" description="Choose when to work on your plans, and for how long." action={<Button to="/app/plans">Back to plans</Button>}><AvailabilityPanel /></PlanPage>;
  if (run || preview) return <PlanDetail key={(run || preview).id} plan={run?.plan || preview} entry={run} initialDay={dayNumber} initialView={['Today', 'Schedule', 'Suggestions', 'Settings'].includes(params.get('view')) ? params.get('view') : undefined} navigateView={value => setParams(previous => { const next = new URLSearchParams(previous); next.set('view', value); return next; })} navigateDay={goDay(run ? 'run' : 'plan', (run || preview).id)} />;
  if (clone && !localClone && !remoteClone.data) return <Remote remote={remoteClone}>{() => null}</Remote>;
  if (draft || clone || params.has('new')) return <Builder key={draft?.id || clone || 'new'} source={draft || localClone || remoteClone.data || imported} draft={draft} imported={Boolean(imported)} onExit={dismiss} onSaved={save} onStarted={id => setParams({ run: id })} />;
  const filtered = list => list.filter(plan => (!query || [plan.title, plan.desc, plan.author].join(' ').toLowerCase().includes(query.toLowerCase())) &&
    (!category || plan.category === category) && (!level || plan.level === level) && (!duration || plan.days.length <= Number(duration)) && (!budget || meanMinutes(plan) <= Number(budget)));
  const list = tab === 'Discover plans' ? curatedPlans : tab === 'Created by me' ? drafts : community.data ?? [];
  const pinned = state.enrollments.find(entry => entry.id === state.activePlan);
  const active = state.enrollments.filter(entry => !entry.completedAt);
  const completed = state.enrollments.filter(entry => entry.completedAt);
  const routine = routineFor(state);
  const window = routine.windows[0];
  const enroll = async plan => { try { const result = await act({ type: 'adopt', id: plan.id }, { publication: tab === 'Community' ? plan : undefined }); setParams({ run: result.id }); } catch (error) { notify(error.message); } };
  const catalogCard = (plan, compact = false) => {
    const enrolled = state.enrollments.find(entry => entry.plan.id === plan.id);
    return <PlanCard key={plan.id} plan={plan} action={compact ? <Button kind="text" to={planPath('plan', plan.id)}>Preview plan</Button> : enrolled ? <Button to={planPath('run', enrolled.id)}>Open workspace <ArrowRight size={15} /></Button> : <div className="row"><Button to={tab === 'Community' ? '/plans/' + plan.id : planPath('plan', plan.id)}>Preview</Button><Button kind="primary" onClick={() => enroll(plan)}>Enroll</Button></div>} />;
  };
  const importPanel = <Panel className="plan-import-panel"><span className="feature-icon"><FileUp size={24} /></span><div><h2>Import a DevOrbit plan</h2><p>Choose a .json plan file. Preview every day and task before adding it to your plans.</p><form className="row import-form" onSubmit={importForm.submit}><Field label="Choose JSON file"><input type="file" name="plan" accept=".json,application/json" required /></Field><Button disabled={importForm.pending}>Preview import</Button><Button type="button" kind="text" onClick={() => planExport(importExample, 'devorbit-plan-template.json')}><ArrowDownToLine size={15} /> Download import template</Button></form><ErrorBox error={importForm.error} /></div></Panel>;
  return <PlanPage eyebrow="Workspace" title="Learning plans" description="Turn your learning goals into a guided daily practice session." action={<div className="row plan-header-actions"><Button className="study-window" to="/app/plans?availability=1"><Clock3 size={16} /><span>Study window: {window ? window.start + ' · ' + window.minutes + ' min' : 'Flexible (' + state.preferences.dailyMinutes + ' min/day)'}</span><span className="study-edit">Edit</span></Button><Button kind="primary" onClick={() => setParams({ new: '1' })}><Plus size={17} /> Create plan</Button></div>}>
    <Tabs items={['My plans', ['Discover plans', <><span className="desktop-label">Discover tracks</span><span className="mobile-label">Discover</span></>], ['Created by me', <><span className="desktop-label">Drafts & import</span><span className="mobile-label">Drafts</span></>], ...(tab === 'Community' ? ['Community'] : [])]} value={tab} onChange={value => setParams({ tab: value })} label="Plan views" />
    <div className="stack plans-content">
    {tab !== 'Created by me' && <UpNext entry={pinned} />}
    {['Discover plans', 'Community'].includes(tab) && <div className="filter-row plan-filters">
      <label className="search-field"><Search size={16} /><input aria-label="Find a plan" placeholder="Search learning tracks…" value={query} onChange={e => setQuery(e.target.value)} /></label>
      <select aria-label="Category" value={category} onChange={e => setCategory(e.target.value)}><option value="">All categories</option>{categories.map(item => <option key={item}>{item}</option>)}</select>
      <select aria-label="Level" value={level} onChange={e => setLevel(e.target.value)}><option value="">All levels</option>{levels.map(item => <option key={item}>{item}</option>)}</select>
      <select aria-label="Duration" value={duration} onChange={e => setDuration(e.target.value)}><option value="">Any duration</option>{[7, 14, 21, 30].map(item => <option key={item} value={item}>Up to {item} days</option>)}</select>
      <select aria-label="Daily time" value={budget} onChange={e => setBudget(e.target.value)}><option value="">Any effort</option>{[30, 60, 90].map(item => <option key={item} value={item}>Up to {item} min/day</option>)}</select>
    </div>}
    <ErrorBox error={community.error} retry={community.refresh} /><ErrorBox error={myPublications.error} retry={myPublications.refresh} />
    {tab === 'My plans' ? <>
      <Link className="plans-mobile-availability mobile-study-window" to="/app/plans?availability=1"><Clock3 size={20} /><div><strong>Study window: {window ? window.start : 'Flexible'}</strong><small>{window?.minutes ?? state.preferences.dailyMinutes} min/day target{routine.quiet.enabled ? ' · Quiet hours ' + routine.quiet.start + '–' + routine.quiet.end : ''}</small></div><ChevronRight size={18} /></Link>
      <section><SectionTitle action={<small className="muted">Pin a plan to prioritize its daily tasks in Today</small>}>Active plans ({active.length})</SectionTitle><div className="grid two active-plans-grid">{active.map(entry => <PlanCard key={entry.id} plan={entry.plan} entry={entry} action={<Button to={planPath('run', entry.id)}><span className="sr-only">{entry.id === state.activePlan ? 'Resume' : 'Open'} </span>Open workspace <ArrowRight size={15} /></Button>} />)}
      <Panel className="companion-track"><span className="feature-icon"><Plus size={24} /></span><h2>{active.length ? 'Add a companion track' : 'Start your next chapter'}</h2><p>Explore a new skill or build a custom schedule tailored to your next goal.</p><div className="row"><Button onClick={() => setParams({ tab: 'Discover plans' })}>Browse curated tracks</Button><Button kind="text" onClick={() => setParams({ new: '1' })}>Build custom plan</Button></div></Panel></div></section>
      {completed.length > 0 && <section><SectionTitle>Completed plans ({completed.length})</SectionTitle><div className="grid three">{completed.map(entry => <PlanCard key={entry.id} plan={entry.plan} entry={entry} action={<Button to={planPath('run', entry.id)}>Open workspace</Button>} />)}</div></section>}
      <section><SectionTitle action={<Button kind="text" onClick={() => setParams({ tab: 'Discover plans' })}>View all {curatedPlans.length} tracks <ArrowRight size={15} /></Button>}><span className="desktop-label">Recommended curated tracks</span><span className="mobile-label">Recommended next</span></SectionTitle><div className="grid three recommended-tracks">{curatedPlans.filter(plan => ['System design', 'Databases', 'AI'].includes(plan.category) && !state.enrollments.some(entry => entry.plan.id === plan.id)).slice(0, 3).map(plan => catalogCard(plan, true))}</div></section>
      <details className="plan-availability-details"><summary><Clock3 size={16} /> Your learning availability</summary><PlanningOverview /></details>
    </> : tab === 'Created by me' ? <>
      {importPanel}<section><SectionTitle action={<Button kind="text" onClick={() => setParams({ new: '1' })}><Plus size={15} /> New blank draft</Button>}>Private drafts ({drafts.length})</SectionTitle><p className="muted section-note">Only visible to you</p><div className="grid three">{drafts.map(plan => <PlanCard key={plan.id} plan={plan} action={<div className="row"><Button to={planPath('edit', plan.id)}>Continue editing</Button><Button kind="primary" to={planPath('plan', plan.id)}>Start plan</Button><Button aria-label={'Delete ' + plan.title} onClick={() => caution('Delete this private draft?') && act({ type: 'draft-delete', id: plan.id }, { message: 'Draft deleted.' }).catch(error => notify(error.message))}><Trash2 size={14} /></Button></div>} />)}{!drafts.length && <Panel className="span-all"><Empty icon={NotebookPen} title="No private drafts" detail="Create a blank draft or clone a curated track to get started." /></Panel>}</div></section>
      <Panel className="clone-track"><Copy size={24} /><div><h3>Clone a curated track as a draft</h3><p>Start from an official DevOrbit track and adjust the tasks and daily minutes to fit your schedule.</p></div><Button onClick={() => setParams({ tab: 'Discover plans' })}>Browse tracks to clone <ArrowRight size={15} /></Button></Panel>
    </> : <><div className="grid three">{filtered(list).map(plan => catalogCard(plan))}{!filtered(list).length && <Panel className="span-all"><Empty icon={CalendarDays} title={community.loading ? 'Loading community plans…' : 'No plans found'} detail="Change your filters or create a plan that fits." /></Panel>}</div>{importPanel}<Button kind="text" onClick={() => setParams({ tab: tab === 'Community' ? 'Discover plans' : 'Community' })}>{tab === 'Community' ? 'Browse curated tracks' : 'Explore community plans'} <ArrowRight size={15} /></Button></>}
    {tab === 'Created by me' && Boolean(myPublications.data?.length) && <Panel><SectionTitle>Your publications</SectionTitle>{myPublications.data.map(plan => <div className="list-row" key={plan.id}><div><strong>{plan.title}</strong><small>{plan.visible ? 'Published' : 'Unpublished'}</small></div>{plan.visible && <div className="row"><Button to={'/plans/' + plan.id}>Open</Button><Button onClick={async () => { if (caution('Unpublish this plan?')) { try { await api('/publications/' + plan.id, { method: 'DELETE' }); myPublications.refresh(); } catch (error) { notify(error.message); } } }}>Unpublish</Button></div>}</div>)}</Panel>}
    </div>
  </PlanPage>;
}

export function PublicPlan() {
  const { pathname } = useLocation();
  const { user, notify } = useApp();
  const id = pathname.split('/').at(-1);
  const remote = useRemote('/publications/' + encodeURIComponent(id));
  const report = useSubmit(async event => {
    const reason = String(new FormData(event.currentTarget).get('reason'));
    await api('/reports', { method: 'POST', data: { kind: 'plan', target: id, reason } });
    notify('Report submitted.');
  });
  return <Remote remote={remote}>{plan => <><PlanDetail plan={plan} isPublic />{user && <details className="report-form"><summary>Report plan</summary><form className="form-stack" onSubmit={report.submit}><Field label="Reason"><textarea name="reason" minLength={10} maxLength={500} required /></Field><ErrorBox error={report.error} /><Button disabled={report.pending}>Send report</Button></form></details>}</>}</Remote>;
}

export function Analytics() {
  const { state } = useApp();
  const [range, setRange] = useState('30');
  const summary = summarize(state, new Date(), Number(range));
  const counts = new Map();
  summary.activity.forEach(event => counts.set(event.day, (counts.get(event.day) || 0) + 1));
  const days = Array.from({ length: Number(range) }, (_, index) => addDays(summary.day, index - Number(range) + 1));
  return <Page eyebrow="Personal learning" title="Growth analytics" description="See what you’ve completed and where you’ve spent time." action={<Button onClick={() => downloadJSON('devorbit-activity.json', Object.values(state.events))}><ArrowDownToLine size={15} /> Export activity</Button>}>
    <Tabs items={[[ '7', '7 days' ], [ '30', '30 days' ], [ '90', '90 days' ]]} value={range} onChange={setRange} />
    <div className="stack"><div className="grid four"><Metric title="Activities" value={summary.activity.length} note="In selected date range" icon={Sparkles} /><Metric title="Time logged" value={summary.minutes + 'm'} note="Self-reported" icon={Clock3} tone="blue" /><Metric title="Learning streak" value={summary.streak} note="Consecutive active days" icon={Flame} tone="amber" /><Metric title="Completed plan tasks" value={summary.activity.filter(event => event.type === 'Plan task').length} note="In selected date range" icon={CalendarDays} tone="green" /></div>
      <Panel><SectionTitle>Activity by day</SectionTitle><div className="activity-grid" role="list" aria-label="Daily activity">{days.map(day => <span role="listitem" key={day} title={dateText(day) + ' · ' + (counts.get(day) || 0) + ' activities'} aria-label={dateText(day) + ', ' + (counts.get(day) || 0) + ' activities'} className={'activity-' + Math.min(4, counts.get(day) || 0)} />)}</div><div className="between muted"><small>{dateText(days[0])}</small><small>{dateText(days.at(-1))}</small></div></Panel>
      <Panel><SectionTitle>Learning activity</SectionTitle>{summary.activity.length ? summary.activity.slice(0, 30).map((event, index) => <div className="list-row" key={index}><div><strong>{event.title}</strong><small>{event.type} · {event.source === 'imported' ? 'Imported' : 'Self-reported'}</small></div><time>{dateText(event.day)}</time></div>) : <Empty icon={NotebookPen} title="No activities in this range" />}</Panel>
    </div>
  </Page>;
}
