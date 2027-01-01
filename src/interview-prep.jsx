import {Voice,useRecording} from './voice/Voice.jsx';
import {SpokenInterview} from './voice/SpokenInterview.jsx';
import { Accordion, AccordionSummary, AccordionDetails, Alert, Box, Button as MuiButton, Chip as MuiChip, Icon as MuiIcon, Paper, Typography, TextField } from '@mui/material';
import { useState } from 'react';
import { Link as RouterLink } from 'react-router-dom';
import { interviewCountdown, interviewRoles, mockScenario } from '../shared/interview-prep.js';
import { learningTask } from '../shared/learning-flow.js';
import { planTaskProblem } from '../shared/model.js';
import { dateText, useApp, useSubmit } from './ui.jsx';
import './interview-prep.css';
export function InterviewSetup({
  today,
  entry,
  sessionFocus
}) {
  const {
    state,
    act
  } = useApp();
  const profile = state.preferences.interview;
  const [editing, setEditing] = useState(false);
  const [role, setRole] = useState(profile?.role ?? 'Backend engineer');
  const [date, setDate] = useState(profile?.date ?? '');
  const [minutes, setMinutes] = useState(state.preferences.dailyMinutes);
  const save = useSubmit(async () => {
    await act({
      type: 'preferences',
      values: {
        ...state.preferences,
        dailyMinutes: Number(minutes),
        interview: {
          role,
          date
        }
      }
    });
    setEditing(false);
  });
  const days = profile && interviewCountdown(profile.date, today);
  const day = entry && sessionFocus?.day;
  const first = day != null && entry.plan.days[day];
  const nextPath = entry ? `/app/plans?run=${entry.id}&view=Today` : `/app/plans?plan=${profile?.role === 'Backend engineer' ? 'backend28' : 'dsa21'}`;
  return <Paper component="section" elevation={0} className="interview-setup" sx={{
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
    }}><Typography component="h2" variant="inherit"><MuiIcon aria-hidden="true" sx={{
          fontSize: 19
        }}>{'target'}</MuiIcon> Your interview goal</Typography>{profile && <MuiButton variant="text" type="button" onClick={() => setEditing(value => !value)}>{editing ? 'Cancel' : 'Edit interview goal'}</MuiButton>}</Box>
    {!profile || editing ? <Box component="form" onSubmit={save.submit} sx={{
      display: "grid",
      gap: 1.75
    }}>
      <Typography component="p" variant="inherit" sx={{
        color: "text.secondary"
      }}>Make your next session fit the role, your timeline and the time you have.</Typography>
      <Box className="interview-fields"><TextField value={role} onChange={event => setRole(event.target.value)} slotProps={{
          htmlInput: {
            "aria-label": "Target role"
          },
          inputLabel: { shrink: true },
          select: {
            native: true
          }
        }} label="Target role" size="small" fullWidth={true} select={true} sx={[{
          minWidth: 0
        }, {
          minWidth: 0
        }]}>{interviewRoles.map(item => <option key={item}>{item}</option>)}</TextField>
        <TextField type="date" required value={date} onChange={event => setDate(event.target.value)} slotProps={{
          htmlInput: {
            "min": today,
            "aria-label": "Interview date"
          },
          inputLabel: {
            shrink: true
          }
        }} label={"Interview date"} fullWidth size="small" sx={{
          minWidth: 0
        }} />
        <TextField type="number" required value={minutes} onChange={event => setMinutes(event.target.value)} slotProps={{
          htmlInput: {
            "min": "5",
            "max": "1440",
            "aria-label": "Available minutes per day"
          }
        }} label={"Available minutes per day"} fullWidth size="small" sx={{
          minWidth: 0
        }} /></Box>
      {save.error ? <Alert severity="error" className="error">{save.error}</Alert> : null}<Box><MuiButton variant="contained" type="submit" disabled={save.pending}>Save interview goal <MuiIcon aria-hidden="true" sx={{
            fontSize: 15
          }}>{'arrow_forward'}</MuiIcon></MuiButton></Box>
    </Box> : <Box className="interview-next"><Box><Box sx={{
          display: "flex",
          alignItems: "center",
          gap: 1,
          flexWrap: "wrap"
        }}><MuiChip size="small" label={<> {profile.role}</>} color="primary" /><Typography component="small" variant="inherit">{dateText(profile.date)} · {days < 0 ? 'Update your interview date' : days === 0 ? 'Interview today' : `${days} days to prepare`} · {state.preferences.dailyMinutes} min/day</Typography></Box>
      <Typography component="small" variant="inherit" className="interview-next-label">YOUR NEXT STEP</Typography><Typography component="h2" variant="inherit">{first ? `${sessionFocus.catchUp ? 'Catch up on' : 'Continue'} Day ${day + 1}: ${first.topic}` : 'Start a focused learning plan'}</Typography>
      <Typography component="p" variant="inherit" sx={{
          color: "text.secondary"
        }}>{first ? 'Continue your pinned plan. Learn the concept, attempt the problem, explain it, then revisit it from memory.' : 'Preview a plan, then adopt it to bring its daily activities to Today.'}{days >= 0 && days <= 7 ? ' With the interview close, leave time for a mock and due revision.' : ''}</Typography></Box>
      <MuiButton variant="contained" component={RouterLink} to={nextPath}>{sessionFocus?.session ? 'Resume session' : entry ? 'Continue plan session' : 'Preview your plan'} <MuiIcon aria-hidden="true" sx={{
          fontSize: 16
        }}>{'arrow_forward'}</MuiIcon></MuiButton></Box>}
  </Paper>;
}
export function learningSequence(state, entry, dayIndex) {
  const day = entry.plan.days[dayIndex];
  const studyIndex = day.tasks.findIndex(task => task.kind === 'Study');
  const problemIndex = day.tasks.findIndex(task => task.kind === 'Practice' && planTaskProblem(task));
  if (studyIndex < 0 || problemIndex < 0) return [];
  const study = learningTask(entry.plan, dayIndex, day.tasks[studyIndex]);
  const problem = planTaskProblem(day.tasks[problemIndex]);
  const record = state.practice[problem];
  const revision = state.revision?.items.find(item => item.id === problem && item.status === 'queued');
  const steps = [{
    title: 'Concept',
    detail: study.title,
    url: study.url,
    done: entry.done[`${dayIndex}:${studyIndex}`]
  }, {
    title: 'Problem',
    detail: day.tasks[problemIndex].title,
    path: `/app/coding?problem=${problem}`,
    done: record?.status === 'Solved' || entry.done[`${dayIndex}:${problemIndex}`]
  }, {
    title: 'Explanation',
    detail: 'Explain the invariant, complexity and one edge case.',
    path: `/app/coding?section=log&reflect=${problem}&run=${entry.id}&day=${dayIndex}`,
    done: Boolean(record?.reflection)
  }, {
    title: 'Revision',
    detail: revision ? 'Recall it from memory in Smart Revision.' : 'Save your explanation to queue a review.',
    path: revision ? `/app/revision?problem=${problem}&session=due` : undefined,
    done: Boolean(revision?.history?.length)
  }];
  return steps;
}
export function MockInterview() {
  const {
    state,
    act
  } = useApp();
  const role = state.preferences.interview?.role ?? 'Backend engineer';
  const scenario = mockScenario(role);
  const minutes = Math.min(40, state.preferences.dailyMinutes);
  const [spoken,setSpoken]=useState(false);
  const recording=useRecording();
  const [reflection, setReflection] = useState('');
  const [saved, setSaved] = useState(false);
  const save = useSubmit(async () => {
    await act({
      type: 'note',
      item: {
        title: 'Mock interview: ' + scenario.title,
        tag: 'Mock interview',
        body: reflection,
        why: scenario.prompt
      }
    });
    setSaved(true);
  });
  if(spoken)return <SpokenInterview role={role} minutes={minutes} onExit={()=>setSpoken(false)}/>;
  return <> <Box component="header" className="page-heading"><Box>{role && <Typography component="div" variant="inherit" className="eyebrow">{role}</Typography>}<Typography component="h1" variant="inherit">{"Mock interview"}</Typography><Typography component="p" variant="inherit">{"A self-guided rehearsal. Speak your reasoning aloud and use a timer. Your reflection is self-assessed."}</Typography></Box>{<MuiButton variant="outlined" component={RouterLink} to="/app/today">Back to Today</MuiButton>}</Box>
    <div className="voice-card voice-choice"><div><h2>Spoken interview</h2><p>Practise five answers aloud or by typing. Review your transcript and request optional AI feedback.</p></div><MuiButton disabled={recording} variant="contained" onClick={()=>setSpoken(true)}>Start spoken interview</MuiButton></div>
    <h2>Self-guided practice</h2>
    <Box sx={{
      display: "grid",
      alignContent: "start",
      gap: 2,
      minWidth: 0
    }}><Paper component="section" elevation={0} sx={{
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
        }}><Typography component="h2" variant="inherit">{scenario.title}</Typography>{<MuiChip size="small" label={<> {minutes} min</>} />}</Box><Typography component="p" variant="inherit">{scenario.prompt}</Typography>
      <Box component="ol" className="mock-agenda"><Box component="li">Clarify requirements and outline the approach · {Math.max(1, Math.round(minutes * .2))} min</Box><Box component="li">Sketch the solution and walk through a failure case · {Math.max(1, Math.round(minutes * .5))} min</Box><Box component="li">Explain trade-offs and reflect · {minutes - Math.max(1, Math.round(minutes * .2)) - Math.max(1, Math.round(minutes * .5))} min</Box></Box>
      <Accordion><AccordionSummary expandIcon={<MuiIcon aria-hidden="true">{'expand_more'}</MuiIcon>}>Interviewer follow-up</AccordionSummary><AccordionDetails sx={{
            p: 0
          }}><Typography component="p" variant="inherit">{scenario.followup}</Typography></AccordionDetails></Accordion></Paper>
      <Paper component="section" elevation={0} sx={{
        minWidth: 0,
        border: 1,
        borderColor: "divider",
        borderRadius: 2,
        bgcolor: "background.paper",
        p: 2.5
      }}>{saved ? <Box role="status"><Typography component="h2" variant="inherit">Reflection saved to Knowledge Vault</Typography><Typography component="p" variant="inherit">Turn the weakest part of your answer into a recall card for your next revision.</Typography><Box sx={{
            display: "flex",
            alignItems: "center",
            gap: 1,
            flexWrap: "wrap"
          }}><MuiButton variant="outlined" component={RouterLink} to="/app/vault">Open reflection</MuiButton><MuiButton variant="outlined" component={RouterLink} to="/app/revision?view=flashcards">Create a revision card</MuiButton></Box></Box> : <Box component="form" onSubmit={recording?e=>e.preventDefault():save.submit} sx={{
          display: "grid",
          gap: 1.75
        }}><TextField multiline required rows={6} placeholder="What did you explain well? Which assumption, edge case or trade-off needs work?" value={reflection} onChange={event => setReflection(event.target.value)} slotProps={{
            htmlInput: {
              "maxLength": 10000,
              "aria-label": "Your mock reflection"
            }
          }} label={"Your mock reflection"} fullWidth size="small" sx={{
            minWidth: 0
          }} /><Voice value={reflection} onChange={setReflection} label="Dictate reflection" disabled={save.pending}/>{save.error ? <Alert severity="error" className="error">{save.error}</Alert> : null}<Box><MuiButton variant="contained" type="submit" disabled={save.pending||recording}>Save mock reflection</MuiButton></Box></Box>}</Paper></Box>
  </>;
}
