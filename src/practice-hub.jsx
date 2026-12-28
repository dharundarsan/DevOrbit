import { Alert, Box, Checkbox, LinearProgress, Button as MuiButton, Chip as MuiChip, Icon as MuiIcon, Paper, ToggleButton, ToggleButtonGroup, Typography, TextField, FormControlLabel } from '@mui/material';
import { Link as RouterLink } from 'react-router-dom';
import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { curatedPlans } from '../shared/catalog.js';
import { planDayAccess, planSchedule, planTaskProblem } from '../shared/model.js';
import { drills, drillModes, emptyReflection, practiceRows, practicePlanStats, practiceSubmissions, practiceSections, practiceTarget } from '../shared/practice-experience.js';
import { useApp, useSubmit } from './ui.jsx';
import { CodingTracker, PracticeSync } from './learning.jsx';
import { MockInterview } from './interview-prep.jsx';
import { planDisplayTitle, planDurationNote } from '../shared/learning-flow.js';
import { planSessionFocus, taskIdentity } from '../shared/planning.js';
import './plans.css';
import './practice.css';
function Reflection({
  target,
  onClose
}) {
  const {
    act
  } = useApp();
  const [value, setValue] = useState({
    ...emptyReflection,
    ...target,
    ...target.reflection
  });
  const [queue, setQueue] = useState(Boolean(target.revision || target.queueRevision));
  const change = (key, next) => setValue(previous => ({
    ...previous,
    [key]: next
  }));
  const form = useSubmit(async () => {
    await act({
      type: 'practice-reflection',
      id: target.id,
      values: value
    });
    if (queue && !target.revision) await act({
      type: 'revision-add',
      id: target.id,
      title: value.title
    });
    if (target.planReview) await act(target.planReview);
    onClose();
  });
  return <Paper component="section" elevation={0} className="reflection-panel" sx={{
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
    }}><Typography component="h2" variant="inherit">Post-solve reflection</Typography>{<MuiButton variant="outlined" type="button" onClick={onClose}>Close</MuiButton>}</Box><Box component="form" onSubmit={form.submit} sx={{
      display: "grid",
      gap: 1.75
    }}><TextField required value={value.title} onChange={e => change('title', e.target.value)} slotProps={{
        htmlInput: {
          "maxLength": 240,
          "aria-label": "Problem title"
        }
      }} label={"Problem title"} fullWidth size="small" sx={{
        minWidth: 0
      }} />{value.url && <MuiButton variant="outlined" href={value.url} target="_blank" rel="noopener noreferrer">Open problem<MuiIcon aria-hidden="true" sx={{
          fontSize: 13
        }}>{'open_in_new'}</MuiIcon></MuiButton>}
    {[['pattern', 'Core pattern'], ['invariant', 'Pattern / invariant']].map(([key, label]) => <TextField value={value[key]} onChange={e => change(key, e.target.value)} slotProps={{
        htmlInput: {
          "maxLength": key === 'pattern' ? 120 : 1000,
          "aria-label": label
        }
      }} key={key} label={label} fullWidth size="small" sx={{
        minWidth: 0
      }} />)}
    <Box sx={{
        display: "grid",
        gridTemplateColumns: {
          xs: "minmax(0,1fr)",
          sm: "repeat(2,minmax(0,1fr))"
        },
        gap: 1.5
      }}>{[['time', 'Time complexity'], ['space', 'Space complexity']].map(([key, label]) => <TextField value={value[key]} placeholder="O(n)" onChange={e => change(key, e.target.value)} slotProps={{
          htmlInput: {
            "maxLength": 120,
            "aria-label": label
          }
        }} key={key} label={label} fullWidth size="small" sx={{
          minWidth: 0
        }} />)}</Box>
    <TextField multiline value={value.gotcha} onChange={e => change('gotcha', e.target.value)} slotProps={{
        htmlInput: {
          "aria-label": "Key edge case / gotcha",
          "maxLength": 1500
        }
      }} label={"Key edge case / gotcha"} fullWidth size="small" sx={{
        minWidth: 0
      }} /><TextField value={value.struggle} onChange={e => change('struggle', e.target.value)} slotProps={{
        htmlInput: {
          "aria-label": "Initial struggle tag"
        },
        inputLabel: { shrink: true },
        select: {
          native: true
        }
      }} label="Initial struggle tag" size="small" fullWidth={true} select={true} sx={[{
        minWidth: 0
      }, {
        minWidth: 0
      }]}>{['Solved solo', 'Needed hint', 'Looked up'].map(text => <option key={text}>{text}</option>)}</TextField><FormControlLabel control={<Checkbox size="small" checked={queue} disabled={Boolean(target.revision)} onChange={e => setQueue(e.target.checked)} />} label={"Include in Smart Revision"} sx={{
        m: 0,
        alignItems: "center",
        gap: 1,
        "& .MuiFormControlLabel-label": {
          minWidth: 0
        }
      }} />{form.error ? <Alert severity="error" className="error">{form.error}</Alert> : null}<MuiButton variant="contained" type="submit" disabled={form.pending}>Save reflection</MuiButton></Box></Paper>;
}
function Drill({
  mode,
  setMode
}) {
  const {
    act
  } = useApp();
  const drill = drills.find(item => item.mode === mode) || drills[0];
  const [selected, setSelected] = useState(null);
  const [complexity, setComplexity] = useState(null);
  const [revealed, setRevealed] = useState(false);
  const [promote, setPromote] = useState(false);
  const correct = selected === drill.answer && (mode !== 'Pattern ID' || complexity === 0);
  const choose = index => {
    setSelected(index);
    setRevealed(false);
  };
  const submit = useSubmit(async () => {
    if (promote) {
      await act({
        type: 'practice-reflection',
        id: 'drill-' + drill.id,
        solved: false,
        values: {
          ...emptyReflection,
          title: drill.title,
          pattern: mode,
          invariant: drill.explanation,
          time: drill.complexity,
          struggle: selected === drill.answer && (mode !== 'Pattern ID' || complexity === 0) ? 'Solved solo' : 'Needed hint'
        }
      });
      await act({
        type: 'revision-add',
        id: 'drill-' + drill.id,
        title: drill.title
      });
    }
    setRevealed(true);
  });
  return <><ToggleButtonGroup exclusive aria-label="Drill modes" value={mode} onChange={(_, next) => {
      if (next !== null) setMode(next);
    }} sx={{
      display: "flex",
      maxWidth: "100%",
      overflowX: "auto",
      mb: 2
    }}>{drillModes.map(item => {
        const [key, label] = Array.isArray(item) ? item : [item, item];
        return <ToggleButton key={key} value={key} className={key === mode ? " selected" : ""}>{label}</ToggleButton>;
      })}</ToggleButtonGroup><Box className="practice-split"><Paper component="section" elevation={0} className="drill-question" sx={{
        minWidth: 0,
        border: 1,
        borderColor: "divider",
        borderRadius: 2,
        bgcolor: "background.paper",
        p: 2.5
      }}>
    <Box sx={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 1,
          flexWrap: "wrap"
        }}><MuiChip size="small" label={<> {mode} · {drill.minutes} min</>} color="primary" /><MuiIcon aria-hidden="true" sx={{
            fontSize: 20
          }}>{'target'}</MuiIcon></Box><Typography component="h2" variant="inherit">{drill.title}</Typography><Typography component="p" variant="inherit">{drill.prompt}</Typography>
    <Typography component="strong" variant="inherit">Select the {mode === 'Pattern ID' ? 'core pattern' : 'best answer'}</Typography>
    <Box className="drill-choices">{drill.choices.map((choice, index) => <ToggleButton value="toggle" type="button" key={choice} selected={selected === index} onClick={() => choose(index)} color={selected === index ? index === drill.answer ? 'success' : 'error' : 'standard'} sx={{
            width: '100%',
            minHeight: 60,
            p: 2,
            justifyContent: 'flex-start',
            textAlign: 'left'
          }}>{selected === index && (index === drill.answer ? <MuiIcon aria-hidden="true" sx={{
              fontSize: 16
            }}>{'check'}</MuiIcon> : <Box component="span" aria-hidden="true">×</Box>)}{choice}</ToggleButton>)}</Box>
    <Box aria-live="polite" aria-atomic="true">{selected !== null && <Typography component="p" variant="inherit" className={'drill-verdict ' + (selected === drill.answer ? 'right' : 'wrong')}>{selected === drill.answer ? mode === 'Pattern ID' ? 'Correct pattern. Now check the complexity.' : 'Correct answer.' : 'Incorrect answer. Try another choice, or reveal the explanation.'}</Typography>}</Box>
    {mode === 'Pattern ID' && <><Typography component="strong" variant="inherit">Target complexity</Typography><Box sx={{
            display: "flex",
            alignItems: "center",
            gap: 1,
            flexWrap: "wrap"
          }}>{['O(n) / O(n)', 'O(n log n) / O(1)', 'O(n²) / O(1)'].map((item, index) => <ToggleButton value="toggle" type="button" key={item} selected={complexity === index} onClick={() => {
              setComplexity(index);
              setRevealed(false);
            }} color={complexity === index ? index === 0 ? "success" : "error" : "standard"} sx={{
              width: '100%',
              minHeight: 60,
              p: 2,
              justifyContent: 'flex-start',
              textAlign: 'left'
            }}>{item}</ToggleButton>)}</Box><Box aria-live="polite" aria-atomic="true">{complexity !== null && <Typography component="p" variant="inherit" className={'drill-verdict ' + (complexity === 0 ? 'right' : 'wrong')}>{complexity === 0 ? 'Correct complexity.' : 'Incorrect complexity. Count how often each index is pushed and popped.'}</Typography>}</Box></>}
    <FormControlLabel control={<Checkbox size="small" checked={promote} onChange={e => setPromote(e.target.checked)} />} label={"Promote tricky drills to Smart Revision"} sx={{
          m: 0,
          alignItems: "center",
          gap: 1,
          "& .MuiFormControlLabel-label": {
            minWidth: 0
          }
        }} />{submit.error ? <Alert severity="error" className="error">{submit.error}</Alert> : null}
    {revealed ? <Box className="drill-breakdown" role="status"><Typography component="strong" variant="inherit">{correct ? 'Correct approach' : 'Incorrect — review the explanation'}</Typography><Typography component="p" variant="inherit">{drill.explanation}</Typography><Typography component="small" variant="inherit">{drill.complexity}</Typography></Box> : <MuiButton variant="contained" type="button" disabled={selected === null || mode === 'Pattern ID' && complexity === null || submit.pending} onClick={submit.submit}>Reveal breakdown</MuiButton>}
    {selected !== null && <MuiButton variant="text" type="button" onClick={() => {
          setSelected(null);
          setComplexity(null);
          setRevealed(false);
        }}>Try again</MuiButton>}
  </Paper><Paper component="section" elevation={0} sx={{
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
        }}><Typography component="h2" variant="inherit">Up next in drills</Typography></Box>{drills.filter(item => item.mode !== mode).map(item => <MuiButton type="button" key={item.id} onClick={() => setMode(item.mode)} sx={{
          display: "grid",
          gap: 1.25,
          width: "100%",
          textAlign: "left",
          borderBottom: 1,
          borderColor: "divider",
          py: 2.5,
          "& small": {
            color: "text.secondary"
          }
        }}><Typography component="small" variant="inherit">{item.mode} · {item.minutes} min</Typography><Typography component="strong" variant="inherit">{item.title}</Typography><MuiIcon aria-hidden="true" sx={{
            fontSize: 16
          }}>{'arrow_forward'}</MuiIcon></MuiButton>)}</Paper></Box></>;
}
export function PracticeHub() {
  const {
    state,
    act
  } = useApp();
  const [params, setParams] = useSearchParams();
  const section = params.get('section') || 'overview';
  const setSection = value => setParams({
    section: value
  });
  const [input, setInput] = useState('');
  const [target, setTarget] = useState(null);
  const [error, setError] = useState('');
  const [pattern, setPattern] = useState('');
  const [revision, setRevision] = useState('');
  const [difficulty, setDifficulty] = useState('');
  const [mode, setMode] = useState(() => drills.find(item => item.id === params.get('drill'))?.mode ?? 'Pattern ID');
  const [onlyUnqueued, setOnlyUnqueued] = useState(false);
  const reflectionId = params.get('reflect');
  const reflectionRun = params.get('run');
  const reflectionDay = params.get('day');
  useEffect(() => {
    if (reflectionId) {
      try {
        const linked = practiceTarget('https://leetcode.com/problems/' + reflectionId + '/');
        const entry = state.enrollments.find(item => item.id === reflectionRun);
        const day = reflectionDay === null ? -1 : Number(reflectionDay);
        const tasks = entry?.plan.days[day]?.tasks ?? [];
        const task = tasks.findIndex(item => item.kind === 'Review' && item.title === 'Explain the invariant, time/space complexity, and one edge case');
        const editable = entry && planDayAccess(entry.plan, day, planSchedule(entry, state.preferences.timezone).currentDay) === 'editable';
        const planReview = editable && task >= 0 && tasks.some(item => planTaskProblem(item) === linked.id) && !entry.done[`${day}:${task}`] ? {
          type: 'plan-task',
          id: entry.id,
          day,
          task,
          taskId: taskIdentity(entry, day, task),
          completed: true
        } : undefined;
        setTarget({
          ...(practiceRows(state).find(row => row.id === linked.id) ?? linked),
          queueRevision: true,
          planReview
        });
      } catch (failure) {
        setError(failure.message);
      }
    }
  }, [reflectionId, reflectionRun, reflectionDay]);
  const rows = practiceRows(state);
  const due = rows.filter(item => item.due);
  const pinned = state.enrollments.find(item => item.id === state.activePlan);
  const filtered = rows.filter(item => (!pattern || item.pattern === pattern) && (!difficulty || item.difficulty === difficulty) && (!revision || (revision === 'Due now' ? item.due : revision === 'Queued' ? item.revision : !item.revision)));
  const enrollPlan = useSubmit(async entry => {
    for (const row of practicePlanStats(state, entry).completed) await act({
      type: 'revision-add',
      id: row.id,
      title: row.title
    });
  });
  const queue = useSubmit(async row => act({
    type: 'revision-add',
    id: row.id,
    title: row.title
  }, {
    message: 'Added to Smart Revision.'
  }));
  const quickLog = event => {
    event.preventDefault();
    try {
      const next = practiceTarget(input);
      setTarget(rows.find(row => row.id === next.id) || next);
      setError('');
      setSection('log');
    } catch (error) {
      setError(error.message);
    }
  };
  if (params.has('problem') || params.has('view') || params.has('sync')) return <CodingTracker />;
  if (section === 'mock') return <MockInterview />;
  const titles = {
    overview: ['Practice', 'Apply concepts, log external solves in seconds, and turn patterns into lasting recall.'],
    log: ['Problem & pattern log', 'Track external solves by pattern and reflection, without maintaining a spreadsheet.'],
    drills: ['Quick drills', 'Train pattern recognition, complexity judgment, and debugging in 3–5 minutes—no IDE required.'],
    plans: ['Practice plans', 'Follow pattern-first roadmaps tied to your DevOrbit plans.'],
    progress: ['LeetCode progress', 'Track your linked LeetCode solved counts and past submissions.']
  };
  const title = titles[section] || titles.overview;
  return <Box className={"plans-redesign practice-redesign practice-" + section}><> <Box component="header" className="page-heading"><Box><Typography component="h1" variant="inherit">{title[0]}</Typography>{title[1] && <Typography component="p" variant="inherit">{title[1]}</Typography>}</Box>{<Box sx={{
          display: "flex",
          alignItems: "center",
          gap: 1,
          flexWrap: "wrap"
        }}><MuiChip size="small" label={<> {rows.length} logged problems</>} /></Box>}</Box><ToggleButtonGroup exclusive aria-label="Practice sections" value={section} onChange={(_, next) => {
        if (next !== null) setSection(next);
      }} sx={{
        display: "flex",
        maxWidth: "100%",
        overflowX: "auto",
        mb: 2
      }}>{practiceSections.map(([key, title]) => [key, key === 'log' ? <><Box component="span" className="desktop-label">Problem & Pattern Log</Box><Box component="span" className="mobile-label">Problem Log</Box></> : key === 'plans' ? <><Box component="span" className="desktop-label">Practice Plans</Box><Box component="span" className="mobile-label">Plans</Box></> : title]).map(item => {
          const [key, label] = Array.isArray(item) ? item : [item, item];
          return <ToggleButton key={key} value={key} sx={{ "&.MuiToggleButton-root": { minWidth: "min-content", px: { xs: 0.75, sm: 1.5 }, "@media(max-width:359px)": { flexShrink: 0, whiteSpace: "nowrap", px: 1.5 } } }} className={key === section ? " selected" : ""}>{label}</ToggleButton>;
        })}</ToggleButtonGroup><Box className="practice-content" sx={{
        display: "grid",
        alignContent: "start",
        gap: 2,
        minWidth: 0
      }}>{queue.error ? <Alert severity="error" className="error">{queue.error}</Alert> : null}
    {section === 'overview' && <>
      <Paper component="section" elevation={0} className="quick-log" sx={{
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
            }}><Typography component="h2" variant="inherit"><MuiIcon aria-hidden="true" sx={{
                  fontSize: 18
                }}>{'code'}</MuiIcon> 10-second quick log</Typography>{<Typography component="small" variant="inherit" sx={{
                color: "text.secondary"
              }}>Paste any LeetCode, NeetCode, Codeforces, or custom URL—duplicates auto-merge.</Typography>}</Box><Box component="form" id="practice-quick-log" onSubmit={quickLog} sx={{
              display: "flex",
              alignItems: "center",
              gap: 1,
              flexWrap: "wrap"
            }}><TextField placeholder="Paste problem URL or type title (e.g., Daily Temperatures)" value={input} onChange={e => setInput(e.target.value)} required slotProps={{
                htmlInput: {
                  "aria-label": "Problem URL or title"
                }
              }} label="Problem URL or title" size="small" fullWidth={true} className="search-field" sx={{
                minWidth: 0
              }} /><MuiButton variant="contained" type="submit">Log & reflect</MuiButton></Box>{error ? <Alert severity="error" className="error">{error}</Alert> : null}<Box className="recent-patterns" sx={{
              display: "flex",
              alignItems: "center",
              gap: 1,
              flexWrap: "wrap"
            }}><Typography component="small" variant="inherit">Recent patterns:</Typography>{[...new Set(rows.map(item => item.pattern))].slice(0, 4).map(item => <MuiButton variant="text" type="button" key={item} onClick={() => {
                setPattern(item);
                setSection('log');
              }}>{item}</MuiButton>)}</Box></Paper>
      <Box className="practice-revision-banner" sx={{ "& .MuiButton-root": { "@media(max-width:420px)": { width: "100%" } } }}><Box component="span" className="feature-icon"><MuiIcon aria-hidden="true" sx={{
                fontSize: 19
              }}>{'restart_alt'}</MuiIcon></Box><Box><Typography component="strong" variant="inherit">{due.length ? due.length + (due.length === 1 ? ' practice problem due' : ' practice problems due') : 'Today’s reading is ready'}</Typography><Typography component="p" variant="inherit">Read a concept or review your practice in a short round.</Typography></Box><MuiButton variant="outlined" component={RouterLink} to="/app/revision">Daily revision <MuiIcon aria-hidden="true" sx={{
                fontSize: 16
              }}>{'arrow_forward'}</MuiIcon></MuiButton></Box>
      <Box className="practice-overview-columns"><Box className="practice-overview-main" sx={{
              display: "grid",
              alignContent: "start",
              gap: 2,
              minWidth: 0
            }}>
        {pinned ? state.enrollments.filter(entry => entry.id === state.activePlan).map(entry => {
                const focus = planSessionFocus(state, entry);
                const stats = practicePlanStats(state, entry);
                return <Paper component="section" elevation={0} className="practice-plan-card" key={entry.id} sx={{
                  minWidth: 0,
                  border: 1,
                  borderColor: "divider",
                  borderRadius: 2,
                  bgcolor: "background.paper",
                  p: 2.5
                }}><Box sx={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    gap: 1,
                    flexWrap: "wrap"
                  }}><Box component="span" className="practice-plan-label"><Box component="i" />{entry.id === state.activePlan ? 'Active practice plan' : 'Practice plan'}</Box><Typography component="small" variant="inherit">Day {focus.day + 1} of {entry.plan.days.length}</Typography></Box><Box className="practice-plan-heading" sx={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    gap: 1,
                    flexWrap: "wrap"
                  }}><Box><Typography component="h2" variant="inherit">{planDisplayTitle(entry.plan)}</Typography><Typography component="p" variant="inherit">{focus.catchUp ? 'Catch-up' : 'Next'} pattern focus: {entry.plan.days[focus.day].topic}</Typography></Box><MuiButton variant="outlined" component={RouterLink} to={'/app/plans?run=' + entry.id}>Open plan <MuiIcon aria-hidden="true" sx={{
                        fontSize: 16
                      }}>{'arrow_forward'}</MuiIcon></MuiButton></Box>
      {planDurationNote(entry.plan) && <Typography component="p" variant="inherit" className="plan-duration-note">{planDurationNote(entry.plan)}</Typography>}
      <Box className="practice-plan-stats"><Typography component="strong" variant="inherit">{stats.practiced}<Typography component="small" variant="inherit">Practiced</Typography></Typography><Typography component="strong" variant="inherit">{stats.queued}<Typography component="small" variant="inherit">In revision</Typography></Typography><Typography component="strong" variant="inherit">{stats.due}<Typography component="small" variant="inherit">Due today</Typography></Typography></Box>{stats.completed.length > 0 && <MuiButton variant="outlined" type="button" disabled={enrollPlan.pending} onClick={() => enrollPlan.submit(entry)}>Enroll completed in Revision</MuiButton>}{enrollPlan.error ? <Alert severity="error" className="error">{enrollPlan.error}</Alert> : null}</Paper>;
              }) : <Paper component="section" elevation={0} sx={{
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
                }}><Typography component="h2" variant="inherit">Active practice plan</Typography></Box><Box sx={{
                  textAlign: "center",
                  p: 3,
                  color: "text.secondary"
                }}><Typography component="strong" variant="inherit">{"Choose your next learning track"}</Typography><Typography component="p" variant="inherit">{"Pin a plan to bring its daily practice here."}</Typography>{<MuiButton variant="outlined" component={RouterLink} to="/app/plans?tab=Discover+plans">Explore practice plans</MuiButton>}</Box></Paper>}
        <Box component="section"><Box sx={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  flexWrap: "wrap",
                  gap: 1.5,
                  mb: 1.5
                }}><Typography component="h2" variant="inherit">Suggested 3–5 min drills</Typography>{<MuiButton variant="text" type="button" onClick={() => setSection('drills')}>All drill modes</MuiButton>}</Box><Box className="mobile-drill-rail" sx={{
                  display: "grid",
                  gap: 2,
                  alignItems: "start",
                  gridTemplateColumns: {
                    xs: "minmax(0,1fr)",
                    sm: "repeat(2,minmax(0,1fr))",
                    lg: "repeat(2,minmax(0,1fr))"
                  }
                }}>{[drills[0], drills[2]].map(item => <Paper component="section" elevation={0} className="suggested-drill" key={item.id} sx={{
                    minWidth: 0,
                    border: 1,
                    borderColor: "divider",
                    borderRadius: 2,
                    bgcolor: "background.paper",
                    p: 2.5
                  }}><Box sx={{
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                      gap: 1,
                      flexWrap: "wrap"
                    }}><MuiChip size="small" label={<> {item.mode}</>} /><Typography component="small" variant="inherit">{item.minutes} min</Typography></Box><Typography component="h2" variant="inherit">{item.mode === 'Pattern ID' ? 'Monotonic Stack vs. Sliding Window' : 'Which input breaks this LRU eviction?'}</Typography><Typography component="p" variant="inherit">{item.mode === 'Pattern ID' ? 'Pick the invariant from constraints and recognize the right approach.' : 'Spot the concurrency & edge-case bug in a cache design.'}</Typography><MuiButton variant="outlined" type="button" onClick={() => {
                      setMode(item.mode);
                      setSection('drills');
                    }}>▷ Start {item.mode === 'Pattern ID' ? 'pattern drill' : 'bug spot'}</MuiButton></Paper>)}</Box></Box>
        <Box component="section" className="overview-log"><Box sx={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  flexWrap: "wrap",
                  gap: 1.5,
                  mb: 1.5
                }}><Typography component="h2" variant="inherit">Recent practice log</Typography>{<MuiButton variant="text" type="button" onClick={() => setSection('log')}>View all {rows.length}</MuiButton>}</Box><Paper component="section" elevation={0} sx={{
                  minWidth: 0,
                  border: 1,
                  borderColor: "divider",
                  borderRadius: 2,
                  bgcolor: "background.paper",
                  p: 2.5
                }}>{rows.slice(0, 3).length ? rows.slice(0, 3).map(row => <Box component="article" key={row.id + (row.submissionId || '')} className="pattern-log-row"><Box><MuiButton type="button" onClick={() => {
                        setSection('log');
                        setTarget(row);
                      }} sx={{
                        display: "block",
                        textAlign: "left",
                        fontWeight: 650,
                        fontSize: 15,
                        color: "text.primary",
                        p: 0,
                        "&:hover": {
                          color: "primary.main"
                        }
                      }}>{row.title}</MuiButton><Box sx={{
                        display: "flex",
                        alignItems: "center",
                        gap: 1,
                        flexWrap: "wrap"
                      }}><MuiChip size="small" label={<> {row.pattern}</>} />{row.at && <Typography component="small" variant="inherit" sx={{
                          color: "text.secondary"
                        }}>Accepted · {new Date(row.at).toLocaleDateString()}</Typography>}<Typography component="small" variant="inherit" sx={{
                          color: "text.secondary"
                        }}>{row.difficulty} {row.reflection ? `${row.reflection.time} / ${row.reflection.space} · ${row.reflection.struggle}` : row.status}</Typography></Box>{row.reflection?.invariant && <Typography component="p" variant="inherit">Invariant: {row.reflection.invariant}</Typography>}{row.reflection?.gotcha && <Typography component="small" variant="inherit" sx={{
                        color: "text.secondary"
                      }}>Gotcha: {row.reflection.gotcha}</Typography>}</Box>{row.revision ? <MuiChip size="small" label={<> {row.due ? 'Due · Review' : 'Queued'}</>} color={{
                      green: "success",
                      blue: "info",
                      amber: "warning",
                      red: "error",
                      violet: "primary"
                    }[(" " + (row.due ? 'amber' : 'violet')).trim()] ?? "default"} /> : <MuiButton variant="text" type="button" disabled={queue.pending} onClick={() => queue.submit(row)}>+ Add to Revision</MuiButton>}<MuiButton variant="text" component={RouterLink} to={'/app/coding?problem=' + row.id}>Open <MuiIcon aria-hidden="true" sx={{
                        fontSize: 14
                      }}>{'arrow_forward'}</MuiIcon></MuiButton></Box>) : <Box sx={{
                    textAlign: "center",
                    p: 3,
                    color: "text.secondary"
                  }}><Box className="empty-icon"><MuiIcon aria-hidden="true" sx={{
                        fontSize: 22
                      }}>{"menu_book"}</MuiIcon></Box><Typography component="strong" variant="inherit">{"Your practice log starts here"}</Typography><Typography component="p" variant="inherit">{"Paste a problem link above, or browse the problem tracker to log your first solve."}</Typography>{<MuiButton variant="outlined" component={RouterLink} to="/app/coding?view=leetcode">Browse problems</MuiButton>}</Box>}</Paper></Box>
      </Box><Box component="aside" className="practice-overview-sidebar" sx={{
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
                }}><Typography component="h2" variant="inherit">Pattern blind spots</Typography></Box><Typography component="p" variant="inherit" sx={{
                  color: "text.secondary"
                }}>Based on recent solve struggle and Smart Revision recall.</Typography>{rows.length ? [...new Set(rows.map(item => item.pattern))].slice(0, 5).map(item => {
                  const list = rows.filter(row => row.pattern === item);
                  const needsDrill = list.some(row => row.reflection ? row.reflection.struggle !== 'Solved solo' : ['With hints', 'Reviewed solution'].includes(row.attempt?.confidence));
                  const recall = Math.round(list.filter(row => row.revision?.history?.length).length / list.length * 100);
                  return <Box className="blind-spot" key={item}><Box sx={{
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                      gap: 1,
                      flexWrap: "wrap"
                    }}><Typography component="strong" variant="inherit">{item}</Typography><Typography component="small" variant="inherit">{needsDrill ? 'Needs drill' : recall > 50 ? 'Steady recall' : 'Building'}</Typography></Box><LinearProgress variant="determinate" aria-label="Completion" value={needsDrill ? 40 : Math.max(20, recall)} /></Box>;
                }) : <Typography component="p" variant="inherit" sx={{
                  color: "text.secondary"
                }}>Log a reflection to see the patterns to revisit.</Typography>}</Paper><Paper component="section" elevation={0} className="feed-practice-card" sx={{
                minWidth: 0,
                border: 1,
                borderColor: "divider",
                borderRadius: 2,
                bgcolor: "background.paper",
                p: 2.5
              }}><Typography component="small" variant="inherit"><MuiIcon aria-hidden="true" sx={{
                    fontSize: 16
                  }}>{'menu_book'}</MuiIcon> FROM YOUR TECH FEED</Typography><Typography component="h2" variant="inherit">Put what you read into practice</Typography><Typography component="p" variant="inherit">Turn a technical article into a short scenario prompt or a recall note.</Typography><MuiButton variant="outlined" component={RouterLink} to="/app/feed">Explore your Tech Feed <MuiIcon aria-hidden="true" sx={{
                    fontSize: 15
                  }}>{'arrow_forward'}</MuiIcon></MuiButton></Paper></Box></Box>
    </>}
    {section === 'log' && <><Box component="form" className="quick-log-inline" onSubmit={quickLog} sx={{
            display: "flex",
            alignItems: "center",
            gap: 1,
            flexWrap: "wrap"
          }}><TextField placeholder="Paste a link or enter a problem title" value={input} onChange={e => setInput(e.target.value)} required slotProps={{
              htmlInput: {
                "aria-label": "Problem URL or title"
              }
            }} label="Problem URL or title" size="small" fullWidth={true} sx={{
              minWidth: 0
            }} /><MuiButton variant="contained" type="submit"><MuiIcon aria-hidden="true" sx={{
                fontSize: 16
              }}>{'add'}</MuiIcon> Log problem</MuiButton></Box>{error ? <Alert severity="error" className="error">{error}</Alert> : null}<Box className="filter-row"><TextField value={pattern} onChange={e => setPattern(e.target.value)} slotProps={{
              htmlInput: {
                "aria-label": "Pattern"
              },
              inputLabel: { shrink: true },
              select: {
                native: true
              }
            }} label="Pattern" size="small" fullWidth={true} select={true} sx={{
              minWidth: 0
            }}><option value="">All patterns ({rows.length})</option>{[...new Set(rows.map(item => item.pattern))].map(item => <option key={item}>{item}</option>)}</TextField><TextField value={revision} onChange={e => setRevision(e.target.value)} slotProps={{
              htmlInput: {
                "aria-label": "Revision"
              },
              inputLabel: { shrink: true },
              select: {
                native: true
              }
            }} label="Revision" size="small" fullWidth={true} select={true} sx={{
              minWidth: 0
            }}><option value="">Revision: All</option>{['Due now', 'Queued', 'Not in queue'].map(item => <option key={item}>{item}</option>)}</TextField><TextField value={difficulty} onChange={e => setDifficulty(e.target.value)} slotProps={{
              htmlInput: {
                "aria-label": "Difficulty"
              },
              inputLabel: { shrink: true },
              select: {
                native: true
              }
            }} label="Difficulty" size="small" fullWidth={true} select={true} sx={{
              minWidth: 0
            }}><option value="">Difficulty: All</option>{['Easy', 'Medium', 'Hard'].map(item => <option key={item}>{item}</option>)}</TextField></Box><Box className={target ? 'practice-split reflection-layout' : ''}><Paper component="section" elevation={0} sx={{
              minWidth: 0,
              border: 1,
              borderColor: "divider",
              borderRadius: 2,
              bgcolor: "background.paper",
              p: 2.5
            }}>{filtered.length ? filtered.map(row => <Box component="article" key={row.id + (row.submissionId || '')} className="pattern-log-row"><Box><MuiButton type="button" onClick={() => {
                    setSection('log');
                    setTarget(row);
                  }} sx={{
                    display: "block",
                    textAlign: "left",
                    fontWeight: 650,
                    fontSize: 15,
                    color: "text.primary",
                    p: 0,
                    "&:hover": {
                      color: "primary.main"
                    }
                  }}>{row.title}</MuiButton><Box sx={{
                    display: "flex",
                    alignItems: "center",
                    gap: 1,
                    flexWrap: "wrap"
                  }}><MuiChip size="small" label={<> {row.pattern}</>} />{row.at && <Typography component="small" variant="inherit" sx={{
                      color: "text.secondary"
                    }}>Accepted · {new Date(row.at).toLocaleDateString()}</Typography>}<Typography component="small" variant="inherit" sx={{
                      color: "text.secondary"
                    }}>{row.difficulty} {row.reflection ? `${row.reflection.time} / ${row.reflection.space} · ${row.reflection.struggle}` : row.status}</Typography></Box>{row.reflection?.invariant && <Typography component="p" variant="inherit">Invariant: {row.reflection.invariant}</Typography>}{row.reflection?.gotcha && <Typography component="small" variant="inherit" sx={{
                    color: "text.secondary"
                  }}>Gotcha: {row.reflection.gotcha}</Typography>}</Box>{row.revision ? <MuiChip size="small" label={<> {row.due ? 'Due · Review' : 'Queued'}</>} color={{
                  green: "success",
                  blue: "info",
                  amber: "warning",
                  red: "error",
                  violet: "primary"
                }[(" " + (row.due ? 'amber' : 'violet')).trim()] ?? "default"} /> : <MuiButton variant="text" type="button" disabled={queue.pending} onClick={() => queue.submit(row)}>+ Add to Revision</MuiButton>}<MuiButton variant="text" component={RouterLink} to={'/app/coding?problem=' + row.id}>Open <MuiIcon aria-hidden="true" sx={{
                    fontSize: 14
                  }}>{'arrow_forward'}</MuiIcon></MuiButton></Box>) : <Box sx={{
                textAlign: "center",
                p: 3,
                color: "text.secondary"
              }}><Box className="empty-icon"><MuiIcon aria-hidden="true" sx={{
                    fontSize: 22
                  }}>{"menu_book"}</MuiIcon></Box><Typography component="strong" variant="inherit">{"Your practice log starts here"}</Typography><Typography component="p" variant="inherit">{"Paste a problem link above, or browse the problem tracker to log your first solve."}</Typography>{<MuiButton variant="outlined" component={RouterLink} to="/app/coding?view=leetcode">Browse problems</MuiButton>}</Box>}</Paper>{target && <Reflection key={target.id} target={target} onClose={() => setTarget(null)} />}</Box></>}
    {section === 'drills' && <Drill key={mode} {...{
          mode,
          setMode
        }} />}
    {section === 'plans' && <>{pinned && state.enrollments.filter(entry => entry.id === state.activePlan).map(entry => {
            const focus = planSessionFocus(state, entry);
            const stats = practicePlanStats(state, entry);
            return <Paper component="section" elevation={0} className="practice-plan-card" key={entry.id} sx={{
              minWidth: 0,
              border: 1,
              borderColor: "divider",
              borderRadius: 2,
              bgcolor: "background.paper",
              p: 2.5
            }}><Box sx={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                gap: 1,
                flexWrap: "wrap"
              }}><Box component="span" className="practice-plan-label"><Box component="i" />{entry.id === state.activePlan ? 'Active practice plan' : 'Practice plan'}</Box><Typography component="small" variant="inherit">Day {focus.day + 1} of {entry.plan.days.length}</Typography></Box><Box className="practice-plan-heading" sx={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                gap: 1,
                flexWrap: "wrap"
              }}><Box><Typography component="h2" variant="inherit">{planDisplayTitle(entry.plan)}</Typography><Typography component="p" variant="inherit">{focus.catchUp ? 'Catch-up' : 'Next'} pattern focus: {entry.plan.days[focus.day].topic}</Typography></Box><MuiButton variant="outlined" component={RouterLink} to={'/app/plans?run=' + entry.id}>Open plan <MuiIcon aria-hidden="true" sx={{
                    fontSize: 16
                  }}>{'arrow_forward'}</MuiIcon></MuiButton></Box>
      {planDurationNote(entry.plan) && <Typography component="p" variant="inherit" className="plan-duration-note">{planDurationNote(entry.plan)}</Typography>}
      <Box className="practice-plan-stats"><Typography component="strong" variant="inherit">{stats.practiced}<Typography component="small" variant="inherit">Practiced</Typography></Typography><Typography component="strong" variant="inherit">{stats.queued}<Typography component="small" variant="inherit">In revision</Typography></Typography><Typography component="strong" variant="inherit">{stats.due}<Typography component="small" variant="inherit">Due today</Typography></Typography></Box>{stats.completed.length > 0 && <MuiButton variant="outlined" type="button" disabled={enrollPlan.pending} onClick={() => enrollPlan.submit(entry)}>Enroll completed in Revision</MuiButton>}{enrollPlan.error ? <Alert severity="error" className="error">{enrollPlan.error}</Alert> : null}</Paper>;
          })}<Box component="section"><Box sx={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              flexWrap: "wrap",
              gap: 1.5,
              mb: 1.5
            }}><Typography component="h2" variant="inherit">More practice tracks</Typography>{<MuiButton variant="text" component={RouterLink} to="/app/plans?tab=Discover+plans"><MuiIcon aria-hidden="true" sx={{
                  fontSize: 16
                }}>{'add'}</MuiIcon> Attach track</MuiButton>}</Box><Box sx={{
              display: "grid",
              gap: 2,
              alignItems: "start",
              gridTemplateColumns: {
                xs: "minmax(0,1fr)",
                sm: "repeat(2,minmax(0,1fr))",
                lg: "repeat(2,minmax(0,1fr))"
              }
            }}>{curatedPlans.filter(plan => ['Coding', 'System design'].includes(plan.category)).map(plan => <Paper component="section" elevation={0} className="suggested-drill" key={plan.id} sx={{
                minWidth: 0,
                border: 1,
                borderColor: "divider",
                borderRadius: 2,
                bgcolor: "background.paper",
                p: 2.5
              }}><MuiChip size="small" label={<> {plan.category} · {plan.days.length} days</>} /><Typography component="h2" variant="inherit">{plan.title}</Typography><Typography component="p" variant="inherit">{plan.desc}</Typography><MuiButton variant="outlined" component={RouterLink} to={'/app/plans?plan=' + plan.id}>Open track <MuiIcon aria-hidden="true" sx={{
                    fontSize: 16
                  }}>{'arrow_forward'}</MuiIcon></MuiButton></Paper>)}</Box></Box><Paper component="section" elevation={0} sx={{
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
            }}><Typography component="h2" variant="inherit">Pattern progress matrix</Typography></Box>{[...new Set(rows.map(row => row.pattern))].map(pattern => {
              const list = rows.filter(row => row.pattern === pattern);
              return <Box className="blind-spot" key={pattern}><Typography component="strong" variant="inherit">{pattern}</Typography><Box component="span">{list.filter(row => row.status === 'Solved').length}/{list.length} practiced · {list.filter(row => row.revision).length} in Revision</Box></Box>;
            })}{!rows.length && <Typography component="p" variant="inherit" sx={{
              color: "text.secondary"
            }}>Your practiced patterns will appear here.</Typography>}</Paper></>}
    {section === 'progress' && <><Box sx={{
            display: "grid",
            gap: 2,
            alignItems: "start",
            gridTemplateColumns: {
              xs: "minmax(0,1fr)",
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
            }}><Box className="metric-top"><Typography component="span" variant="inherit">{"LeetCode solved"}</Typography><Box component="span" className="metric-icon violet"><MuiIcon aria-hidden="true" sx={{
                    fontSize: 16
                  }}>{"code"}</MuiIcon></Box></Box><Typography component="strong" variant="inherit">{state.connectors.leetcode?.progressTotals?.solved ?? '—'}</Typography><Typography component="small" variant="inherit">{"Linked LeetCode profile"}</Typography></Paper>{['Easy', 'Medium', 'Hard'].map(level => <Paper component="section" elevation={0} className="metric" key={level} sx={{
              minWidth: 0,
              border: 1,
              borderColor: "divider",
              borderRadius: 2,
              bgcolor: "background.paper",
              p: 2.5
            }}><Box className="metric-top"><Typography component="span" variant="inherit">{level}</Typography><Box component="span" className="metric-icon violet"><MuiIcon aria-hidden="true" sx={{
                    fontSize: 16
                  }}>{"terminal"}</MuiIcon></Box></Box><Typography component="strong" variant="inherit">{state.connectors.leetcode?.progressTotals?.solvedByDifficulty?.[level] ?? '—'}</Typography><Typography component="small" variant="inherit">{"Solved on LeetCode"}</Typography></Paper>)}</Box><Typography component="small" variant="inherit" sx={{
            color: "text.secondary"
          }}>{rows.filter(row => row.status === 'Solved').length} solved in the DevOrbit tracker across both platforms.</Typography><Paper component="section" elevation={0} sx={{
            minWidth: 0,
            border: 1,
            borderColor: "divider",
            borderRadius: 2,
            bgcolor: "background.paper",
            p: 2.5
          }}><PracticeSync /></Paper><Paper component="section" elevation={0} sx={{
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
            }}><Typography component="h2" variant="inherit">Past submissions</Typography>{<ToggleButton value="toggle" className={" " + (onlyUnqueued ? 'selected' : 'text')} type="button" onClick={() => setOnlyUnqueued(value => !value)} selected={onlyUnqueued}>Not in Revision</ToggleButton>}</Box>{practiceSubmissions(state).filter(row => !onlyUnqueued || !row.revision).length ? practiceSubmissions(state).filter(row => !onlyUnqueued || !row.revision).map(row => <Box component="article" key={row.id + (row.submissionId || '')} className="pattern-log-row"><Box><MuiButton type="button" onClick={() => {
                  setSection('log');
                  setTarget(row);
                }} sx={{
                  display: "block",
                  textAlign: "left",
                  fontWeight: 650,
                  fontSize: 15,
                  color: "text.primary",
                  p: 0,
                  "&:hover": {
                    color: "primary.main"
                  }
                }}>{row.title}</MuiButton><Box sx={{
                  display: "flex",
                  alignItems: "center",
                  gap: 1,
                  flexWrap: "wrap"
                }}><MuiChip size="small" label={<> {row.pattern}</>} />{row.at && <Typography component="small" variant="inherit" sx={{
                    color: "text.secondary"
                  }}>Accepted · {new Date(row.at).toLocaleDateString()}</Typography>}<Typography component="small" variant="inherit" sx={{
                    color: "text.secondary"
                  }}>{row.difficulty} {row.reflection ? `${row.reflection.time} / ${row.reflection.space} · ${row.reflection.struggle}` : row.status}</Typography></Box>{row.reflection?.invariant && <Typography component="p" variant="inherit">Invariant: {row.reflection.invariant}</Typography>}{row.reflection?.gotcha && <Typography component="small" variant="inherit" sx={{
                  color: "text.secondary"
                }}>Gotcha: {row.reflection.gotcha}</Typography>}</Box>{row.revision ? <MuiChip size="small" label={<> {row.due ? 'Due · Review' : 'Queued'}</>} color={{
                green: "success",
                blue: "info",
                amber: "warning",
                red: "error",
                violet: "primary"
              }[(" " + (row.due ? 'amber' : 'violet')).trim()] ?? "default"} /> : <MuiButton variant="text" type="button" disabled={queue.pending} onClick={() => queue.submit(row)}>+ Add to Revision</MuiButton>}<MuiButton variant="text" component={RouterLink} to={'/app/coding?problem=' + row.id}>Open <MuiIcon aria-hidden="true" sx={{
                  fontSize: 14
                }}>{'arrow_forward'}</MuiIcon></MuiButton></Box>) : <Box sx={{
              textAlign: "center",
              p: 3,
              color: "text.secondary"
            }}><Box className="empty-icon"><MuiIcon aria-hidden="true" sx={{
                  fontSize: 22
                }}>{"menu_book"}</MuiIcon></Box><Typography component="strong" variant="inherit">{"Your practice log starts here"}</Typography><Typography component="p" variant="inherit">{"Paste a problem link above, or browse the problem tracker to log your first solve."}</Typography>{<MuiButton variant="outlined" component={RouterLink} to="/app/coding?view=leetcode">Browse problems</MuiButton>}</Box>}</Paper></>}
    <Box className="practice-tracker-link"><MuiButton variant="text" component={RouterLink} to="/app/coding?view=leetcode">Problem tracker <MuiIcon aria-hidden="true" sx={{
              fontSize: 14
            }}>{'arrow_forward'}</MuiIcon></MuiButton></Box>
  </Box></></Box>;
}
