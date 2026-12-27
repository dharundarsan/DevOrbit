import { Accordion, AccordionSummary, AccordionDetails, Alert, Box, FormControl, InputBase, Button as MuiButton, Chip as MuiChip, Icon as MuiIcon, Link as MuiLink, NativeSelect, Paper, Typography } from '@mui/material';
import { useState } from 'react';
import { Link as RouterLink } from 'react-router-dom';

import { interviewCountdown, interviewRoles, mockScenario, rolePreparation } from '../shared/interview-prep.js';
import { learningTask } from '../shared/learning-flow.js';
import { planTaskProblem } from '../shared/model.js';
import { dateText, useApp, useSubmit } from './ui.jsx';
import './interview-prep.css';

export function InterviewSetup({ today, entry, sessionFocus }) {
  const { state, act } = useApp();
  const profile = state.preferences.interview;
  const [editing, setEditing] = useState(false);
  const [role, setRole] = useState(profile?.role ?? 'Backend engineer');
  const [date, setDate] = useState(profile?.date ?? '');
  const [minutes, setMinutes] = useState(state.preferences.dailyMinutes);
  const save = useSubmit(async () => {
    await act({ type: 'preferences', values: { ...state.preferences, dailyMinutes: Number(minutes), interview: { role, date } } });
    setEditing(false);
  });
  const days = profile && interviewCountdown(profile.date, today);
  const day = entry && sessionFocus?.day;
  const first = day != null && entry.plan.days[day];
  const nextPath = entry ? `/app/plans?run=${entry.id}&view=Today` : `/app/plans?plan=${profile?.role === 'Backend engineer' ? 'backend28' : 'dsa21'}`;
  return <Paper component="section" elevation={0} className="panel interview-setup">
    <Box className="section-title"><Typography component="h2" variant="inherit"><MuiIcon aria-hidden="true" sx={{ fontSize: 19 }}>{'target'}</MuiIcon> Your interview goal</Typography>{profile && <MuiButton variant="text" className="button text" type="submit" onClick={() => setEditing(value => !value)}>{editing ? 'Cancel' : 'Edit interview goal'}</MuiButton>}</Box>
    {!profile || editing ? <Box component="form" className="form-stack" onSubmit={save.submit}>
      <Typography component="p" variant="inherit" className="muted">Make your next session fit the role, your timeline and the time you have.</Typography>
      <Box className="interview-fields"><FormControl component="label" className="field"><Typography component="span" variant="inherit">{"Target role"}</Typography><NativeSelect disableUnderline value={role} onChange={event => setRole(event.target.value)} inputProps={{ "aria-label": "Target role" }}>{interviewRoles.map(item => <option key={item}>{item}</option>)}</NativeSelect></FormControl>
        <FormControl component="label" className="field"><Typography component="span" variant="inherit">{"Interview date"}</Typography><InputBase type="date" required value={date} onChange={event => setDate(event.target.value)} slotProps={{ input: { "min": today } }} /></FormControl>
        <FormControl component="label" className="field"><Typography component="span" variant="inherit">{"Available minutes per day"}</Typography><InputBase type="number" required value={minutes} onChange={event => setMinutes(event.target.value)} slotProps={{ input: { "min": "5", "max": "1440" } }} /></FormControl></Box>
      {save.error ? <Alert severity="error" className="error">{save.error}</Alert> : null}<Box><MuiButton variant="contained" className="button primary" type="submit" disabled={save.pending}>Save interview goal <MuiIcon aria-hidden="true" sx={{ fontSize: 15 }}>{'arrow_forward'}</MuiIcon></MuiButton></Box>
    </Box> : <Box className="interview-next"><Box><Box className="row"><MuiChip size="small" className="badge violet" label={<> {profile.role}</>} /><Typography component="small" variant="inherit">{dateText(profile.date)} · {days < 0 ? 'Update your interview date' : days === 0 ? 'Interview today' : `${days} days to prepare`} · {state.preferences.dailyMinutes} min/day</Typography></Box>
      <Typography component="small" variant="inherit" className="interview-next-label">YOUR NEXT STEP</Typography><Typography component="h2" variant="inherit">{first ? `${sessionFocus.catchUp ? 'Catch up on' : 'Continue'} Day ${day + 1}: ${first.topic}` : 'Start a focused learning plan'}</Typography>
      <Typography component="p" variant="inherit" className="muted">{first ? 'Continue your pinned plan. Learn the concept, attempt the problem, explain it, then revisit it from memory.' : 'Preview a plan, then adopt it to bring its daily activities to Today.'}{days >= 0 && days <= 7 ? ' With the interview close, leave time for a mock and due revision.' : ''}</Typography></Box>
      <MuiButton variant="contained" className="button primary" component={RouterLink} to={nextPath}>{sessionFocus?.session ? 'Resume session' : entry ? 'Continue plan session' : 'Preview your plan'} <MuiIcon aria-hidden="true" sx={{ fontSize: 16 }}>{'arrow_forward'}</MuiIcon></MuiButton></Box>}
  </Paper>;
}

export function RolePreparation() {
  const { state } = useApp();
  const role = state.preferences.interview?.role;
  return <Box className="role-preparation"><Box className="section-title"><Typography component="h2" variant="inherit">{role ? `Prepare for ${role.toLowerCase()} interviews` : 'Build your interview range'}</Typography></Box>
    <Typography component="p" variant="inherit" className="muted">Turn your project experience into clear explanations of decisions, failures and trade-offs.</Typography>
    <Box className="interview-tracks">{rolePreparation(role).map(track => <MuiLink component={RouterLink} underline="none" key={track.title} className="shortcut" to={track.path}><Box component="span"><Typography component="strong" variant="inherit">{track.title}</Typography><Typography component="small" variant="inherit">{track.detail}</Typography></Box><MuiIcon aria-hidden="true" sx={{ fontSize: 16 }}>{'arrow_forward'}</MuiIcon></MuiLink>)}</Box>
  </Box>;
}

export function LearningFlow({ entry, dayIndex }) {
  const { state } = useApp();
  const day = entry.plan.days[dayIndex];
  const studyIndex = day.tasks.findIndex(task => task.kind === 'Study');
  const problemIndex = day.tasks.findIndex(task => task.kind === 'Practice' && planTaskProblem(task));
  if (studyIndex < 0 || problemIndex < 0) return null;
  const study = learningTask(entry.plan, dayIndex, day.tasks[studyIndex]);
  const problem = planTaskProblem(day.tasks[problemIndex]);
  const record = state.practice[problem];
  const revision = state.revision?.items.find(item => item.id === problem && item.status === 'queued');
  const steps = [
    { title: 'Concept', detail: study.title, url: study.url, done: entry.done[`${dayIndex}:${studyIndex}`] },
    { title: 'Problem', detail: day.tasks[problemIndex].title, path: `/app/coding?problem=${problem}`, done: record?.status === 'Solved' || entry.done[`${dayIndex}:${problemIndex}`] },
    { title: 'Explanation', detail: 'Explain the invariant, complexity and one edge case.', path: `/app/coding?section=log&reflect=${problem}&run=${entry.id}&day=${dayIndex}`, done: Boolean(record?.reflection) },
    { title: 'Revision', detail: revision ? 'Recall it from memory in Smart Revision.' : 'Save your explanation to queue a review.', path: revision ? `/app/revision?problem=${problem}&session=due` : undefined, done: Boolean(revision?.history?.length) },
  ];
  return <Box component="ol" className="learning-flow" aria-label="Learning sequence">{steps.map((step, index) => <Box component="li" key={step.title} className={step.done ? 'done' : ''}>
    <Box component="span" className="learning-step-number">{step.done ? <MuiIcon aria-hidden="true" sx={{ fontSize: 14 }}>{'check'}</MuiIcon> : index + 1}</Box><Box><Typography component="strong" variant="inherit">{step.path ? <MuiLink component={RouterLink} underline="none" to={step.path}>{step.title}</MuiLink> : step.url ? <MuiLink underline="none" href={step.url} target="_blank" rel="noopener noreferrer">{step.title}</MuiLink> : step.title}</Typography><Typography component="small" variant="inherit">{step.detail}</Typography></Box>
  </Box>)}</Box>;
}

export function MockInterview() {
  const { state, act } = useApp();
  const role = state.preferences.interview?.role ?? 'Backend engineer';
  const scenario = mockScenario(role);
  const minutes = Math.min(40, state.preferences.dailyMinutes);
  const [reflection, setReflection] = useState('');
  const [saved, setSaved] = useState(false);
  const save = useSubmit(async () => {
    await act({ type: 'note', item: { title: 'Mock interview: ' + scenario.title, tag: 'Mock interview', body: reflection, why: scenario.prompt } });
    setSaved(true);
  });
  return <> <Box component="header" className="page-heading"><Box>{(role) && <Typography component="div" variant="inherit" className="eyebrow">{role}</Typography>}<Typography component="h1" variant="inherit">{"Mock interview"}</Typography><Typography component="p" variant="inherit">{"A self-guided rehearsal. Speak your reasoning aloud and use a timer. Your reflection is self-assessed."}</Typography></Box>{<MuiButton variant="outlined" className="button" component={RouterLink} to="/app/today">Back to Today</MuiButton>}</Box>
    <Box className="stack"><Paper component="section" elevation={0} className="panel"><Box className="section-title"><Typography component="h2" variant="inherit">{scenario.title}</Typography>{<MuiChip size="small" className="badge" label={<> {minutes} min</>} />}</Box><Typography component="p" variant="inherit">{scenario.prompt}</Typography>
      <Box component="ol" className="mock-agenda"><Box component="li">Clarify requirements and outline the approach · {Math.max(1, Math.round(minutes * .2))} min</Box><Box component="li">Sketch the solution and walk through a failure case · {Math.max(1, Math.round(minutes * .5))} min</Box><Box component="li">Explain trade-offs and reflect · {minutes - Math.max(1, Math.round(minutes * .2)) - Math.max(1, Math.round(minutes * .5))} min</Box></Box>
      <Accordion><AccordionSummary expandIcon={<MuiIcon aria-hidden="true">{'expand_more'}</MuiIcon>}>Interviewer follow-up</AccordionSummary><AccordionDetails sx={{ p: 0 }}><Typography component="p" variant="inherit">{scenario.followup}</Typography></AccordionDetails></Accordion></Paper>
      <Paper component="section" elevation={0} className="panel">{saved ? <Box role="status"><Typography component="h2" variant="inherit">Reflection saved to Knowledge Vault</Typography><Typography component="p" variant="inherit">Turn the weakest part of your answer into a recall card for your next revision.</Typography><Box className="row"><MuiButton variant="outlined" className="button" component={RouterLink} to="/app/vault">Open reflection</MuiButton><MuiButton variant="outlined" className="button" component={RouterLink} to="/app/revision?view=flashcards">Create a revision card</MuiButton></Box></Box> : <Box component="form" className="form-stack" onSubmit={save.submit}><FormControl component="label" className="field"><Typography component="span" variant="inherit">{"Your mock reflection"}</Typography><InputBase multiline required rows={6} placeholder="What did you explain well? Which assumption, edge case or trade-off needs work?" value={reflection} onChange={event => setReflection(event.target.value)} slotProps={{ input: { "maxLength": 10000 } }} /></FormControl>{save.error ? <Alert severity="error" className="error">{save.error}</Alert> : null}<Box><MuiButton variant="contained" className="button primary" type="submit" disabled={save.pending}>Save mock reflection</MuiButton></Box></Box>}</Paper></Box>
  </>;
}
