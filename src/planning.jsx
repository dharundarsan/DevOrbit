import { ToggleButton, Divider, Accordion, AccordionSummary, AccordionDetails, Alert, Box, Checkbox, FormControl, Button as MuiButton, Chip as MuiChip, Icon as MuiIcon, Paper, Typography, TextField, FormControlLabel, Link as MuiLink, List, ListItem, ListItemIcon, ListItemText, FormLabel } from '@mui/material';
import { Link as RouterLink } from 'react-router-dom';
const newWindow = () => ({
  id: crypto.randomUUID(),
  days: [1, 2, 3, 4, 5],
  start: '19:00',
  minutes: 120,
  remind: false
});
import { useEffect, useState } from 'react';
import { kinds, planDayAccess, planSchedule, planTaskProblem } from '../shared/model.js';
import { activeLearningWindow, buildPlanSession, durationLabel, planSessionFocus, planSuggestions, routineFor, routinePresets, routineSummary, sessionBlockDone, taskIdentity, windowEnd } from '../shared/planning.js';
import { learningTask, planDisplayTitle } from '../shared/learning-flow.js';
import { learningSequence } from './interview-prep.jsx';
import { useApp, useSubmit } from './ui.jsx';
import './planning.css';
import './practice.css';
const days = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];
export const dayNames = window => [1, 2, 3, 4, 5, 6, 0].filter(day => window.days.includes(day)).map(day => days[day]).join(', ');
export function AvailabilityPanel({
  onSaved
}) {
  const {
    state,
    act
  } = useApp();
  const [value, setValue] = useState(() => structuredClone(routineFor(state)));
  const [editing, setEditing] = useState(null);
  const summary = routineSummary(state, value);
  const pinned = state.enrollments.find(entry => entry.id === state.activePlan);
  const submit = useSubmit(async () => {
    await act({
      type: 'learning-routine',
      values: value
    }, {
      message: 'Learning availability saved for your plans.'
    });
    setEditing(null);
    onSaved?.();
  });
  const add = preset => {
    const window = {
      ...(preset || newWindow()),
      id: crypto.randomUUID(),
      remind: false
    };
    setValue(previous => ({
      ...previous,
      windows: [...previous.windows, window]
    }));
    if (!preset) setEditing(window.id);
  };
  return <Box component="form" className="availability-layout reference-availability" onSubmit={submit.submit}><Box sx={{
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
        }}><Typography component="h2" variant="inherit">Study windows</Typography>{<MuiButton variant="outlined" type="button" disabled={value.windows.length >= 14} onClick={() => add()}><MuiIcon aria-hidden="true" sx={{
              fontSize: 14
            }}>{'add'}</MuiIcon> Add learning window</MuiButton>}</Box><Typography component="p" variant="inherit" className="availability-description" sx={{
          color: "text.secondary"
        }}>You can also start a flexible session anytime outside these windows.</Typography><Box className="availability-quick-add"><Typography component="small" variant="inherit">Quick add:</Typography>{routinePresets.map(preset => <MuiButton variant="text" type="button" key={preset.label} disabled={value.windows.length >= 14} onClick={() => add(preset)}>+ {preset.label}</MuiButton>)}</Box>
    <Box sx={{
          display: "grid",
          alignContent: "start",
          gap: 2,
          minWidth: 0
        }}>{value.windows.map((window, index) => <Box key={window.id} className="availability-window-card"><Box className="availability-window-summary"><Box component="span" className="feature-icon"><MuiIcon aria-hidden="true" sx={{
                  fontSize: 18
                }}>{'schedule'}</MuiIcon></Box><Box><Typography component="h3" variant="inherit">{window.days.length === 5 && [1, 2, 3, 4, 5].every(day => window.days.includes(day)) ? 'Weekdays (Mon – Fri)' : dayNames(window) || 'Choose days'}</Typography><Typography component="small" variant="inherit">{window.start} – {windowEnd(window)} · {state.preferences.timezone} · {window.minutes} min</Typography></Box><MuiButton variant="outlined" type="button" onClick={() => setEditing(editing === window.id ? null : window.id)}>{editing === window.id ? 'Done' : 'Edit'}</MuiButton><MuiButton variant="text" type="button" aria-label={'Remove window ' + (index + 1)} onClick={() => setValue({
                ...value,
                windows: value.windows.filter(item => item.id !== window.id)
              })}><MuiIcon aria-hidden="true" sx={{
                  fontSize: 16
                }}>{'delete_outline'}</MuiIcon></MuiButton></Box><Box className="availability-window-editor" hidden={editing !== window.id}><Box className="routine-fields" sx={{
                display: "grid",
                alignContent: "start",
                gap: 2,
                minWidth: 0
              }}>{{
                  ...value,
                  windows: [window]
                }.windows.map((window, index) => <FormControl component="fieldset" className="routine-window" key={window.id}>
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
                    }}>{[1, 2, 3, 4, 5, 6, 0].map(day => <ToggleButton value="toggle" className={" " + (window.days.includes(day) ? 'selected' : '')} type="button" key={day} selected={window.days.includes(day)} onClick={() => ((index, values) => (next => setValue({
                        ...next,
                        windows: value.windows.flatMap(item => item.id === window.id ? next.windows : [item])
                      }))({
                        ...{
                          ...value,
                          windows: [window]
                        },
                        windows: {
                          ...value,
                          windows: [window]
                        }.windows.map((window, i) => i === index ? {
                          ...window,
                          ...values
                        } : window)
                      }))(index, {
                        days: window.days.includes(day) ? window.days.filter(item => item !== day) : [...window.days, day]
                      })}>{['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'][day]}</ToggleButton>)}</Box>
        <MuiButton variant="outlined" type="button" aria-label={'Remove window ' + (index + 1)} onClick={() => (next => setValue({
                      ...next,
                      windows: value.windows.flatMap(item => item.id === window.id ? next.windows : [item])
                    }))({
                      ...{
                        ...value,
                        windows: [window]
                      },
                      windows: {
                        ...value,
                        windows: [window]
                      }.windows.filter((_, i) => i !== index)
                    })}><MuiIcon aria-hidden="true" sx={{
                        fontSize: 15
                      }}>{'delete_outline'}</MuiIcon></MuiButton></Box>
      <Box className="routine-time-fields">
        <TextField type="time" value={window.start} required onChange={event => ((index, values) => (next => setValue({
                      ...next,
                      windows: value.windows.flatMap(item => item.id === window.id ? next.windows : [item])
                    }))({
                      ...{
                        ...value,
                        windows: [window]
                      },
                      windows: {
                        ...value,
                        windows: [window]
                      }.windows.map((window, i) => i === index ? {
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
        <TextField type="number" value={Math.floor(window.minutes / 60)} onChange={event => ((index, values) => (next => setValue({
                      ...next,
                      windows: value.windows.flatMap(item => item.id === window.id ? next.windows : [item])
                    }))({
                      ...{
                        ...value,
                        windows: [window]
                      },
                      windows: {
                        ...value,
                        windows: [window]
                      }.windows.map((window, i) => i === index ? {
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
        <TextField type="number" value={window.minutes % 60} onChange={event => ((index, values) => (next => setValue({
                      ...next,
                      windows: value.windows.flatMap(item => item.id === window.id ? next.windows : [item])
                    }))({
                      ...{
                        ...value,
                        windows: [window]
                      },
                      windows: {
                        ...value,
                        windows: [window]
                      }.windows.map((window, i) => i === index ? {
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
                  }}>{[30, 60, 120, 180, 300].map(minutes => <ToggleButton value="toggle" className={" " + (minutes === window.minutes ? 'selected' : '')} type="button" key={minutes} selected={minutes === window.minutes} onClick={() => ((index, values) => (next => setValue({
                      ...next,
                      windows: value.windows.flatMap(item => item.id === window.id ? next.windows : [item])
                    }))({
                      ...{
                        ...value,
                        windows: [window]
                      },
                      windows: {
                        ...value,
                        windows: [window]
                      }.windows.map((window, i) => i === index ? {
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
      <FormControlLabel control={<Checkbox size="small" checked={window.remind} onChange={event => ((index, values) => (next => setValue({
                    ...next,
                    windows: value.windows.flatMap(item => item.id === window.id ? next.windows : [item])
                  }))({
                    ...{
                      ...value,
                      windows: [window]
                    },
                    windows: {
                      ...value,
                      windows: [window]
                    }.windows.map((window, i) => i === index ? {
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
    </FormControl>)}</Box></Box></Box>)}{!value.windows.length && <Box sx={{
            textAlign: "center",
            p: 3,
            color: "text.secondary"
          }}><Box className="empty-icon"><MuiIcon aria-hidden="true" sx={{
                fontSize: 22
              }}>{"schedule"}</MuiIcon></Box><Typography component="strong" variant="inherit">{"Add your first study window"}</Typography><Typography component="p" variant="inherit">{"Use a quick-add shortcut or choose your own days and duration."}</Typography></Box>}</Box>
    </Paper><Paper component="section" elevation={0} className="availability-preferences" sx={{
        minWidth: 0,
        border: 1,
        borderColor: "divider",
        borderRadius: 2,
        bgcolor: "background.paper",
        p: 2.5
      }}><FormControlLabel control={<Checkbox size="small" checked={value.review} onChange={e => setValue({
          ...value,
          review: e.target.checked
        })} />} label={<><Box component="span"><Typography component="strong" variant="inherit">Include relevant revision suggestions</Typography><Typography component="small" variant="inherit">Queue due spaced-repetition reviews within your available study time.</Typography></Box></>} sx={{
          m: 0,
          alignItems: "center",
          gap: 1,
          "& .MuiFormControlLabel-label": {
            minWidth: 0
          }
        }} /><FormControlLabel control={<Checkbox size="small" checked={value.quiet.enabled} onChange={e => setValue({
          ...value,
          quiet: {
            ...value.quiet,
            enabled: e.target.checked
          }
        })} />} label={<><Box component="span"><Typography component="strong" variant="inherit">Respect quiet hours</Typography><Typography component="small" variant="inherit">Mute session reminders during your sleep or focus hours.</Typography></Box></>} sx={{
          m: 0,
          alignItems: "center",
          gap: 1,
          "& .MuiFormControlLabel-label": {
            minWidth: 0
          }
        }} />{value.quiet.enabled && <Box sx={{
          display: "grid",
          gridTemplateColumns: {
            xs: "minmax(0,1fr)",
            sm: "repeat(2,minmax(0,1fr))"
          },
          gap: 1.5
        }}><TextField type="time" value={value.quiet.start} onChange={e => setValue({
            ...value,
            quiet: {
              ...value.quiet,
              start: e.target.value
            }
          })} required slotProps={{
            inputLabel: {
              shrink: true
            },
            htmlInput: {
              "aria-label": "Quiet hours start"
            }
          }} label={"Quiet hours start"} fullWidth size="small" sx={{
            minWidth: 0
          }} /><TextField type="time" value={value.quiet.end} onChange={e => setValue({
            ...value,
            quiet: {
              ...value.quiet,
              end: e.target.value
            }
          })} required slotProps={{
            inputLabel: {
              shrink: true
            },
            htmlInput: {
              "aria-label": "Quiet hours end"
            }
          }} label={"Quiet hours end"} fullWidth size="small" sx={{
            minWidth: 0
          }} /></Box>}<Box sx={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 1,
          flexWrap: "wrap"
        }}><Typography component="p" variant="inherit" sx={{
            color: "text.secondary"
          }}>Reminders appear in your inbox while open, and via push in the mobile app.</Typography><MuiChip size="small" label={<> Timezone: {state.preferences.timezone}</>} /></Box></Paper>{submit.error ? <Alert severity="error" className="error">{submit.error}</Alert> : null}<MuiButton variant="contained" className="availability-save" type="submit" disabled={submit.pending}>Save availability</MuiButton></Box><Box component="aside"><Paper component="section" elevation={0} className="availability-capacity" sx={{
        minWidth: 0,
        border: 1,
        borderColor: "divider",
        borderRadius: 2,
        bgcolor: "background.paper",
        p: 2.5
      }}><Typography component="small" variant="inherit">WEEKLY CAPACITY</Typography><Box><Typography component="strong" variant="inherit">{Math.round(summary.minutes / 6) / 10} hrs</Typography><Box component="span"> / week across {summary.windows} windows</Box></Box><Divider /><Typography component="small" variant="inherit">Next scheduled session</Typography><Typography component="h3" variant="inherit">{summary.next} · {state.preferences.timezone}</Typography><Typography component="p" variant="inherit">{pinned ? 'Pinned: ' + planDisplayTitle(pinned.plan) : 'Pin a plan to prioritize its next session.'}</Typography></Paper></Box></Box>;
}
export function PlanDayEditor({
  entry,
  day,
  onClose
}) {
  const {
    act
  } = useApp();
  const [revision] = useState(entry.editVersion ?? 0);
  const [topic, setTopic] = useState(entry.plan.days[day]?.topic ?? '');
  const [tasks, setTasks] = useState(() => entry.plan.days[day]?.tasks.map((task, index) => ({
    ...task,
    id: taskIdentity(entry, day, index)
  })) ?? [{
    id: crypto.randomUUID(),
    title: '',
    kind: 'Study',
    minutes: 15,
    source: '',
    page: '',
    url: ''
  }]);
  const completed = new Set((entry.plan.days[day]?.tasks ?? []).flatMap((_, index) => entry.done[`${day}:${index}`] ? [taskIdentity(entry, day, index)] : []));
  const change = (index, key, value) => setTasks(items => items.map((task, i) => i === index ? {
    ...task,
    [key]: value
  } : task));
  const move = (index, offset) => setTasks(items => {
    const next = [...items];
    const destination = index + offset;
    [next[index], next[destination]] = [next[destination], next[index]];
    return next;
  });
  const submit = useSubmit(async () => {
    await act({
      type: 'plan-edit-day',
      id: entry.id,
      revision,
      day,
      topic,
      tasks
    }, {
      message: 'Plan day updated. Your progress has been preserved.'
    });
    onClose();
  });
  return <Paper component="section" elevation={0} className="plan-day-editor" sx={{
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
    }}><Typography component="h2" variant="inherit">Edit day {day + 1}</Typography>{<MuiButton variant="outlined" type="button" onClick={onClose}>Cancel editing</MuiButton>}</Box>
    <Typography component="p" variant="inherit" sx={{
      color: "text.secondary"
    }}>Flexible plans let you edit today and future days. Completed activities stay in your history; reopen one before changing it.</Typography>
    <Box component="form" onSubmit={submit.submit} sx={{
      display: "grid",
      gap: 1.75
    }}><TextField required value={topic} onChange={event => setTopic(event.target.value)} slotProps={{
        htmlInput: {
          "maxLength": 120,
          "aria-label": "Day topic"
        }
      }} label={"Day topic"} fullWidth size="small" sx={{
        minWidth: 0
      }} />
      {tasks.map((task, index) => <FormControl component="fieldset" key={task.id} className="editor-task"><FormLabel component="legend">Activity {index + 1}{completed.has(task.id) ? ' · Completed' : ''}</FormLabel>
        <Box sx={{
          display: "flex",
          alignItems: "center",
          gap: 1,
          flexWrap: "wrap"
        }}><MuiButton variant="outlined" type="button" aria-label={'Move activity ' + (index + 1) + ' earlier'} disabled={index === 0} onClick={() => move(index, -1)}><MuiIcon aria-hidden="true" sx={{
              fontSize: 15
            }}>{'arrow_upward'}</MuiIcon></MuiButton><MuiButton variant="outlined" type="button" aria-label={'Move activity ' + (index + 1) + ' later'} disabled={index === tasks.length - 1} onClick={() => move(index, 1)}><MuiIcon aria-hidden="true" sx={{
              fontSize: 15
            }}>{'arrow_downward'}</MuiIcon></MuiButton><MuiButton variant="outlined" type="button" disabled={tasks.length === 1 || completed.has(task.id)} onClick={() => setTasks(items => items.filter(item => item.id !== task.id))}><MuiIcon aria-hidden="true" sx={{
              fontSize: 15
            }}>{'delete_outline'}</MuiIcon> Remove activity</MuiButton></Box>
        <Box sx={{
          display: "grid",
          gap: 1.75
        }}><TextField value={task.title} required disabled={completed.has(task.id)} onChange={event => change(index, 'title', event.target.value)} slotProps={{
            htmlInput: {
              "maxLength": 240,
              "aria-label": "Activity title"
            }
          }} label={"Activity title"} fullWidth size="small" sx={{
            minWidth: 0
          }} />
          <Box sx={{
            display: "grid",
            gridTemplateColumns: {
              xs: "minmax(0,1fr)",
              sm: "repeat(2,minmax(0,1fr))"
            },
            gap: 1.5
          }}><TextField value={task.kind} disabled={completed.has(task.id)} onChange={event => change(index, 'kind', event.target.value)} slotProps={{
              htmlInput: {
                "aria-label": "Activity type"
              },
              select: {
                native: true
              }
            }} label="Activity type" size="small" fullWidth={true} select={true} sx={[{
              minWidth: 0
            }, {
              minWidth: 0
            }]}>{kinds.map(kind => <option key={kind}>{kind}</option>)}</TextField><TextField type="number" required disabled={completed.has(task.id)} value={task.minutes} onChange={event => change(index, 'minutes', Number(event.target.value))} slotProps={{
              htmlInput: {
                "min": "1",
                "max": "240",
                "aria-label": "Estimated minutes"
              }
            }} label={"Estimated minutes"} fullWidth size="small" sx={{
              minWidth: 0
            }} /></Box>
          <TextField type="url" disabled={completed.has(task.id)} value={task.url ?? ''} onChange={event => change(index, 'url', event.target.value)} label={"Resource URL"} fullWidth size="small" slotProps={{
            htmlInput: {
              "aria-label": "Resource URL"
            }
          }} sx={{
            minWidth: 0
          }} />
        </Box></FormControl>)}
      <MuiButton variant="outlined" type="button" disabled={tasks.length >= 12} onClick={() => setTasks(items => [...items, {
        id: crypto.randomUUID(),
        title: '',
        kind: 'Study',
        minutes: 15,
        source: '',
        page: '',
        url: ''
      }])}><MuiIcon aria-hidden="true" sx={{
          fontSize: 15
        }}>{'add'}</MuiIcon> Add activity</MuiButton>
      {submit.error ? <Alert severity="error" className="error">{submit.error}</Alert> : null}<MuiButton variant="contained" type="submit" disabled={submit.pending}>Save day changes</MuiButton>
    </Box></Paper>;
}
export function SuggestionsPanel({
  entry,
  onChoose
}) {
  const {
    state
  } = useApp();
  const suggestions = planSuggestions(state, entry);
  return <Paper component="section" elevation={0} sx={{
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
    }}><Typography component="h2" variant="inherit">Suggestions</Typography></Box><Typography component="p" variant="inherit" sx={{
      color: "text.secondary"
    }}>Optional reviews from your learning history. Preview before adding; your plan stays under your control.</Typography>
    {suggestions.length ? suggestions.map(suggestion => <Box className="plan-suggestion" key={suggestion.type + suggestion.id}><MuiChip size="small" label={<> Optional · {suggestion.minutes} min</>} /><Typography component="h3" variant="inherit">{suggestion.title}</Typography><Typography component="p" variant="inherit" sx={{
        color: "text.secondary"
      }}>{suggestion.reason}</Typography><MuiButton variant="outlined" type="button" onClick={() => onChoose(suggestion)}>Preview in session</MuiButton></Box>) : <Box sx={{
      textAlign: "center",
      p: 3,
      color: "text.secondary"
    }}><Typography component="strong" variant="inherit">{"No review suggestions right now"}</Typography><Typography component="p" variant="inherit">{"Relevant due reviews will appear here. Continue the activities you planned."}</Typography></Box>}
  </Paper>;
}
export function PlanSession({
  entry,
  review,
  clearReview
}) {
  const {
    state,
    act,
    simple,
    pending
  } = useApp();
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
  const submit = useSubmit(async () => act({
    type: 'plan-session-start',
    id: entry.id,
    minutes: Math.min(budget, window?.remaining ?? budget),
    ...(review && {
      review: {
        type: review.type,
        id: review.id
      }
    })
  }, {
    message: 'Plan session started. Progress saves to this plan.'
  }));
  const status = useSubmit(async next => act({
    type: 'plan-session-state',
    id: entry.id,
    sessionId: session.id,
    status: next
  }, {
    message: next === 'ended' ? 'Session saved. Unfinished activities remain in your plan.' : 'Session ' + next + '.'
  }));
  return <Paper component="section" elevation={0} className="plan-session" sx={{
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
    }}><Typography component="h2" variant="inherit">{session ? session.status === 'paused' ? 'Your paused plan session' : 'Your plan session' : 'Today’s plan session'}</Typography>{<MuiChip size="small" label={<> {entry.plan.mode === 'drip' ? 'Drip' : 'Flexible'}</>} color="primary" />}</Box>
    <Box className="session-day-heading"><Typography component="small" variant="inherit" sx={{
        color: "text.secondary"
      }}>{focus.catchUp ? 'Catch-up' : 'Today'} · Day {dayIndex + 1}</Typography><Typography component="h3" variant="inherit">{day.topic}</Typography><Typography component="p" variant="inherit" sx={{
        color: "text.secondary"
      }}>{day.tasks.reduce((sum, task) => sum + task.minutes, 0)} min planned · {day.tasks.filter((_, task) => entry.done[`${dayIndex}:${task}`]).length} of {day.tasks.length} activities completed</Typography></Box>
    {focus.catchUp && <Typography component="p" variant="inherit" className="catch-up-note">Your calendar is on Day {focus.calendarDay + 1}. This session starts with unfinished Day {dayIndex + 1} activities to preserve concept → problem → explanation order. Each checklist item shows its plan day.</Typography>}
    <List component="ol" aria-label="Learning sequence" sx={{
      my: 2
    }}>{learningSequence(state, entry, dayIndex).map(step => <ListItem key={step.title} disableGutters alignItems="flex-start"><ListItemIcon sx={{
          minWidth: 36,
          mt: 0.5
        }}><MuiIcon aria-hidden="true" color={step.done ? 'success' : 'disabled'}>{step.done ? 'check_circle' : 'radio_button_unchecked'}</MuiIcon></ListItemIcon><ListItemText primary={step.path ? <MuiLink component={RouterLink} to={step.path}>{step.title}</MuiLink> : step.url ? <MuiLink href={step.url} target="_blank" rel="noopener noreferrer">{step.title}</MuiLink> : step.title} secondary={step.detail} />{step.done && <MuiChip label="Done" color="success" size="small" />}</ListItem>)}</List>
    <Box className="session-window"><MuiIcon aria-hidden="true" sx={{
        fontSize: 21
      }}>{'schedule'}</MuiIcon><Box><Typography component="strong" variant="inherit">{window ? `${window.start}–${windowEnd(window)}` : 'Learn when you have time'}</Typography><Typography component="small" variant="inherit">{window ? durationLabel(window.remaining) + ' remaining' : 'Choose a duration for this session.'} · Times in {state.preferences.timezone}</Typography></Box><MuiButton variant="text" component={RouterLink} to="/app/plans?availability=1">Edit availability</MuiButton></Box>
    {!session && <Accordion className="session-duration"><AccordionSummary>Session duration · {durationLabel(budget)} <MuiIcon aria-hidden="true" sx={{
          fontSize: 14
        }}>{'expand_more'}</MuiIcon></AccordionSummary><AccordionDetails sx={{
        p: 0
      }}><Box sx={{
          display: "flex",
          alignItems: "center",
          gap: 1,
          flexWrap: "wrap"
        }}>{[30, 60, 120, 180, 300].map(minutes => <ToggleButton value="toggle" className={" " + (budget === minutes ? 'selected' : '')} type="button" key={minutes} selected={budget === minutes} onClick={() => setBudget(minutes)}>{durationLabel(minutes)}</ToggleButton>)}</Box><TextField type="number" value={budget} onChange={event => setBudget(Number(event.target.value))} slotProps={{
          htmlInput: {
            "min": "5",
            "max": "1440",
            "aria-label": "Session minutes (custom)"
          }
        }} label={"Session minutes (custom)"} fullWidth size="small" sx={{
          minWidth: 0
        }} /></AccordionDetails></Accordion>}
    {review && !session && <Box className="notice"><Box component="span">Preview includes: {review.title}. Existing activities are fitted around this review.</Box><MuiButton variant="outlined" type="button" onClick={clearReview}>Remove review</MuiButton></Box>}
    {session && <Typography component="p" variant="inherit" sx={{
      color: "text.secondary"
    }}>This session keeps the activities you selected. If you edit the plan, its current activity names and completion are used.</Typography>}
    <Box className="checklist-heading" sx={{
      display: "flex",
      alignItems: "center",
      justifyContent: "space-between",
      gap: 1,
      flexWrap: "wrap"
    }}><Typography component="h3" variant="inherit">Session checklist</Typography><Typography component="small" variant="inherit" sx={{
        color: "text.secondary"
      }}>Check off items as you finish</Typography></Box><Box className="session-blocks">{blocks.map((block, blockIndex) => {
        if (block.kind === 'break') return <Box className="session-block" key={'break-' + blockIndex}><MuiIcon aria-hidden="true" sx={{
            fontSize: 19
          }}>{'coffee'}</MuiIcon><Box><Typography component="strong" variant="inherit">Take a break</Typography><Typography component="small" variant="inherit">Session only · Pause whenever you need</Typography></Box><Box component="span">{block.minutes} min</Box></Box>;
        if (block.kind === 'review') return <Box className="session-block" key={block.type + block.id}><MuiIcon aria-hidden="true" sx={{
            fontSize: 19
          }}>{'restart_alt'}</MuiIcon><Box><Typography component="strong" variant="inherit">{block.title}</Typography><Typography component="small" variant="inherit">Revision · {session && sessionBlockDone(state, entry, block, session) ? 'Reviewed' : 'Optional recall'}</Typography></Box><Box component="span">{block.minutes} min</Box><MuiButton variant="outlined" component={RouterLink} to={block.path}>Open review</MuiButton></Box>;
        const index = entry.plan.days[block.day]?.tasks.findIndex((_, task) => taskIdentity(entry, block.day, task) === block.taskId) ?? -1;
        const originalTask = entry.plan.days[block.day]?.tasks[index];
        const task = originalTask && learningTask(entry.plan, block.day, originalTask, entry.id);
        if (!task) return <Box className="session-block" key={block.taskId}><Box component="span" sx={{
            color: "text.secondary"
          }}>An activity was removed from the plan. End this session to rebuild it.</Box></Box>;
        const done = Boolean(entry.done[`${block.day}:${index}`]);
        const editable = planDayAccess(entry.plan, block.day, planSchedule(entry, state.preferences.timezone, now).currentDay) === 'editable';
        const problem = planTaskProblem(task);
        return <Box className="session-block" key={block.taskId}><Checkbox size="small" checked={done} disabled={!session || pending || !editable} onChange={event => simple({
            type: 'plan-task',
            id: entry.id,
            day: block.day,
            task: index,
            taskId: block.taskId,
            completed: event.target.checked
          })} slotProps={{
            input: {
              "aria-label": 'Complete ' + task.title
            }
          }} /><Box><Typography component="strong" variant="inherit">{task.title}</Typography><Typography component="small" variant="inherit">Day {block.day + 1} · {task.kind}{done ? ' · Complete' : ''}</Typography></Box><Box component="span">{task.minutes} min</Box>{task.url ? task.url && <MuiButton variant="outlined" href={task.url} target="_blank" rel="noopener noreferrer">Open<MuiIcon aria-hidden="true" sx={{
              fontSize: 13
            }}>{'open_in_new'}</MuiIcon></MuiButton> : problem ? <MuiButton variant="outlined" component={RouterLink} to={'/app/coding?problem=' + problem}>Open</MuiButton> : (task.path || task.page) && <MuiButton variant="outlined" component={RouterLink} to={task.path || '/app/' + task.page}>Open</MuiButton>}</Box>;
      })}</Box>
    {!blocks.length && <Box sx={{
      textAlign: "center",
      p: 3,
      color: "text.secondary"
    }}><Typography component="strong" variant="inherit">{"No activity fits this session yet"}</Typography><Typography component="p" variant="inherit">{"Try a longer duration, edit today’s activities, or open Schedule. Future progress opens on its date."}</Typography></Box>}
    <Typography component="p" variant="inherit" sx={{
      color: "text.secondary"
    }}>{session ? session.minutes : preview.minutes} min estimated, including breaks{!session && preview.spare > 0 ? ` · ${preview.spare} min left available` : ''}. Progress updates this plan.</Typography>
    {submit.error || status.error ? <Alert severity="error" className="error">{submit.error || status.error}</Alert> : null}
    <Box sx={{
      display: "flex",
      alignItems: "center",
      gap: 1,
      flexWrap: "wrap"
    }}>{!session ? <MuiButton variant="contained" type="button" disabled={!blocks.length || submit.pending || budget < 5 || !Number.isFinite(budget)} onClick={submit.submit}>Start plan session</MuiButton> : <><MuiButton variant="outlined" type="button" disabled={status.pending} onClick={() => status.submit(session.status === 'paused' ? 'active' : 'paused')}>{session.status === 'paused' ? 'Resume session' : 'Pause session'}</MuiButton><MuiButton variant="contained" type="button" disabled={status.pending} onClick={() => status.submit('ended')}>End & save session</MuiButton></>}</Box>
  </Paper>;
}
export function usePlanningClock() {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const update = () => setNow(new Date());
    const timer = setInterval(update, 15000);
    window.addEventListener('focus', update);
    return () => {
      clearInterval(timer);
      window.removeEventListener('focus', update);
    };
  }, []);
  return now;
}
