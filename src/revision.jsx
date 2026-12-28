import { Accordion, AccordionSummary, AccordionDetails, Alert, Box, Checkbox, InputBase, LinearProgress, Button as MuiButton, Chip as MuiChip, Icon as MuiIcon, Link as MuiLink, Paper, ToggleButton, ToggleButtonGroup, Typography, TextField, FormControlLabel, ButtonGroup } from '@mui/material';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Link as RouterLink, useSearchParams } from 'react-router-dom';
import { addDays, localDay, reviewSchedule, safeURL } from '../shared/model.js';
import { drills } from '../shared/practice-experience.js';
import { defaultRevisionDigest, flashcardOverview, revisionInterval, revisionImportSummary, revisionModes, revisionOverview, revisionProblem, revisionProblemId, revisionPrompt, revisionRatings, revisionRetention, revisionSessionSize, revisionViews } from '../shared/revision.js';
import { dateText, downloadJSON, readJSON, useApp, useSubmit } from './ui.jsx';
const fields = event => Object.fromEntries(new FormData(event.currentTarget));
export function SmartRevision({
  today
}) {
  const {
    state,
    act,
    user,
    pending,
    simple
  } = useApp();
  const [params, setParams] = useSearchParams();
  const [view, setView] = useState(params.get('history') ? 'Reviewed' : revisionViews[0]);
  const [limit, setLimit] = useState(20);
  const [editing, setEditing] = useState('');
  const [showAdd, setShowAdd] = useState(false);
  const [session, setSession] = useState(null);
  const [status, setStatus] = useState('');
  const {
    suggested,
    queue,
    due,
    history,
    daily
  } = useMemo(() => {
    const overview = revisionOverview(state, today);
    return {
      ...overview,
      daily: overview.due.slice(0, revisionSessionSize).map(item => item.id)
    };
  }, [state, today]);
  const file = useRef(null);
  const selected = state.revision?.items.find(item => item.id === editing);
  const retention = revisionRetention(history);
  useEffect(() => {
    if (params.get('session') !== 'due') return;
    const problem = params.get('problem');
    const selected = problem ? due.filter(item => item.id === problem).map(item => item.id) : daily;
    if (selected.length) setSession(selected);else setView('My queue');
    setParams(previous => {
      const next = new URLSearchParams(previous);
      next.delete('session');
      next.delete('problem');
      next.set('view', 'problems');
      return next;
    }, {
      replace: true
    });
  }, [params, daily, due, setParams]);
  const add = useSubmit(async event => {
    const {
      problem,
      title
    } = fields(event);
    const id = revisionProblemId(problem);
    if (!id) throw new Error('Enter a LeetCode problem link or a problem slug such as two-sum.');
    await act({
      type: 'revision-add',
      id,
      title: title.trim() || undefined
    }, {
      message: 'Problem added to your revision queue.'
    });
    setShowAdd(false);
    setView('My queue');
  });
  const importActivity = useSubmit(async event => {
    const input = event.currentTarget;
    if (!input.files.length) return;
    try {
      const {
        revision
      } = await act({
        type: 'revision-import',
        submissions: await readJSON(input.files[0])
      });
      setView('Suggested');
      setStatus(revisionImportSummary(revision));
    } finally {
      input.value = '';
    }
  });
  const note = useSubmit(async event => {
    await act({
      type: 'revision-note',
      id: selected.id,
      ...fields(event)
    }, {
      message: 'Revision notes saved.'
    });
    setEditing('');
  });
  if (session) return <ReviewSession entries={session.map(id => ({
    type: 'problem',
    id
  }))} today={today} onClose={() => setSession(null)} />;
  return <Box sx={{
    display: "grid",
    alignContent: "start",
    gap: 2,
    minWidth: 0
  }}>
    <Paper component="section" elevation={0} className="revision-today" sx={{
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
      }}><Typography component="h2" variant="inherit">Problem reviews</Typography></Box>
      <Box component="dl" className="revision-stats"><Box><Box component="dt">Problems due</Box><Box component="dd">{due.length}</Box></Box><Box><Box component="dt">Problems reviewed today</Box><Box component="dd">{history.filter(item => localDay(new Date(item.at), state.preferences.timezone) === today).length}</Box></Box><Box><Box component="dt">New suggestions</Box><Box component="dd">{suggested.length}</Box></Box></Box>
      <Box sx={{
        display: "flex",
        alignItems: "center",
        gap: 1,
        flexWrap: "wrap"
      }}>
        {daily.length > 0 && <MuiButton variant="contained" type="button" onClick={() => setSession(daily)}>Start revision <MuiIcon aria-hidden="true" sx={{
            fontSize: 16
          }}>{'arrow_forward'}</MuiIcon></MuiButton>}
        {daily.length > 0 && <Box component="span" sx={{
          color: "text.secondary"
        }}>{daily.length} {daily.length === 1 ? 'problem' : 'problems'} · About {daily.length * 3} min</Box>}
        {daily.length === 0 && <Typography component="p" variant="inherit" sx={{
          color: "text.secondary"
        }}>{suggested.length ? 'Add a suggestion to start reviewing.' : 'You’re caught up on problem reviews.'}</Typography>}
      </Box>
    </Paper>
    <Box sx={{
      display: "flex",
      alignItems: "center",
      gap: 1,
      flexWrap: "wrap"
    }}>
      <MuiButton variant="outlined" type="button" onClick={() => {
        add.setError('');
        setShowAdd(!showAdd);
      }} aria-expanded={showAdd}><MuiIcon aria-hidden="true" sx={{
          fontSize: 16
        }}>{'add'}</MuiIcon> Add problem</MuiButton>
      <MuiButton variant="outlined" type="button" onClick={() => file.current.click()} disabled={importActivity.pending}><MuiIcon aria-hidden="true" sx={{
          fontSize: 16
        }}>{'upload_file'}</MuiIcon> Import activity</MuiButton>
      <InputBase type="file" inputRef={file} onChange={importActivity.submit} hidden slotProps={{
        input: {
          "accept": ".json,application/json"
        }
      }} />
      <MuiButton variant="text" type="button" onClick={() => downloadJSON('revision-activity-example.json', [{
        slug: 'two-sum',
        title: 'Two Sum',
        at: `${today}T12:00:00Z`,
        accepted: true
      }])}>Download import example</MuiButton>
    </Box>
    {importActivity.error ? <Alert severity="error" className="error">{importActivity.error}</Alert> : null}
    {status && <Typography component="small" variant="inherit" role="status" sx={{
      color: "text.secondary"
    }}>{status}</Typography>}
    {showAdd && <Paper component="section" elevation={0} sx={{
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
      }}><Typography component="h2" variant="inherit">Add a problem</Typography></Box><Box component="form" onSubmit={add.submit} sx={{
        display: "grid",
        gap: 1.75
      }}>
      <TextField name="problem" required placeholder="two-sum" slotProps={{
          htmlInput: {
            "maxLength": 200,
            "aria-label": "LeetCode link or problem slug"
          }
        }} label={"LeetCode link or problem slug"} fullWidth size="small" sx={{
          minWidth: 0
        }} />
      <TextField name="title" slotProps={{
          htmlInput: {
            "maxLength": 240,
            "aria-label": "Title (optional)"
          }
        }} label={"Title (optional)"} fullWidth size="small" sx={{
          minWidth: 0
        }} />
      {add.error ? <Alert severity="error" className="error">{add.error}</Alert> : null}<Box sx={{
          display: "flex",
          alignItems: "center",
          gap: 1,
          flexWrap: "wrap"
        }}><MuiButton variant="contained" type="submit" disabled={add.pending}>Add to queue</MuiButton><MuiButton variant="outlined" type="button" onClick={() => setShowAdd(false)}>Cancel</MuiButton></Box>
    </Box></Paper>}
    {selected && <Paper component="section" elevation={0} sx={{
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
      }}><Typography component="h2" variant="inherit">Notes for {selected.title}</Typography></Box><Box component="form" key={selected.id} onSubmit={note.submit} sx={{
        display: "grid",
        gap: 1.75
      }}>
      <TextField multiline name="notes" defaultValue={selected.notes} slotProps={{
          htmlInput: {
            "maxLength": 4000,
            "aria-label": "Intuition, complexity and mistakes"
          }
        }} label={"Intuition, complexity and mistakes"} fullWidth size="small" sx={{
          minWidth: 0
        }} />
      <TextField name="question" defaultValue={selected.question} slotProps={{
          htmlInput: {
            "maxLength": 300,
            "aria-label": "Personal flashcard question (optional)"
          }
        }} label={"Personal flashcard question (optional)"} fullWidth size="small" sx={{
          minWidth: 0
        }} />
      <TextField multiline name="answer" defaultValue={selected.answer} slotProps={{
          htmlInput: {
            "maxLength": 4000,
            "aria-label": "Personal flashcard answer (optional)"
          }
        }} label={"Personal flashcard answer (optional)"} fullWidth size="small" sx={{
          minWidth: 0
        }} />
      {note.error ? <Alert severity="error" className="error">{note.error}</Alert> : null}<Box sx={{
          display: "flex",
          alignItems: "center",
          gap: 1,
          flexWrap: "wrap"
        }}><MuiButton variant="contained" type="submit" disabled={note.pending}>Save notes</MuiButton><MuiButton variant="outlined" type="button" onClick={() => setEditing('')}>Cancel</MuiButton></Box>
    </Box></Paper>}
    <ToggleButtonGroup exclusive aria-label="Filter" value={view} onChange={(_, next) => {
      if (next !== null) (value => {
        setView(value);
        setLimit(20);
      })(next);
    }} sx={{
      display: "flex",
      maxWidth: "100%",
      overflowX: "auto",
      mb: 2
    }}>{revisionViews.map(item => {
        const [key, label] = Array.isArray(item) ? item : [item, item];
        return <ToggleButton key={key} value={key} className={key === view ? " selected" : ""}>{label}</ToggleButton>;
      })}</ToggleButtonGroup>
    {view === 'Suggested' && <Paper component="section" elevation={0} sx={{
      minWidth: 0,
      border: 1,
      borderColor: "divider",
      borderRadius: 2,
      bgcolor: "background.paper",
      p: 2.5
    }}>{suggested.length ? suggested.slice(0, limit).map(item => <Box className="list-row revision-row" key={item.id}>
    <Box><Typography component="strong" variant="inherit">{item.title}</Typography><Typography component="small" variant="inherit">{[item.topic, item.activity && `${item.activity.attempts} observed ${item.activity.attempts === 1 ? 'attempt' : 'attempts'} · ${item.activity.accepted ? 'Accepted' : 'No acceptance observed'}`, item.due && (item.due <= today ? 'Ready to review' : `Due ${dateText(item.due)}`)].filter(Boolean).join(' · ') || 'Practice logged in DevOrbit'}</Typography></Box>
    <Box sx={{
          display: "flex",
          alignItems: "center",
          gap: 1,
          flexWrap: "wrap"
        }}>
      {item.status === 'suggested' ? <MuiButton variant="outlined" type="button" disabled={pending} onClick={() => simple({
            type: 'revision-add',
            id: item.id
          }, {
            message: 'Added to your revision queue.'
          })}>Add to queue</MuiButton> : item.due <= today && <MuiButton variant="contained" type="button" onClick={() => setSession([item.id])}>Review</MuiButton>}
      {item.status === 'queued' && <MuiButton variant="outlined" type="button" onClick={() => {
            note.setError('');
            setEditing(item.id);
          }}>Notes</MuiButton>}
      <MuiButton variant="text" type="button" disabled={pending} onClick={() => simple({
            type: 'revision-dismiss',
            id: item.id
          })}>{item.status === 'suggested' ? 'Dismiss' : 'Remove from queue'}</MuiButton>
    </Box>
  </Box>) : <Box sx={{
        textAlign: "center",
        p: 3,
        color: "text.secondary"
      }}><Typography component="strong" variant="inherit">{"No suggestions yet"}</Typography><Typography component="p" variant="inherit">{"Log a practice attempt, sync a linked LeetCode profile, or import a submission file."}</Typography></Box>}</Paper>}
    {view === 'My queue' && <Paper component="section" elevation={0} sx={{
      minWidth: 0,
      border: 1,
      borderColor: "divider",
      borderRadius: 2,
      bgcolor: "background.paper",
      p: 2.5
    }}>{queue.length ? queue.slice(0, limit).map(item => <Box className="list-row revision-row" key={item.id}>
    <Box><Typography component="strong" variant="inherit">{item.title}</Typography><Typography component="small" variant="inherit">{[item.topic, item.activity && `${item.activity.attempts} observed ${item.activity.attempts === 1 ? 'attempt' : 'attempts'} · ${item.activity.accepted ? 'Accepted' : 'No acceptance observed'}`, item.due && (item.due <= today ? 'Ready to review' : `Due ${dateText(item.due)}`)].filter(Boolean).join(' · ') || 'Practice logged in DevOrbit'}</Typography></Box>
    <Box sx={{
          display: "flex",
          alignItems: "center",
          gap: 1,
          flexWrap: "wrap"
        }}>
      {item.status === 'suggested' ? <MuiButton variant="outlined" type="button" disabled={pending} onClick={() => simple({
            type: 'revision-add',
            id: item.id
          }, {
            message: 'Added to your revision queue.'
          })}>Add to queue</MuiButton> : item.due <= today && <MuiButton variant="contained" type="button" onClick={() => setSession([item.id])}>Review</MuiButton>}
      {item.status === 'queued' && <MuiButton variant="outlined" type="button" onClick={() => {
            note.setError('');
            setEditing(item.id);
          }}>Notes</MuiButton>}
      <MuiButton variant="text" type="button" disabled={pending} onClick={() => simple({
            type: 'revision-dismiss',
            id: item.id
          })}>{item.status === 'suggested' ? 'Dismiss' : 'Remove from queue'}</MuiButton>
    </Box>
  </Box>) : <Box sx={{
        textAlign: "center",
        p: 3,
        color: "text.secondary"
      }}><Typography component="strong" variant="inherit">{"Your queue is empty"}</Typography><Typography component="p" variant="inherit">{"Add a problem or pick a suggestion to schedule your first review."}</Typography></Box>}</Paper>}
    {view === 'Reviewed' && <>
      {retention.length > 0 && <Paper component="section" elevation={0} sx={{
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
        }}><Typography component="h2" variant="inherit">Recall by topic</Typography></Box><Typography component="p" variant="inherit" sx={{
          color: "text.secondary"
        }}>Share of reviews you rated Good or Easy.</Typography>{retention.map(topic => <Box className="list-row" key={topic.name}><Box><Typography component="strong" variant="inherit">{topic.name}</Typography><Typography component="small" variant="inherit">{topic.confident} of {topic.total} reviews</Typography></Box><MuiChip size="small" label={<> {topic.percent}%</>} /></Box>)}</Paper>}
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
        }}><Typography component="h2" variant="inherit">Problem review history</Typography></Box>{history.length ? history.slice(0, limit).map(item => <Box className="list-row" key={`${item.problemId}-${item.id}`}><Box><Typography component="strong" variant="inherit">{item.title}</Typography><Typography component="small" variant="inherit">{item.mode} · {item.rating} · Next due {dateText(item.due)}</Typography></Box><Box component="time" dateTime={item.at}>{dateText(item.at)}</Box></Box>) : <Box sx={{
          textAlign: "center",
          p: 3,
          color: "text.secondary"
        }}><Typography component="strong" variant="inherit">{"No problem reviews yet"}</Typography></Box>}</Paper>
    </>}
    {(view === 'Reviewed' ? history : view === 'Suggested' ? suggested : queue).length > limit && <MuiButton variant="text" type="button" onClick={() => setLimit(limit + 20)}>Show more</MuiButton>}
    {user && <DigestSettings key={user.id} />}
  </Box>;
}
export function DigestSettings() {
  const {
    state,
    act,
    config
  } = useApp();
  const digest = state.revision?.digest ?? defaultRevisionDigest;
  const save = useSubmit(async event => {
    const {
      enabled,
      time
    } = fields(event);
    await act({
      type: 'revision-digest',
      enabled: Boolean(enabled),
      time
    }, {
      message: 'Daily reminder preferences saved.'
    });
  });
  return <Paper component="section" elevation={0} sx={{
    minWidth: 0,
    border: 1,
    borderColor: "divider",
    borderRadius: 2,
    bgcolor: "background.paper",
    p: 2.5
  }}><Accordion><AccordionSummary expandIcon={<MuiIcon aria-hidden="true">{'expand_more'}</MuiIcon>}>Daily reminder</AccordionSummary><AccordionDetails sx={{
        p: 0
      }}><Box component="form" className="import-box" onSubmit={save.submit} sx={{
          display: "grid",
          gap: 1.75
        }}>
    <FormControlLabel control={<Checkbox size="small" name="enabled" defaultChecked={digest.enabled} />} label={"Combine due reviews and new suggestions in one daily digest"} sx={{
            m: 0,
            alignItems: "center",
            gap: 1,
            "& .MuiFormControlLabel-label": {
              minWidth: 0
            }
          }} />
    <TextField type="time" name="time" defaultValue={digest.time} required slotProps={{
            inputLabel: {
              shrink: true
            },
            htmlInput: {
              "aria-label": `Reminder time (${state.preferences.timezone})`
            }
          }} label={`Reminder time (${state.preferences.timezone})`} fullWidth size="small" sx={{
            minWidth: 0
          }} />
    <Typography component="small" variant="inherit" sx={{
            color: "text.secondary"
          }}>{config.revisionPush ? 'Enable mobile push on the devices where you want reminders.' : 'Mobile push delivery is unavailable on this server.'}</Typography>
    {save.error ? <Alert severity="error" className="error">{save.error}</Alert> : null}<MuiButton variant="outlined" type="submit" disabled={save.pending}>Save reminder</MuiButton>
  </Box></AccordionDetails></Accordion></Paper>;
}
function Ratings({
  item,
  isCard,
  mode,
  today,
  onSaved
}) {
  const {
    act
  } = useApp();
  const request = useRef(null);
  const rate = useSubmit(async rating => {
    request.current ??= {
      ...(isCard ? {
        type: 'review'
      } : {
        type: 'revision-rate',
        mode
      }),
      id: item.id,
      rating,
      requestId: crypto.randomUUID()
    };
    const {
      state
    } = await act(request.current);
    const saved = (isCard ? state.cards : state.revision.items).find(row => row.id === item.id);
    onSaved(saved.due, rating);
  });
  return <Box sx={{
    display: "grid",
    alignContent: "start",
    gap: 2,
    minWidth: 0
  }}>
    <Typography component="strong" variant="inherit">How well did you recall it?</Typography>
    <ButtonGroup aria-label="Recall outcome" sx={{
      display: "flex",
      flexWrap: "wrap",
      gap: 1,
      "& .MuiButton-root": {
        flexDirection: "column",
        flex: "1 1 100px"
      }
    }}>{revisionRatings.map(rating => {
        const due = isCard ? reviewSchedule(item.stage, rating, today).due : addDays(today, revisionInterval(rating, item.history));
        const label = due === addDays(today, 1) ? 'Tomorrow' : dateText(due);
        return <MuiButton variant="outlined" type="button" key={rating} aria-label={rating} aria-description={'Next due ' + label} disabled={rate.pending || Boolean(request.current && request.current.rating !== rating)} onClick={() => rate.submit(rating)}>{rating}<Typography component="small" variant="inherit">{label}</Typography></MuiButton>;
      })}</ButtonGroup>
    {rate.error ? <Alert severity="error" className="error">{rate.error}</Alert> : null}
  </Box>;
}
function RecallQuestion({
  item,
  isCard,
  today,
  onSaved
}) {
  const {
    state,
    pending
  } = useApp();
  const [mode, setMode] = useState(revisionModes[0]);
  const [revealed, setRevealed] = useState(false);
  const note = isCard && item.noteId && state.notes.find(row => row.id === item.noteId);
  const prompt = isCard ? {
    answer: item.back
  } : revisionPrompt(item, mode);
  const practice = !isCard && state.practice[item.id];
  const drill = !isCard && drills.find(row => 'drill-' + row.id === item.id);
  const provider = !isCard && !drill && revisionProblem(item.id);
  const source = safeURL(practice?.reflection?.url) || !practice?.reflection && provider?.url;
  const solution = practice?.solutions?.[0];
  const practiceNote = practice?.attempts?.find(attempt => attempt.notes)?.notes;
  const reSolve = mode === 'Re-solve';
  return <>
    {item.topic && <MuiChip size="small" label={<> {item.topic}</>} />}
    <Typography component="h2" variant="inherit">{isCard ? item.front : item.title}</Typography>
    {!isCard && <><ToggleButtonGroup exclusive aria-label="Review method" value={mode} onChange={(_, next) => {
        if (next !== null) (value => {
          if (!pending) {
            setMode(value);
            setRevealed(false);
          }
        })(next);
      }} sx={{
        display: "flex",
        maxWidth: "100%",
        overflowX: "auto",
        mb: 2
      }}>{revisionModes.map(item => {
          const [key, label] = Array.isArray(item) ? item : [item, item];
          return <ToggleButton key={key} value={key} className={key === mode ? " selected" : ""}>{label}</ToggleButton>;
        })}</ToggleButtonGroup>
      <Typography component="p" variant="inherit">{prompt.question}</Typography></>}
    {reSolve ? source ? source && <MuiButton variant="outlined" href={source} target="_blank" rel="noopener noreferrer">{practice?.reflection ? 'Open original problem' : 'Open on ' + provider.provider}<MuiIcon aria-hidden="true" sx={{
        fontSize: 13
      }}>{'open_in_new'}</MuiIcon></MuiButton> : <MuiButton variant="outlined" component={RouterLink} to={'/app/coding?' + new URLSearchParams(drill ? {
      section: 'drills',
      drill: drill.id
    } : {
      section: 'log',
      reflect: item.id
    })}>Open practice</MuiButton> : <MuiButton variant={(revealed ? 'text' : 'primary') === "primary" ? "contained" : "outlined"} className={" " + (revealed ? 'text' : 'primary')} type="button" disabled={pending} aria-expanded={revealed} onClick={() => setRevealed(!revealed)}>
        {revealed ? 'Hide' : 'Reveal'} {isCard ? 'answer' : 'explanation'} {!revealed && <MuiIcon aria-hidden="true" sx={{
        fontSize: 15
      }}>{'arrow_forward'}</MuiIcon>}
      </MuiButton>}
    {revealed && <Box sx={{
      display: "grid",
      alignContent: "start",
      gap: 2,
      minWidth: 0
    }}>
      <Typography component="p" variant="inherit" className="prewrap answer">{prompt.answer}</Typography>
      {practiceNote && !prompt.answer.includes(practiceNote) && <Typography component="p" variant="inherit" className="prewrap"><Typography component="strong" variant="inherit">From your practice log</Typography>{'\n'}{practiceNote}</Typography>}
      {solution && <Accordion><AccordionSummary expandIcon={<MuiIcon aria-hidden="true">{'expand_more'}</MuiIcon>}>Saved solution · {solution.language}</AccordionSummary><AccordionDetails sx={{
          p: 0
        }}><Typography component="pre" variant="inherit">{solution.code}</Typography></AccordionDetails></Accordion>}
      {note && <MuiLink component={RouterLink} underline="none" className="inline-link" to={'/app/vault?note=' + encodeURIComponent(note.id)}>Read original note <MuiIcon aria-hidden="true" sx={{
          fontSize: 15
        }}>{'arrow_forward'}</MuiIcon></MuiLink>}
      {!isCard && source && source && <MuiButton variant="outlined" href={source} target="_blank" rel="noopener noreferrer">Open problem<MuiIcon aria-hidden="true" sx={{
          fontSize: 13
        }}>{'open_in_new'}</MuiIcon></MuiButton>}
    </Box>}
    {(revealed || reSolve) && item.due <= today && <Ratings item={item} isCard={isCard} mode={mode} today={today} onSaved={onSaved} />}
  </>;
}
export function ReviewSession({
  entries,
  today,
  onClose
}) {
  const {
    state,
    pending
  } = useApp();
  const [index, setIndex] = useState(0);
  const [results, setResults] = useState([]);
  const current = entries[index];
  const isCard = current?.type === 'card';
  const item = current && (isCard ? state.cards : state.revision.items).find(row => row.id === current.id);
  const ready = item && (isCard || item.status === 'queued') && item.due <= today;
  const saved = results.find(row => row.index === index);
  const next = () => setIndex(position => position + 1);
  const heading = useRef(null);
  useEffect(() => {
    heading.current?.focus();
  }, [index, saved]);
  return <Paper component="section" elevation={0} className="flashcard revision-session dr-session" sx={{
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
    }}>
      <Box component="span" ref={heading} tabIndex={-1} className="dr-label">{current ? (isCard ? 'Flashcard' : 'Problem') + ' · ' + (index + 1) + ' of ' + entries.length : 'Session complete'}</Box>
      <MuiButton variant="text" type="button" disabled={pending} onClick={onClose}>Back to revision</MuiButton>
    </Box>
    <LinearProgress variant="determinate" value={index + Number(Boolean(saved)) * 100 / entries.length} aria-label="Session progress" />
    {!current ? <>
      <Typography component="h2" variant="inherit">{results.length} {results.length === 1 ? 'review' : 'reviews'} completed</Typography>
      {results.map(row => <Box className="dr-result" key={row.index}><MuiIcon aria-hidden="true" sx={{
          fontSize: 18
        }}>{'check_circle'}</MuiIcon>
        <Box><Typography component="strong" variant="inherit">{row.title}</Typography><Typography component="small" variant="inherit">{row.rating} · Next due {dateText(row.due)}</Typography></Box></Box>)}
      <MuiButton variant="contained" type="button" onClick={onClose}>Done</MuiButton>
    </> : saved ? <>
      <Typography component="h2" variant="inherit">Review saved</Typography><Typography component="p" variant="inherit" role="status">{saved.rating} · Next due {dateText(saved.due)}</Typography>
      <MuiButton variant="contained" type="button" onClick={next}>{index + 1 === entries.length ? 'Finish revision' : entries[index + 1].type === 'card' ? 'Next flashcard' : 'Next problem'} <MuiIcon aria-hidden="true" sx={{
          fontSize: 16
        }}>{'arrow_forward'}</MuiIcon></MuiButton>
    </> : ready ? <RecallQuestion key={index} item={item} isCard={isCard} today={today} onSaved={(due, rating) => setResults(rows => [...rows, {
      index,
      title: isCard ? item.front : item.title,
      due,
      rating
    }])} /> : <><Typography component="p" variant="inherit">This item is no longer due.</Typography><MuiButton variant="outlined" type="button" onClick={next}>Continue</MuiButton></>}
  </Paper>;
}
export function FlashcardRevision({
  today,
  editing,
  setEditing
}) {
  const {
    state,
    act,
    simple,
    notify,
    confirm
  } = useApp();
  const [params, setParams] = useSearchParams();
  const [tab, setTab] = useState('Due for review');
  const {
    cards,
    due
  } = flashcardOverview(state.cards, today);
  const pinned = params.get('card');
  const card = pinned ? cards.find(item => item.id === pinned) : due[0];
  const edit = cards.find(item => item.id === editing);
  const nextDate = cards.map(item => item.due).sort()[0];
  const save = useSubmit(async event => {
    const result = await act({
      type: 'card',
      id: edit?.id,
      item: fields(event)
    }, {
      message: 'Flashcard saved.'
    });
    if (!edit) {
      setTab('Due for review');
      setParams({
        view: 'flashcards',
        card: result.id
      });
    }
    setEditing(null);
  });
  const history = tab === 'Review history' && state.cards.flatMap(item => item.history.map(row => ({
    ...row,
    title: item.front
  }))).sort((a, b) => b.at.localeCompare(a.at)).slice(0, 40);
  return <Box sx={{
    display: "grid",
    alignContent: "start",
    gap: 2,
    minWidth: 0
  }}>
    <ToggleButtonGroup exclusive aria-label="Filter" value={tab} onChange={(_, next) => {
      if (next !== null) setTab(next);
    }} sx={{
      display: "flex",
      maxWidth: "100%",
      overflowX: "auto",
      mb: 2
    }}>{['Due for review', 'All flashcards', 'Review history'].map(item => {
        const [key, label] = Array.isArray(item) ? item : [item, item];
        return <ToggleButton key={key} value={key} className={key === tab ? " selected" : ""}>{label}</ToggleButton>;
      })}</ToggleButtonGroup>
    {editing && <Paper component="section" elevation={0} sx={{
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
      }}><Typography component="h2" variant="inherit">{edit ? 'Edit flashcard' : 'New flashcard'}</Typography></Box>
      <Box component="form" key={editing} onSubmit={save.submit} sx={{
        display: "grid",
        gap: 1.75
      }}>
        <TextField name="front" required defaultValue={edit?.front} slotProps={{
          htmlInput: {
            "maxLength": 300,
            "aria-label": "Question"
          }
        }} label={"Question"} fullWidth size="small" sx={{
          minWidth: 0
        }} />
        <TextField multiline name="back" required defaultValue={edit?.back} slotProps={{
          htmlInput: {
            "maxLength": 6000,
            "aria-label": "Answer"
          }
        }} label={"Answer"} fullWidth size="small" sx={{
          minWidth: 0
        }} />
        <TextField name="topic" defaultValue={edit?.topic} slotProps={{
          htmlInput: {
            "maxLength": 80,
            "aria-label": "Topic"
          }
        }} label={"Topic"} fullWidth size="small" sx={{
          minWidth: 0
        }} />
        {save.error ? <Alert severity="error" className="error">{save.error}</Alert> : null}<Box sx={{
          display: "flex",
          alignItems: "center",
          gap: 1,
          flexWrap: "wrap"
        }}><MuiButton variant="contained" type="submit" disabled={save.pending}>Save card</MuiButton>
          <MuiButton variant="outlined" type="button" onClick={() => setEditing(null)}>Cancel</MuiButton></Box>
      </Box></Paper>}
    {tab === 'Due for review' && <Paper component="section" elevation={0} className="flashcard revision-session dr-session" sx={{
      minWidth: 0,
      border: 1,
      borderColor: "divider",
      borderRadius: 2,
      bgcolor: "background.paper",
      p: 2.5
    }}>
      {pinned && <MuiButton variant="text" type="button" onClick={() => setParams({
        view: 'flashcards'
      })}>Back to due cards</MuiButton>}
      {card ? <>
        <Box className="dr-label">{card.due > today ? 'Preview · Due ' + dateText(card.due) + ' · Schedule unchanged' : due.length + ' due'}</Box>
        <RecallQuestion key={card.id} item={card} isCard today={today} onSaved={date => {
          notify('Review saved · Next due ' + dateText(date));
          if (pinned) setParams({
            view: 'flashcards'
          }, {
            replace: true
          });
        }} />
      </> : pinned ? <Box sx={{
        textAlign: "center",
        p: 3,
        color: "text.secondary"
      }}><Typography component="strong" variant="inherit">{"This flashcard is unavailable"}</Typography><Typography component="p" variant="inherit">{"Open All flashcards to find a saved question."}</Typography></Box> : <Box sx={{
        textAlign: "center",
        p: 3,
        color: "text.secondary"
      }}><Box className="empty-icon"><MuiIcon aria-hidden="true" sx={{
            fontSize: 22
          }}>{"restart_alt"}</MuiIcon></Box><Typography component="strong" variant="inherit">{"You’re caught up"}</Typography>{(nextDate ? 'Your next card is due ' + dateText(nextDate) + '.' : 'Save a question from today’s reading or create your own flashcard.') && <Typography component="p" variant="inherit">{nextDate ? 'Your next card is due ' + dateText(nextDate) + '.' : 'Save a question from today’s reading or create your own flashcard.'}</Typography>}{<MuiButton variant="outlined" component={RouterLink} to="/app/revision">Today’s reading <MuiIcon aria-hidden="true" sx={{
            fontSize: 15
          }}>{'arrow_forward'}</MuiIcon></MuiButton>}</Box>}
    </Paper>}
    {tab === 'All flashcards' && <Paper component="section" elevation={0} sx={{
      minWidth: 0,
      border: 1,
      borderColor: "divider",
      borderRadius: 2,
      bgcolor: "background.paper",
      p: 2.5
    }}>{cards.length ? cards.map(item => <Box className="list-row revision-row" key={item.id}>
      <Box><Typography component="strong" variant="inherit">{item.front}</Typography><Typography component="small" variant="inherit">Due {dateText(item.due)} · {item.history.length} reviews</Typography></Box>
      <Box sx={{
          display: "flex",
          alignItems: "center",
          gap: 1,
          flexWrap: "wrap"
        }}><MuiButton variant="outlined" type="button" onClick={() => {
            setParams({
              view: 'flashcards',
              card: item.id
            });
            setTab('Due for review');
          }}>{item.due > today ? 'Preview' : 'Review'}</MuiButton>
        <MuiButton variant="outlined" type="button" onClick={() => setEditing(item.id)}>Edit</MuiButton>
        <MuiButton variant="outlined" type="button" aria-label={'Delete ' + item.front} onClick={async () => (await confirm('Delete this flashcard?')) && simple({
            type: 'card-delete',
            id: item.id
          }, {
            message: 'Flashcard deleted.'
          })} color="error"><MuiIcon aria-hidden="true" sx={{
              fontSize: 15
            }}>{'delete_outline'}</MuiIcon></MuiButton></Box>
    </Box>) : <Box sx={{
        textAlign: "center",
        p: 3,
        color: "text.secondary"
      }}><Typography component="strong" variant="inherit">{"No flashcards yet"}</Typography></Box>}</Paper>}
    {tab === 'Review history' && <Paper component="section" elevation={0} sx={{
      minWidth: 0,
      border: 1,
      borderColor: "divider",
      borderRadius: 2,
      bgcolor: "background.paper",
      p: 2.5
    }}>{history.length ? history.map(item => <Box className="list-row" key={item.id}>
      <Box><Typography component="strong" variant="inherit">{item.title}</Typography><Typography component="small" variant="inherit">Rated {item.rating} · Next due {dateText(item.due)}</Typography></Box>
      <Box component="time">{dateText(item.at)}</Box></Box>) : <Box sx={{
        textAlign: "center",
        p: 3,
        color: "text.secondary"
      }}><Typography component="strong" variant="inherit">{"No reviews recorded"}</Typography></Box>}</Paper>}
  </Box>;
}
