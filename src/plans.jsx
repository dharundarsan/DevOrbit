import { rolePreparation } from "../shared/interview-prep.js";
import { Checkbox, Card, List, ListItem, Accordion, AccordionSummary, AccordionDetails, Popover, Alert, Box, FormControl, FormLabel, InputBase, LinearProgress, Button as MuiButton, Chip as MuiChip, Icon as MuiIcon, Link as MuiLink, Paper, Skeleton, ToggleButton, ToggleButtonGroup, Typography, TextField, Stepper, Step, StepButton, CircularProgress, TableContainer, Table, TableHead, TableBody, TableRow, TableCell, FormControlLabel, ListItemIcon, ListItemText } from '@mui/material';
import { useEffect, useRef, useState } from 'react';
import { Link as RouterLink, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { curatedPlans, focusTasks } from '../shared/catalog.js';
import { addDays, categories, kinds, levels, overlappingPlanTasks, planDayAccess, planModes, planProgress, planSchedule, planSchema, planTaskProblem, safeURL, summarize, validate } from '../shared/model.js';
import { api, cls, dateText, downloadJSON, readJSON, useApp, useRemote, useSubmit } from './ui.jsx';
import { planSessionFocus, routineFor, taskIdentity, durationLabel, windowEnd } from '../shared/planning.js';
import { learningTask, planDisplayTitle, planDurationNote } from '../shared/learning-flow.js';
import { InterviewSetup, learningSequence } from './interview-prep.jsx';
import { AvailabilityPanel, PlanDayEditor, PlanSession, SuggestionsPanel, dayNames } from './planning.jsx';
import './plans.css';
import { activityWeek, homeJourney } from '../shared/home.js';
import { dailyReading, readingKey } from '../shared/daily-reading.js';
import './home.css';
const dateHeading = day => new Date(day + 'T12:00:00').toLocaleDateString(undefined, {
  weekday: 'long',
  month: 'long',
  day: 'numeric'
});
const meanMinutes = plan => Math.round(plan.days.flatMap(day => day.tasks).reduce((n, task) => n + task.minutes, 0) / plan.days.length);
const planPath = (key, value, day) => '/app/plans?' + new URLSearchParams({
  [key]: value,
  ...(day == null ? {} : {
    day
  })
});
const planIcon = {
  Balanced: "target",
  Coding: "code",
  Backend: "layers",
  'System design': "layers",
  Databases: "layers",
  AI: "auto_awesome",
  Reading: "newspaper",
  'Open source': "code",
  Custom: "calendar_month"
};
const taskIcon = {
  Read: "newspaper",
  Study: "menu_book",
  Practice: "code",
  Build: "layers",
  Review: "restart_alt",
  Quiz: "target"
};
const modeLabel = {
  flexible: 'Flexible',
  drip: 'Drip'
};
const planDayIndex = (plan, index) => Math.min(Math.max(index, 0), plan.days.length - 1);
const modeDescription = {
  flexible: 'Edit today and future days to suit your goals. Complete today or catch up on earlier days.',
  drip: 'You can update today. Earlier days are read-only.'
};
function usePlanClock() {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const update = () => setNow(new Date());
    const timer = setInterval(update, 15_000);
    window.addEventListener('focus', update);
    return () => {
      clearInterval(timer);
      window.removeEventListener('focus', update);
    };
  }, []);
  return now;
}
export function Today() {
  const {
    state,
    user,
    accountName,
    simple,
    pending
  } = useApp();
  const now = usePlanClock();
  const [selection, selectDay] = useState(null);
  const summary = summarize(state, now);
  const week = activityWeek(summary);
  const {
    plans,
    entry,
    key,
    today,
    index,
    nodes,
    progress,
    tasks,
    next,
    status,
    editable,
    scheduled,
    custom,
    sessionFocus,
    upcomingPaths = []
  } = homeJourney(state, selection, now, {
    followSession: true
  });
  const checklist = state.focus[summary.day] ?? {};
  const day = entry?.plan.days[index];
  const sessionDay = entry && sessionFocus.day === index;
  const choose = index => selectDay({
    key,
    index
  });
  const taskPanel = useRef(null);
  const focus = focusTasks.filter(([id]) => id !== 'review' || summary.due > 0);
  const remaining = focus.filter(([id]) => !checklist[id]);
  const taskItems = day ? tasks.map((task, i) => {
    const checked = entry.done[index + ':' + i];
    return {
      ...learningTask(entry.plan, index, task, entry.id),
      id: i,
      label: {
        Study: 'Concept',
        Practice: 'Problem',
        Review: 'Explanation & recall'
      }[task.kind] || task.kind,
      checked,
      practice: editable && planTaskProblem(task),
      toggle: editable ? () => simple({
        type: 'plan-task',
        id: entry.id,
        day: index,
        task: i,
        taskId: taskIdentity(entry, index, i),
        completed: !checked
      }) : undefined
    };
  }) : focus.map(([id, title, label, minutes, page]) => ({
    id,
    title,
    label,
    minutes,
    page,
    checked: checklist[id],
    toggle: () => simple({
      type: 'focus',
      id,
      completed: !checklist[id]
    })
  }));
  const switcher = <Box className="home-controls">
    <ToggleButton value="toggle" type="button" selected={!entry} onClick={() => selectDay(entry ? {
      focus: true
    } : null)}>
      {entry ? 'Daily Focus' : 'Back to plan'}
    </ToggleButton>
    <TextField className="home-picker" disabled={pending} value={entry?.id ?? ''} onChange={event => {
      selectDay(null);
      simple({
        type: 'activate',
        id: event.target.value
      });
    }} slotProps={{
      htmlInput: {
        "aria-label": "Active plan"
      },
      inputLabel: { shrink: true },
      select: {
        native: true
      }
    }} label="Active plan" size="small" fullWidth={true} select={true} sx={{
      minWidth: 0
    }}>
      {!entry && <option value="" disabled>Choose a plan</option>}
      {plans.map(item => <option key={item.id} value={item.id}>{planDisplayTitle(item.plan)}</option>)}
    </TextField>
  </Box>;
  return <> <Box component="header" className="page-heading"><Box>{dateHeading(summary.day) && <Typography component="div" variant="inherit" className="eyebrow">{dateHeading(summary.day)}</Typography>}<Typography component="h1" variant="inherit">{user ? 'Good to see you, ' + accountName.split(' ')[0] : 'Your daily workspace'}</Typography></Box>{plans.length ? switcher : <MuiButton variant="outlined" component={RouterLink} to="/app/settings?tab=Preferences"><MuiIcon aria-hidden="true" sx={{
          fontSize: 18
        }}>{'settings'}</MuiIcon> Customize plan</MuiButton>}</Box>
    <InterviewSetup today={summary.day} entry={entry} sessionFocus={sessionFocus} />
    <Box className="home-grid">
      <Paper component="section" elevation={0} className="journey" sx={{
        minWidth: 0,
        border: 1,
        borderColor: "divider",
        borderRadius: 2,
        bgcolor: "background.paper",
        p: 2.5
      }}>
        <Box sx={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          flexWrap: "wrap",
          gap: 1.5,
          mb: 1.5
        }}><Typography component="h2" variant="inherit">
          {entry ? custom ? 'Project milestones' : 'Your learning path' : 'Explore plans'}
        </Typography>{entry && <Typography component="strong" variant="inherit">{progress.completedDays} of {entry.plan.days.length} done</Typography>}</Box>
        {entry ? <Stepper aria-label="Your learning path" nonLinear activeStep={nodes.findIndex(node => node.selected)} orientation="vertical" sx={{
          my: 2
        }}>{nodes.map(({
            number,
            topic,
            selected,
            complete,
            completed,
            total,
            future,
            today
          }) => <Step key={number} completed={complete}><StepButton id={'today-day-' + number} aria-controls="today-plan-tasks" aria-label={'Day ' + (number + 1) + ': ' + topic} aria-current={selected ? 'step' : undefined} onClick={() => {
              choose(number);
              taskPanel.current.focus({
                preventScroll: true
              });
              taskPanel.current.scrollIntoView({
                block: 'nearest'
              });
            }} icon={<Box sx={{
              position: 'relative',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              width: 38,
              height: 38
            }}><CircularProgress variant="determinate" value={total ? 100 * completed / total : 0} size={38} aria-label={'Day ' + (number + 1) + ' completion'} aria-valuetext={completed + ' of ' + total + ' activities'} sx={{
                position: 'absolute',
                color: complete ? 'success.main' : 'primary.main'
              }} /><MuiIcon aria-hidden="true" sx={{
                fontSize: 18
              }}>{complete ? 'check' : future ? 'lock' : 'code'}</MuiIcon></Box>}><Typography component="span" variant="body2" color="text.secondary">Day {number + 1}{today && ' · Today'}{completed > 0 && ' · ' + completed + '/' + total + ' done'}</Typography><Typography component="span" sx={{
                display: 'block',
                textAlign: 'left'
              }}>{topic}</Typography></StepButton></Step>)}</Stepper> : <>
          <Typography component="p" variant="inherit" sx={{
            color: "text.secondary"
          }}>Choose a learning path or build a plan around your own goal.</Typography>
          {curatedPlans.slice(0, 3).map(plan => <MuiLink component={RouterLink} underline="none" className="shortcut" key={plan.id} to={planPath('plan', plan.id)}>
            <MuiIcon aria-hidden="true" sx={{
              fontSize: 18
            }}>{'calendar_month'}</MuiIcon><Box component="span"><Typography component="strong" variant="inherit">{plan.title}</Typography><Typography component="small" variant="inherit">{plan.days.length} days · {plan.level}</Typography></Box><MuiIcon aria-hidden="true" sx={{
              fontSize: 16
            }}>{'chevron_right'}</MuiIcon>
          </MuiLink>)}
          <MuiButton variant="contained" component={RouterLink} to="/app/plans?tab=Discover+plans">Find a plan <MuiIcon aria-hidden="true" sx={{
              fontSize: 16
            }}>{'arrow_forward'}</MuiIcon></MuiButton>
        </>}
      </Paper>
      <Paper component="section" elevation={0} className="home-tasks" id="today-plan-tasks" role="tabpanel" aria-labelledby={'today-day-' + index} sx={{
        minWidth: 0,
        border: 1,
        borderColor: "divider",
        borderRadius: 2,
        bgcolor: "background.paper",
        p: 2.5
      }}>
        <Box className="home-line"><Typography component="strong" variant="inherit">{day ? 'Day ' + (index + 1) + ' of ' + entry.plan.days.length + (scheduled ? ' · Today' : '') : 'Today’s focus'}</Typography>
          {day ? status : remaining.reduce((sum, task) => sum + task[3], 0) + ' min left'}</Box>
        <Typography component="h2" variant="inherit" ref={taskPanel} tabIndex={-1}>{day?.topic ?? 'Daily practice'}</Typography>
        <Typography component="p" variant="inherit" sx={{
          color: "text.secondary"
        }}>{entry ? planDisplayTitle(entry.plan) : 'Read, practice and review at your own pace.'}</Typography>
        {entry && sessionFocus.catchUp && <Typography component="p" variant="inherit" className="catch-up-note"><Typography component="strong" variant="inherit">Catch-up first: Day {sessionFocus.day + 1} · {entry.plan.days[sessionFocus.day].topic}.</Typography> Your calendar is on Day {today + 1}. Sessions continue unfinished activities in order so you keep their prerequisites.</Typography>}
        {entry && <List component="ol" aria-label="Learning sequence" sx={{
          my: 2
        }}>{learningSequence(state, entry, index).map(step => <ListItem key={step.title} disableGutters alignItems="flex-start"><ListItemIcon sx={{
              minWidth: 36,
              mt: 0.5
            }}><MuiIcon aria-hidden="true" color={step.done ? 'success' : 'disabled'}>{step.done ? 'check_circle' : 'radio_button_unchecked'}</MuiIcon></ListItemIcon><ListItemText primary={step.path ? <MuiLink component={RouterLink} to={step.path}>{step.title}</MuiLink> : step.url ? <MuiLink href={step.url} target="_blank" rel="noopener noreferrer">{step.title}</MuiLink> : step.title} secondary={step.detail} />{step.done && <MuiChip label="Done" color="success" size="small" />}</ListItem>)}</List>}
        <List disablePadding className="task-list">{taskItems.map(row => {
            const {
              title,
              label,
              minutes,
              checked,
              toggle,
              page,
              path,
              url,
              practice,
              icon = 'menu_book'
            } = row;
            return <ListItem disablePadding key={row.id} className="task-row">
            {toggle ? <Checkbox checked={Boolean(checked)} disabled={pending} onChange={toggle} sx={{
                p: {
                  xs: 1,
                  sm: 0
                },
                color: 'text.secondary',
                '&.Mui-checked': {
                  color: 'var(--green)'
                }
              }} slotProps={{
                input: {
                  'aria-label': (checked ? 'Reopen ' : 'Complete ') + title
                }
              }} /> : <Box component="span" className={cls('mini-icon', checked && 'task-done')}>{checked ? <MuiIcon aria-hidden="true" sx={{
                  fontSize: 16
                }}>{'check'}</MuiIcon> : <MuiIcon aria-hidden="true" sx={{
                  fontSize: 16
                }}>{icon}</MuiIcon>}</Box>}
            <Box className="task-label"><Typography component="strong" variant="inherit">{title}</Typography>{label && <Typography component="small" variant="inherit">{label}{checked && !toggle ? ' · Completed' : ''}</Typography>}</Box>
            <Box component="span" className="task-time">{minutes} min</Box>
            <Box className="task-links" sx={{
                display: "flex",
                alignItems: "center",
                gap: 1,
                flexWrap: "wrap"
              }}>{practice && <MuiButton variant="text" component={RouterLink} to={'/app/coding?problem=' + practice}>Log practice<Box component="span" className="sr-only"> for {title}</Box></MuiButton>}
              {safeURL(url) ? <MuiButton variant="outlined" href={safeURL(url)} className="icon-link" target="_blank" rel="noopener noreferrer">Open<Box component="span" className="sr-only"> {title}</Box><MuiIcon aria-hidden="true" sx={{
                    fontSize: 13
                  }}>{'open_in_new'}</MuiIcon></MuiButton> : (path || page) && !practice ? <MuiLink component={RouterLink} underline="none" title={'Open ' + title} aria-label={'Open ' + title} className="icon-button" to={path || '/app/' + page}><MuiIcon aria-hidden="true" sx={{
                    fontSize: 17
                  }}>{'chevron_right'}</MuiIcon></MuiLink> : null}</Box>
          </ListItem>;
          })}</List>
        {entry ? <Box sx={{
          display: "grid",
          alignContent: "start",
          gap: 2,
          minWidth: 0
        }}>
          <MuiButton variant="contained" component={RouterLink} to={planPath('run', entry.id, index) + (editable && sessionDay ? '&view=Today' : '&view=Schedule')}>
            {editable && sessionDay && next >= 0 ? `Continue Day ${index + 1} session` : `View Day ${index + 1} schedule`} <MuiIcon aria-hidden="true" sx={{
              fontSize: 16
            }}>{'arrow_forward'}</MuiIcon></MuiButton>
          {index !== sessionFocus.day ? <MuiButton variant="text" type="button" onClick={() => selectDay(null)}>Back to next session</MuiButton> : index !== today && <MuiButton variant="text" type="button" onClick={() => choose(today)}>View calendar Day {today + 1}</MuiButton>}
        </Box> : remaining.length > 0 && <MuiButton variant="contained" component={RouterLink} to={'/app/' + remaining[0][4]}>{remaining[0][1]} <MuiIcon aria-hidden="true" sx={{
            fontSize: 16
          }}>{'arrow_forward'}</MuiIcon></MuiButton>}
      </Paper>
      <Paper component="section" elevation={0} sx={{
        minWidth: 0,
        border: 1,
        borderColor: "divider",
        borderRadius: 2,
        bgcolor: "background.paper",
        p: 2.5
      }}><Box className="role-preparation"><Box sx={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            flexWrap: "wrap",
            gap: 1.5,
            mb: 1.5
          }}><Typography component="h2" variant="inherit">{state.preferences.interview?.role ? `Prepare for ${(state.preferences.interview?.role).toLowerCase()} interviews` : 'Build your interview range'}</Typography></Box>
    <Typography component="p" variant="inherit" sx={{
            color: "text.secondary"
          }}>Turn your project experience into clear explanations of decisions, failures and trade-offs.</Typography>
    <Box className="interview-tracks">{rolePreparation(state.preferences.interview?.role).map(track => <MuiLink component={RouterLink} underline="none" key={track.title} className="shortcut" to={track.path}><Box component="span"><Typography component="strong" variant="inherit">{track.title}</Typography><Typography component="small" variant="inherit">{track.detail}</Typography></Box><MuiIcon aria-hidden="true" sx={{
                fontSize: 16
              }}>{'arrow_forward'}</MuiIcon></MuiLink>)}</Box>
  </Box>
        {upcomingPaths.map(path => <MuiLink component={RouterLink} underline="none" key={path.name} className="shortcut" to={planPath('run', entry.id, path.day) + '&view=Schedule'}>
          <MuiIcon aria-hidden="true" sx={{
            fontSize: 18
          }}>{'layers'}</MuiIcon><Box component="span"><Typography component="strong" variant="inherit">{path.name}</Typography><Typography component="small" variant="inherit">Starts {dateText(path.date)} · {path.topic}</Typography></Box><MuiIcon aria-hidden="true" sx={{
            fontSize: 16
          }}>{'chevron_right'}</MuiIcon></MuiLink>)}
        {plans.filter(item => item !== entry).map(item => <MuiLink component={RouterLink} underline="none" key={item.id} className="shortcut" to={planPath('run', item.id)}>
          <MuiIcon aria-hidden="true" sx={{
            fontSize: 18
          }}>{'calendar_month'}</MuiIcon><Box component="span"><Typography component="strong" variant="inherit">{planDisplayTitle(item.plan)}</Typography><Typography component="small" variant="inherit">{planProgress(item).completedDays} days complete</Typography></Box><MuiIcon aria-hidden="true" sx={{
            fontSize: 16
          }}>{'chevron_right'}</MuiIcon></MuiLink>)}
        <MuiLink component={RouterLink} underline="none" className="shortcut" to="/app/coding"><MuiIcon aria-hidden="true" sx={{
            fontSize: 18
          }}>{'code'}</MuiIcon><Box component="span"><Typography component="strong" variant="inherit">Practice a problem</Typography><Typography component="small" variant="inherit">{summary.solved} solved</Typography></Box><MuiIcon aria-hidden="true" sx={{
            fontSize: 16
          }}>{'chevron_right'}</MuiIcon></MuiLink>
        <MuiLink component={RouterLink} underline="none" className="shortcut" to="/app/feed?view=briefing">
          <MuiIcon aria-hidden="true" sx={{ fontSize: 18 }}>newspaper</MuiIcon>
          <Box component="span"><Typography component="strong" variant="inherit">Daily Tech Briefing</Typography>
          <Typography component="small" variant="inherit">Updates for your stack and plans</Typography></Box>
          <MuiIcon aria-hidden="true" sx={{ fontSize: 16 }}>chevron_right</MuiIcon></MuiLink>
        <MuiLink component={RouterLink} underline="none" className="shortcut" to="/app/feed"><MuiIcon aria-hidden="true" sx={{
            fontSize: 18
          }}>{'newspaper'}</MuiIcon><Box component="span"><Typography component="strong" variant="inherit">Tech Feed</Typography><Typography component="small" variant="inherit">{summary.articles} articles read</Typography></Box><MuiIcon aria-hidden="true" sx={{
            fontSize: 16
          }}>{'chevron_right'}</MuiIcon></MuiLink>
      </Paper>
      <Paper component="section" elevation={0} sx={{
        minWidth: 0,
        border: 1,
        borderColor: "divider",
        borderRadius: 2,
        bgcolor: "background.paper",
        p: 2.5
      }}><Box sx={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          flexWrap: "wrap",
          gap: 1.5,
          mb: 1.5
        }}><Typography component="h2" variant="inherit">This week</Typography>{<Typography component="small" variant="inherit">{week.filter(d => d.active).length} active days</Typography>}</Box>
        <Box className="home-week">{week.map(({
            day,
            active,
            today
          }, i) => <Box key={day} aria-current={today ? 'date' : undefined}>
          {'Mon Tue Wed Thu Fri Sat Sun'.split(' ')[i]}<Box component="time" dateTime={day} className={active ? 'logged' : ''}>{Number(day.slice(-2))}</Box></Box>)}</Box>
        <MuiLink component={RouterLink} underline="none" className="shortcut" to="/app/analytics"><MuiIcon aria-hidden="true" sx={{
            fontSize: 18
          }}>{'local_fire_department'}</MuiIcon>{summary.streak} day streak · {summary.minutes} min in 7 days</MuiLink>
        <MuiLink component={RouterLink} underline="none" className="shortcut" to="/app/revision"><MuiIcon aria-hidden="true" sx={{
            fontSize: 18
          }}>{'menu_book'}</MuiIcon><Box component="span">
          <Typography component="strong" variant="inherit">Daily revision · {summary.revisionDue + summary.due} due</Typography>
          <Typography component="small" variant="inherit">{state.events[readingKey(summary.day)] ? 'Daily read complete' : '2 min read · ' + dailyReading(state, summary.day).title}</Typography>
        </Box><MuiIcon aria-hidden="true" sx={{
            fontSize: 16
          }}>{'chevron_right'}</MuiIcon></MuiLink>
      </Paper>
    </Box>
  </>;
}
function UpNext({
  entry
}) {
  const {
    state
  } = useApp();
  const now = usePlanClock();
  if (!entry || entry.completedAt) return null;
  const schedule = planSchedule(entry, state.preferences.timezone, now);
  const focus = planSessionFocus(state, entry, now);
  const index = focus.day;
  const day = entry.plan.days[index];
  const remaining = day.tasks.filter((_, task) => !entry.done[index + ':' + task]);
  return <Box component="section" className="plan-up-next"><Box><Box component="span" className="up-next-label"><Box component="span" /> {focus.catchUp ? 'Catch-up in your pinned plan' : 'Up next in your pinned plan'} · {dateText(addDays(schedule.start, index))}</Box><Typography component="h2" variant="inherit">Day {index + 1}: {day.topic} <Box component="span">— {planDisplayTitle(entry.plan)}</Box></Typography><Typography component="p" variant="inherit">{remaining.length ? remaining.length + ' activities queued: ' + remaining.map(task => `${learningTask(entry.plan, index, task).title} (${task.minutes} min)`).join(', ') : 'All activities for this day are complete.'}</Typography></Box><Box sx={{
      display: "flex",
      alignItems: "center",
      gap: 1,
      flexWrap: "wrap"
    }}><MuiButton variant="text" component={RouterLink} to={planPath('run', entry.id, index) + '&view=Schedule'}>View schedule</MuiButton><MuiButton variant="contained" component={RouterLink} to={planPath('run', entry.id) + '&view=Today'}><MuiIcon aria-hidden="true" sx={{
          fontSize: 16
        }}>{'arrow_forward'}</MuiIcon> {focus.session ? 'Resume' : 'Start'} Day {index + 1} session</MuiButton></Box></Box>;
}
const blankTask = () => ({
  kind: 'Study',
  title: '',
  minutes: 15,
  url: '',
  source: '',
  page: ''
});
const blankDay = () => ({
  topic: '',
  tasks: [blankTask()]
});
const blankPlan = () => ({
  title: '',
  desc: '',
  goal: '',
  category: 'Custom',
  level: 'All levels',
  mode: 'flexible',
  icon: '',
  sources: [],
  days: [blankDay()]
});
const move = (list, from, to) => {
  if (to >= 0 && to < list.length) {
    const [item] = list.splice(from, 1);
    list.splice(to, 0, item);
  }
};
const planExport = (plan, filename = 'devorbit-plan.json') => downloadJSON(filename, {
  format: 'devgrowth-plan-v1',
  plan: {
    ...validate(planSchema, plan),
    author: plan.author || 'DevOrbit',
    ...(plan.reflection ? {
      reflection: plan.reflection
    } : {})
  }
});
const importExample = {
  ...blankPlan(),
  title: 'JavaScript practice',
  desc: 'Practice arrays and hash maps.',
  goal: 'Solve a problem using a hash map.',
  days: [{
    topic: 'Hash maps',
    tasks: [{
      kind: 'Practice',
      title: 'Solve Two Sum',
      minutes: 25,
      url: 'https://leetcode.com/problems/two-sum/',
      page: 'coding'
    }]
  }]
};
function Builder({
  source,
  draft,
  imported,
  onExit,
  onSaved,
  onStarted
}) {
  const {
    act,
    state,
    confirm
  } = useApp();
  const [plan, setPlan] = useState(() => source ? structuredClone(source) : blankPlan());
  const [dayIndex, setDayIndex] = useState(0);
  const [dirty, setDirty] = useState(false);
  const [routine, setRoutine] = useState(() => structuredClone(routineFor(state)));
  const modify = callback => {
    const next = structuredClone(plan);
    callback(next);
    setPlan(next);
    setDirty(true);
  };
  const day = plan.days[dayIndex];
  const form = useSubmit(async event => {
    const start = event?.nativeEvent?.submitter?.value === 'start';
    const result = await act({
      type: 'draft',
      id: draft?.id,
      version: draft?.version,
      plan,
      imported,
      routine
    }, {
      message: 'Plan draft saved.'
    });
    if (start) {
      const adopted = await act({
        type: 'adopt',
        id: result.id
      });
      onStarted(adopted.id);
    } else onSaved(result.id);
  });
  return <Box className="plans-redesign">
      <Box component="header" className="page-heading"><Box><Typography component="div" variant="inherit" className="eyebrow">Plans / Builder</Typography><Typography component="h1" variant="inherit">{draft ? 'Edit plan draft' : imported ? 'Review imported plan' : 'Build a learning plan'}</Typography><Typography component="p" variant="inherit">Set your goal, structure each day into bite-sized tasks, and preview your schedule live.</Typography></Box>{<MuiButton variant="outlined" type="button" onClick={async () => (!dirty || (await confirm('Leave without saving your changes?'))) && onExit()}><MuiIcon aria-hidden="true" sx={{
          fontSize: 15
        }}>{'arrow_back'}</MuiIcon> Back to plans</MuiButton>}</Box>
    <Box component="form" className="plan-builder-layout" onSubmit={form.submit}><Box className="builder-fields" sx={{
        display: "grid",
        alignContent: "start",
        gap: 2,
        minWidth: 0
      }}>
      <Paper component="section" elevation={0} className="builder-basics" sx={{
          minWidth: 0,
          border: 1,
          borderColor: "divider",
          borderRadius: 2,
          bgcolor: "background.paper",
          p: 2.5
        }}><Box sx={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            flexWrap: "wrap",
            gap: 1.5,
            mb: 1.5
          }}><Typography component="h2" variant="inherit">1. Plan basics</Typography></Box><Box sx={{
            display: "grid",
            gap: 1.75
          }}><Box sx={{
              display: "grid",
              gridTemplateColumns: {
                xs: "minmax(0,1fr)",
                sm: "repeat(2,minmax(0,1fr))"
              },
              gap: 1.5
            }}><TextField value={plan.title} onChange={e => modify(item => {
                item.title = e.target.value;
              })} required slotProps={{
                htmlInput: {
                  "maxLength": 120,
                  "aria-label": "Title"
                }
              }} label={"Title"} fullWidth size="small" sx={{
                minWidth: 0
              }} /><TextField value={plan.category} onChange={e => modify(item => {
                item.category = e.target.value;
              })} slotProps={{
                htmlInput: {
                  "aria-label": "Category"
                },
                inputLabel: { shrink: true },
                select: {
                  native: true
                }
              }} label="Category" size="small" fullWidth={true} select={true} sx={[{
                minWidth: 0
              }, {
                minWidth: 0
              }]}>{categories.map(option => <option key={option}>{option}</option>)}</TextField><TextField value={plan.level} onChange={e => modify(item => {
                item.level = e.target.value;
              })} slotProps={{
                htmlInput: {
                  "aria-label": "Level"
                },
                inputLabel: { shrink: true },
                select: {
                  native: true
                }
              }} label="Level" size="small" fullWidth={true} select={true} sx={[{
                minWidth: 0
              }, {
                minWidth: 0
              }]}>{levels.map(option => <option key={option}>{option}</option>)}</TextField><TextField value={plan.goal ?? ''} onChange={e => modify(item => {
                item.goal = e.target.value;
              })} slotProps={{
                htmlInput: {
                  "maxLength": 250,
                  "aria-label": "Learning goal"
                }
              }} label={"Learning goal"} fullWidth size="small" sx={{
                minWidth: 0
              }} /></Box><Accordion className="builder-extra"><AccordionSummary expandIcon={<MuiIcon aria-hidden="true">{'expand_more'}</MuiIcon>}>Additional plan details</AccordionSummary><AccordionDetails sx={{
                p: 0
              }}><TextField multiline value={plan.desc ?? ''} onChange={e => modify(item => {
                  item.desc = e.target.value;
                })} slotProps={{
                  htmlInput: {
                    "maxLength": 500,
                    "aria-label": "Description"
                  }
                }} label={"Description"} fullWidth size="small" sx={{
                  minWidth: 0
                }} /></AccordionDetails></Accordion></Box></Paper>
      <Paper component="section" elevation={0} sx={{
          minWidth: 0,
          border: 1,
          borderColor: "divider",
          borderRadius: 2,
          bgcolor: "background.paper",
          p: 2.5
        }}><Box sx={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            flexWrap: "wrap",
            gap: 1.5,
            mb: 1.5
          }}><Typography component="h2" variant="inherit">2. Daily schedule</Typography>{<MuiButton variant="outlined" type="button" disabled={plan.days.length >= 90} onClick={() => {
              modify(item => item.days.push(blankDay()));
              setDayIndex(plan.days.length);
            }}><MuiIcon aria-hidden="true" sx={{
                fontSize: 15
              }}>{'add'}</MuiIcon> Add day</MuiButton>}</Box>
        <Box className="day-selector">{plan.days.map((item, index) => <ToggleButton type="button" key={index} onClick={() => setDayIndex(index)} selected={index === dayIndex} value={index}>Day {index + 1} · {item.tasks.reduce((sum, task) => sum + task.minutes, 0)} min</ToggleButton>)}</Box>
        <Box sx={{
            display: "grid",
            gap: 1.75
          }}><Box sx={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              gap: 1,
              flexWrap: "wrap"
            }}><Typography component="h3" variant="inherit">Day {dayIndex + 1} · {day.tasks.reduce((sum, task) => sum + task.minutes, 0)} min</Typography>
          <Box sx={{
                display: "flex",
                alignItems: "center",
                gap: 1,
                flexWrap: "wrap"
              }}><MuiButton variant="outlined" type="button" title="Move day earlier" aria-label="Move day earlier" disabled={dayIndex === 0} onClick={() => {
                  modify(item => move(item.days, dayIndex, dayIndex - 1));
                  setDayIndex(dayIndex - 1);
                }}><MuiIcon aria-hidden="true" sx={{
                    fontSize: 16
                  }}>{'arrow_upward'}</MuiIcon></MuiButton><MuiButton variant="outlined" type="button" title="Move day later" aria-label="Move day later" disabled={dayIndex === plan.days.length - 1} onClick={() => {
                  modify(item => move(item.days, dayIndex, dayIndex + 1));
                  setDayIndex(dayIndex + 1);
                }}><MuiIcon aria-hidden="true" sx={{
                    fontSize: 16
                  }}>{'arrow_downward'}</MuiIcon></MuiButton>
            <MuiButton variant="outlined" type="button" disabled={plan.days.length >= 90} onClick={() => {
                  modify(item => item.days.splice(dayIndex + 1, 0, day));
                  setDayIndex(dayIndex + 1);
                }}><MuiIcon aria-hidden="true" sx={{
                    fontSize: 15
                  }}>{'content_copy'}</MuiIcon> Duplicate</MuiButton><MuiButton variant="outlined" type="button" disabled={plan.days.length === 1} onClick={async () => {
                  if (await confirm('Remove this day and its tasks?')) {
                    modify(item => item.days.splice(dayIndex, 1));
                    setDayIndex(Math.max(0, dayIndex - 1));
                  }
                }}><MuiIcon aria-hidden="true" sx={{
                    fontSize: 15
                  }}>{'delete_outline'}</MuiIcon> Remove day</MuiButton></Box></Box>
          {day.tasks.reduce((sum, task) => sum + task.minutes, 0) > state.preferences.dailyMinutes && <Box className="notice">This day exceeds your {state.preferences.dailyMinutes}-minute budget.</Box>}
          <TextField value={day.topic} onChange={e => modify(item => {
              item.days[dayIndex].topic = e.target.value;
            })} required slotProps={{
              htmlInput: {
                "maxLength": 120,
                "aria-label": "Day topic"
              }
            }} label={"Day topic"} fullWidth size="small" sx={{
              minWidth: 0
            }} />
          {day.tasks.map((task, index) => {
              const update = (key, value) => modify(item => {
                item.days[dayIndex].tasks[index][key] = value;
              });
              return <Box className="editor-task" key={index} sx={{
                display: "grid",
                gap: 1.75
              }}><Box sx={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: 1,
                  flexWrap: "wrap"
                }}><Typography component="strong" variant="inherit">Task {index + 1}</Typography><Box className="task-quick-fields" sx={{
                    display: "flex",
                    alignItems: "center",
                    gap: 1,
                    flexWrap: "wrap"
                  }}><TextField value={task.kind} onChange={e => update('kind', e.target.value)} slotProps={{
                      htmlInput: {
                        "aria-label": "Type"
                      },
                      inputLabel: { shrink: true },
                      select: {
                        native: true
                      }
                    }} label="Type" size="small" fullWidth={true} select={true} sx={{
                      minWidth: 0
                    }}>{kinds.map(option => <option key={option}>{option}</option>)}</TextField><TextField type="number" value={task.minutes} onChange={e => update('minutes', Number(e.target.value))} required slotProps={{
                      htmlInput: {
                        "aria-label": "Minutes",
                        "min": 1,
                        "max": 240
                      }
                    }} label="Minutes" size="small" fullWidth={true} sx={{
                      minWidth: 0
                    }} /></Box></Box>
              <Box className="task-input-grid"><TextField placeholder="Task title" value={task.title} onChange={e => update('title', e.target.value)} required slotProps={{
                    htmlInput: {
                      "maxLength": 240,
                      "aria-label": "Task title"
                    }
                  }} label={"Task title"} fullWidth size="small" sx={{
                    minWidth: 0
                  }} /><TextField placeholder="Resource URL (optional)" type="url" value={task.url || ''} onChange={e => update('url', e.target.value)} label={"Resource URL"} fullWidth size="small" slotProps={{
                    htmlInput: {
                      "aria-label": "Resource URL"
                    }
                  }} sx={{
                    minWidth: 0
                  }} /></Box>
              <Accordion className="builder-extra task-extra"><AccordionSummary expandIcon={<MuiIcon aria-hidden="true">{'expand_more'}</MuiIcon>}>Task options</AccordionSummary><AccordionDetails sx={{
                    p: 0
                  }}><Box sx={{
                      display: "flex",
                      alignItems: "center",
                      gap: 1,
                      flexWrap: "wrap"
                    }}><MuiButton variant="outlined" type="button" aria-label="Move task earlier" disabled={index === 0} onClick={() => modify(item => move(item.days[dayIndex].tasks, index, index - 1))}><MuiIcon aria-hidden="true" sx={{
                          fontSize: 15
                        }}>{'arrow_upward'}</MuiIcon></MuiButton><MuiButton variant="outlined" type="button" aria-label="Move task later" disabled={index === day.tasks.length - 1} onClick={() => modify(item => move(item.days[dayIndex].tasks, index, index + 1))}><MuiIcon aria-hidden="true" sx={{
                          fontSize: 15
                        }}>{'arrow_downward'}</MuiIcon></MuiButton><MuiButton variant="outlined" type="button" aria-label="Remove task" disabled={day.tasks.length === 1} onClick={async () => (await confirm('Remove this task?')) && modify(item => item.days[dayIndex].tasks.splice(index, 1))}><MuiIcon aria-hidden="true" sx={{
                          fontSize: 15
                        }}>{'delete_outline'}</MuiIcon></MuiButton></Box><TextField value={task.source || ''} onChange={e => update('source', e.target.value)} slotProps={{
                      htmlInput: {
                        "maxLength": 120,
                        "aria-label": "Source"
                      }
                    }} label={"Source"} fullWidth size="small" sx={{
                      minWidth: 0
                    }} /></AccordionDetails></Accordion>
            </Box>;
            })}
          <MuiButton variant="outlined" type="button" disabled={day.tasks.length >= 12} onClick={() => modify(item => item.days[dayIndex].tasks.push(blankTask()))}><MuiIcon aria-hidden="true" sx={{
                fontSize: 16
              }}>{'add'}</MuiIcon> Add task</MuiButton>
        </Box>
      </Paper>
      <Paper component="section" elevation={0} className="builder-resources" sx={{
          minWidth: 0,
          border: 1,
          borderColor: "divider",
          borderRadius: 2,
          bgcolor: "background.paper",
          p: 2.5
        }}><Box sx={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            flexWrap: "wrap",
            gap: 1.5,
            mb: 1.5
          }}><Typography component="h2" variant="inherit">Learning resources</Typography>{<MuiButton variant="outlined" type="button" disabled={(plan.sources?.length ?? 0) >= 30} onClick={() => modify(item => {
              (item.sources ??= []).push({
                name: '',
                url: ''
              });
            })}><MuiIcon aria-hidden="true" sx={{
                fontSize: 16
              }}>{'add'}</MuiIcon> Add source</MuiButton>}</Box>
        <Box sx={{
            display: "grid",
            alignContent: "start",
            gap: 2,
            minWidth: 0
          }}>{(plan.sources ?? []).map((source, index) => <Box className="source-edit" key={index}><TextField value={source.name} required onChange={e => modify(item => {
                item.sources[index].name = e.target.value;
              })} label={"Title"} fullWidth size="small" slotProps={{
                htmlInput: {
                  "aria-label": "Title"
                }
              }} sx={{
                minWidth: 0
              }} /><TextField type="url" value={source.url} required onChange={e => modify(item => {
                item.sources[index].url = e.target.value;
              })} label={"URL"} fullWidth size="small" slotProps={{
                htmlInput: {
                  "aria-label": "URL"
                }
              }} sx={{
                minWidth: 0
              }} /><MuiButton variant="outlined" type="button" aria-label="Remove source" onClick={() => modify(item => item.sources.splice(index, 1))}><MuiIcon aria-hidden="true" sx={{
                  fontSize: 15
                }}>{'delete_outline'}</MuiIcon></MuiButton></Box>)}</Box>
      </Paper>
      <Paper component="section" elevation={0} className="builder-pace" sx={{
          minWidth: 0,
          border: 1,
          borderColor: "divider",
          borderRadius: 2,
          bgcolor: "background.paper",
          p: 2.5
        }}><Box sx={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            flexWrap: "wrap",
            gap: 1.5,
            mb: 1.5
          }}><Typography component="h2" variant="inherit">3. Pace & reminders</Typography></Box><TextField value={plan.mode ?? 'flexible'} onChange={e => modify(item => {
            item.mode = e.target.value;
          })} slotProps={{
            htmlInput: {
              "aria-label": "Plan type"
            },
            inputLabel: { shrink: true },
            select: {
              native: true
            }
          }} label="Plan type" size="small" fullWidth={true} select={true} sx={[{
            minWidth: 0
          }, {
            minWidth: 0
          }]}>{planModes.map(mode => <option key={mode} value={mode}>{modeLabel[mode]}</option>)}</TextField><Box className="routine-fields" sx={{
            display: "grid",
            alignContent: "start",
            gap: 2,
            minWidth: 0
          }}>
    <Typography component="p" variant="inherit" sx={{
              color: "text.secondary"
            }}>Shared across your plans. Your pinned plan uses the next window. Existing goals and progress stay in their plans.</Typography>
    {routine.windows.map((window, index) => <FormControl component="fieldset" className="routine-window" key={window.id}>
      <FormLabel component="legend">Learning window {index + 1}</FormLabel>
      <Box sx={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                gap: 1,
                flexWrap: "wrap"
              }}><Box className="routine-days" aria-label={'Days for window ' + (index + 1)} sx={{
                  display: "flex",
                  alignItems: "center",
                  gap: 1,
                  flexWrap: "wrap"
                }}>{[1, 2, 3, 4, 5, 6, 0].map(day => <ToggleButton value="toggle" className={" " + (window.days.includes(day) ? 'selected' : '')} type="button" key={day} selected={window.days.includes(day)} onClick={() => ((index, values) => (value => {
                    setRoutine(value);
                    setDirty(true);
                  })({
                    ...routine,
                    windows: routine.windows.map((window, i) => i === index ? {
                      ...window,
                      ...values
                    } : window)
                  }))(index, {
                    days: window.days.includes(day) ? window.days.filter(item => item !== day) : [...window.days, day]
                  })}>{['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'][day]}</ToggleButton>)}</Box>
        <MuiButton variant="outlined" type="button" aria-label={'Remove window ' + (index + 1)} onClick={() => (value => {
                  setRoutine(value);
                  setDirty(true);
                })({
                  ...routine,
                  windows: routine.windows.filter((_, i) => i !== index)
                })}><MuiIcon aria-hidden="true" sx={{
                    fontSize: 15
                  }}>{'delete_outline'}</MuiIcon></MuiButton></Box>
      <Box className="routine-time-fields">
        <TextField type="time" value={window.start} required onChange={event => ((index, values) => (value => {
                  setRoutine(value);
                  setDirty(true);
                })({
                  ...routine,
                  windows: routine.windows.map((window, i) => i === index ? {
                    ...window,
                    ...values
                  } : window)
                }))(index, {
                  start: event.target.value
                })} slotProps={{
                  inputLabel: {
                    shrink: true
                  },
                  htmlInput: {
                    "aria-label": "Start time"
                  }
                }} label={"Start time"} fullWidth size="small" sx={{
                  minWidth: 0
                }} />
        <TextField type="number" value={Math.floor(window.minutes / 60)} onChange={event => ((index, values) => (value => {
                  setRoutine(value);
                  setDirty(true);
                })({
                  ...routine,
                  windows: routine.windows.map((window, i) => i === index ? {
                    ...window,
                    ...values
                  } : window)
                }))(index, {
                  minutes: Number(event.target.value) * 60 + window.minutes % 60
                })} required slotProps={{
                  htmlInput: {
                    "min": "0",
                    "max": "24",
                    "aria-label": "Hours"
                  }
                }} label={"Hours"} fullWidth size="small" sx={{
                  minWidth: 0
                }} />
        <TextField type="number" value={window.minutes % 60} onChange={event => ((index, values) => (value => {
                  setRoutine(value);
                  setDirty(true);
                })({
                  ...routine,
                  windows: routine.windows.map((window, i) => i === index ? {
                    ...window,
                    ...values
                  } : window)
                }))(index, {
                  minutes: Math.floor(window.minutes / 60) * 60 + Number(event.target.value)
                })} required slotProps={{
                  htmlInput: {
                    "min": "0",
                    "max": "59",
                    "aria-label": "Minutes"
                  }
                }} label={"Minutes"} fullWidth size="small" sx={{
                  minWidth: 0
                }} />
      </Box>
      <Box sx={{
                display: "flex",
                alignItems: "center",
                gap: 1,
                flexWrap: "wrap"
              }}>{[30, 60, 120, 180, 300].map(minutes => <ToggleButton value="toggle" className={" " + (minutes === window.minutes ? 'selected' : '')} type="button" key={minutes} selected={minutes === window.minutes} onClick={() => ((index, values) => (value => {
                  setRoutine(value);
                  setDirty(true);
                })({
                  ...routine,
                  windows: routine.windows.map((window, i) => i === index ? {
                    ...window,
                    ...values
                  } : window)
                }))(index, {
                  minutes
                })}>{durationLabel(minutes)}</ToggleButton>)}<Typography component="small" variant="inherit" sx={{
                  color: "text.secondary"
                }}>Custom: edit hours and minutes above.</Typography></Box>
      <Typography component="p" variant="inherit" className="routine-end"><MuiIcon aria-hidden="true" sx={{
                  fontSize: 16
                }}>{'schedule'}</MuiIcon> Ends at {windowEnd(window)} · {durationLabel(window.minutes)}</Typography>
      <FormControlLabel control={<Checkbox size="small" checked={window.remind} onChange={event => ((index, values) => (value => {
                setRoutine(value);
                setDirty(true);
              })({
                ...routine,
                windows: routine.windows.map((window, i) => i === index ? {
                  ...window,
                  ...values
                } : window)
              }))(index, {
                remind: event.target.checked
              })} />} label={<><Box component="span"><MuiIcon aria-hidden="true" sx={{
                    fontSize: 16
                  }}>{'notifications'}</MuiIcon> Remind me at window start<Typography component="small" variant="inherit">One reminder per enabled window.</Typography></Box></>} sx={{
                m: 0,
                alignItems: "center",
                gap: 1,
                "& .MuiFormControlLabel-label": {
                  minWidth: 0
                }
              }} />
    </FormControl>)}
    {!routine.windows.length && <Typography component="p" variant="inherit">Choose your own start time and duration. You can also start a plan session whenever you have time.</Typography>}
    <MuiButton variant="outlined" type="button" disabled={routine.windows.length >= 14} onClick={() => (value => {
              setRoutine(value);
              setDirty(true);
            })({
              ...routine,
              windows: [...routine.windows, (() => ({
                id: crypto.randomUUID(),
                days: [1, 2, 3, 4, 5],
                start: '19:00',
                minutes: 120,
                remind: false
              }))()]
            })}><MuiIcon aria-hidden="true" sx={{
                fontSize: 16
              }}>{'add'}</MuiIcon> Add learning window</MuiButton>
    <FormControlLabel control={<Checkbox size="small" checked={routine.review} onChange={event => (value => {
              setRoutine(value);
              setDirty(true);
            })({
              ...routine,
              review: event.target.checked
            })} />} label={<><Box component="span">Include relevant revision suggestions<Typography component="small" variant="inherit">Optional reviews within your available time.</Typography></Box></>} sx={{
              m: 0,
              alignItems: "center",
              gap: 1,
              "& .MuiFormControlLabel-label": {
                minWidth: 0
              }
            }} />
    <FormControlLabel control={<Checkbox size="small" checked={routine.quiet.enabled} onChange={event => (value => {
              setRoutine(value);
              setDirty(true);
            })({
              ...routine,
              quiet: {
                ...routine.quiet,
                enabled: event.target.checked
              }
            })} />} label={<><Box component="span">Respect quiet hours</Box></>} sx={{
              m: 0,
              alignItems: "center",
              gap: 1,
              "& .MuiFormControlLabel-label": {
                minWidth: 0
              }
            }} />
    {routine.quiet.enabled && <Box sx={{
              display: "grid",
              gridTemplateColumns: {
                xs: "minmax(0,1fr)",
                sm: "repeat(2,minmax(0,1fr))"
              },
              gap: 1.5
            }}><TextField type="time" required value={routine.quiet.start} onChange={event => (value => {
                setRoutine(value);
                setDirty(true);
              })({
                ...routine,
                quiet: {
                  ...routine.quiet,
                  start: event.target.value
                }
              })} slotProps={{
                inputLabel: {
                  shrink: true
                },
                htmlInput: {
                  "aria-label": "Quiet hours start"
                }
              }} label={"Quiet hours start"} fullWidth size="small" sx={{
                minWidth: 0
              }} /><TextField type="time" required value={routine.quiet.end} onChange={event => (value => {
                setRoutine(value);
                setDirty(true);
              })({
                ...routine,
                quiet: {
                  ...routine.quiet,
                  end: event.target.value
                }
              })} slotProps={{
                inputLabel: {
                  shrink: true
                },
                htmlInput: {
                  "aria-label": "Quiet hours end"
                }
              }} label={"Quiet hours end"} fullWidth size="small" sx={{
                minWidth: 0
              }} /></Box>}
  </Box><Typography component="small" variant="inherit" sx={{
            color: "text.secondary"
          }}>Times use {state.preferences.timezone}. Availability is shared across your enrolled plans.</Typography></Paper>
      {form.error ? <Alert severity="error" className="error">{form.error}</Alert> : null}<Box className="builder-submit" sx={{
          display: "flex",
          alignItems: "center",
          gap: 1,
          flexWrap: "wrap"
        }}><MuiButton variant="outlined" type="submit" disabled={form.pending}>Save draft</MuiButton><MuiButton variant="contained" type="submit" value="start" disabled={form.pending}>Save & start plan</MuiButton></Box></Box>
      <Box component="aside" className="builder-preview"><Paper component="section" elevation={0} sx={{
          minWidth: 0,
          border: 1,
          borderColor: "divider",
          borderRadius: 2,
          bgcolor: "background.paper",
          p: 2.5
        }}><Box sx={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            flexWrap: "wrap",
            gap: 1.5,
            mb: 1.5
          }}><Typography component="h2" variant="inherit">Live card preview</Typography></Box><Box component="span" className="feature-icon"><MuiIcon aria-hidden="true" sx={{
              fontSize: 24
            }}>{'calendar_month'}</MuiIcon></Box><Typography component="small" variant="inherit" sx={{
            color: "text.secondary"
          }}>{plan.days.length} days · {meanMinutes(plan)} min avg</Typography><Typography component="h2" variant="inherit">{plan.title || 'Your learning plan'}</Typography><Box className="track-subtitle">{plan.category} · {plan.level} · {modeLabel[plan.mode ?? 'flexible']}</Box><Typography component="p" variant="inherit">{plan.goal || plan.desc || 'Set a goal and build a daily practice that fits your schedule.'}</Typography><Box sx={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 1,
            flexWrap: "wrap"
          }}><Typography component="small" variant="inherit">{plan.days.flatMap(day => day.tasks).length} tasks total</Typography><MuiChip size="small" label={<> Private draft</>} color="primary" /></Box></Paper><Paper component="section" elevation={0} sx={{
          minWidth: 0,
          border: 1,
          borderColor: "divider",
          borderRadius: 2,
          bgcolor: "background.paper",
          p: 2.5
        }}><MuiIcon aria-hidden="true" sx={{
            fontSize: 22
          }}>{'auto_awesome'}</MuiIcon><Typography component="h3" variant="inherit">Need a faster start?</Typography><Typography component="p" variant="inherit">Clone an existing DevOrbit track and customize the days and tasks to fit your goal.</Typography><MuiButton variant="outlined" component={RouterLink} to="/app/plans?tab=Discover+plans" type="button">Browse tracks <MuiIcon aria-hidden="true" sx={{
              fontSize: 15
            }}>{'arrow_forward'}</MuiIcon></MuiButton></Paper></Box>
    </Box>
  </Box>;
}
function PlanSchedule({
  plan,
  entry,
  progress,
  initialDay,
  navigateDay,
  compact = false
}) {
  const {
    state,
    simple,
    pending
  } = useApp();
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
    date: schedule ? addDays(schedule.start, index) : ''
  }));
  const selectedStats = stats[dayIndex];
  const overviewIndex = inspected ?? dayIndex;
  const overview = stats[overviewIndex];
  const choose = index => {
    setEditing(false);
    setInspected(null);
    if (navigateDay) navigateDay(index);else setSelected(index);
  };
  const openDay = index => {
    choose(index);
    if (details.current.getBoundingClientRect().top > window.innerHeight - 100) details.current.scrollIntoView({
      block: 'start'
    });
  };
  return <Paper component="section" elevation={0} className={cls("", 'plan-schedule', compact && 'compact-schedule')}>
    <Box sx={{
      display: "flex",
      justifyContent: "space-between",
      alignItems: "center",
      flexWrap: "wrap",
      gap: 1.5,
      mb: 1.5
    }}><Typography component="h2" variant="inherit">{entry ? 'Plan workspace' : 'Preview schedule'}</Typography>{<Box sx={{
        display: "flex",
        alignItems: "center",
        gap: 1,
        flexWrap: "wrap"
      }}><MuiChip size="small" label={<> Day {dayIndex + 1} of {plan.days.length}</>} color="primary" />{entry?.plan.mode === 'flexible' && <MuiButton variant="outlined" type="button" disabled={plan.days.length >= 90} onClick={() => setAdding(value => !value)}><MuiIcon aria-hidden="true" sx={{
            fontSize: 15
          }}>{'add'}</MuiIcon> Add plan day</MuiButton>}</Box>}</Box>
    {adding && <PlanDayEditor entry={entry} day={plan.days.length} onClose={() => setAdding(false)} />}
    {entry && <Box className="schedule-progress"><LinearProgress variant="determinate" aria-label="Completion" value={progress.percent} /><Typography component="small" variant="inherit" sx={{
        color: "text.secondary"
      }}>{progress.completedDays} of {plan.days.length} days complete · {progress.completed} of {progress.total} tasks · {progress.percent}%</Typography></Box>}
    <Accordion className="schedule-calendar" defaultExpanded={compact || showCalendar}><AccordionSummary><MuiIcon aria-hidden="true" sx={{
          fontSize: 17
        }}>{'calendar_month'}</MuiIcon> Browse schedule <MuiIcon aria-hidden="true" sx={{
          fontSize: 16
        }}>{'expand_more'}</MuiIcon></AccordionSummary><AccordionDetails sx={{
        p: 0
      }}>
      <Box className="schedule-grid" role="group" aria-label="Schedule days" onPointerLeave={() => setInspected(null)}>
      {stats.map((item, index) => {
            const complete = entry && item.completed === item.total;
            const status = item.today ? 'Today' : item.access === 'future' ? 'Upcoming' : item.access === 'past' ? 'Read-only' : '';
            return <ToggleButton value="toggle" className={" " + cls('schedule-day', complete && 'day-complete', item.today && 'day-current', item.access === 'future' && 'day-future')} type="button" key={index} aria-label={['Day ' + (index + 1), plan.days[index].topic, status, complete && 'completed'].filter(Boolean).join(', ')} selected={index === dayIndex} aria-current={item.today ? 'date' : undefined} onPointerEnter={() => setInspected(index)} onFocus={() => setInspected(index)} onBlur={() => setInspected(null)} onClick={() => openDay(index)}>
          <Box component="span">{compact ? 'D' : 'Day '}{index + 1}</Box>{entry && <Box component="span" className="day-tile-status" aria-hidden="true">{complete ? <MuiIcon aria-hidden="true" sx={{
                  fontSize: 13
                }}>{'check'}</MuiIcon> : item.today ? 'Now' : item.access === 'future' ? compact ? index === schedule.currentDay + 1 ? 'Next' : '' : <MuiIcon aria-hidden="true" sx={{
                  fontSize: 12
                }}>{'lock'}</MuiIcon> : item.completed + '/' + item.total}</Box>}
        </ToggleButton>;
          })}
      </Box>
      <Box className="schedule-overview" role="status" aria-label="Day overview">
        <Box><Typography component="small" variant="inherit" sx={{
              color: "text.secondary"
            }}>Day {overviewIndex + 1}{overview.date ? ' · ' + dateText(overview.date) : ''}</Typography><Typography component="strong" variant="inherit">{plan.days[overviewIndex].topic}</Typography></Box>
        <Box sx={{
            display: "flex",
            alignItems: "center",
            gap: 1,
            flexWrap: "wrap"
          }}><MuiChip size="small" label={<> {entry ? overview.completed + ' of ' + overview.total + ' tasks complete' : overview.total + (overview.total === 1 ? ' task' : ' tasks')}</>} color={{
              green: "success",
              blue: "info",
              amber: "warning",
              red: "error",
              violet: "primary"
            }[(" " + (entry && overview.completed === overview.total ? 'green' : '')).trim()] ?? "default"} /><MuiChip size="small" label={<> <MuiIcon aria-hidden="true" sx={{
                fontSize: 13
              }}>{'schedule'}</MuiIcon> {overview.minutes} min planned</>} /></Box>
      </Box>
    </AccordionDetails></Accordion>
    <Box className="plan-day-details" ref={details} hidden={compact}>
      <Box sx={{
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        gap: 1,
        flexWrap: "wrap"
      }}><Typography component="h3" variant="inherit">{day.topic}</Typography><Box sx={{
          display: "flex",
          alignItems: "center",
          gap: 1,
          flexWrap: "wrap"
        }}>{selectedStats.today && <MuiChip size="small" label={<> Today</>} color="primary" />}{entry && selectedStats.completed === selectedStats.total && <MuiChip size="small" icon={<MuiIcon aria-hidden="true" sx={{
            fontSize: 13
          }}>{'check'}</MuiIcon>} label="Day complete" color="success" />}{entry?.plan.mode === 'flexible' && <MuiButton variant="outlined" type="button" onClick={() => setEditing(value => !value)}>{editing ? 'Close editor' : 'Edit this day'}</MuiButton>}</Box></Box>
      <Typography component="small" variant="inherit" className="plan-day-meta" sx={{
        color: "text.secondary"
      }}>{selectedStats.date && dateText(selectedStats.date) + ' · '}{selectedStats.minutes} min planned</Typography>
      {selectedStats.access === 'future' && <Typography component="p" variant="inherit" className="plan-access" sx={{
        color: "text.secondary"
      }}><MuiIcon aria-hidden="true" sx={{
          fontSize: 14
        }}>{'lock'}</MuiIcon> Progress opens on {dateText(selectedStats.date)}.{entry?.plan.mode === 'flexible' && ' You can edit these activities now.'}</Typography>}
      {selectedStats.access === 'past' && <Typography component="p" variant="inherit" className="plan-access" sx={{
        color: "text.secondary"
      }}><MuiIcon aria-hidden="true" sx={{
          fontSize: 14
        }}>{'lock'}</MuiIcon> Earlier days in Drip plans are read-only.</Typography>}
      <List disablePadding className="task-list">{day.tasks.map((task, index) => {
          const checked = entry?.done[dayIndex + ':' + index];
          const editable = selectedStats.access === 'editable';
          const {
            title,
            source,
            minutes,
            page,
            path,
            url
          } = learningTask(plan, dayIndex, task, entry?.id);
          const label = task.kind + (source ? ' · ' + source : '');
          const practice = editable && planTaskProblem(task);
          const icon = taskIcon[task.kind] || 'menu_book';
          const toggle = editable ? () => simple({
            type: 'plan-task',
            id: entry.id,
            day: dayIndex,
            task: index,
            taskId: taskIdentity(entry, dayIndex, index),
            completed: !checked
          }) : undefined;
          return <ListItem disablePadding key={index} className="task-row">
          {toggle ? <Checkbox checked={Boolean(checked)} disabled={pending} onChange={toggle} sx={{
              p: {
                xs: 1,
                sm: 0
              },
              color: 'text.secondary',
              '&.Mui-checked': {
                color: 'var(--green)'
              }
            }} slotProps={{
              input: {
                'aria-label': (checked ? 'Reopen ' : 'Complete ') + title
              }
            }} /> : <Box component="span" className={cls('mini-icon', checked && 'task-done')}>{checked ? <MuiIcon aria-hidden="true" sx={{
                fontSize: 16
              }}>{'check'}</MuiIcon> : <MuiIcon aria-hidden="true" sx={{
                fontSize: 16
              }}>{icon}</MuiIcon>}</Box>}
          <Box className="task-label"><Typography component="strong" variant="inherit">{title}</Typography>{label && <Typography component="small" variant="inherit">{label}{checked && !toggle ? ' · Completed' : ''}</Typography>}</Box>
          <Box component="span" className="task-time">{minutes} min</Box>
          <Box className="task-links" sx={{
              display: "flex",
              alignItems: "center",
              gap: 1,
              flexWrap: "wrap"
            }}>{practice && <MuiButton variant="text" component={RouterLink} to={'/app/coding?problem=' + practice}>Log practice<Box component="span" className="sr-only"> for {title}</Box></MuiButton>}
            {safeURL(url) ? <MuiButton variant="outlined" href={safeURL(url)} className="icon-link" target="_blank" rel="noopener noreferrer">Open<Box component="span" className="sr-only"> {title}</Box><MuiIcon aria-hidden="true" sx={{
                  fontSize: 13
                }}>{'open_in_new'}</MuiIcon></MuiButton> : (path || page) && !practice ? <MuiLink component={RouterLink} underline="none" title={'Open ' + title} aria-label={'Open ' + title} className="icon-button" to={path || '/app/' + page}><MuiIcon aria-hidden="true" sx={{
                  fontSize: 17
                }}>{'chevron_right'}</MuiIcon></MuiLink> : null}</Box>
        </ListItem>;
        })}</List>
      {editing && <PlanDayEditor key={dayIndex} entry={entry} day={dayIndex} onClose={() => setEditing(false)} />}
    </Box>
    {!compact && <Box className="plan-pagination" sx={{
      display: "flex",
      alignItems: "center",
      justifyContent: "space-between",
      gap: 1,
      flexWrap: "wrap"
    }}><MuiButton variant="outlined" type="button" disabled={dayIndex === 0} onClick={() => choose(dayIndex - 1)}><MuiIcon aria-hidden="true" sx={{
          fontSize: 15
        }}>{'arrow_back'}</MuiIcon> Previous day</MuiButton><MuiButton variant="outlined" type="button" disabled={dayIndex === plan.days.length - 1} onClick={() => choose(dayIndex + 1)}>Next day <MuiIcon aria-hidden="true" sx={{
          fontSize: 15
        }}>{'arrow_forward'}</MuiIcon></MuiButton></Box>}
  </Paper>;
}
function PlanDetail({
  plan,
  entry,
  initialDay,
  navigateDay,
  initialView,
  navigateView,
  isPublic
}) {
  const {
    state,
    user,
    act,
    simple,
    pending,
    notify,
    confirm
  } = useApp();
  const navigate = useNavigate();
  const progress = entry ? planProgress(entry) : null;
  const [showPublish, setShowPublish] = useState(false);
  const [optionsAnchor, setOptionsAnchor] = useState(null);
  const [published, setPublished] = useState('');
  const [view, changeView] = useState(initialView ?? (initialDay != null ? 'Schedule' : 'Today'));
  const setView = next => {
    changeView(next);
    navigateView?.(next);
  };
  useEffect(() => {
    if (initialView) changeView(initialView);
  }, [initialView]);
  const [review, setReview] = useState(null);
  const isPinned = entry && state.activePlan === entry.id;
  const overlaps = entry ? [] : overlappingPlanTasks(plan, state.enrollments);
  const adopt = useSubmit(async () => {
    const result = await act({
      type: 'adopt',
      id: plan.id
    }, {
      publication: isPublic ? plan : undefined,
      message: 'Plan added to your workspace.'
    });
    navigate(planPath('run', result.id), {
      replace: true
    });
  });
  const share = useSubmit(async event => {
    const reflection = String(new FormData(event.currentTarget).get('reflection'));
    const result = await api('/publications', {
      method: 'POST',
      data: {
        id: entry.id,
        reflection
      }
    });
    setPublished(result.id);
    setShowPublish(false);
    notify('Plan published.');
  });
  const manage = useSubmit(async () => {
    if (!(await confirm('Unpublish this plan? Existing learners will keep their copies.'))) return;
    await api('/publications/' + published, {
      method: 'DELETE'
    });
    notify('Plan unpublished.');
    setPublished('');
  });
  return <Box className="plans-redesign">
      <Box component="header" className="page-heading" sx={{
      flexWrap: "wrap",
      "& > :first-child": {
        flex: "1 1 240px",
        minWidth: 0
      }
    }}><Box>{(isPublic ? 'Community plan' : entry ? 'Plans / My plans' : 'Plans / Preview') && <Typography component="div" variant="inherit" className="eyebrow">{isPublic ? 'Community plan' : entry ? 'Plans / My plans' : 'Plans / Preview'}</Typography>}<Typography component="h1" variant="inherit">{planDisplayTitle(plan)}</Typography><Box className="plan-tags" sx={{
          display: "flex",
          alignItems: "center",
          gap: 1,
          flexWrap: "wrap"
        }}><MuiChip size="small" label={<> {plan.category}</>} /><MuiChip size="small" label={<> {plan.level}</>} /><MuiChip size="small" label={<> {modeLabel[plan.mode ?? 'flexible']}</>} color="primary" /><MuiChip size="small" label={<> {meanMinutes(plan)} min/day</>} /></Box>{(plan.desc || plan.goal) && <Typography component="p" variant="inherit">{plan.desc || plan.goal}</Typography>}</Box>{<Box className="plan-actions" sx={{
        display: "flex",
        alignItems: "center",
        gap: 1,
        flexWrap: "wrap"
      }}><MuiButton variant="outlined" component={RouterLink} to="/app/plans"><MuiIcon aria-hidden="true" sx={{
            fontSize: 15
          }}>{'arrow_back'}</MuiIcon> All plans</MuiButton>
      {!entry && <MuiButton variant="contained" type="button" disabled={adopt.pending} onClick={adopt.submit}>Start this plan <MuiIcon aria-hidden="true" sx={{
            fontSize: 15
          }}>{'arrow_forward'}</MuiIcon></MuiButton>}
      <MuiButton type="button" variant="outlined" aria-label="Plan options" aria-haspopup="dialog" aria-expanded={Boolean(optionsAnchor)} onClick={event => setOptionsAnchor(event.currentTarget)}>
        <MuiIcon aria-hidden="true" sx={{
            fontSize: 18
          }}>{'more_horiz'}</MuiIcon>
      </MuiButton>
      <Popover open={Boolean(optionsAnchor)} anchorEl={optionsAnchor} onClose={() => setOptionsAnchor(null)} anchorOrigin={{
          vertical: 'bottom',
          horizontal: 'right'
        }} transformOrigin={{
          vertical: 'top',
          horizontal: 'right'
        }} slotProps={{
          paper: {
            className: 'popover plan-menu',
            role: 'dialog',
            'aria-label': 'Plan details'
          }
        }}>
        <Box className="popover-title">Plan details</Box>
          {plan.goal && <Typography component="p" variant="inherit">{plan.goal}</Typography>}
          <Typography component="p" variant="inherit">{modeDescription[plan.mode ?? 'flexible']}</Typography>
          {isPublic && <Typography component="p" variant="inherit" className="prewrap"><Typography component="strong" variant="inherit">{plan.author}</Typography> · Creator-completed, self-reported<br />{plan.reflection}</Typography>}
          {entry && progress.nextDay >= 0 && <MuiButton variant="outlined" type="button" disabled={pending} onClick={() => simple({
            type: isPinned ? 'pause' : 'activate',
            id: entry.id
          }, {
            message: isPinned ? 'Plan unpinned from Today.' : 'Plan pinned to Today.'
          })}>{isPinned ? <MuiIcon aria-hidden="true" sx={{
              fontSize: 15
            }}>{'keep_off'}</MuiIcon> : <MuiIcon aria-hidden="true" sx={{
              fontSize: 15
            }}>{'push_pin'}</MuiIcon>}{isPinned ? 'Unpin from Today' : 'Pin to Today'}</MuiButton>}
          <MuiButton variant="outlined" type="button" onClick={() => planExport(plan)}><MuiIcon aria-hidden="true" sx={{
              fontSize: 15
            }}>{'download'}</MuiIcon> Export schedule</MuiButton>
          <MuiButton variant="outlined" component={RouterLink} to={planPath('clone', plan.id)}><MuiIcon aria-hidden="true" sx={{
              fontSize: 15
            }}>{'content_copy'}</MuiIcon> Clone as draft</MuiButton>
          {entry && progress.nextDay < 0 && user && !published && <MuiButton variant="outlined" type="button" onClick={() => {
            setOptionsAnchor(null);
            setShowPublish(true);
          }}>Publish completed plan</MuiButton>}
          {published && <><MuiButton variant="outlined" component={RouterLink} to={'/plans/' + published}>Visit published plan</MuiButton><MuiButton variant="outlined" type="button" onClick={manage.submit} disabled={manage.pending}>Unpublish</MuiButton></>}
          {entry && <MuiButton variant="outlined" type="button" disabled={pending} onClick={async () => {
            if (await confirm('Remove this enrollment and its saved progress?')) {
              try {
                await act({
                  type: 'abandon',
                  id: entry.id
                });
                navigate('/app/plans');
              } catch (error) {
                notify(error.message);
              }
            }
          }} color="error"><MuiIcon aria-hidden="true" sx={{
              fontSize: 15
            }}>{'delete_outline'}</MuiIcon> Remove enrollment</MuiButton>}
          {plan.sources?.length > 0 && <><Box className="popover-title plan-menu-resources">Learning resources</Box>{plan.sources.map((source, index) => safeURL(source.url) && <MuiButton variant="outlined" href={safeURL(source.url)} target="_blank" rel="noopener noreferrer" key={index}>{source.name}<MuiIcon aria-hidden="true" sx={{
                fontSize: 13
              }}>{'open_in_new'}</MuiIcon></MuiButton>)}</>}

      </Popover>
    </Box>}</Box>
    <Box sx={{
      display: "grid",
      alignContent: "start",
      gap: 2,
      minWidth: 0
    }}>
      {adopt.error ? <Alert severity="error" className="error">{adopt.error}</Alert> : null}{manage.error ? <Alert severity="error" className="error">{manage.error}</Alert> : null}
      {planDurationNote(plan) && <Typography component="p" variant="inherit" className="catch-up-note">{planDurationNote(plan)}</Typography>}
      {overlaps.length > 0 && <Box className="notice plan-overlap"><Typography component="strong" variant="inherit">Shared tasks in your plans</Typography><Typography component="p" variant="inherit">You can still start this plan. Use these overlaps to plan your time.</Typography>
        <Box component="ul">{overlaps.map(item => <Box component="li" key={item.id}><MuiLink component={RouterLink} underline="none" className="inline-link" to={planPath('run', item.id)}>{item.title}</MuiLink> · {item.matches.length} shared {item.matches.length === 1 ? 'task' : 'tasks'}, including {item.matches.slice(0, 2).join(' and ')}</Box>)}</Box>
      </Box>}
      {showPublish && <Paper component="section" elevation={0} sx={{
        minWidth: 0,
        border: 1,
        borderColor: "divider",
        borderRadius: 2,
        bgcolor: "background.paper",
        p: 2.5
      }}><Box component="form" onSubmit={share.submit} sx={{
          display: "grid",
          gap: 1.75
        }}><TextField multiline autoFocus name="reflection" required placeholder="What worked, what you learned, and any prerequisites…" slotProps={{
            htmlInput: {
              "minLength": 20,
              "maxLength": 1200,
              "aria-label": "Public reflection"
            }
          }} label={"Public reflection"} fullWidth size="small" sx={{
            minWidth: 0
          }} /><Typography component="p" variant="inherit" sx={{
            color: "text.secondary"
          }}>Your schedule and reflection will be public. Your private learning records stay in your workspace.</Typography>{share.error ? <Alert severity="error" className="error">{share.error}</Alert> : null}<Box sx={{
            display: "flex",
            alignItems: "center",
            gap: 1,
            flexWrap: "wrap"
          }}><MuiButton variant="contained" type="submit" disabled={share.pending}>Confirm publication</MuiButton><MuiButton variant="outlined" type="button" onClick={() => setShowPublish(false)}>Cancel</MuiButton></Box></Box></Paper>}
      {entry ? <><Box className="workspace-progress"><Box sx={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 1,
            flexWrap: "wrap"
          }}><Box component="span">{progress.completedDays} of {plan.days.length} days · {progress.completed}/{progress.total} tasks</Box><Typography component="strong" variant="inherit">{progress.percent}% complete</Typography></Box><LinearProgress variant="determinate" aria-label="Completion" value={progress.percent} /></Box><ToggleButtonGroup exclusive aria-label="Plan workspace views" value={view} onChange={(_, next) => {
          if (next !== null) setView(next);
        }} sx={{
          display: "flex",
          maxWidth: "100%",
          overflowX: "auto",
          mb: 2
        }}>{['Today', 'Schedule', 'Suggestions', 'Settings'].map(item => {
            const [key, label] = Array.isArray(item) ? item : [item, item];
            return <ToggleButton key={key} value={key} className={key === view ? " selected" : ""}>{label}</ToggleButton>;
          })}</ToggleButtonGroup>
        {view === 'Today' && <Box className="plan-workspace-layout"><Box sx={{
            display: "grid",
            alignContent: "start",
            gap: 2,
            minWidth: 0
          }}><PlanSession {...{
              entry,
              review
            }} clearReview={() => setReview(null)} /><MuiButton variant="outlined" type="button" onClick={() => setView('Schedule')}>Browse schedule & edit activities</MuiButton></Box><Box component="aside" className="workspace-sidebar" sx={{
            display: "grid",
            alignContent: "start",
            gap: 2,
            minWidth: 0
          }}><PlanSchedule {...{
              plan,
              entry,
              progress,
              navigateDay
            }} initialDay={initialDay ?? planSessionFocus(state, entry).day} compact /><Paper component="section" elevation={0} sx={{
              minWidth: 0,
              border: 1,
              borderColor: "divider",
              borderRadius: 2,
              bgcolor: "background.paper",
              p: 2.5
            }}><Box sx={{
                display: "flex",
                alignItems: "center",
                gap: 1,
                flexWrap: "wrap"
              }}><MuiIcon aria-hidden="true" sx={{
                  fontSize: 20
                }}>{'auto_awesome'}</MuiIcon><Typography component="h3" variant="inherit">Spaced-repetition reviews</Typography></Box><Typography component="p" variant="inherit" sx={{
                color: "text.secondary"
              }}>Keep what you learn. Find optional recall activities based on your completed work.</Typography><MuiButton variant="text" type="button" onClick={() => setView('Suggestions')}>View review suggestions <MuiIcon aria-hidden="true" sx={{
                  fontSize: 15
                }}>{'arrow_forward'}</MuiIcon></MuiButton></Paper></Box></Box>}
        {view === 'Schedule' && <PlanSchedule {...{
          plan,
          entry,
          progress,
          initialDay,
          navigateDay
        }} />}
        {view === 'Suggestions' && <SuggestionsPanel entry={entry} onChoose={suggestion => {
          setReview(suggestion);
          setView('Today');
        }} />}
        {view === 'Settings' && <><Paper component="section" elevation={0} sx={{
            minWidth: 0,
            border: 1,
            borderColor: "divider",
            borderRadius: 2,
            bgcolor: "background.paper",
            p: 2.5
          }}><Box sx={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              flexWrap: "wrap",
              gap: 1.5,
              mb: 1.5
            }}><Typography component="h2" variant="inherit">Plan details</Typography></Box><Typography component="p" variant="inherit">{plan.goal || plan.desc}</Typography><Typography component="p" variant="inherit" sx={{
              color: "text.secondary"
            }}>{modeDescription[plan.mode]}</Typography><MuiButton variant="outlined" component={RouterLink} to={planPath('clone', plan.id)}>Clone as draft</MuiButton></Paper><AvailabilityPanel /></>}
      </> : <PlanSchedule {...{
        plan,
        entry,
        progress,
        initialDay,
        navigateDay
      }} />}
    </Box>
  </Box>;
}
export function Plans() {
  const {
    state,
    user,
    act,
    notify,
    confirm
  } = useApp();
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
    setParams({
      new: '1'
    });
  });
  const dismiss = () => {
    setImported(null);
    setParams({
      tab: 'Created by me'
    });
  };
  const save = id => {
    setImported(null);
    setParams({
      plan: id
    });
  };
  const dayNumber = params.has('day') ? Math.floor(Number(params.get('day'))) || 0 : undefined;
  const goDay = (key, id) => day => setParams(previous => {
    const next = new URLSearchParams(previous);
    next.set(key, id);
    next.set('day', String(day));
    if (key === 'run') next.set('view', 'Schedule');
    return next;
  });
  if (params.has('availability')) return <Box className="plans-redesign">
      <Box component="header" className="page-heading"><Box><Typography component="div" variant="inherit" className="eyebrow">Plans / Time & reminders</Typography><Typography component="h1" variant="inherit">{"Your learning availability"}</Typography><Typography component="p" variant="inherit">Choose when to work on your plans, and for how long.</Typography></Box>{<MuiButton variant="outlined" component={RouterLink} to="/app/plans">Back to plans</MuiButton>}</Box><AvailabilityPanel /></Box>;
  if (run || preview) return <PlanDetail key={(run || preview).id} plan={run?.plan || preview} entry={run} initialDay={dayNumber} initialView={['Today', 'Schedule', 'Suggestions', 'Settings'].includes(params.get('view')) ? params.get('view') : undefined} navigateView={value => setParams(previous => {
    const next = new URLSearchParams(previous);
    next.set('view', value);
    return next;
  })} navigateDay={goDay(run ? 'run' : 'plan', (run || preview).id)} />;
  if (clone && !localClone && !remoteClone.data) return <> {remoteClone.loading && !remoteClone.data ? <Skeleton variant="rounded" animation="wave" height={70} role="status" aria-label="Loading" /> : <>{remoteClone.error && <Alert severity="error" className="error" action={remoteClone.refresh ? <MuiButton color="inherit" onClick={remoteClone.refresh}>Retry</MuiButton> : null}>{remoteClone.error}</Alert>}{remoteClone.data != null && (() => null)(remoteClone.data)}</>}</>;
  if (draft || clone || params.has('new')) return <Builder key={draft?.id || clone || 'new'} source={draft || localClone || remoteClone.data || imported} draft={draft} imported={Boolean(imported)} onExit={dismiss} onSaved={save} onStarted={id => setParams({
    run: id
  })} />;
  const filtered = list => list.filter(plan => (!query || [plan.title, plan.desc, plan.author].join(' ').toLowerCase().includes(query.toLowerCase())) && (!category || plan.category === category) && (!level || plan.level === level) && (!duration || plan.days.length <= Number(duration)) && (!budget || meanMinutes(plan) <= Number(budget)));
  const list = tab === 'Discover plans' ? curatedPlans : tab === 'Created by me' ? drafts : community.data ?? [];
  const pinned = state.enrollments.find(entry => entry.id === state.activePlan);
  const active = state.enrollments.filter(entry => !entry.completedAt);
  const completed = state.enrollments.filter(entry => entry.completedAt);
  const routine = routineFor(state);
  const window = routine.windows[0];
  const enroll = async plan => {
    try {
      const result = await act({
        type: 'adopt',
        id: plan.id
      }, {
        publication: tab === 'Community' ? plan : undefined
      });
      setParams({
        run: result.id
      });
    } catch (error) {
      notify(error.message);
    }
  };
  const importPanel = <Paper component="section" elevation={0} className="plan-import-panel" sx={{
    minWidth: 0,
    border: 1,
    borderColor: "divider",
    borderRadius: 2,
    bgcolor: "background.paper",
    p: 2.5
  }}><Box component="span" className="feature-icon"><MuiIcon aria-hidden="true" sx={{
        fontSize: 24
      }}>{'upload_file'}</MuiIcon></Box><Box><Typography component="h2" variant="inherit">Import a DevOrbit plan</Typography><Typography component="p" variant="inherit">Choose a .json plan file. Preview every day and task before adding it to your plans.</Typography><Box component="form" className="import-form" onSubmit={importForm.submit} sx={{
        display: "flex",
        alignItems: "center",
        gap: 1,
        flexWrap: "wrap"
      }}><FormControl component="label" sx={{
          display: "grid",
          gap: 0.75,
          minWidth: 0
        }}><Typography component="span" variant="inherit">{"Choose JSON file"}</Typography><InputBase type="file" name="plan" required slotProps={{
            input: {
              "accept": ".json,application/json"
            }
          }} /></FormControl><MuiButton variant="outlined" type="submit" disabled={importForm.pending}>Preview import</MuiButton><MuiButton variant="text" type="button" onClick={() => planExport(importExample, 'devorbit-plan-template.json')}><MuiIcon aria-hidden="true" sx={{
            fontSize: 15
          }}>{'download'}</MuiIcon> Download import template</MuiButton></Box>{importForm.error ? <Alert severity="error" className="error">{importForm.error}</Alert> : null}</Box></Paper>;
  return <Box className="plans-redesign">
      <Box component="header" className="page-heading"><Box><Typography component="div" variant="inherit" className="eyebrow">Workspace</Typography><Typography component="h1" variant="inherit">{"Learning plans"}</Typography><Typography component="p" variant="inherit">Turn your learning goals into a guided daily practice session.</Typography></Box>{<Box className="plan-header-actions" sx={{
        display: "flex",
        alignItems: "center",
        gap: 1,
        flexWrap: "wrap"
      }}><MuiButton variant="outlined" className="study-window" component={RouterLink} to="/app/plans?availability=1"><MuiIcon aria-hidden="true" sx={{
            fontSize: 16
          }}>{'schedule'}</MuiIcon><Box component="span">Study window: {window ? window.start + ' · ' + window.minutes + ' min' : 'Flexible (' + state.preferences.dailyMinutes + ' min/day)'}</Box><Box component="span" className="study-edit">Edit</Box></MuiButton><MuiButton variant="contained" type="button" onClick={() => setParams({
          new: '1'
        })}><MuiIcon aria-hidden="true" sx={{
            fontSize: 17
          }}>{'add'}</MuiIcon> Create plan</MuiButton></Box>}</Box>
    <ToggleButtonGroup exclusive aria-label="Plan views" value={tab} onChange={(_, next) => {
      if (next !== null) (value => setParams({
        tab: value
      }))(next);
    }} sx={{
      display: "flex",
      maxWidth: "100%",
      overflowX: "auto",
      mb: 2
    }}>{['My plans', ['Discover plans', <><Box component="span" className="desktop-label">Discover tracks</Box><Box component="span" className="mobile-label">Discover</Box></>], ['Created by me', <><Box component="span" className="desktop-label">Drafts & import</Box><Box component="span" className="mobile-label">Drafts</Box></>], ...(tab === 'Community' ? ['Community'] : [])].map(item => {
        const [key, label] = Array.isArray(item) ? item : [item, item];
        return <ToggleButton key={key} value={key} className={key === tab ? " selected" : ""}>{label}</ToggleButton>;
      })}</ToggleButtonGroup>
    <Box className="plans-content" sx={{
      display: "grid",
      alignContent: "start",
      gap: 2,
      minWidth: 0
    }}>
    {tab !== 'Created by me' && <UpNext entry={pinned} />}
    {['Discover plans', 'Community'].includes(tab) && <Box className="filter-row plan-filters">
      <TextField placeholder="Search learning tracks…" value={query} onChange={e => setQuery(e.target.value)} slotProps={{
          htmlInput: {
            "aria-label": "Find a plan"
          }
        }} label="Find a plan" size="small" fullWidth={true} className="search-field" sx={{
          minWidth: 0
        }} />
      <TextField value={category} onChange={e => setCategory(e.target.value)} slotProps={{
          htmlInput: {
            "aria-label": "Category"
          },
          inputLabel: { shrink: true },
          select: {
            native: true
          }
        }} label="Category" size="small" fullWidth={true} select={true} sx={{
          minWidth: 0
        }}><option value="">All categories</option>{categories.map(item => <option key={item}>{item}</option>)}</TextField>
      <TextField value={level} onChange={e => setLevel(e.target.value)} slotProps={{
          htmlInput: {
            "aria-label": "Level"
          },
          inputLabel: { shrink: true },
          select: {
            native: true
          }
        }} label="Level" size="small" fullWidth={true} select={true} sx={{
          minWidth: 0
        }}><option value="">All levels</option>{levels.map(item => <option key={item}>{item}</option>)}</TextField>
      <TextField value={duration} onChange={e => setDuration(e.target.value)} slotProps={{
          htmlInput: {
            "aria-label": "Duration"
          },
          inputLabel: { shrink: true },
          select: {
            native: true
          }
        }} label="Duration" size="small" fullWidth={true} select={true} sx={{
          minWidth: 0
        }}><option value="">Any duration</option>{[7, 14, 21, 30].map(item => <option key={item} value={item}>Up to {item} days</option>)}</TextField>
      <TextField value={budget} onChange={e => setBudget(e.target.value)} slotProps={{
          htmlInput: {
            "aria-label": "Daily time"
          },
          inputLabel: { shrink: true },
          select: {
            native: true
          }
        }} label="Daily time" size="small" fullWidth={true} select={true} sx={{
          minWidth: 0
        }}><option value="">Any effort</option>{[30, 60, 90].map(item => <option key={item} value={item}>Up to {item} min/day</option>)}</TextField>
    </Box>}
    {community.error ? <Alert severity="error" className="error" action={community.refresh ? <MuiButton color="inherit" onClick={community.refresh}>Retry</MuiButton> : null}>{community.error}</Alert> : null}{myPublications.error ? <Alert severity="error" className="error" action={myPublications.refresh ? <MuiButton color="inherit" onClick={myPublications.refresh}>Retry</MuiButton> : null}>{myPublications.error}</Alert> : null}
    {tab === 'My plans' ? <>
      <MuiLink component={RouterLink} underline="none" className="plans-mobile-availability mobile-study-window" to="/app/plans?availability=1"><MuiIcon aria-hidden="true" sx={{
            fontSize: 20
          }}>{'schedule'}</MuiIcon><Box><Typography component="strong" variant="inherit">Study window: {window ? window.start : 'Flexible'}</Typography><Typography component="small" variant="inherit">{window?.minutes ?? state.preferences.dailyMinutes} min/day target{routine.quiet.enabled ? ' · Quiet hours ' + routine.quiet.start + '–' + routine.quiet.end : ''}</Typography></Box><MuiIcon aria-hidden="true" sx={{
            fontSize: 18
          }}>{'chevron_right'}</MuiIcon></MuiLink>
      <Box component="section"><Box sx={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            flexWrap: "wrap",
            gap: 1.5,
            mb: 1.5
          }}><Typography component="h2" variant="inherit">Active plans ({active.length})</Typography>{<Typography component="small" variant="inherit" sx={{
              color: "text.secondary"
            }}>Pin a plan to prioritize its daily tasks in Today</Typography>}</Box><Box className="active-plans-grid" sx={{
            display: "grid",
            gap: 2,
            alignItems: "start",
            gridTemplateColumns: {
              xs: "minmax(0,1fr)",
              sm: "repeat(2,minmax(0,1fr))",
              lg: "repeat(2,minmax(0,1fr))"
            }
          }}>{active.map(entry => {
              const _icon = planIcon[entry.plan.category] || "calendar_month";
              const _progress = entry && planProgress(entry);
              const _next = entry && entry.plan.days.flatMap((day, d) => day.tasks.map((task, t) => ({
                ...task,
                done: entry.done[d + ':' + t]
              }))).find(task => !task.done);
              return <Card key={entry?.id ?? entry.plan.id} component="section" variant="outlined" sx={{ p: { xs: 2, sm: 2.5 } }} className={cls("", 'plan-card', entry && 'enrolled-card', entry?.id === state.activePlan && 'pinned-card')}>
      <Box className="track-card-heading"><Box component="span" className="feature-icon"><MuiIcon aria-hidden="true" sx={{
                      fontSize: 22
                    }}>{_icon}</MuiIcon></Box><Box><Typography component="h2" variant="inherit">{planDisplayTitle(entry.plan)}</Typography><Box className="track-subtitle">{entry.plan.category} · {entry.plan.level}{entry && <Box component="span" className="desktop-label"> · {meanMinutes(entry.plan)} min/day</Box>}</Box></Box>{entry && <MuiChip size="small" label={<> {entry.id === state.activePlan ? 'Pinned' : entry.completedAt ? 'Completed' : 'Enrolled'}</>} color="primary" />}{!entry && <Typography component="small" variant="inherit" className="track-category">{entry.plan.category} · {entry.plan.days.length} days</Typography>}</Box>
      {planDurationNote(entry.plan) && <Typography component="p" variant="inherit" className="plan-duration-note">{planDurationNote(entry.plan)}</Typography>}
      <Typography component="p" variant="inherit" className="track-description">{entry.plan.desc || entry.plan.goal}</Typography>
      {entry && <Box className="track-progress"><Box sx={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    gap: 1,
                    flexWrap: "wrap"
                  }}><Typography component="small" variant="inherit">Calendar day {Math.max(1, Math.min(planSchedule(entry, state.preferences.timezone).currentDay + 1, entry.plan.days.length))} of {entry.plan.days.length} · {_progress.completed} of {_progress.total} tasks</Typography><Typography component="strong" variant="inherit">{_progress.percent}%</Typography></Box><LinearProgress variant="determinate" aria-label="Completion" value={_progress.percent} /></Box>}
      <Box className="card-footer"><Typography component="small" variant="inherit">{entry && _next ? 'Next: ' + _next.title : !entry ? meanMinutes(entry.plan) + ' min/day' : entry.plan.origin === 'community' ? entry.plan.author : ''}</Typography>{<MuiButton variant="outlined" component={RouterLink} to={planPath('run', entry.id)}><Box component="span" className="sr-only">{entry.id === state.activePlan ? 'Resume' : 'Open'} </Box>Open workspace <MuiIcon aria-hidden="true" sx={{
                      fontSize: 15
                    }}>{'arrow_forward'}</MuiIcon></MuiButton>}</Box>
    </Card>;
            })}
      <Paper component="section" elevation={0} className="companion-track" sx={{
              minWidth: 0,
              border: 1,
              borderColor: "divider",
              borderRadius: 2,
              bgcolor: "background.paper",
              p: 2.5
            }}><Box component="span" className="feature-icon"><MuiIcon aria-hidden="true" sx={{
                  fontSize: 24
                }}>{'add'}</MuiIcon></Box><Typography component="h2" variant="inherit">{active.length ? 'Add a companion track' : 'Start your next chapter'}</Typography><Typography component="p" variant="inherit">Explore a new skill or build a custom schedule tailored to your next goal.</Typography><Box sx={{
                display: "flex",
                alignItems: "center",
                gap: 1,
                flexWrap: "wrap"
              }}><MuiButton variant="outlined" type="button" onClick={() => setParams({
                  tab: 'Discover plans'
                })}>Browse curated tracks</MuiButton><MuiButton variant="text" type="button" onClick={() => setParams({
                  new: '1'
                })}>Build custom plan</MuiButton></Box></Paper></Box></Box>
      {completed.length > 0 && <Box component="section"><Box sx={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            flexWrap: "wrap",
            gap: 1.5,
            mb: 1.5
          }}><Typography component="h2" variant="inherit">Completed plans ({completed.length})</Typography></Box><Box sx={{
            display: "grid",
            gap: 2,
            alignItems: "start",
            gridTemplateColumns: {
              xs: "minmax(0,1fr)",
              sm: "repeat(2,minmax(0,1fr))",
              lg: "repeat(3,minmax(0,1fr))"
            }
          }}>{completed.map(entry => {
              const _icon2 = planIcon[entry.plan.category] || "calendar_month";
              const _progress2 = entry && planProgress(entry);
              const _next2 = entry && entry.plan.days.flatMap((day, d) => day.tasks.map((task, t) => ({
                ...task,
                done: entry.done[d + ':' + t]
              }))).find(task => !task.done);
              return <Card key={entry?.id ?? entry.plan.id} component="section" variant="outlined" sx={{ p: { xs: 2, sm: 2.5 } }} className={cls("", 'plan-card', entry && 'enrolled-card', entry?.id === state.activePlan && 'pinned-card')}>
      <Box className="track-card-heading"><Box component="span" className="feature-icon"><MuiIcon aria-hidden="true" sx={{
                      fontSize: 22
                    }}>{_icon2}</MuiIcon></Box><Box><Typography component="h2" variant="inherit">{planDisplayTitle(entry.plan)}</Typography><Box className="track-subtitle">{entry.plan.category} · {entry.plan.level}{entry && <Box component="span" className="desktop-label"> · {meanMinutes(entry.plan)} min/day</Box>}</Box></Box>{entry && <MuiChip size="small" label={<> {entry.id === state.activePlan ? 'Pinned' : entry.completedAt ? 'Completed' : 'Enrolled'}</>} color="primary" />}{!entry && <Typography component="small" variant="inherit" className="track-category">{entry.plan.category} · {entry.plan.days.length} days</Typography>}</Box>
      {planDurationNote(entry.plan) && <Typography component="p" variant="inherit" className="plan-duration-note">{planDurationNote(entry.plan)}</Typography>}
      <Typography component="p" variant="inherit" className="track-description">{entry.plan.desc || entry.plan.goal}</Typography>
      {entry && <Box className="track-progress"><Box sx={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    gap: 1,
                    flexWrap: "wrap"
                  }}><Typography component="small" variant="inherit">Calendar day {Math.max(1, Math.min(planSchedule(entry, state.preferences.timezone).currentDay + 1, entry.plan.days.length))} of {entry.plan.days.length} · {_progress2.completed} of {_progress2.total} tasks</Typography><Typography component="strong" variant="inherit">{_progress2.percent}%</Typography></Box><LinearProgress variant="determinate" aria-label="Completion" value={_progress2.percent} /></Box>}
      <Box className="card-footer"><Typography component="small" variant="inherit">{entry && _next2 ? 'Next: ' + _next2.title : !entry ? meanMinutes(entry.plan) + ' min/day' : entry.plan.origin === 'community' ? entry.plan.author : ''}</Typography>{<MuiButton variant="outlined" component={RouterLink} to={planPath('run', entry.id)}>Open workspace</MuiButton>}</Box>
    </Card>;
            })}</Box></Box>}
      <Box component="section"><Box sx={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            flexWrap: "wrap",
            gap: 1.5,
            mb: 1.5
          }}><Typography component="h2" variant="inherit"><Box component="span" className="desktop-label">Recommended curated tracks</Box><Box component="span" className="mobile-label">Recommended next</Box></Typography>{<MuiButton variant="text" type="button" onClick={() => setParams({
              tab: 'Discover plans'
            })}>View all {curatedPlans.length} tracks <MuiIcon aria-hidden="true" sx={{
                fontSize: 15
              }}>{'arrow_forward'}</MuiIcon></MuiButton>}</Box><Box className="recommended-tracks" sx={{
            display: "grid",
            gap: 2,
            alignItems: "start",
            gridTemplateColumns: {
              xs: "minmax(0,1fr)",
              sm: "repeat(2,minmax(0,1fr))",
              lg: "repeat(3,minmax(0,1fr))"
            }
          }}>{curatedPlans.filter(plan => ['System design', 'Databases', 'AI'].includes(plan.category) && !state.enrollments.some(entry => entry.plan.id === plan.id)).slice(0, 3).map(plan => {
              const _enrolled = state.enrollments.find(entry => entry.plan.id === plan.id);
              const _icon3 = planIcon[plan.category] || "calendar_month";
              const _progress3 = null && planProgress(null);
              const _next3 = null && plan.days.flatMap((day, d) => day.tasks.map((task, t) => ({
                ...task,
                done: null.done[d + ':' + t]
              }))).find(task => !task.done);
              return <Card key={null?.id ?? plan.id} component="section" variant="outlined" sx={{ p: { xs: 2, sm: 2.5 } }} className={cls("", 'plan-card', null && 'enrolled-card', null?.id === state.activePlan && 'pinned-card')}>
      <Box className="track-card-heading"><Box component="span" className="feature-icon"><MuiIcon aria-hidden="true" sx={{
                      fontSize: 22
                    }}>{_icon3}</MuiIcon></Box><Box><Typography component="h2" variant="inherit">{planDisplayTitle(plan)}</Typography><Box className="track-subtitle">{plan.category} · {plan.level}{null && <Box component="span" className="desktop-label"> · {meanMinutes(plan)} min/day</Box>}</Box></Box>{null && <MuiChip size="small" label={<> {null.id === state.activePlan ? 'Pinned' : null.completedAt ? 'Completed' : 'Enrolled'}</>} color="primary" />}{!null && <Typography component="small" variant="inherit" className="track-category">{plan.category} · {plan.days.length} days</Typography>}</Box>
      {planDurationNote(plan) && <Typography component="p" variant="inherit" className="plan-duration-note">{planDurationNote(plan)}</Typography>}
      <Typography component="p" variant="inherit" className="track-description">{plan.desc || plan.goal}</Typography>
      {null && <Box className="track-progress"><Box sx={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    gap: 1,
                    flexWrap: "wrap"
                  }}><Typography component="small" variant="inherit">Calendar day {Math.max(1, Math.min(planSchedule(null, state.preferences.timezone).currentDay + 1, plan.days.length))} of {plan.days.length} · {_progress3.completed} of {_progress3.total} tasks</Typography><Typography component="strong" variant="inherit">{_progress3.percent}%</Typography></Box><LinearProgress variant="determinate" aria-label="Completion" value={_progress3.percent} /></Box>}
      <Box className="card-footer"><Typography component="small" variant="inherit">{null && _next3 ? 'Next: ' + _next3.title : !null ? meanMinutes(plan) + ' min/day' : plan.origin === 'community' ? plan.author : ''}</Typography>{true ? <MuiButton variant="text" component={RouterLink} to={planPath('plan', plan.id)}>Preview plan</MuiButton> : _enrolled ? <MuiButton variant="outlined" component={RouterLink} to={planPath('run', _enrolled.id)}>Open workspace <MuiIcon aria-hidden="true" sx={{
                      fontSize: 15
                    }}>{'arrow_forward'}</MuiIcon></MuiButton> : <Box sx={{
                    display: "flex",
                    alignItems: "center",
                    gap: 1,
                    flexWrap: "wrap"
                  }}><MuiButton variant="outlined" component={RouterLink} to={tab === 'Community' ? '/plans/' + plan.id : planPath('plan', plan.id)}>Preview</MuiButton><MuiButton variant="contained" type="button" onClick={() => enroll(plan)}>Enroll</MuiButton></Box>}</Box>
    </Card>;
            })}</Box></Box>
      <Accordion className="plan-availability-details"><AccordionSummary expandIcon={<MuiIcon aria-hidden="true">{'expand_more'}</MuiIcon>}><MuiIcon aria-hidden="true" sx={{
              fontSize: 16
            }}>{'schedule'}</MuiIcon> Your learning availability</AccordionSummary><AccordionDetails sx={{
            p: 0
          }}><Paper component="section" elevation={0} className="planning-overview" sx={{
              minWidth: 0,
              border: 1,
              borderColor: "divider",
              borderRadius: 2,
              bgcolor: "background.paper",
              p: 2.5
            }}><Box sx={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                flexWrap: "wrap",
                gap: 1.5,
                mb: 1.5
              }}><Typography component="h2" variant="inherit">Your learning availability</Typography>{<MuiButton variant="text" component={RouterLink} to="/app/plans?availability=1"><MuiIcon aria-hidden="true" sx={{
                    fontSize: 14
                  }}>{'edit'}</MuiIcon> Edit availability</MuiButton>}</Box>
    <Typography component="p" variant="inherit" sx={{
                color: "text.secondary"
              }}>Shared across your plans</Typography>
    {routine.windows.length ? routine.windows.map(window => <Box className="availability-summary" key={window.id}><MuiIcon aria-hidden="true" sx={{
                  fontSize: 18
                }}>{'calendar_month'}</MuiIcon><Box><Typography component="strong" variant="inherit">{window.start}–{windowEnd(window)}</Typography><Typography component="small" variant="inherit">{dayNames(window)} · {durationLabel(window.minutes)}{window.remind ? ' · Reminder on' : ''}</Typography></Box></Box>) : <Typography component="p" variant="inherit">Choose a start time and any duration that works for you.</Typography>}
    <Typography component="p" variant="inherit">{pinned ? <>Next window’s plan: <Typography component="strong" variant="inherit">{planDisplayTitle(pinned.plan)}</Typography></> : 'Pin a plan to choose what your next window is for.'}</Typography>
    {pinned && <MuiButton variant="outlined" component={RouterLink} to={'/app/plans?run=' + pinned.id + '&view=Today'}>View plan session</MuiButton>}
  </Paper></AccordionDetails></Accordion>
    </> : tab === 'Created by me' ? <>
      {importPanel}<Box component="section"><Box sx={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            flexWrap: "wrap",
            gap: 1.5,
            mb: 1.5
          }}><Typography component="h2" variant="inherit">Private drafts ({drafts.length})</Typography>{<MuiButton variant="text" type="button" onClick={() => setParams({
              new: '1'
            })}><MuiIcon aria-hidden="true" sx={{
                fontSize: 15
              }}>{'add'}</MuiIcon> New blank draft</MuiButton>}</Box><Typography component="p" variant="inherit" className="section-note" sx={{
            color: "text.secondary"
          }}>Only visible to you</Typography><Box sx={{
            display: "grid",
            gap: 2,
            alignItems: "start",
            gridTemplateColumns: {
              xs: "minmax(0,1fr)",
              sm: "repeat(2,minmax(0,1fr))",
              lg: "repeat(3,minmax(0,1fr))"
            }
          }}>{drafts.map(plan => {
              const _icon4 = planIcon[plan.category] || "calendar_month";
              const _progress4 = null && planProgress(null);
              const _next4 = null && plan.days.flatMap((day, d) => day.tasks.map((task, t) => ({
                ...task,
                done: null.done[d + ':' + t]
              }))).find(task => !task.done);
              return <Card key={null?.id ?? plan.id} component="section" variant="outlined" sx={{ p: { xs: 2, sm: 2.5 } }} className={cls("", 'plan-card', null && 'enrolled-card', null?.id === state.activePlan && 'pinned-card')}>
      <Box className="track-card-heading"><Box component="span" className="feature-icon"><MuiIcon aria-hidden="true" sx={{
                      fontSize: 22
                    }}>{_icon4}</MuiIcon></Box><Box><Typography component="h2" variant="inherit">{planDisplayTitle(plan)}</Typography><Box className="track-subtitle">{plan.category} · {plan.level}{null && <Box component="span" className="desktop-label"> · {meanMinutes(plan)} min/day</Box>}</Box></Box>{null && <MuiChip size="small" label={<> {null.id === state.activePlan ? 'Pinned' : null.completedAt ? 'Completed' : 'Enrolled'}</>} color="primary" />}{!null && <Typography component="small" variant="inherit" className="track-category">{plan.category} · {plan.days.length} days</Typography>}</Box>
      {planDurationNote(plan) && <Typography component="p" variant="inherit" className="plan-duration-note">{planDurationNote(plan)}</Typography>}
      <Typography component="p" variant="inherit" className="track-description">{plan.desc || plan.goal}</Typography>
      {null && <Box className="track-progress"><Box sx={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    gap: 1,
                    flexWrap: "wrap"
                  }}><Typography component="small" variant="inherit">Calendar day {Math.max(1, Math.min(planSchedule(null, state.preferences.timezone).currentDay + 1, plan.days.length))} of {plan.days.length} · {_progress4.completed} of {_progress4.total} tasks</Typography><Typography component="strong" variant="inherit">{_progress4.percent}%</Typography></Box><LinearProgress variant="determinate" aria-label="Completion" value={_progress4.percent} /></Box>}
      <Box className="card-footer"><Typography component="small" variant="inherit">{null && _next4 ? 'Next: ' + _next4.title : !null ? meanMinutes(plan) + ' min/day' : plan.origin === 'community' ? plan.author : ''}</Typography>{<Box sx={{
                    display: "flex",
                    alignItems: "center",
                    gap: 1,
                    flexWrap: "wrap"
                  }}><MuiButton variant="outlined" component={RouterLink} to={planPath('edit', plan.id)}>Continue editing</MuiButton><MuiButton variant="contained" component={RouterLink} to={planPath('plan', plan.id)}>Start plan</MuiButton><MuiButton variant="outlined" type="button" aria-label={'Delete ' + plan.title} onClick={async () => (await confirm('Delete this private draft?')) && act({
                      type: 'draft-delete',
                      id: plan.id
                    }, {
                      message: 'Draft deleted.'
                    }).catch(error => notify(error.message))}><MuiIcon aria-hidden="true" sx={{
                        fontSize: 14
                      }}>{'delete_outline'}</MuiIcon></MuiButton></Box>}</Box>
    </Card>;
            })}{!drafts.length && <Paper component="section" elevation={0} className="span-all" sx={{
              minWidth: 0,
              border: 1,
              borderColor: "divider",
              borderRadius: 2,
              bgcolor: "background.paper",
              p: 2.5
            }}><Box sx={{
                textAlign: "center",
                p: 3,
                color: "text.secondary"
              }}><Box className="empty-icon"><MuiIcon aria-hidden="true" sx={{
                    fontSize: 22
                  }}>{"edit_note"}</MuiIcon></Box><Typography component="strong" variant="inherit">{"No private drafts"}</Typography><Typography component="p" variant="inherit">{"Create a blank draft or clone a curated track to get started."}</Typography></Box></Paper>}</Box></Box>
      <Paper component="section" elevation={0} className="clone-track" sx={{
          minWidth: 0,
          border: 1,
          borderColor: "divider",
          borderRadius: 2,
          bgcolor: "background.paper",
          p: 2.5
        }}><MuiIcon aria-hidden="true" sx={{
            fontSize: 24
          }}>{'content_copy'}</MuiIcon><Box><Typography component="h3" variant="inherit">Clone a curated track as a draft</Typography><Typography component="p" variant="inherit">Start from an official DevOrbit track and adjust the tasks and daily minutes to fit your schedule.</Typography></Box><MuiButton variant="outlined" type="button" onClick={() => setParams({
            tab: 'Discover plans'
          })}>Browse tracks to clone <MuiIcon aria-hidden="true" sx={{
              fontSize: 15
            }}>{'arrow_forward'}</MuiIcon></MuiButton></Paper>
    </> : <><Box sx={{
          display: "grid",
          gap: 2,
          alignItems: "start",
          gridTemplateColumns: {
            xs: "minmax(0,1fr)",
            sm: "repeat(2,minmax(0,1fr))",
            lg: "repeat(3,minmax(0,1fr))"
          }
        }}>{filtered(list).map(plan => {
            const _enrolled2 = state.enrollments.find(entry => entry.plan.id === plan.id);
            const _icon5 = planIcon[plan.category] || "calendar_month";
            const _progress5 = null && planProgress(null);
            const _next5 = null && plan.days.flatMap((day, d) => day.tasks.map((task, t) => ({
              ...task,
              done: null.done[d + ':' + t]
            }))).find(task => !task.done);
            return <Card key={null?.id ?? plan.id} component="section" variant="outlined" sx={{ p: { xs: 2, sm: 2.5 } }} className={cls("", 'plan-card', null && 'enrolled-card', null?.id === state.activePlan && 'pinned-card')}>
      <Box className="track-card-heading"><Box component="span" className="feature-icon"><MuiIcon aria-hidden="true" sx={{
                    fontSize: 22
                  }}>{_icon5}</MuiIcon></Box><Box><Typography component="h2" variant="inherit">{planDisplayTitle(plan)}</Typography><Box className="track-subtitle">{plan.category} · {plan.level}{null && <Box component="span" className="desktop-label"> · {meanMinutes(plan)} min/day</Box>}</Box></Box>{null && <MuiChip size="small" label={<> {null.id === state.activePlan ? 'Pinned' : null.completedAt ? 'Completed' : 'Enrolled'}</>} color="primary" />}{!null && <Typography component="small" variant="inherit" className="track-category">{plan.category} · {plan.days.length} days</Typography>}</Box>
      {planDurationNote(plan) && <Typography component="p" variant="inherit" className="plan-duration-note">{planDurationNote(plan)}</Typography>}
      <Typography component="p" variant="inherit" className="track-description">{plan.desc || plan.goal}</Typography>
      {null && <Box className="track-progress"><Box sx={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: 1,
                  flexWrap: "wrap"
                }}><Typography component="small" variant="inherit">Calendar day {Math.max(1, Math.min(planSchedule(null, state.preferences.timezone).currentDay + 1, plan.days.length))} of {plan.days.length} · {_progress5.completed} of {_progress5.total} tasks</Typography><Typography component="strong" variant="inherit">{_progress5.percent}%</Typography></Box><LinearProgress variant="determinate" aria-label="Completion" value={_progress5.percent} /></Box>}
      <Box className="card-footer"><Typography component="small" variant="inherit">{null && _next5 ? 'Next: ' + _next5.title : !null ? meanMinutes(plan) + ' min/day' : plan.origin === 'community' ? plan.author : ''}</Typography>{false ? <MuiButton variant="text" component={RouterLink} to={planPath('plan', plan.id)}>Preview plan</MuiButton> : _enrolled2 ? <MuiButton variant="outlined" component={RouterLink} to={planPath('run', _enrolled2.id)}>Open workspace <MuiIcon aria-hidden="true" sx={{
                    fontSize: 15
                  }}>{'arrow_forward'}</MuiIcon></MuiButton> : <Box sx={{
                  display: "flex",
                  alignItems: "center",
                  gap: 1,
                  flexWrap: "wrap"
                }}><MuiButton variant="outlined" component={RouterLink} to={tab === 'Community' ? '/plans/' + plan.id : planPath('plan', plan.id)}>Preview</MuiButton><MuiButton variant="contained" type="button" onClick={() => enroll(plan)}>Enroll</MuiButton></Box>}</Box>
    </Card>;
          })}{!filtered(list).length && <Paper component="section" elevation={0} className="span-all" sx={{
            minWidth: 0,
            border: 1,
            borderColor: "divider",
            borderRadius: 2,
            bgcolor: "background.paper",
            p: 2.5
          }}><Box sx={{
              textAlign: "center",
              p: 3,
              color: "text.secondary"
            }}><Box className="empty-icon"><MuiIcon aria-hidden="true" sx={{
                  fontSize: 22
                }}>{"calendar_month"}</MuiIcon></Box><Typography component="strong" variant="inherit">{community.loading ? 'Loading community plans…' : 'No plans found'}</Typography><Typography component="p" variant="inherit">{"Change your filters or create a plan that fits."}</Typography></Box></Paper>}</Box>{importPanel}<MuiButton variant="text" type="button" onClick={() => setParams({
          tab: tab === 'Community' ? 'Discover plans' : 'Community'
        })}>{tab === 'Community' ? 'Browse curated tracks' : 'Explore community plans'} <MuiIcon aria-hidden="true" sx={{
            fontSize: 15
          }}>{'arrow_forward'}</MuiIcon></MuiButton></>}
    {tab === 'Created by me' && Boolean(myPublications.data?.length) && <Paper component="section" elevation={0} sx={{
        minWidth: 0,
        border: 1,
        borderColor: "divider",
        borderRadius: 2,
        bgcolor: "background.paper",
        p: 2.5
      }}><Box sx={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          flexWrap: "wrap",
          gap: 1.5,
          mb: 1.5
        }}><Typography component="h2" variant="inherit">Your publications</Typography></Box>{myPublications.data.map(plan => <Box className="list-row" key={plan.id}><Box><Typography component="strong" variant="inherit">{plan.title}</Typography><Typography component="small" variant="inherit">{plan.visible ? 'Published' : 'Unpublished'}</Typography></Box>{plan.visible && <Box sx={{
            display: "flex",
            alignItems: "center",
            gap: 1,
            flexWrap: "wrap"
          }}><MuiButton variant="outlined" component={RouterLink} to={'/plans/' + plan.id}>Open</MuiButton><MuiButton variant="outlined" type="button" onClick={async () => {
              if (await confirm('Unpublish this plan?')) {
                try {
                  await api('/publications/' + plan.id, {
                    method: 'DELETE'
                  });
                  myPublications.refresh();
                } catch (error) {
                  notify(error.message);
                }
              }
            }}>Unpublish</MuiButton></Box>}</Box>)}</Paper>}
    </Box>
  </Box>;
}
export function PublicPlan() {
  const {
    pathname
  } = useLocation();
  const {
    user,
    notify
  } = useApp();
  const id = pathname.split('/').at(-1);
  const remote = useRemote('/publications/' + encodeURIComponent(id));
  const report = useSubmit(async event => {
    const reason = String(new FormData(event.currentTarget).get('reason'));
    await api('/reports', {
      method: 'POST',
      data: {
        kind: 'plan',
        target: id,
        reason
      }
    });
    notify('Report submitted.');
  });
  const _plan = remote.data;
  return <> {remote.loading && !remote.data ? <Skeleton variant="rounded" animation="wave" height={70} role="status" aria-label="Loading" /> : <>{remote.error && <Alert severity="error" className="error" action={remote.refresh ? <MuiButton color="inherit" onClick={remote.refresh}>Retry</MuiButton> : null}>{remote.error}</Alert>}{remote.data != null && <><PlanDetail plan={_plan} isPublic />{user && <Accordion className="report-form"><AccordionSummary expandIcon={<MuiIcon aria-hidden="true">{'expand_more'}</MuiIcon>}>Report plan</AccordionSummary><AccordionDetails sx={{
            p: 0
          }}><Box component="form" onSubmit={report.submit} sx={{
              display: "grid",
              gap: 1.75
            }}><TextField multiline name="reason" required slotProps={{
                htmlInput: {
                  "minLength": 10,
                  "maxLength": 500,
                  "aria-label": "Reason"
                }
              }} label={"Reason"} fullWidth size="small" sx={{
                minWidth: 0
              }} />{report.error ? <Alert severity="error" className="error">{report.error}</Alert> : null}<MuiButton variant="outlined" type="submit" disabled={report.pending}>Send report</MuiButton></Box></AccordionDetails></Accordion>}</>}</>}</>;
}
export function Analytics() {
  const {
    state
  } = useApp();
  const [range, setRange] = useState('30');
  const summary = summarize(state, new Date(), Number(range));
  const counts = new Map();
  summary.activity.forEach(event => counts.set(event.day, (counts.get(event.day) || 0) + 1));
  const days = Array.from({
    length: Number(range)
  }, (_, index) => addDays(summary.day, index - Number(range) + 1));
  return <> <Box component="header" className="page-heading"><Box><Typography component="div" variant="inherit" className="eyebrow">{"Personal learning"}</Typography><Typography component="h1" variant="inherit">{"Growth analytics"}</Typography><Typography component="p" variant="inherit">{"See what you’ve completed and where you’ve spent time."}</Typography></Box>{<MuiButton variant="outlined" type="button" onClick={() => downloadJSON('devorbit-activity.json', Object.values(state.events))}><MuiIcon aria-hidden="true" sx={{
          fontSize: 15
        }}>{'download'}</MuiIcon> Export activity</MuiButton>}</Box>
    <ToggleButtonGroup exclusive aria-label="Filter" value={range} onChange={(_, next) => {
      if (next !== null) setRange(next);
    }} sx={{
      display: "flex",
      maxWidth: "100%",
      overflowX: "auto",
      mb: 2
    }}>{[['7', '7 days'], ['30', '30 days'], ['90', '90 days']].map(item => {
        const [key, label] = Array.isArray(item) ? item : [item, item];
        return <ToggleButton key={key} value={key} className={key === range ? " selected" : ""}>{label}</ToggleButton>;
      })}</ToggleButtonGroup>
    <Box sx={{
      display: "grid",
      alignContent: "start",
      gap: 2,
      minWidth: 0
    }}><Box sx={{
        display: "grid",
        gap: 2,
        alignItems: "stretch",
        "& .metric": { p: { xs: 1.5, sm: 2 }, overflowWrap: "anywhere" },
        "& .metric-top": { minHeight: 32, lineHeight: 1.3 },
        "& .metric-icon": { flexShrink: 0 },
        gridTemplateColumns: {
          xs: "repeat(auto-fit,minmax(min(100%,150px),1fr))",
          sm: "repeat(2,minmax(0,1fr))",
          lg: "repeat(4,minmax(0,1fr))"
        }
      }}><Paper component="section" elevation={0} className="metric" sx={{
          minWidth: 0,
          border: 1,
          borderColor: "divider",
          borderRadius: 2,
          bgcolor: "background.paper",
          p: 2.5
        }}><Box className="metric-top"><Typography component="span" variant="inherit">{"Activities"}</Typography><Box component="span" className="metric-icon violet"><MuiIcon aria-hidden="true" sx={{
                fontSize: 16
              }}>{"auto_awesome"}</MuiIcon></Box></Box><Typography component="strong" variant="inherit">{summary.activity.length}</Typography><Typography component="small" variant="inherit">{"In selected date range"}</Typography></Paper><Paper component="section" elevation={0} className="metric" sx={{
          minWidth: 0,
          border: 1,
          borderColor: "divider",
          borderRadius: 2,
          bgcolor: "background.paper",
          p: 2.5
        }}><Box className="metric-top"><Typography component="span" variant="inherit">{"Time logged"}</Typography><Box component="span" className="metric-icon blue"><MuiIcon aria-hidden="true" sx={{
                fontSize: 16
              }}>{"schedule"}</MuiIcon></Box></Box><Typography component="strong" variant="inherit">{summary.minutes + 'm'}</Typography><Typography component="small" variant="inherit">{"Self-reported"}</Typography></Paper><Paper component="section" elevation={0} className="metric" sx={{
          minWidth: 0,
          border: 1,
          borderColor: "divider",
          borderRadius: 2,
          bgcolor: "background.paper",
          p: 2.5
        }}><Box className="metric-top"><Typography component="span" variant="inherit">{"Learning streak"}</Typography><Box component="span" className="metric-icon amber"><MuiIcon aria-hidden="true" sx={{
                fontSize: 16
              }}>{"local_fire_department"}</MuiIcon></Box></Box><Typography component="strong" variant="inherit">{summary.streak}</Typography><Typography component="small" variant="inherit">{"Consecutive active days"}</Typography></Paper><Paper component="section" elevation={0} className="metric" sx={{
          minWidth: 0,
          border: 1,
          borderColor: "divider",
          borderRadius: 2,
          bgcolor: "background.paper",
          p: 2.5
        }}><Box className="metric-top"><Typography component="span" variant="inherit">{"Completed plan tasks"}</Typography><Box component="span" className="metric-icon green"><MuiIcon aria-hidden="true" sx={{
                fontSize: 16
              }}>{"calendar_month"}</MuiIcon></Box></Box><Typography component="strong" variant="inherit">{summary.activity.filter(event => event.type === 'Plan task').length}</Typography><Typography component="small" variant="inherit">{"In selected date range"}</Typography></Paper></Box>
      <Paper component="section" elevation={0} sx={{
        minWidth: 0,
        border: 1,
        borderColor: "divider",
        borderRadius: 2,
        bgcolor: "background.paper",
        p: 2.5
      }}><Box sx={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          flexWrap: "wrap",
          gap: 1.5,
          mb: 1.5
        }}><Typography component="h2" variant="inherit">Activity by day</Typography></Box><TableContainer sx={{
          maxWidth: '100%',
          mt: 2,
          maxHeight: 400
        }}><Table size="small" aria-label="Daily activity" stickyHeader><TableHead><TableRow><TableCell scope="col">Date</TableCell><TableCell scope="col" align="right">Activities</TableCell></TableRow></TableHead><TableBody>{days.map(day => <TableRow key={day}><TableCell component="th" scope="row"><Box component="time" dateTime={day}>{dateText(day)}</Box></TableCell><TableCell align="right">{counts.get(day) || 0}</TableCell></TableRow>)}</TableBody></Table></TableContainer><Box sx={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 1,
          flexWrap: "wrap",
          color: "text.secondary"
        }}><Typography component="small" variant="inherit">{dateText(days[0])}</Typography><Typography component="small" variant="inherit">{dateText(days.at(-1))}</Typography></Box></Paper>
      <Paper component="section" elevation={0} sx={{
        minWidth: 0,
        border: 1,
        borderColor: "divider",
        borderRadius: 2,
        bgcolor: "background.paper",
        p: 2.5
      }}><Box sx={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          flexWrap: "wrap",
          gap: 1.5,
          mb: 1.5
        }}><Typography component="h2" variant="inherit">Learning activity</Typography></Box>{summary.activity.length ? summary.activity.slice(0, 30).map((event, index) => <Box className="list-row" key={index}><Box><Typography component="strong" variant="inherit">{event.title}</Typography><Typography component="small" variant="inherit">{event.type} · {event.source === 'imported' ? 'Imported' : 'Self-reported'}</Typography></Box><Box component="time">{dateText(event.day)}</Box></Box>) : <Box sx={{
          textAlign: "center",
          p: 3,
          color: "text.secondary"
        }}><Box className="empty-icon"><MuiIcon aria-hidden="true" sx={{
              fontSize: 22
            }}>{"edit_note"}</MuiIcon></Box><Typography component="strong" variant="inherit">{"No activities in this range"}</Typography></Box>}</Paper>
    </Box>
  </>;
}
