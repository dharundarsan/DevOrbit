import { Alert, Box, Button as MuiButton, Icon as MuiIcon, Link as MuiLink, Paper, ToggleButton, ToggleButtonGroup, Typography } from '@mui/material';
import { useEffect, useRef, useState } from 'react';
import { Link as RouterLink, useSearchParams } from 'react-router-dom';
import { dailyReading, readingCardId, readingKey } from '../shared/daily-reading.js';
import { addDays, localDay } from '../shared/model.js';
import { dailyRevision } from '../shared/daily-revision.js';
import { usePlanningClock } from './planning-clock.js';
import { DigestSettings, FlashcardRevision, ReviewSession, SmartRevision } from './revision.jsx';
import { cls, dateText, useApp, useSubmit } from './ui.jsx';
import './daily-revision.css';
const dateLabel = (day, format) => new Date(day + 'T12:00:00').toLocaleDateString(undefined, format);
export function Revision() {
  const {
    state,
    user
  } = useApp();
  const today = localDay(usePlanningClock(), state.preferences.timezone);
  return <RevisionPage key={user?.id ?? 'guest'} today={today} />;
}
function RevisionPage({
  today
}) {
  const [params, setParams] = useSearchParams();
  const [editing, setEditing] = useState(null);
  const [session, setSession] = useState(null);
  const view = params.has('session') || params.get('view') === 'problems' ? 'problems' : params.get('view') === 'flashcards' ? 'flashcards' : 'daily';
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [view, session]);
  const navigate = value => {
    setSession(null);
    setEditing(null);
    setParams(value === 'daily' ? {} : {
      view: value
    });
  };
  return <Box className="dr-page">
    <Box component="header" className="dr-header">
      <Box><Typography component="p" variant="inherit">{dateLabel(today, {
            weekday: 'long',
            day: 'numeric',
            month: 'long'
          })}</Typography><Typography component="h1" variant="inherit">Daily revision</Typography></Box>
      <MuiButton variant="outlined" type="button" onClick={() => {
        navigate('flashcards');
        setEditing('new');
      }}><MuiIcon aria-hidden="true" sx={{
          fontSize: 16
        }}>{'add'}</MuiIcon> New flashcard</MuiButton>
    </Box>
    <ToggleButtonGroup exclusive aria-label="Revision materials" className="dr-nav" value={view} onChange={(_, next) => {
      if (next !== null) navigate(next);
    }} sx={{
      "& .MuiToggleButton-root": { flex: { xs: 1, sm: "0 0 auto" }, px: { xs: 0.5, sm: 2 } },
      display: "flex",
      maxWidth: "100%",
      overflowX: "auto",
      mb: 2
    }}>{[['daily', 'Today'], ['problems', 'Problems'], ['flashcards', 'Flashcards']].map(item => {
        const [key, label] = Array.isArray(item) ? item : [item, item];
        return <ToggleButton key={key} value={key} className={key === view ? " selected" : ""}>{label}</ToggleButton>;
      })}</ToggleButtonGroup>
    {view === 'daily' && (session ? <ReviewSession entries={session} today={today} onClose={() => setSession(null)} /> : <DailyOverview today={today} start={setSession} />)}
    {view === 'problems' && <SmartRevision today={today} />}
    {view === 'flashcards' && <FlashcardRevision today={today} editing={editing} setEditing={setEditing} />}
  </Box>;
}
function DailyOverview({
  today,
  start
}) {
  const {
    state,
    user,
    pending,
    simple
  } = useApp();
  const {
    problems,
    flashcards,
    round,
    total,
    upcoming,
    week,
    active,
    reviewed,
    note,
    suggested,
    hasProblemHistory
  } = dailyRevision(state, today);
  const suggestion = suggested[0];
  const lesson = dailyReading(state, today);
  const tomorrow = addDays(today, 1);
  const startButton = total > 0 && <MuiButton variant="contained" type="button" aria-label="Start revision" onClick={() => start(round.entries)}>
    Start revision <Box component="span">· {round.minutes} min</Box><MuiIcon aria-hidden="true" sx={{
      fontSize: 16
    }}>{'arrow_forward'}</MuiIcon>
  </MuiButton>;
  return <Box className="dr-layout">
    <Box className="dr-main">
      {total > 0 && <Box className="dr-mobile-start"><Typography component="strong" variant="inherit">{total} due</Typography>{startButton}</Box>}
      <Reading key={today + lesson.id} today={today} lesson={lesson} tomorrow={tomorrow} />
      {Boolean(note) && <MuiLink component={RouterLink} underline="none" className="dr-note" to={'/app/vault?note=' + encodeURIComponent(note.id)}>
        <MuiIcon aria-hidden="true" sx={{
          fontSize: 19
        }}>{'edit_note'}</MuiIcon><Box><Box component="span" className="dr-label">From your vault</Box>
          <Typography component="h3" variant="inherit">{note.title}</Typography><Typography component="p" variant="inherit">{note.body}</Typography></Box><MuiIcon aria-hidden="true" sx={{
          fontSize: 18
        }}>{'chevron_right'}</MuiIcon>
      </MuiLink>}
    </Box>
    <Box component="aside" className="dr-side">
      <Paper component="section" elevation={0} className="dr-queue" sx={{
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
        }}><Typography component="h2" variant="inherit">Review queue</Typography><Typography component="strong" variant="inherit">{total} due</Typography></Box>
        <MuiLink component={RouterLink} underline="none" to="?view=problems"><MuiIcon aria-hidden="true" sx={{
            fontSize: 17
          }}>{'code'}</MuiIcon>Problems <Box component="span">{problems.length}</Box><MuiIcon aria-hidden="true" sx={{
            fontSize: 15
          }}>{'chevron_right'}</MuiIcon></MuiLink>
        <MuiLink component={RouterLink} underline="none" to="?view=flashcards"><MuiIcon aria-hidden="true" sx={{
            fontSize: 17
          }}>{'layers'}</MuiIcon>Flashcards <Box component="span">{flashcards.length}</Box><MuiIcon aria-hidden="true" sx={{
            fontSize: 15
          }}>{'chevron_right'}</MuiIcon></MuiLink>
        {total ? <>
          <Typography component="p" variant="inherit">{round.entries.length < total ? 'Start with ' + round.entries.length + ' of ' + total + ' due. The rest stay in your queue.' : 'Recall the answer, then compare and rate it.'}</Typography>
          {startButton}
        </> : <Typography component="p" variant="inherit">{upcoming ? 'Next review ' + (upcoming === tomorrow ? 'tomorrow.' : 'on ' + dateText(upcoming) + '.') : 'Save a question from the daily read to review it tomorrow.'}</Typography>}
      </Paper>
      <Paper component="section" elevation={0} className="dr-week" sx={{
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
        }}><Typography component="h2" variant="inherit">Last 7 days</Typography><Typography component="small" variant="inherit">{week.filter(day => active.has(day)).length} of 7 active</Typography></Box>
        <Box className="dr-days">{week.map(day => <Box component="time" key={day} dateTime={day} aria-current={day === today ? 'date' : undefined} aria-label={dateText(day) + (active.has(day) ? ', completed' : ', no revision')} className={active.has(day) ? 'dr-active' : ''}>
          {dateLabel(day, {
              weekday: 'short'
            })}<Box component="span">{active.has(day) ? <MuiIcon aria-hidden="true" sx={{
                fontSize: 15
              }}>{'check'}</MuiIcon> : Number(day.slice(-2))}</Box>
        </Box>)}</Box>
        <Typography component="p" variant="inherit">{reviewed || state.events[readingKey(today)] ? [state.events[readingKey(today)] && 'Daily read complete', reviewed > 0 && reviewed + ' reviewed today'].filter(Boolean).join(' · ') : 'Answer the daily question or finish one review to mark today.'}</Typography>
        {hasProblemHistory && <MuiLink component={RouterLink} underline="none" className="inline-link" to="?view=problems&history=1">Problem history <MuiIcon aria-hidden="true" sx={{
            fontSize: 14
          }}>{'arrow_forward'}</MuiIcon></MuiLink>}
      </Paper>
      {suggestion && <Paper component="section" elevation={0} className="dr-suggestion" sx={{
        minWidth: 0,
        border: 1,
        borderColor: "divider",
        borderRadius: 2,
        bgcolor: "background.paper",
        p: 2.5
      }}>
        <Box component="span" className="dr-label">From your practice</Box><Typography component="h3" variant="inherit">{suggestion.title}</Typography>
        <Box sx={{
          display: "flex",
          alignItems: "center",
          gap: 1,
          flexWrap: "wrap"
        }}><MuiButton variant="outlined" type="button" disabled={pending} onClick={() => simple({
            type: 'revision-add',
            id: suggestion.id
          }, {
            message: 'Added to your revision queue.'
          })}>Add to queue</MuiButton>
          <MuiLink component={RouterLink} underline="none" className="inline-link" to="?view=problems">All suggestions ({suggested.length})</MuiLink></Box>
      </Paper>}
      {user && <DigestSettings key={user.id} />}
    </Box>
  </Box>;
}
function Reading({
  today,
  lesson,
  tomorrow
}) {
  const {
    state,
    act
  } = useApp();
  const saved = state.events[readingKey(today)];
  const card = state.cards.find(item => item.id === readingCardId(lesson));
  const next = dailyReading(state, tomorrow);
  const action = {
    day: today,
    lessonId: lesson.id
  };
  const feedback = useRef(null);
  const check = useSubmit(async choice => {
    await act({
      type: 'revision-read',
      ...action,
      choice
    });
    requestAnimationFrame(() => feedback.current?.scrollIntoView({
      block: 'nearest'
    }));
  });
  const bookmark = useSubmit(() => act({
    type: 'revision-bookmark',
    ...action
  }));
  const correct = saved?.choice === lesson.answer;
  return <Box component="article" className="dr-reading">
    <Box className="dr-meta">
      <Box component="span" className="dr-label"><MuiIcon aria-hidden="true" sx={{
          fontSize: 16
        }}>{'menu_book'}</MuiIcon> Daily read</Box>
      <Box component="span">{lesson.topic}</Box><Box component="span"><MuiIcon aria-hidden="true" sx={{
          fontSize: 14
        }}>{'schedule'}</MuiIcon> 2 min</Box>
    </Box>
    <Typography component="h2" variant="inherit">{lesson.title}</Typography>
    <Typography component="p" variant="inherit">{lesson.concept}</Typography>
    <Box className="dr-example">
      <MuiIcon aria-hidden="true" sx={{
        fontSize: 18
      }}>{'lightbulb'}</MuiIcon><Box><Typography component="strong" variant="inherit">In practice</Typography><Typography component="p" variant="inherit">{lesson.example}</Typography></Box>
    </Box>
    <Box component="section" className="dr-question" aria-labelledby="dr-question-title">
      <Box component="span" className="dr-label">Quick check</Box>
      <Typography component="h3" variant="inherit" id="dr-question-title">{lesson.question}</Typography>
      <Box className="dr-options">{lesson.choices.map((choice, index) => {
          const right = saved && index === lesson.answer;
          const picked = index === saved?.choice;
          return <ToggleButton value="toggle" selected={picked} type="button" key={choice} className={cls(right && 'dr-right', picked && !right && 'dr-wrong')} disabled={Boolean(saved) || check.pending} onClick={() => check.submit(index)} color={right ? "success" : picked ? "error" : "standard"} sx={{
            width: "100%",
            minHeight: 48,
            p: 1.5,
            gap: 1.25,
            justifyContent: "flex-start",
            textAlign: "left",
            "&.Mui-disabled": {
              color: right ? "success.main" : picked ? "error.main" : "text.secondary",
              borderColor: right ? "success.main" : picked ? "error.main" : "divider"
            }
          }}>
          <Box component="span">{String.fromCharCode(65 + index)}</Box>{choice}
          {right ? <MuiIcon aria-hidden="true" sx={{
              fontSize: 18
            }} aria-label="Correct answer">{'check_circle'}</MuiIcon> : picked && <MuiIcon aria-hidden="true" sx={{
              fontSize: 18
            }} aria-label="Incorrect answer">{'cancel'}</MuiIcon>}
        </ToggleButton>;
        })}</Box>
      {check.error ? <Alert severity="error" className="error">{check.error}</Alert> : null}
      <Box ref={feedback} role="status" aria-live="polite" aria-atomic="true">
        {saved && <Box className="dr-feedback">
          <Typography component="strong" variant="inherit" className={correct ? 'dr-success' : 'dr-miss'}>{correct ? 'Correct' : 'Not quite. The answer is ' + String.fromCharCode(65 + lesson.answer) + '.'}</Typography>
          <Typography component="p" variant="inherit">{lesson.why}</Typography>
        </Box>}
      </Box>
      {saved && <>
        {card ? <MuiLink component={RouterLink} underline="none" className="inline-link" to={'?view=flashcards&card=' + card.id}>
          <MuiIcon aria-hidden="true" sx={{
            fontSize: 16
          }}>{'check'}</MuiIcon> Saved to flashcards · {card.due <= today ? 'Due now' : 'Due ' + dateText(card.due)} <MuiIcon aria-hidden="true" sx={{
            fontSize: 15
          }}>{'arrow_forward'}</MuiIcon>
        </MuiLink> : <MuiButton variant="outlined" type="button" onClick={bookmark.submit} disabled={bookmark.pending}><MuiIcon aria-hidden="true" sx={{
            fontSize: 16
          }}>{'bookmark_add'}</MuiIcon> Add to tomorrow’s review</MuiButton>}
        {bookmark.error ? <Alert severity="error" className="error">{bookmark.error}</Alert> : null}
        <Box className="dr-next"><Box component="span" className="dr-label">Tomorrow’s read</Box><Typography component="strong" variant="inherit">{next.title}</Typography></Box>
      </>}
    </Box>
  </Box>;
}
