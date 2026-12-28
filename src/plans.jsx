import { Checkbox, Card, List, ListItem, Accordion, AccordionSummary, AccordionDetails, Popover, Alert, Box, FormControl, FormLabel, InputBase, LinearProgress, Button as MuiButton, Chip as MuiChip, Icon as MuiIcon, Link as MuiLink, NativeSelect, Paper, Skeleton, ToggleButton, ToggleButtonGroup, Typography } from '@mui/material';
import { useEffect, useRef, useState } from 'react';
import { Link as RouterLink, useLocation, useNavigate, useSearchParams } from 'react-router-dom';

import { curatedPlans, focusTasks } from '../shared/catalog.js';
import { addDays, categories, kinds, levels, overlappingPlanTasks, planDayAccess, planModes, planProgress, planSchedule, planSchema, planTaskProblem, safeURL, summarize, validate } from '../shared/model.js';
import { api, cls, dateText, downloadJSON, readJSON, useApp, useRemote, useSubmit } from './ui.jsx';
import { planSessionFocus, routineFor, taskIdentity } from '../shared/planning.js';
import { learningTask, planDisplayTitle, planDurationNote } from '../shared/learning-flow.js';
import { InterviewSetup, LearningFlow, RolePreparation } from './interview-prep.jsx';
import { AvailabilityPanel, PlanDayEditor, PlanningOverview, PlanSession, RoutineFields, SuggestionsPanel } from './planning.jsx';
import './plans.css';
import { activityWeek, homeJourney } from '../shared/home.js';
import { dailyReading, readingKey } from '../shared/daily-reading.js';
import './home.css';

const dateHeading = day => new Date(day + 'T12:00:00').toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' });
const meanMinutes = plan => Math.round(plan.days.flatMap(day => day.tasks).reduce((n, task) => n + task.minutes, 0) / plan.days.length);
const planPath = (key, value, day) => '/app/plans?' + new URLSearchParams({ [key]: value, ...(day == null ? {} : { day }) });
const planIcon = { Balanced: "target", Coding: "code", Backend: "layers", 'System design': "layers", Databases: "layers", AI: "auto_awesome", Reading: "newspaper", 'Open source': "code", Custom: "calendar_month" };
const taskIcon = { Read: "newspaper", Study: "menu_book", Practice: "code", Build: "layers", Review: "restart_alt", Quiz: "target" };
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
  const taskItems = day ? tasks.map((task, i) => {
    const checked = entry.done[index + ':' + i];
    return {
      ...learningTask(entry.plan, index, task, entry.id),
      id: i,
      label: { Study: 'Concept', Practice: 'Problem', Review: 'Explanation & recall' }[task.kind] || task.kind,
      checked,
      practice: editable && planTaskProblem(task),
      toggle: editable ? () => simple({
        type: 'plan-task', id: entry.id, day: index, task: i,
        taskId: taskIdentity(entry, index, i), completed: !checked,
      }) : undefined,
    };
  }) : focus.map(([id, title, label, minutes, page]) => ({
    id, title, label, minutes, page, checked: checklist[id],
    toggle: () => simple({ type: 'focus', id, completed: !checklist[id] }),
  }));
  const switcher = <Box className="home-controls">
    <ToggleButton value="toggle" className="button text" type="submit" selected={!entry} onClick={() => selectDay(entry ? { focus: true } : null)}>
      {entry ? 'Daily Focus' : 'Back to plan'}
    </ToggleButton>
    <NativeSelect disableUnderline className="home-picker" disabled={pending} value={entry?.id ?? ''} onChange={event => {
        selectDay(null);
        simple({ type: 'activate', id: event.target.value });
      }} inputProps={{ "aria-label": "Active plan" }}>
      {!entry && <option value="" disabled>Choose a plan</option>}
      {plans.map(item => <option key={item.id} value={item.id}>{planDisplayTitle(item.plan)}</option>)}
    </NativeSelect>
  </Box>;
  return <> <Box component="header" className="page-heading"><Box>{(dateHeading(summary.day)) && <Typography component="div" variant="inherit" className="eyebrow">{dateHeading(summary.day)}</Typography>}<Typography component="h1" variant="inherit">{user ? 'Good to see you, ' + accountName.split(' ')[0] : 'Your daily workspace'}</Typography></Box>{plans.length ? switcher : <MuiButton variant="outlined" className="button" component={RouterLink} to="/app/settings?tab=Preferences"><MuiIcon aria-hidden="true" sx={{ fontSize: 18 }}>{'settings'}</MuiIcon> Customize plan</MuiButton>}</Box>
    <InterviewSetup today={summary.day} entry={entry} sessionFocus={sessionFocus} />
    <Box className="home-grid">
      <Paper component="section" elevation={0} className="panel journey">
        <Box className="section-title"><Typography component="h2" variant="inherit">
          {entry ? custom ? 'Project milestones' : 'Your learning path' : 'Explore plans'}
        </Typography>{entry && <Typography component="strong" variant="inherit">{progress.completedDays} of {entry.plan.days.length} done</Typography>}</Box>
        {entry ? <Box className="home-map">
          {nodes.map(({ number, topic, selected, complete, completed, total, future, today }, position) =>
            <ToggleButton value="toggle" selected={selected} type="button" key={number} className={cls('home-node', complete && 'finished', !custom && number % 2 && 'bend')} onClick={() => { choose(number); taskPanel.current.focus({ preventScroll: true }); taskPanel.current.scrollIntoView({ block: 'nearest' }); }}>
              {position > 0 && <Box component="i" className={cls('connector', nodes[position - 1].complete && 'solid')} />}
              <Box component="span" className="home-dot" style={{ '--portion': (100 * completed / total) + '%' }}>{complete ? <MuiIcon aria-hidden="true">{'check'}</MuiIcon> : future ? <MuiIcon aria-hidden="true">{'lock'}</MuiIcon> : <MuiIcon aria-hidden="true">{'code'}</MuiIcon>}</Box>
              <Box component="span"><Typography component="small" variant="inherit">Day {number + 1}{today && ' · Today'}{completed > 0 && (' · ' + completed + '/' + total + ' done')}</Typography>{topic}</Box>
            </ToggleButton>)}
        </Box> : <>
          <Typography component="p" variant="inherit" className="muted">Choose a learning path or build a plan around your own goal.</Typography>
          {curatedPlans.slice(0, 3).map(plan => <MuiLink component={RouterLink} underline="none" className="shortcut" key={plan.id} to={planPath('plan', plan.id)}>
            <MuiIcon aria-hidden="true" sx={{ fontSize: 18 }}>{'calendar_month'}</MuiIcon><Box component="span"><Typography component="strong" variant="inherit">{plan.title}</Typography><Typography component="small" variant="inherit">{plan.days.length} days · {plan.level}</Typography></Box><MuiIcon aria-hidden="true" sx={{ fontSize: 16 }}>{'chevron_right'}</MuiIcon>
          </MuiLink>)}
          <MuiButton variant="contained" className="button primary" component={RouterLink} to="/app/plans?tab=Discover+plans">Find a plan <MuiIcon aria-hidden="true" sx={{ fontSize: 16 }}>{'arrow_forward'}</MuiIcon></MuiButton>
        </>}
      </Paper>
      <Paper component="section" elevation={0} className="panel home-tasks">
        <Box className="home-line"><Typography component="strong" variant="inherit">{day ? 'Day ' + (index + 1) + ' of ' + entry.plan.days.length + (scheduled ? ' · Today' : '') : 'Today’s focus'}</Typography>
          {day ? status : remaining.reduce((sum, task) => sum + task[3], 0) + ' min left'}</Box>
        <Typography component="h2" variant="inherit" ref={taskPanel} tabIndex={-1}>{day?.topic ?? 'Daily practice'}</Typography>
        <Typography component="p" variant="inherit" className="muted">{entry ? planDisplayTitle(entry.plan) : 'Read, practice and review at your own pace.'}</Typography>
        {entry && sessionFocus.catchUp && <Typography component="p" variant="inherit" className="catch-up-note"><Typography component="strong" variant="inherit">Catch-up first: Day {sessionFocus.day + 1} · {entry.plan.days[sessionFocus.day].topic}.</Typography> Your calendar is on Day {today + 1}. Sessions continue unfinished activities in order so you keep their prerequisites.</Typography>}
        {entry && <LearningFlow entry={entry} dayIndex={index} />}
        <List disablePadding className="task-list">{taskItems.map(row => {
          const { title, label, minutes, checked, toggle, page, path, url, practice, icon = 'menu_book' } = row;
          return <ListItem disablePadding key={row.id} className="task-row">
            {toggle ? <Checkbox checked={Boolean(checked)} disabled={pending} onChange={toggle}
              sx={{ p: { xs: 1, sm: 0 }, color: 'text.secondary', '&.Mui-checked': { color: 'var(--green)' } }}
              slotProps={{ input: { 'aria-label': (checked ? 'Reopen ' : 'Complete ') + title } }} /> : <Box component="span" className={cls('mini-icon', checked && 'task-done')}>{checked ? <MuiIcon aria-hidden="true" sx={{ fontSize: 16 }}>{'check'}</MuiIcon> : <MuiIcon aria-hidden="true" sx={{ fontSize: 16 }}>{icon}</MuiIcon>}</Box>}
            <Box className="task-label"><Typography component="strong" variant="inherit">{title}</Typography>{label && <Typography component="small" variant="inherit">{label}{checked && !toggle ? ' · Completed' : ''}</Typography>}</Box>
            <Box component="span" className="task-time">{minutes} min</Box>
            <Box className="row task-links">{practice && <MuiButton variant="text" className="button text" component={RouterLink} to={'/app/coding?problem=' + practice}>Log practice<Box component="span" className="sr-only"> for {title}</Box></MuiButton>}
              {safeURL(url) ? (<MuiButton variant="outlined" href={safeURL(url)} className="button icon-link" target="_blank" rel="noopener noreferrer">Open<Box component="span" className="sr-only"> {title}</Box><MuiIcon aria-hidden="true" sx={{ fontSize: 13 }}>{'open_in_new'}</MuiIcon></MuiButton>) : (path || page) && !practice ? <MuiLink component={RouterLink} underline="none" title={'Open ' + title} aria-label={'Open ' + title} className="icon-button" to={path || '/app/' + page}><MuiIcon aria-hidden="true" sx={{ fontSize: 17 }}>{'chevron_right'}</MuiIcon></MuiLink> : null}</Box>
          </ListItem>;
        })}</List>
        {entry ? <Box className="stack">
          <MuiButton variant="contained" className="button primary" component={RouterLink} to={planPath('run', entry.id, index) + (editable && sessionDay ? '&view=Today' : '&view=Schedule')}>
            {editable && sessionDay && next >= 0 ? `Continue Day ${index + 1} session` : `View Day ${index + 1} schedule`} <MuiIcon aria-hidden="true" sx={{ fontSize: 16 }}>{'arrow_forward'}</MuiIcon></MuiButton>
          {index !== sessionFocus.day ? <MuiButton variant="text" className="button text" type="submit" onClick={() => selectDay(null)}>Back to next session</MuiButton> : index !== today && <MuiButton variant="text" className="button text" type="submit" onClick={() => choose(today)}>View calendar Day {today + 1}</MuiButton>}
        </Box> : remaining.length > 0 && <MuiButton variant="contained" className="button primary" component={RouterLink} to={'/app/' + remaining[0][4]}>{remaining[0][1]} <MuiIcon aria-hidden="true" sx={{ fontSize: 16 }}>{'arrow_forward'}</MuiIcon></MuiButton>}
      </Paper>
      <Paper component="section" elevation={0} className="panel"><RolePreparation />
        {upcomingPaths.map(path => <MuiLink component={RouterLink} underline="none" key={path.name} className="shortcut" to={planPath('run', entry.id, path.day) + '&view=Schedule'}>
          <MuiIcon aria-hidden="true" sx={{ fontSize: 18 }}>{'layers'}</MuiIcon><Box component="span"><Typography component="strong" variant="inherit">{path.name}</Typography><Typography component="small" variant="inherit">Starts {dateText(path.date)} · {path.topic}</Typography></Box><MuiIcon aria-hidden="true" sx={{ fontSize: 16 }}>{'chevron_right'}</MuiIcon></MuiLink>)}
        {plans.filter(item => item !== entry).map(item => <MuiLink component={RouterLink} underline="none" key={item.id} className="shortcut" to={planPath('run', item.id)}>
          <MuiIcon aria-hidden="true" sx={{ fontSize: 18 }}>{'calendar_month'}</MuiIcon><Box component="span"><Typography component="strong" variant="inherit">{planDisplayTitle(item.plan)}</Typography><Typography component="small" variant="inherit">{planProgress(item).completedDays} days complete</Typography></Box><MuiIcon aria-hidden="true" sx={{ fontSize: 16 }}>{'chevron_right'}</MuiIcon></MuiLink>)}
        <MuiLink component={RouterLink} underline="none" className="shortcut" to="/app/coding"><MuiIcon aria-hidden="true" sx={{ fontSize: 18 }}>{'code'}</MuiIcon><Box component="span"><Typography component="strong" variant="inherit">Practice a problem</Typography><Typography component="small" variant="inherit">{summary.solved} solved</Typography></Box><MuiIcon aria-hidden="true" sx={{ fontSize: 16 }}>{'chevron_right'}</MuiIcon></MuiLink>
        <MuiLink component={RouterLink} underline="none" className="shortcut" to="/app/feed"><MuiIcon aria-hidden="true" sx={{ fontSize: 18 }}>{'newspaper'}</MuiIcon><Box component="span"><Typography component="strong" variant="inherit">Tech Feed</Typography><Typography component="small" variant="inherit">{summary.articles} articles read</Typography></Box><MuiIcon aria-hidden="true" sx={{ fontSize: 16 }}>{'chevron_right'}</MuiIcon></MuiLink>
      </Paper>
      <Paper component="section" elevation={0} className="panel"><Box className="section-title"><Typography component="h2" variant="inherit">This week</Typography>{<Typography component="small" variant="inherit">{week.filter(d => d.active).length} active days</Typography>}</Box>
        <Box className="home-week">{week.map(({ day, active, today }, i) => <Box key={day} aria-current={today ? 'date' : undefined}>
          {'Mon Tue Wed Thu Fri Sat Sun'.split(' ')[i]}<Box component="time" dateTime={day} className={active ? 'logged' : ''}>{Number(day.slice(-2))}</Box></Box>)}</Box>
        <MuiLink component={RouterLink} underline="none" className="shortcut" to="/app/analytics"><MuiIcon aria-hidden="true" sx={{ fontSize: 18 }}>{'local_fire_department'}</MuiIcon>{summary.streak} day streak · {summary.minutes} min in 7 days</MuiLink>
        <MuiLink component={RouterLink} underline="none" className="shortcut" to="/app/revision"><MuiIcon aria-hidden="true" sx={{ fontSize: 18 }}>{'menu_book'}</MuiIcon><Box component="span">
          <Typography component="strong" variant="inherit">Daily revision · {summary.revisionDue + summary.due} due</Typography>
          <Typography component="small" variant="inherit">{state.events[readingKey(summary.day)] ? 'Daily read complete' : '2 min read · ' + dailyReading(state, summary.day).title}</Typography>
        </Box><MuiIcon aria-hidden="true" sx={{ fontSize: 16 }}>{'chevron_right'}</MuiIcon></MuiLink>
      </Paper>
    </Box>
  </>;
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
  return <Box component="section" className="plan-up-next"><Box><Box component="span" className="up-next-label"><Box component="span" /> {focus.catchUp ? 'Catch-up in your pinned plan' : 'Up next in your pinned plan'} · {dateText(addDays(schedule.start, index))}</Box><Typography component="h2" variant="inherit">Day {index + 1}: {day.topic} <Box component="span">— {planDisplayTitle(entry.plan)}</Box></Typography><Typography component="p" variant="inherit">{remaining.length ? remaining.length + ' activities queued: ' + remaining.map(task => `${learningTask(entry.plan, index, task).title} (${task.minutes} min)`).join(', ') : 'All activities for this day are complete.'}</Typography></Box><Box className="row"><MuiButton variant="text" className="button text" component={RouterLink} to={planPath('run', entry.id, index) + '&view=Schedule'}>View schedule</MuiButton><MuiButton variant="contained" className="button primary" component={RouterLink} to={planPath('run', entry.id) + '&view=Today'}><MuiIcon aria-hidden="true" sx={{ fontSize: 16 }}>{'arrow_forward'}</MuiIcon> {focus.session ? 'Resume' : 'Start'} Day {index + 1} session</MuiButton></Box></Box>;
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

function Builder({ source, draft, imported, onExit, onSaved, onStarted }) {
  const { act, state, confirm } = useApp();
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
  return <Box className="plans-redesign">
      <Box component="header" className="page-heading"><Box><Typography component="div" variant="inherit" className="eyebrow">Plans / Builder</Typography><Typography component="h1" variant="inherit">{draft ? 'Edit plan draft' : imported ? 'Review imported plan' : 'Build a learning plan'}</Typography><Typography component="p" variant="inherit">Set your goal, structure each day into bite-sized tasks, and preview your schedule live.</Typography></Box>{<MuiButton variant="outlined" className="button" type="submit" onClick={async () => (!dirty || await confirm('Leave without saving your changes?')) && onExit()}><MuiIcon aria-hidden="true" sx={{ fontSize: 15 }}>{'arrow_back'}</MuiIcon> Back to plans</MuiButton>}</Box>
    <Box component="form" className="plan-builder-layout" onSubmit={form.submit}><Box className="stack builder-fields">
      <Paper component="section" elevation={0} className="panel builder-basics"><Box className="section-title"><Typography component="h2" variant="inherit">1. Plan basics</Typography></Box><Box className="form-stack"><Box className="form-grid"><FormControl component="label" className="field"><Typography component="span" variant="inherit">{"Title"}</Typography><InputBase value={plan.title} onChange={e => modify(item => { item.title = e.target.value; })} required slotProps={{ input: { "maxLength": 120 } }} /></FormControl><FormControl component="label" className="field"><Typography component="span" variant="inherit">{"Category"}</Typography><NativeSelect disableUnderline value={plan.category} onChange={e => modify(item => { item.category = e.target.value; })}>{categories.map(option => <option key={option}>{option}</option>)}</NativeSelect></FormControl><FormControl component="label" className="field"><Typography component="span" variant="inherit">{"Level"}</Typography><NativeSelect disableUnderline value={plan.level} onChange={e => modify(item => { item.level = e.target.value; })}>{levels.map(option => <option key={option}>{option}</option>)}</NativeSelect></FormControl><FormControl component="label" className="field"><Typography component="span" variant="inherit">{"Learning goal"}</Typography><InputBase value={plan.goal ?? ''} onChange={e => modify(item => { item.goal = e.target.value; })} slotProps={{ input: { "maxLength": 250 } }} /></FormControl></Box><Accordion className="builder-extra"><AccordionSummary expandIcon={<MuiIcon aria-hidden="true">{'expand_more'}</MuiIcon>}>Additional plan details</AccordionSummary><AccordionDetails sx={{ p: 0 }}><FormControl component="label" className="field"><Typography component="span" variant="inherit">{"Description"}</Typography><InputBase multiline value={plan.desc ?? ''} onChange={e => modify(item => { item.desc = e.target.value; })} slotProps={{ input: { "maxLength": 500 } }} /></FormControl></AccordionDetails></Accordion></Box></Paper>
      <Paper component="section" elevation={0} className="panel"><Box className="section-title"><Typography component="h2" variant="inherit">2. Daily schedule</Typography>{<MuiButton variant="outlined" className="button" type="button" disabled={plan.days.length >= 90} onClick={() => { modify(item => item.days.push(blankDay())); setDayIndex(plan.days.length); }}><MuiIcon aria-hidden="true" sx={{ fontSize: 15 }}>{'add'}</MuiIcon> Add day</MuiButton>}</Box>
        <Box className="day-selector">{plan.days.map((item, index) => <MuiButton variant={(index === dayIndex ? 'selected' : '') === "primary" ? "contained" : "outlined"} className={"button " + (index === dayIndex ? 'selected' : '')} type="button" key={index} onClick={() => setDayIndex(index)}>Day {index + 1} · {item.tasks.reduce((sum, task) => sum + task.minutes, 0)} min</MuiButton>)}</Box>
        <Box className="form-stack"><Box className="between"><Typography component="h3" variant="inherit">Day {dayIndex + 1} · {day.tasks.reduce((sum, task) => sum + task.minutes, 0)} min</Typography>
          <Box className="row"><MuiButton variant="outlined" className="button" type="button" title="Move day earlier" aria-label="Move day earlier" disabled={dayIndex === 0} onClick={() => { modify(item => move(item.days, dayIndex, dayIndex - 1)); setDayIndex(dayIndex - 1); }}><MuiIcon aria-hidden="true" sx={{ fontSize: 16 }}>{'arrow_upward'}</MuiIcon></MuiButton><MuiButton variant="outlined" className="button" type="button" title="Move day later" aria-label="Move day later" disabled={dayIndex === plan.days.length - 1} onClick={() => { modify(item => move(item.days, dayIndex, dayIndex + 1)); setDayIndex(dayIndex + 1); }}><MuiIcon aria-hidden="true" sx={{ fontSize: 16 }}>{'arrow_downward'}</MuiIcon></MuiButton>
            <MuiButton variant="outlined" className="button" type="button" disabled={plan.days.length >= 90} onClick={() => { modify(item => item.days.splice(dayIndex + 1, 0, day)); setDayIndex(dayIndex + 1); }}><MuiIcon aria-hidden="true" sx={{ fontSize: 15 }}>{'content_copy'}</MuiIcon> Duplicate</MuiButton><MuiButton variant="outlined" className="button" type="button" disabled={plan.days.length === 1} onClick={async () => { if (await confirm('Remove this day and its tasks?')) { modify(item => item.days.splice(dayIndex, 1)); setDayIndex(Math.max(0, dayIndex - 1)); } }}><MuiIcon aria-hidden="true" sx={{ fontSize: 15 }}>{'delete_outline'}</MuiIcon> Remove day</MuiButton></Box></Box>
          {day.tasks.reduce((sum, task) => sum + task.minutes, 0) > state.preferences.dailyMinutes && <Box className="notice">This day exceeds your {state.preferences.dailyMinutes}-minute budget.</Box>}
          <FormControl component="label" className="field"><Typography component="span" variant="inherit">{"Day topic"}</Typography><InputBase value={day.topic} onChange={e => modify(item => { item.days[dayIndex].topic = e.target.value; })} required slotProps={{ input: { "maxLength": 120 } }} /></FormControl>
          {day.tasks.map((task, index) => {
            const update = (key, value) => modify(item => { item.days[dayIndex].tasks[index][key] = value; });
            return <Box className="editor-task form-stack" key={index}><Box className="between"><Typography component="strong" variant="inherit">Task {index + 1}</Typography><Box className="row task-quick-fields"><NativeSelect disableUnderline value={task.kind} onChange={e => update('kind', e.target.value)} inputProps={{ "aria-label": "Type" }}>{kinds.map(option => <option key={option}>{option}</option>)}</NativeSelect><FormLabel component="label"><InputBase type="number" value={task.minutes} onChange={e => update('minutes', Number(e.target.value))} required slotProps={{ input: { "aria-label": "Minutes", "min": 1, "max": 240 } }} /> min</FormLabel></Box></Box>
              <Box className="task-input-grid"><FormControl component="label" className="field"><Typography component="span" variant="inherit">{"Task title"}</Typography><InputBase placeholder="Task title" value={task.title} onChange={e => update('title', e.target.value)} required slotProps={{ input: { "maxLength": 240 } }} /></FormControl><FormControl component="label" className="field"><Typography component="span" variant="inherit">{"Resource URL"}</Typography><InputBase placeholder="Resource URL (optional)" type="url" value={task.url || ''} onChange={e => update('url', e.target.value)} /></FormControl></Box>
              <Accordion className="builder-extra task-extra"><AccordionSummary expandIcon={<MuiIcon aria-hidden="true">{'expand_more'}</MuiIcon>}>Task options</AccordionSummary><AccordionDetails sx={{ p: 0 }}><Box className="row"><MuiButton variant="outlined" className="button" type="button" aria-label="Move task earlier" disabled={index === 0} onClick={() => modify(item => move(item.days[dayIndex].tasks, index, index - 1))}><MuiIcon aria-hidden="true" sx={{ fontSize: 15 }}>{'arrow_upward'}</MuiIcon></MuiButton><MuiButton variant="outlined" className="button" type="button" aria-label="Move task later" disabled={index === day.tasks.length - 1} onClick={() => modify(item => move(item.days[dayIndex].tasks, index, index + 1))}><MuiIcon aria-hidden="true" sx={{ fontSize: 15 }}>{'arrow_downward'}</MuiIcon></MuiButton><MuiButton variant="outlined" className="button" type="button" aria-label="Remove task" disabled={day.tasks.length === 1} onClick={async () => await confirm('Remove this task?') && modify(item => item.days[dayIndex].tasks.splice(index, 1))}><MuiIcon aria-hidden="true" sx={{ fontSize: 15 }}>{'delete_outline'}</MuiIcon></MuiButton></Box><FormControl component="label" className="field"><Typography component="span" variant="inherit">{"Source"}</Typography><InputBase value={task.source || ''} onChange={e => update('source', e.target.value)} slotProps={{ input: { "maxLength": 120 } }} /></FormControl></AccordionDetails></Accordion>
            </Box>;
          })}
          <MuiButton variant="outlined" className="button" type="button" disabled={day.tasks.length >= 12} onClick={() => modify(item => item.days[dayIndex].tasks.push(blankTask()))}><MuiIcon aria-hidden="true" sx={{ fontSize: 16 }}>{'add'}</MuiIcon> Add task</MuiButton>
        </Box>
      </Paper>
      <Paper component="section" elevation={0} className="panel builder-resources"><Box className="section-title"><Typography component="h2" variant="inherit">Learning resources</Typography>{<MuiButton variant="outlined" className="button" type="button" disabled={(plan.sources?.length ?? 0) >= 30} onClick={() => modify(item => { (item.sources ??= []).push({ name: '', url: '' }); })}><MuiIcon aria-hidden="true" sx={{ fontSize: 16 }}>{'add'}</MuiIcon> Add source</MuiButton>}</Box>
        <Box className="stack">{(plan.sources ?? []).map((source, index) => <Box className="source-edit" key={index}><FormControl component="label" className="field"><Typography component="span" variant="inherit">{"Title"}</Typography><InputBase value={source.name} required onChange={e => modify(item => { item.sources[index].name = e.target.value; })} /></FormControl><FormControl component="label" className="field"><Typography component="span" variant="inherit">{"URL"}</Typography><InputBase type="url" value={source.url} required onChange={e => modify(item => { item.sources[index].url = e.target.value; })} /></FormControl><MuiButton variant="outlined" className="button" type="button" aria-label="Remove source" onClick={() => modify(item => item.sources.splice(index, 1))}><MuiIcon aria-hidden="true" sx={{ fontSize: 15 }}>{'delete_outline'}</MuiIcon></MuiButton></Box>)}</Box>
      </Paper>
      <Paper component="section" elevation={0} className="panel builder-pace"><Box className="section-title"><Typography component="h2" variant="inherit">3. Pace & reminders</Typography></Box><FormControl component="label" className="field"><Typography component="span" variant="inherit">{"Plan type"}</Typography><NativeSelect disableUnderline value={plan.mode ?? 'flexible'} onChange={e => modify(item => { item.mode = e.target.value; })}>{planModes.map(mode => <option key={mode} value={mode}>{modeLabel[mode]}</option>)}</NativeSelect></FormControl><RoutineFields value={routine} onChange={value => { setRoutine(value); setDirty(true); }} /><Typography component="small" variant="inherit" className="muted">Times use {state.preferences.timezone}. Availability is shared across your enrolled plans.</Typography></Paper>
      {form.error ? <Alert severity="error" className="error">{form.error}</Alert> : null}<Box className="row builder-submit"><MuiButton variant="outlined" className="button" type="submit" disabled={form.pending}>Save draft</MuiButton><MuiButton variant="contained" className="button primary" type="submit" value="start" disabled={form.pending}>Save & start plan</MuiButton></Box></Box>
      <Box component="aside" className="builder-preview"><Paper component="section" elevation={0} className="panel"><Box className="section-title"><Typography component="h2" variant="inherit">Live card preview</Typography></Box><Box component="span" className="feature-icon"><MuiIcon aria-hidden="true" sx={{ fontSize: 24 }}>{'calendar_month'}</MuiIcon></Box><Typography component="small" variant="inherit" className="muted">{plan.days.length} days · {meanMinutes(plan)} min avg</Typography><Typography component="h2" variant="inherit">{plan.title || 'Your learning plan'}</Typography><Box className="track-subtitle">{plan.category} · {plan.level} · {modeLabel[plan.mode ?? 'flexible']}</Box><Typography component="p" variant="inherit">{plan.goal || plan.desc || 'Set a goal and build a daily practice that fits your schedule.'}</Typography><Box className="between"><Typography component="small" variant="inherit">{plan.days.flatMap(day => day.tasks).length} tasks total</Typography><MuiChip size="small" className="badge violet" label={<> Private draft</>} /></Box></Paper><Paper component="section" elevation={0} className="panel"><MuiIcon aria-hidden="true" sx={{ fontSize: 22 }}>{'auto_awesome'}</MuiIcon><Typography component="h3" variant="inherit">Need a faster start?</Typography><Typography component="p" variant="inherit">Clone an existing DevOrbit track and customize the days and tasks to fit your goal.</Typography><MuiButton variant="outlined" className="button" component={RouterLink} to="/app/plans?tab=Discover+plans" type="button">Browse tracks <MuiIcon aria-hidden="true" sx={{ fontSize: 15 }}>{'arrow_forward'}</MuiIcon></MuiButton></Paper></Box>
    </Box>
  </Box>;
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
  return <Paper component="section" elevation={0} className={cls('panel', 'plan-schedule', compact && 'compact-schedule')}>
    <Box className="section-title"><Typography component="h2" variant="inherit">{entry ? 'Plan workspace' : 'Preview schedule'}</Typography>{<Box className="row"><MuiChip size="small" className="badge violet" label={<> Day {dayIndex + 1} of {plan.days.length}</>} />{entry?.plan.mode === 'flexible' && <MuiButton variant="outlined" className="button" type="submit" disabled={plan.days.length >= 90} onClick={() => setAdding(value => !value)}><MuiIcon aria-hidden="true" sx={{ fontSize: 15 }}>{'add'}</MuiIcon> Add plan day</MuiButton>}</Box>}</Box>
    {adding && <PlanDayEditor entry={entry} day={plan.days.length} onClose={() => setAdding(false)} />}
    {entry && <Box className="schedule-progress"><LinearProgress variant="determinate" className="progress" aria-label="Completion" value={progress.percent} /><Typography component="small" variant="inherit" className="muted">{progress.completedDays} of {plan.days.length} days complete · {progress.completed} of {progress.total} tasks · {progress.percent}%</Typography></Box>}
    <Accordion className="schedule-calendar" defaultExpanded={compact || showCalendar}><AccordionSummary><MuiIcon aria-hidden="true" sx={{ fontSize: 17 }}>{'calendar_month'}</MuiIcon> Browse schedule <MuiIcon aria-hidden="true" sx={{ fontSize: 16 }}>{'expand_more'}</MuiIcon></AccordionSummary><AccordionDetails sx={{ p: 0 }}>
      <Box className="schedule-grid" role="group" aria-label="Schedule days" onPointerLeave={() => setInspected(null)}>
      {stats.map((item, index) => {
        const complete = entry && item.completed === item.total;
        const status = item.today ? 'Today' : item.access === 'future' ? 'Upcoming' : item.access === 'past' ? 'Read-only' : '';
        return <ToggleButton value="toggle" className={"button " + (cls('schedule-day', complete && 'day-complete', item.today && 'day-current', item.access === 'future' && 'day-future'))} type="submit" key={index} aria-label={['Day ' + (index + 1), plan.days[index].topic, status, complete && 'completed'].filter(Boolean).join(', ')} selected={index === dayIndex} aria-current={item.today ? 'date' : undefined} onPointerEnter={() => setInspected(index)} onFocus={() => setInspected(index)} onBlur={() => setInspected(null)} onClick={() => openDay(index)}>
          <Box component="span">{compact ? 'D' : 'Day '}{index + 1}</Box>{entry && <Box component="span" className="day-tile-status" aria-hidden="true">{complete ? <MuiIcon aria-hidden="true" sx={{ fontSize: 13 }}>{'check'}</MuiIcon> : item.today ? 'Now' : item.access === 'future' ? compact ? index === schedule.currentDay + 1 ? 'Next' : '' : <MuiIcon aria-hidden="true" sx={{ fontSize: 12 }}>{'lock'}</MuiIcon> : item.completed + '/' + item.total}</Box>}
        </ToggleButton>;
      })}
      </Box>
      <Box className="schedule-overview" role="status" aria-label="Day overview">
        <Box><Typography component="small" variant="inherit" className="muted">Day {overviewIndex + 1}{overview.date ? ' · ' + dateText(overview.date) : ''}</Typography><Typography component="strong" variant="inherit">{plan.days[overviewIndex].topic}</Typography></Box>
        <Box className="row"><MuiChip size="small" className={"badge " + (entry && overview.completed === overview.total ? 'green' : '')} label={<> {entry ? overview.completed + ' of ' + overview.total + ' tasks complete' : overview.total + (overview.total === 1 ? ' task' : ' tasks')}</>} /><MuiChip size="small" className="badge" label={<> <MuiIcon aria-hidden="true" sx={{ fontSize: 13 }}>{'schedule'}</MuiIcon> {overview.minutes} min planned</>} /></Box>
      </Box>
    </AccordionDetails></Accordion>
    <Box className="plan-day-details" ref={details} hidden={compact}>
      <Box className="between"><Typography component="h3" variant="inherit">{day.topic}</Typography><Box className="row">{selectedStats.today && <MuiChip size="small" className="badge violet" label={<> Today</>} />}{entry && selectedStats.completed === selectedStats.total && <MuiChip size="small" className="badge green" icon={<MuiIcon aria-hidden="true" sx={{ fontSize: 13 }}>{'check'}</MuiIcon>} label="Day complete" />}{entry?.plan.mode === 'flexible' && <MuiButton variant="outlined" className="button" type="submit" onClick={() => setEditing(value => !value)}>{editing ? 'Close editor' : 'Edit this day'}</MuiButton>}</Box></Box>
      <Typography component="small" variant="inherit" className="plan-day-meta muted">{selectedStats.date && dateText(selectedStats.date) + ' · '}{selectedStats.minutes} min planned</Typography>
      {selectedStats.access === 'future' && <Typography component="p" variant="inherit" className="plan-access muted"><MuiIcon aria-hidden="true" sx={{ fontSize: 14 }}>{'lock'}</MuiIcon> Progress opens on {dateText(selectedStats.date)}.{entry?.plan.mode === 'flexible' && ' You can edit these activities now.'}</Typography>}
      {selectedStats.access === 'past' && <Typography component="p" variant="inherit" className="plan-access muted"><MuiIcon aria-hidden="true" sx={{ fontSize: 14 }}>{'lock'}</MuiIcon> Earlier days in Drip plans are read-only.</Typography>}
      <List disablePadding className="task-list">{day.tasks.map((task, index) => {
        const checked = entry?.done[dayIndex + ':' + index];
        const editable = selectedStats.access === 'editable';
        const { title, source, minutes, page, path, url } = learningTask(plan, dayIndex, task, entry?.id);
        const label = task.kind + (source ? ' · ' + source : '');
        const practice = editable && planTaskProblem(task);
        const icon = taskIcon[task.kind] || 'menu_book';
        const toggle = editable ? () => simple({
          type: 'plan-task', id: entry.id, day: dayIndex, task: index,
          taskId: taskIdentity(entry, dayIndex, index), completed: !checked,
        }) : undefined;
        return <ListItem disablePadding key={index} className="task-row">
          {toggle ? <Checkbox checked={Boolean(checked)} disabled={pending} onChange={toggle}
              sx={{ p: { xs: 1, sm: 0 }, color: 'text.secondary', '&.Mui-checked': { color: 'var(--green)' } }}
              slotProps={{ input: { 'aria-label': (checked ? 'Reopen ' : 'Complete ') + title } }} /> : <Box component="span" className={cls('mini-icon', checked && 'task-done')}>{checked ? <MuiIcon aria-hidden="true" sx={{ fontSize: 16 }}>{'check'}</MuiIcon> : <MuiIcon aria-hidden="true" sx={{ fontSize: 16 }}>{icon}</MuiIcon>}</Box>}
          <Box className="task-label"><Typography component="strong" variant="inherit">{title}</Typography>{label && <Typography component="small" variant="inherit">{label}{checked && !toggle ? ' · Completed' : ''}</Typography>}</Box>
          <Box component="span" className="task-time">{minutes} min</Box>
          <Box className="row task-links">{practice && <MuiButton variant="text" className="button text" component={RouterLink} to={'/app/coding?problem=' + practice}>Log practice<Box component="span" className="sr-only"> for {title}</Box></MuiButton>}
            {safeURL(url) ? (<MuiButton variant="outlined" href={safeURL(url)} className="button icon-link" target="_blank" rel="noopener noreferrer">Open<Box component="span" className="sr-only"> {title}</Box><MuiIcon aria-hidden="true" sx={{ fontSize: 13 }}>{'open_in_new'}</MuiIcon></MuiButton>) : (path || page) && !practice ? <MuiLink component={RouterLink} underline="none" title={'Open ' + title} aria-label={'Open ' + title} className="icon-button" to={path || '/app/' + page}><MuiIcon aria-hidden="true" sx={{ fontSize: 17 }}>{'chevron_right'}</MuiIcon></MuiLink> : null}</Box>
        </ListItem>;
      })}</List>
      {editing && <PlanDayEditor key={dayIndex} entry={entry} day={dayIndex} onClose={() => setEditing(false)} />}
    </Box>
    {!compact && <Box className="between plan-pagination"><MuiButton variant="outlined" className="button" type="submit" disabled={dayIndex === 0} onClick={() => choose(dayIndex - 1)}><MuiIcon aria-hidden="true" sx={{ fontSize: 15 }}>{'arrow_back'}</MuiIcon> Previous day</MuiButton><MuiButton variant="outlined" className="button" type="submit" disabled={dayIndex === plan.days.length - 1} onClick={() => choose(dayIndex + 1)}>Next day <MuiIcon aria-hidden="true" sx={{ fontSize: 15 }}>{'arrow_forward'}</MuiIcon></MuiButton></Box>}
  </Paper>;
}

function PlanDetail({ plan, entry, initialDay, navigateDay, initialView, navigateView, isPublic }) {
  const { state, user, act, simple, pending, notify, confirm } = useApp();
  const navigate = useNavigate();
  const progress = entry ? planProgress(entry) : null;
  const [showPublish, setShowPublish] = useState(false);
  const [optionsAnchor, setOptionsAnchor] = useState(null);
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
    if (!await confirm('Unpublish this plan? Existing learners will keep their copies.')) return;
    await api('/publications/' + published, { method: 'DELETE' });
    notify('Plan unpublished.'); setPublished('');
  });
  return <Box className="plans-redesign">
      <Box component="header" className="page-heading"><Box>{(isPublic ? 'Community plan' : entry ? 'Plans / My plans' : 'Plans / Preview') && <Typography component="div" variant="inherit" className="eyebrow">{isPublic ? 'Community plan' : entry ? 'Plans / My plans' : 'Plans / Preview'}</Typography>}<Typography component="h1" variant="inherit">{planDisplayTitle(plan)}</Typography><Box className="row plan-tags"><MuiChip size="small" className="badge" label={<> {plan.category}</>} /><MuiChip size="small" className="badge" label={<> {plan.level}</>} /><MuiChip size="small" className="badge violet" label={<> {modeLabel[plan.mode ?? 'flexible']}</>} /><MuiChip size="small" className="badge" label={<> {meanMinutes(plan)} min/day</>} /></Box>{(plan.desc || plan.goal) && <Typography component="p" variant="inherit">{plan.desc || plan.goal}</Typography>}</Box>{<Box className="row plan-actions"><MuiButton variant="outlined" className="button" component={RouterLink} to="/app/plans"><MuiIcon aria-hidden="true" sx={{ fontSize: 15 }}>{'arrow_back'}</MuiIcon> All plans</MuiButton>
      {!entry && <MuiButton variant="contained" className="button primary" type="submit" disabled={adopt.pending} onClick={adopt.submit}>Start this plan <MuiIcon aria-hidden="true" sx={{ fontSize: 15 }}>{'arrow_forward'}</MuiIcon></MuiButton>}
      <MuiButton type="button" variant="outlined" className="button" aria-label="Plan options" aria-haspopup="dialog" aria-expanded={Boolean(optionsAnchor)} onClick={event => setOptionsAnchor(event.currentTarget)}>
        <MuiIcon aria-hidden="true" sx={{ fontSize: 18 }}>{'more_horiz'}</MuiIcon>
      </MuiButton>
      <Popover open={Boolean(optionsAnchor)} anchorEl={optionsAnchor} onClose={() => setOptionsAnchor(null)}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
        transformOrigin={{ vertical: 'top', horizontal: 'right' }}
        slotProps={{ paper: { className: 'popover plan-menu', role: 'dialog', 'aria-label': 'Plan details' } }}>
        <Box className="popover-title">Plan details</Box>
          {plan.goal && <Typography component="p" variant="inherit">{plan.goal}</Typography>}
          <Typography component="p" variant="inherit">{modeDescription[plan.mode ?? 'flexible']}</Typography>
          {isPublic && <Typography component="p" variant="inherit" className="prewrap"><Typography component="strong" variant="inherit">{plan.author}</Typography> · Creator-completed, self-reported<br />{plan.reflection}</Typography>}
          {entry && progress.nextDay >= 0 && <MuiButton variant="outlined" className="button" type="submit" disabled={pending} onClick={() => simple({ type: isPinned ? 'pause' : 'activate', id: entry.id }, { message: isPinned ? 'Plan unpinned from Today.' : 'Plan pinned to Today.' })}>{isPinned ? <MuiIcon aria-hidden="true" sx={{ fontSize: 15 }}>{'keep_off'}</MuiIcon> : <MuiIcon aria-hidden="true" sx={{ fontSize: 15 }}>{'push_pin'}</MuiIcon>}{isPinned ? 'Unpin from Today' : 'Pin to Today'}</MuiButton>}
          <MuiButton variant="outlined" className="button" type="submit" onClick={() => planExport(plan)}><MuiIcon aria-hidden="true" sx={{ fontSize: 15 }}>{'download'}</MuiIcon> Export schedule</MuiButton>
          <MuiButton variant="outlined" className="button" component={RouterLink} to={planPath('clone', plan.id)}><MuiIcon aria-hidden="true" sx={{ fontSize: 15 }}>{'content_copy'}</MuiIcon> Clone as draft</MuiButton>
          {entry && progress.nextDay < 0 && user && !published && <MuiButton variant="outlined" className="button" type="submit" onClick={() => { setOptionsAnchor(null); setShowPublish(true); }}>Publish completed plan</MuiButton>}
          {published && <><MuiButton variant="outlined" className="button" component={RouterLink} to={'/plans/' + published}>Visit published plan</MuiButton><MuiButton variant="outlined" className="button" type="submit" onClick={manage.submit} disabled={manage.pending}>Unpublish</MuiButton></>}
          {entry && <MuiButton variant="outlined" className="button danger" type="submit" disabled={pending} onClick={async () => { if (await confirm('Remove this enrollment and its saved progress?')) { try { await act({ type: 'abandon', id: entry.id }); navigate('/app/plans'); } catch (error) { notify(error.message); } } }}><MuiIcon aria-hidden="true" sx={{ fontSize: 15 }}>{'delete_outline'}</MuiIcon> Remove enrollment</MuiButton>}
          {plan.sources?.length > 0 && <><Box className="popover-title plan-menu-resources">Learning resources</Box>{plan.sources.map((source, index) => ((safeURL(source.url)) && <MuiButton variant="outlined" href={safeURL(source.url)} className="button" target="_blank" rel="noopener noreferrer" key={index}>{source.name}<MuiIcon aria-hidden="true" sx={{ fontSize: 13 }}>{'open_in_new'}</MuiIcon></MuiButton>))}</>}

      </Popover>
    </Box>}</Box>
    <Box className="stack">
      {adopt.error ? <Alert severity="error" className="error">{adopt.error}</Alert> : null}{manage.error ? <Alert severity="error" className="error">{manage.error}</Alert> : null}
      {planDurationNote(plan) && <Typography component="p" variant="inherit" className="catch-up-note">{planDurationNote(plan)}</Typography>}
      {overlaps.length > 0 && <Box className="notice plan-overlap"><Typography component="strong" variant="inherit">Shared tasks in your plans</Typography><Typography component="p" variant="inherit">You can still start this plan. Use these overlaps to plan your time.</Typography>
        <Box component="ul">{overlaps.map(item => <Box component="li" key={item.id}><MuiLink component={RouterLink} underline="none" className="inline-link" to={planPath('run', item.id)}>{item.title}</MuiLink> · {item.matches.length} shared {item.matches.length === 1 ? 'task' : 'tasks'}, including {item.matches.slice(0, 2).join(' and ')}</Box>)}</Box>
      </Box>}
      {showPublish && <Paper component="section" elevation={0} className="panel"><Box component="form" className="form-stack" onSubmit={share.submit}><FormControl component="label" className="field"><Typography component="span" variant="inherit">{"Public reflection"}</Typography><InputBase multiline autoFocus name="reflection" required placeholder="What worked, what you learned, and any prerequisites…" slotProps={{ input: { "minLength": 20, "maxLength": 1200 } }} /></FormControl><Typography component="p" variant="inherit" className="muted">Your schedule and reflection will be public. Your private learning records stay in your workspace.</Typography>{share.error ? <Alert severity="error" className="error">{share.error}</Alert> : null}<Box className="row"><MuiButton variant="contained" className="button primary" type="submit" disabled={share.pending}>Confirm publication</MuiButton><MuiButton variant="outlined" className="button" type="button" onClick={() => setShowPublish(false)}>Cancel</MuiButton></Box></Box></Paper>}
      {entry ? <><Box className="workspace-progress"><Box className="between"><Box component="span">{progress.completedDays} of {plan.days.length} days · {progress.completed}/{progress.total} tasks</Box><Typography component="strong" variant="inherit">{progress.percent}% complete</Typography></Box><LinearProgress variant="determinate" className="progress" aria-label="Completion" value={progress.percent} /></Box><ToggleButtonGroup exclusive aria-label="Plan workspace views" className="tabs" value={view} onChange={(_, next) => { if (next !== null) (setView)(next); }}>{(['Today', 'Schedule', 'Suggestions', 'Settings']).map(item => { const [key, label] = Array.isArray(item) ? item : [item, item]; return <ToggleButton key={key} value={key} className={key === view ? "tab selected" : "tab"}>{label}</ToggleButton>; })}</ToggleButtonGroup>
        {view === 'Today' && <Box className="plan-workspace-layout"><Box className="stack"><PlanSession {...{ entry, review }} clearReview={() => setReview(null)} /><MuiButton variant="outlined" className="button" type="submit" onClick={() => setView('Schedule')}>Browse schedule & edit activities</MuiButton></Box><Box component="aside" className="stack workspace-sidebar"><PlanSchedule {...{ plan, entry, progress, navigateDay }} initialDay={initialDay ?? planSessionFocus(state, entry).day} compact /><Paper component="section" elevation={0} className="panel"><Box className="row"><MuiIcon aria-hidden="true" sx={{ fontSize: 20 }}>{'auto_awesome'}</MuiIcon><Typography component="h3" variant="inherit">Spaced-repetition reviews</Typography></Box><Typography component="p" variant="inherit" className="muted">Keep what you learn. Find optional recall activities based on your completed work.</Typography><MuiButton variant="text" className="button text" type="submit" onClick={() => setView('Suggestions')}>View review suggestions <MuiIcon aria-hidden="true" sx={{ fontSize: 15 }}>{'arrow_forward'}</MuiIcon></MuiButton></Paper></Box></Box>}
        {view === 'Schedule' && <PlanSchedule {...{ plan, entry, progress, initialDay, navigateDay }} />}
        {view === 'Suggestions' && <SuggestionsPanel entry={entry} onChoose={suggestion => { setReview(suggestion); setView('Today'); }} />}
        {view === 'Settings' && <><Paper component="section" elevation={0} className="panel"><Box className="section-title"><Typography component="h2" variant="inherit">Plan details</Typography></Box><Typography component="p" variant="inherit">{plan.goal || plan.desc}</Typography><Typography component="p" variant="inherit" className="muted">{modeDescription[plan.mode]}</Typography><MuiButton variant="outlined" className="button" component={RouterLink} to={planPath('clone', plan.id)}>Clone as draft</MuiButton></Paper><AvailabilityPanel /></>}
      </> : <PlanSchedule {...{ plan, entry, progress, initialDay, navigateDay }} />}
    </Box>
  </Box>;
}

export function Plans() {
  const { state, user, act, notify, confirm } = useApp();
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
  if (params.has('availability')) return <Box className="plans-redesign">
      <Box component="header" className="page-heading"><Box><Typography component="div" variant="inherit" className="eyebrow">Plans / Time & reminders</Typography><Typography component="h1" variant="inherit">{"Your learning availability"}</Typography><Typography component="p" variant="inherit">Choose when to work on your plans, and for how long.</Typography></Box>{<MuiButton variant="outlined" className="button" component={RouterLink} to="/app/plans">Back to plans</MuiButton>}</Box><AvailabilityPanel /></Box>;
  if (run || preview) return <PlanDetail key={(run || preview).id} plan={run?.plan || preview} entry={run} initialDay={dayNumber} initialView={['Today', 'Schedule', 'Suggestions', 'Settings'].includes(params.get('view')) ? params.get('view') : undefined} navigateView={value => setParams(previous => { const next = new URLSearchParams(previous); next.set('view', value); return next; })} navigateDay={goDay(run ? 'run' : 'plan', (run || preview).id)} />;
  if (clone && !localClone && !remoteClone.data) return <> {(remoteClone).loading && !(remoteClone).data ? <Skeleton variant="rounded" animation="wave" height={70} role="status" aria-label="Loading" /> : <>{(remoteClone).error && <Alert severity="error" className="error" action={remoteClone.refresh ? <MuiButton color="inherit" onClick={remoteClone.refresh}>Retry</MuiButton> : null}>{remoteClone.error}</Alert>}{(remoteClone).data != null && (() => null)((remoteClone).data)}</>}</>;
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
  const renderPlan = (plan, entry, action) => {
    const icon = planIcon[plan.category] || "calendar_month";
    const progress = entry && planProgress(entry);
    const next = entry && plan.days.flatMap((day, d) => day.tasks.map((task, t) => ({ ...task, done: entry.done[d + ':' + t] }))).find(task => !task.done);
    return <Card key={entry?.id ?? plan.id} component="section" elevation={0} className={cls('panel', 'plan-card', entry && 'enrolled-card', entry?.id === state.activePlan && 'pinned-card')}>
      <Box className="track-card-heading"><Box component="span" className="feature-icon"><MuiIcon aria-hidden="true" sx={{ fontSize: 22 }}>{icon}</MuiIcon></Box><Box><Typography component="h2" variant="inherit">{planDisplayTitle(plan)}</Typography><Box className="track-subtitle">{plan.category} · {plan.level}{entry && <Box component="span" className="desktop-label"> · {meanMinutes(plan)} min/day</Box>}</Box></Box>{entry && <MuiChip size="small" className="badge violet" label={<> {entry.id === state.activePlan ? 'Pinned' : entry.completedAt ? 'Completed' : 'Enrolled'}</>} />}{!entry && <Typography component="small" variant="inherit" className="track-category">{plan.category} · {plan.days.length} days</Typography>}</Box>
      {planDurationNote(plan) && <Typography component="p" variant="inherit" className="plan-duration-note">{planDurationNote(plan)}</Typography>}
      <Typography component="p" variant="inherit" className="track-description">{plan.desc || plan.goal}</Typography>
      {entry && <Box className="track-progress"><Box className="between"><Typography component="small" variant="inherit">Calendar day {Math.max(1, Math.min(planSchedule(entry, state.preferences.timezone).currentDay + 1, plan.days.length))} of {plan.days.length} · {progress.completed} of {progress.total} tasks</Typography><Typography component="strong" variant="inherit">{progress.percent}%</Typography></Box><LinearProgress variant="determinate" className="progress" aria-label="Completion" value={progress.percent} /></Box>}
      <Box className="card-footer"><Typography component="small" variant="inherit">{entry && next ? 'Next: ' + next.title : !entry ? meanMinutes(plan) + ' min/day' : plan.origin === 'community' ? plan.author : ''}</Typography>{action}</Box>
    </Card>;
  };
  const catalogCard = (plan, compact = false) => {
    const enrolled = state.enrollments.find(entry => entry.plan.id === plan.id);
    return renderPlan(plan, null, compact ? <MuiButton variant="text" className="button text" component={RouterLink} to={planPath('plan', plan.id)}>Preview plan</MuiButton> : enrolled ? <MuiButton variant="outlined" className="button" component={RouterLink} to={planPath('run', enrolled.id)}>Open workspace <MuiIcon aria-hidden="true" sx={{ fontSize: 15 }}>{'arrow_forward'}</MuiIcon></MuiButton> : <Box className="row"><MuiButton variant="outlined" className="button" component={RouterLink} to={tab === 'Community' ? '/plans/' + plan.id : planPath('plan', plan.id)}>Preview</MuiButton><MuiButton variant="contained" className="button primary" type="submit" onClick={() => enroll(plan)}>Enroll</MuiButton></Box>);
  };
  const importPanel = <Paper component="section" elevation={0} className="panel plan-import-panel"><Box component="span" className="feature-icon"><MuiIcon aria-hidden="true" sx={{ fontSize: 24 }}>{'upload_file'}</MuiIcon></Box><Box><Typography component="h2" variant="inherit">Import a DevOrbit plan</Typography><Typography component="p" variant="inherit">Choose a .json plan file. Preview every day and task before adding it to your plans.</Typography><Box component="form" className="row import-form" onSubmit={importForm.submit}><FormControl component="label" className="field"><Typography component="span" variant="inherit">{"Choose JSON file"}</Typography><InputBase type="file" name="plan" required slotProps={{ input: { "accept": ".json,application/json" } }} /></FormControl><MuiButton variant="outlined" className="button" type="submit" disabled={importForm.pending}>Preview import</MuiButton><MuiButton variant="text" className="button text" type="button" onClick={() => planExport(importExample, 'devorbit-plan-template.json')}><MuiIcon aria-hidden="true" sx={{ fontSize: 15 }}>{'download'}</MuiIcon> Download import template</MuiButton></Box>{importForm.error ? <Alert severity="error" className="error">{importForm.error}</Alert> : null}</Box></Paper>;
  return <Box className="plans-redesign">
      <Box component="header" className="page-heading"><Box><Typography component="div" variant="inherit" className="eyebrow">Workspace</Typography><Typography component="h1" variant="inherit">{"Learning plans"}</Typography><Typography component="p" variant="inherit">Turn your learning goals into a guided daily practice session.</Typography></Box>{<Box className="row plan-header-actions"><MuiButton variant="outlined" className="button study-window" component={RouterLink} to="/app/plans?availability=1"><MuiIcon aria-hidden="true" sx={{ fontSize: 16 }}>{'schedule'}</MuiIcon><Box component="span">Study window: {window ? window.start + ' · ' + window.minutes + ' min' : 'Flexible (' + state.preferences.dailyMinutes + ' min/day)'}</Box><Box component="span" className="study-edit">Edit</Box></MuiButton><MuiButton variant="contained" className="button primary" type="submit" onClick={() => setParams({ new: '1' })}><MuiIcon aria-hidden="true" sx={{ fontSize: 17 }}>{'add'}</MuiIcon> Create plan</MuiButton></Box>}</Box>
    <ToggleButtonGroup exclusive aria-label="Plan views" className="tabs" value={tab} onChange={(_, next) => { if (next !== null) (value => setParams({ tab: value }))(next); }}>{(['My plans', ['Discover plans', <><Box component="span" className="desktop-label">Discover tracks</Box><Box component="span" className="mobile-label">Discover</Box></>], ['Created by me', <><Box component="span" className="desktop-label">Drafts & import</Box><Box component="span" className="mobile-label">Drafts</Box></>], ...(tab === 'Community' ? ['Community'] : [])]).map(item => { const [key, label] = Array.isArray(item) ? item : [item, item]; return <ToggleButton key={key} value={key} className={key === tab ? "tab selected" : "tab"}>{label}</ToggleButton>; })}</ToggleButtonGroup>
    <Box className="stack plans-content">
    {tab !== 'Created by me' && <UpNext entry={pinned} />}
    {['Discover plans', 'Community'].includes(tab) && <Box className="filter-row plan-filters">
      <FormLabel component="label" className="search-field"><MuiIcon aria-hidden="true" sx={{ fontSize: 16 }}>{'search'}</MuiIcon><InputBase placeholder="Search learning tracks…" value={query} onChange={e => setQuery(e.target.value)} slotProps={{ input: { "aria-label": "Find a plan" } }} /></FormLabel>
      <NativeSelect disableUnderline value={category} onChange={e => setCategory(e.target.value)} inputProps={{ "aria-label": "Category" }}><option value="">All categories</option>{categories.map(item => <option key={item}>{item}</option>)}</NativeSelect>
      <NativeSelect disableUnderline value={level} onChange={e => setLevel(e.target.value)} inputProps={{ "aria-label": "Level" }}><option value="">All levels</option>{levels.map(item => <option key={item}>{item}</option>)}</NativeSelect>
      <NativeSelect disableUnderline value={duration} onChange={e => setDuration(e.target.value)} inputProps={{ "aria-label": "Duration" }}><option value="">Any duration</option>{[7, 14, 21, 30].map(item => <option key={item} value={item}>Up to {item} days</option>)}</NativeSelect>
      <NativeSelect disableUnderline value={budget} onChange={e => setBudget(e.target.value)} inputProps={{ "aria-label": "Daily time" }}><option value="">Any effort</option>{[30, 60, 90].map(item => <option key={item} value={item}>Up to {item} min/day</option>)}</NativeSelect>
    </Box>}
    {community.error ? <Alert severity="error" className="error" action={community.refresh ? <MuiButton color="inherit" onClick={community.refresh}>Retry</MuiButton> : null}>{community.error}</Alert> : null}{myPublications.error ? <Alert severity="error" className="error" action={myPublications.refresh ? <MuiButton color="inherit" onClick={myPublications.refresh}>Retry</MuiButton> : null}>{myPublications.error}</Alert> : null}
    {tab === 'My plans' ? <>
      <MuiLink component={RouterLink} underline="none" className="plans-mobile-availability mobile-study-window" to="/app/plans?availability=1"><MuiIcon aria-hidden="true" sx={{ fontSize: 20 }}>{'schedule'}</MuiIcon><Box><Typography component="strong" variant="inherit">Study window: {window ? window.start : 'Flexible'}</Typography><Typography component="small" variant="inherit">{window?.minutes ?? state.preferences.dailyMinutes} min/day target{routine.quiet.enabled ? ' · Quiet hours ' + routine.quiet.start + '–' + routine.quiet.end : ''}</Typography></Box><MuiIcon aria-hidden="true" sx={{ fontSize: 18 }}>{'chevron_right'}</MuiIcon></MuiLink>
      <Box component="section"><Box className="section-title"><Typography component="h2" variant="inherit">Active plans ({active.length})</Typography>{<Typography component="small" variant="inherit" className="muted">Pin a plan to prioritize its daily tasks in Today</Typography>}</Box><Box className="grid two active-plans-grid">{active.map(entry => renderPlan(entry.plan, entry, <MuiButton variant="outlined" className="button" component={RouterLink} to={planPath('run', entry.id)}><Box component="span" className="sr-only">{entry.id === state.activePlan ? 'Resume' : 'Open'} </Box>Open workspace <MuiIcon aria-hidden="true" sx={{ fontSize: 15 }}>{'arrow_forward'}</MuiIcon></MuiButton>))}
      <Paper component="section" elevation={0} className="panel companion-track"><Box component="span" className="feature-icon"><MuiIcon aria-hidden="true" sx={{ fontSize: 24 }}>{'add'}</MuiIcon></Box><Typography component="h2" variant="inherit">{active.length ? 'Add a companion track' : 'Start your next chapter'}</Typography><Typography component="p" variant="inherit">Explore a new skill or build a custom schedule tailored to your next goal.</Typography><Box className="row"><MuiButton variant="outlined" className="button" type="submit" onClick={() => setParams({ tab: 'Discover plans' })}>Browse curated tracks</MuiButton><MuiButton variant="text" className="button text" type="submit" onClick={() => setParams({ new: '1' })}>Build custom plan</MuiButton></Box></Paper></Box></Box>
      {completed.length > 0 && <Box component="section"><Box className="section-title"><Typography component="h2" variant="inherit">Completed plans ({completed.length})</Typography></Box><Box className="grid three">{completed.map(entry => renderPlan(entry.plan, entry, <MuiButton variant="outlined" className="button" component={RouterLink} to={planPath('run', entry.id)}>Open workspace</MuiButton>))}</Box></Box>}
      <Box component="section"><Box className="section-title"><Typography component="h2" variant="inherit"><Box component="span" className="desktop-label">Recommended curated tracks</Box><Box component="span" className="mobile-label">Recommended next</Box></Typography>{<MuiButton variant="text" className="button text" type="submit" onClick={() => setParams({ tab: 'Discover plans' })}>View all {curatedPlans.length} tracks <MuiIcon aria-hidden="true" sx={{ fontSize: 15 }}>{'arrow_forward'}</MuiIcon></MuiButton>}</Box><Box className="grid three recommended-tracks">{curatedPlans.filter(plan => ['System design', 'Databases', 'AI'].includes(plan.category) && !state.enrollments.some(entry => entry.plan.id === plan.id)).slice(0, 3).map(plan => catalogCard(plan, true))}</Box></Box>
      <Accordion className="plan-availability-details"><AccordionSummary expandIcon={<MuiIcon aria-hidden="true">{'expand_more'}</MuiIcon>}><MuiIcon aria-hidden="true" sx={{ fontSize: 16 }}>{'schedule'}</MuiIcon> Your learning availability</AccordionSummary><AccordionDetails sx={{ p: 0 }}><PlanningOverview /></AccordionDetails></Accordion>
    </> : tab === 'Created by me' ? <>
      {importPanel}<Box component="section"><Box className="section-title"><Typography component="h2" variant="inherit">Private drafts ({drafts.length})</Typography>{<MuiButton variant="text" className="button text" type="submit" onClick={() => setParams({ new: '1' })}><MuiIcon aria-hidden="true" sx={{ fontSize: 15 }}>{'add'}</MuiIcon> New blank draft</MuiButton>}</Box><Typography component="p" variant="inherit" className="muted section-note">Only visible to you</Typography><Box className="grid three">{drafts.map(plan => renderPlan(plan, null, <Box className="row"><MuiButton variant="outlined" className="button" component={RouterLink} to={planPath('edit', plan.id)}>Continue editing</MuiButton><MuiButton variant="contained" className="button primary" component={RouterLink} to={planPath('plan', plan.id)}>Start plan</MuiButton><MuiButton variant="outlined" className="button" type="submit" aria-label={'Delete ' + plan.title} onClick={async () => await confirm('Delete this private draft?') && act({ type: 'draft-delete', id: plan.id }, { message: 'Draft deleted.' }).catch(error => notify(error.message))}><MuiIcon aria-hidden="true" sx={{ fontSize: 14 }}>{'delete_outline'}</MuiIcon></MuiButton></Box>))}{!drafts.length && <Paper component="section" elevation={0} className="panel span-all"><Box className="empty"><Box className="empty-icon"><MuiIcon aria-hidden="true" sx={{ fontSize: 22 }}>{"edit_note"}</MuiIcon></Box><Typography component="strong" variant="inherit">{"No private drafts"}</Typography><Typography component="p" variant="inherit">{"Create a blank draft or clone a curated track to get started."}</Typography></Box></Paper>}</Box></Box>
      <Paper component="section" elevation={0} className="panel clone-track"><MuiIcon aria-hidden="true" sx={{ fontSize: 24 }}>{'content_copy'}</MuiIcon><Box><Typography component="h3" variant="inherit">Clone a curated track as a draft</Typography><Typography component="p" variant="inherit">Start from an official DevOrbit track and adjust the tasks and daily minutes to fit your schedule.</Typography></Box><MuiButton variant="outlined" className="button" type="submit" onClick={() => setParams({ tab: 'Discover plans' })}>Browse tracks to clone <MuiIcon aria-hidden="true" sx={{ fontSize: 15 }}>{'arrow_forward'}</MuiIcon></MuiButton></Paper>
    </> : <><Box className="grid three">{filtered(list).map(plan => catalogCard(plan))}{!filtered(list).length && <Paper component="section" elevation={0} className="panel span-all"><Box className="empty"><Box className="empty-icon"><MuiIcon aria-hidden="true" sx={{ fontSize: 22 }}>{"calendar_month"}</MuiIcon></Box><Typography component="strong" variant="inherit">{community.loading ? 'Loading community plans…' : 'No plans found'}</Typography><Typography component="p" variant="inherit">{"Change your filters or create a plan that fits."}</Typography></Box></Paper>}</Box>{importPanel}<MuiButton variant="text" className="button text" type="submit" onClick={() => setParams({ tab: tab === 'Community' ? 'Discover plans' : 'Community' })}>{tab === 'Community' ? 'Browse curated tracks' : 'Explore community plans'} <MuiIcon aria-hidden="true" sx={{ fontSize: 15 }}>{'arrow_forward'}</MuiIcon></MuiButton></>}
    {tab === 'Created by me' && Boolean(myPublications.data?.length) && <Paper component="section" elevation={0} className="panel"><Box className="section-title"><Typography component="h2" variant="inherit">Your publications</Typography></Box>{myPublications.data.map(plan => <Box className="list-row" key={plan.id}><Box><Typography component="strong" variant="inherit">{plan.title}</Typography><Typography component="small" variant="inherit">{plan.visible ? 'Published' : 'Unpublished'}</Typography></Box>{plan.visible && <Box className="row"><MuiButton variant="outlined" className="button" component={RouterLink} to={'/plans/' + plan.id}>Open</MuiButton><MuiButton variant="outlined" className="button" type="submit" onClick={async () => { if (await confirm('Unpublish this plan?')) { try { await api('/publications/' + plan.id, { method: 'DELETE' }); myPublications.refresh(); } catch (error) { notify(error.message); } } }}>Unpublish</MuiButton></Box>}</Box>)}</Paper>}
    </Box>
  </Box>;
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
  return <> {(remote).loading && !(remote).data ? <Skeleton variant="rounded" animation="wave" height={70} role="status" aria-label="Loading" /> : <>{(remote).error && <Alert severity="error" className="error" action={remote.refresh ? <MuiButton color="inherit" onClick={remote.refresh}>Retry</MuiButton> : null}>{remote.error}</Alert>}{(remote).data != null && (plan => <><PlanDetail plan={plan} isPublic />{user && <Accordion className="report-form"><AccordionSummary expandIcon={<MuiIcon aria-hidden="true">{'expand_more'}</MuiIcon>}>Report plan</AccordionSummary><AccordionDetails sx={{ p: 0 }}><Box component="form" className="form-stack" onSubmit={report.submit}><FormControl component="label" className="field"><Typography component="span" variant="inherit">{"Reason"}</Typography><InputBase multiline name="reason" required slotProps={{ input: { "minLength": 10, "maxLength": 500 } }} /></FormControl>{report.error ? <Alert severity="error" className="error">{report.error}</Alert> : null}<MuiButton variant="outlined" className="button" type="submit" disabled={report.pending}>Send report</MuiButton></Box></AccordionDetails></Accordion>}</>)((remote).data)}</>}</>;
}

export function Analytics() {
  const { state } = useApp();
  const [range, setRange] = useState('30');
  const summary = summarize(state, new Date(), Number(range));
  const counts = new Map();
  summary.activity.forEach(event => counts.set(event.day, (counts.get(event.day) || 0) + 1));
  const days = Array.from({ length: Number(range) }, (_, index) => addDays(summary.day, index - Number(range) + 1));
  return <> <Box component="header" className="page-heading"><Box><Typography component="div" variant="inherit" className="eyebrow">{"Personal learning"}</Typography><Typography component="h1" variant="inherit">{"Growth analytics"}</Typography><Typography component="p" variant="inherit">{"See what you’ve completed and where you’ve spent time."}</Typography></Box>{<MuiButton variant="outlined" className="button" type="submit" onClick={() => downloadJSON('devorbit-activity.json', Object.values(state.events))}><MuiIcon aria-hidden="true" sx={{ fontSize: 15 }}>{'download'}</MuiIcon> Export activity</MuiButton>}</Box>
    <ToggleButtonGroup exclusive aria-label="Filter" className="tabs" value={range} onChange={(_, next) => { if (next !== null) (setRange)(next); }}>{([[ '7', '7 days' ], [ '30', '30 days' ], [ '90', '90 days' ]]).map(item => { const [key, label] = Array.isArray(item) ? item : [item, item]; return <ToggleButton key={key} value={key} className={key === range ? "tab selected" : "tab"}>{label}</ToggleButton>; })}</ToggleButtonGroup>
    <Box className="stack"><Box className="grid four"><Paper component="section" elevation={0} className="panel metric"><Box className="metric-top"><Typography component="span" variant="inherit">{"Activities"}</Typography><Box component="span" className="metric-icon violet"><MuiIcon aria-hidden="true" sx={{ fontSize: 16 }}>{"auto_awesome"}</MuiIcon></Box></Box><Typography component="strong" variant="inherit">{summary.activity.length}</Typography><Typography component="small" variant="inherit">{"In selected date range"}</Typography></Paper><Paper component="section" elevation={0} className="panel metric"><Box className="metric-top"><Typography component="span" variant="inherit">{"Time logged"}</Typography><Box component="span" className="metric-icon blue"><MuiIcon aria-hidden="true" sx={{ fontSize: 16 }}>{"schedule"}</MuiIcon></Box></Box><Typography component="strong" variant="inherit">{summary.minutes + 'm'}</Typography><Typography component="small" variant="inherit">{"Self-reported"}</Typography></Paper><Paper component="section" elevation={0} className="panel metric"><Box className="metric-top"><Typography component="span" variant="inherit">{"Learning streak"}</Typography><Box component="span" className="metric-icon amber"><MuiIcon aria-hidden="true" sx={{ fontSize: 16 }}>{"local_fire_department"}</MuiIcon></Box></Box><Typography component="strong" variant="inherit">{summary.streak}</Typography><Typography component="small" variant="inherit">{"Consecutive active days"}</Typography></Paper><Paper component="section" elevation={0} className="panel metric"><Box className="metric-top"><Typography component="span" variant="inherit">{"Completed plan tasks"}</Typography><Box component="span" className="metric-icon green"><MuiIcon aria-hidden="true" sx={{ fontSize: 16 }}>{"calendar_month"}</MuiIcon></Box></Box><Typography component="strong" variant="inherit">{summary.activity.filter(event => event.type === 'Plan task').length}</Typography><Typography component="small" variant="inherit">{"In selected date range"}</Typography></Paper></Box>
      <Paper component="section" elevation={0} className="panel"><Box className="section-title"><Typography component="h2" variant="inherit">Activity by day</Typography></Box><Box className="activity-grid" role="list" aria-label="Daily activity">{days.map(day => <Box component="span" role="listitem" key={day} title={dateText(day) + ' · ' + (counts.get(day) || 0) + ' activities'} aria-label={dateText(day) + ', ' + (counts.get(day) || 0) + ' activities'} className={'activity-' + Math.min(4, counts.get(day) || 0)} />)}</Box><Box className="between muted"><Typography component="small" variant="inherit">{dateText(days[0])}</Typography><Typography component="small" variant="inherit">{dateText(days.at(-1))}</Typography></Box></Paper>
      <Paper component="section" elevation={0} className="panel"><Box className="section-title"><Typography component="h2" variant="inherit">Learning activity</Typography></Box>{summary.activity.length ? summary.activity.slice(0, 30).map((event, index) => <Box className="list-row" key={index}><Box><Typography component="strong" variant="inherit">{event.title}</Typography><Typography component="small" variant="inherit">{event.type} · {event.source === 'imported' ? 'Imported' : 'Self-reported'}</Typography></Box><Box component="time">{dateText(event.day)}</Box></Box>) : <Box className="empty"><Box className="empty-icon"><MuiIcon aria-hidden="true" sx={{ fontSize: 22 }}>{"edit_note"}</MuiIcon></Box><Typography component="strong" variant="inherit">{"No activities in this range"}</Typography></Box>}</Paper>
    </Box>
  </>;
}
