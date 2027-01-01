import {Voice,useRecording} from './voice/Voice.jsx';
import { muiMarkdownComponents, muiMarkdownTree } from "./markdown.js";
import { List, ListItem, ListItemButton, IconButton, Chip as MuiChip, DialogContent, DialogActions, DialogTitle, Tabs, Tab, Dialog as MuiDialog, Alert, Box, Checkbox, Button as MuiButton, Icon as MuiIcon, Link as MuiLink, Paper, ToggleButton, Typography, FormControlLabel, TextField } from '@mui/material';
import { Suspense, lazy, useEffect, useRef, useState } from 'react';
import { Link as RouterLink, useSearchParams } from 'react-router-dom';
import { mentorCapacity, mentorContext, mentorFollowUps, mentorLimits, mentorMode, mentorModes, mentorNote, mentorPrompt, mentorQuickPrompts, mentorStarters } from '../shared/mentor.js';
import { activeLearningWindow, durationLabel, learningReminder, routineFor } from '../shared/planning.js';
import { safeURL } from '../shared/model.js';
import { api, useApp } from './ui.jsx';
import './mentor-design.css';
const Markdown = lazy(() => import('react-markdown'));
const when = value => {
  const minutes = Math.max(0, Math.floor((Date.now() - Date.parse(value)) / 60000));
  return minutes < 1 ? 'Just now' : minutes < 60 ? `${minutes} min ago` : minutes < 1440 ? `${Math.floor(minutes / 60)} hr ago` : `${Math.floor(minutes / 1440)}d ago`;
};
function comparisonCards() {
  return tree => {
    function visit(node) {
      if (!node.children) return;
      for (let index = 0; index < node.children.length; index++) {
        const first = node.children[index];
        if (first.tagName !== 'blockquote') {
          visit(first);
          continue;
        }
        let next = index + 1;
        while (node.children[next]?.type === 'text' && !node.children[next].value.trim()) next++;
        if (node.children[next]?.tagName !== 'blockquote') continue;
        node.children.splice(index, next - index + 1, {
          type: 'element',
          tagName: 'div',
          properties: {
            className: ['am-comparisons']
          },
          children: [first, node.children[next]]
        });
      }
    }
    visit(tree);
  };
}
function Reply({
  turn,
  context,
  choose,
  retrySave,
  busy
}) {
  const [copy, setCopy] = useState(false);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const note = turn.answer ? mentorNote(turn) : null;
  const saved = note && context.state.notes.some(item => item.id === note.id);
  const mode = mentorMode(turn.mode);
  async function save() {
    if (saving || saved) return;
    setSaving(true);
    setError('');
    try {
      await context.act(note);
    } catch (failure) {
      setError(failure.message);
    } finally {
      setSaving(false);
    }
  }
  return <Box className="am-exchange">
    <Box component="article" className="am-question"><Box><Typography component="small" variant="inherit">You · {mode.title}</Typography><Box component="time" dateTime={turn.at}>{when(turn.at)}</Box></Box><Typography component="p" variant="inherit">{turn.question}</Typography>{turn.context?.topic && <Box component="span" className="am-question-topic">{turn.context.topic}</Box>}</Box>
    <Box component="article" className="am-reply" aria-label="Mentor response"><Box component="header"><Box className="am-reply-brand"><Box component="span" className="am-reply-symbol"><MuiIcon baseClassName="material-symbols-outlined" className="am-icon" aria-hidden="true">{'auto_awesome'}</MuiIcon></Box><Typography component="h2" variant="inherit">DevOrbit Mentor</Typography><MuiChip size="small" className="am-mode-tag" label={<> {mode.title}</>} /></Box><Box className="am-reply-actions">{turn.answer && <><MuiButton variant="outlined" type="button" disabled={saving || saved} onClick={save} size="small"><MuiIcon baseClassName="material-symbols-outlined" className="am-icon" aria-hidden="true">{saved ? 'check' : 'bookmark_add'}</MuiIcon><Box component="span" className="am-desktop">{saved ? 'Saved to Vault' : 'Save to Vault'}</Box><Box component="span" className="am-phone">{saved ? 'Saved' : 'Save'}</Box></MuiButton><MuiButton variant="outlined" type="button" className="am-desktop" onClick={async () => {
              setError('');
              try {
                await navigator.clipboard.writeText(turn.answer);
                setCopy(true);
              } catch {
                setError('Copy is unavailable. Select and copy the reply text instead.');
              }
            }} size="small"><MuiIcon baseClassName="material-symbols-outlined" className="am-icon" aria-hidden="true">{'content_copy'}</MuiIcon>{copy ? 'Copied' : 'Copy'}</MuiButton></>}</Box></Box>
      {turn.answer ? <><Box className="am-markdown"><Suspense fallback={<Typography component="p" variant="inherit" role="status">Formatting reply…</Typography>}><Markdown skipHtml components={muiMarkdownComponents} rehypePlugins={[comparisonCards, [muiMarkdownTree, {
              headingStart: 3
            }]]} urlTransform={url => safeURL(url) || ''} allowedElements={Object.keys(muiMarkdownComponents)}>{turn.answer}</Markdown></Suspense></Box><Box className="am-followups"><Typography component="small" variant="inherit">Follow up:</Typography>{mentorFollowUps(turn.mode, turn.question).map(prompt => <MuiButton variant="outlined" type="button" key={prompt} disabled={busy} onClick={() => choose(mode.id, prompt)} size="small">{prompt}</MuiButton>)}</Box></> : <Typography component="p" variant="inherit" role="status" className="am-thinking">{turn.failed ? 'The mentor could not finish this reply. Your question is still in the composer.' : 'Thinking through your question…'}</Typography>}
      {turn.unsaved && turn.answer && <Box className="am-notice"><Box component="span">The reply is visible, but could not be saved to your recent sessions.</Box><MuiButton variant="outlined" type="button" onClick={() => retrySave(turn)} disabled={busy} size="small">Retry saving</MuiButton></Box>}
      {error ? <Alert severity="error" className="error">{error}</Alert> : null}
    </Box>
  </Box>;
}

function PersonalGemini({ active, disabled, onChange }) {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState('');
  function close() {
    setDraft('');
    setOpen(false);
  }
  return <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flexWrap: 'wrap' }}>
    <MuiIcon baseClassName="material-symbols-outlined" className="am-icon" aria-hidden="true">key</MuiIcon>
    <Typography variant="body2" sx={{ flex: '1 1 130px' }}>
      {active ? 'Gemini · Personal key' : 'Have a Gemini API key?'}
    </Typography>
    <MuiButton size="small" disabled={disabled} onClick={() => setOpen(true)}>
      {active ? 'Replace key' : 'Use my key'}
    </MuiButton>
    {active && <MuiButton size="small" disabled={disabled} onClick={() => onChange('')}>Remove key</MuiButton>}
    <MuiDialog open={open} onClose={close} maxWidth="xs" fullWidth aria-labelledby="personal-gemini-title">
      <DialogTitle id="personal-gemini-title">Use your Gemini API key</DialogTitle>
      <DialogContent sx={{ display: 'grid', gap: 2 }}>
        <Typography variant="body2">
          Only your Mentor requests use this key. It stays in memory until you remove it, reload or leave Mentor.
          DevOrbit sends it through its server to Google when you ask a question. Your project quota and charges apply.
        </Typography>
        <TextField label="Gemini API key" type="password" autoComplete="off" fullWidth
          value={draft} onChange={event => setDraft(event.target.value)}
          slotProps={{ htmlInput: { maxLength: 256, spellCheck: false } }}
          helperText="Google checks the key on your first question." />
        <Typography variant="body2">
          Google receives your question, recent conversation and any included learning context.
          DevOrbit saves questions and replies in your history. Avoid sensitive information.
        </Typography>
        <Typography variant="body2">
          <MuiLink href="https://aistudio.google.com/apikey" target="_blank" rel="noreferrer">Get a Gemini key</MuiLink>
          {' · '}<MuiLink href="https://ai.google.dev/gemini-api/terms" target="_blank" rel="noreferrer">Google terms and data use</MuiLink>
        </Typography>
      </DialogContent>
      <DialogActions>
        <MuiButton onClick={close}>Cancel</MuiButton>
        <MuiButton variant="contained" disabled={!/^[A-Za-z0-9_-]{20,256}$/.test(draft.trim())}
          onClick={() => { onChange(draft.trim()); close(); }}>Use Gemini</MuiButton>
      </DialogActions>
    </MuiDialog>
  </Box>;
}

// Kept separate from the application container so the same real view can be
// exercised with an isolated QA service without a production preview mode.
export function MentorExperience({
  context,
  request = api,
  initialSessionId = null,
  initialTopic = '',
  onSelectSession
}) {
  const {
    state,
    user,
    config,
    act
  } = context;
  const sessions = user ? state.mentorSessions ?? [] : [];
  const [selected, setSelected] = useState(initialSessionId);
  const [modeId, setMode] = useState(initialTopic ? 'hint' : 'tutor');
  const recording = useRecording();
  const [replyLanguage,setReplyLanguage]=useState("");
  const [question, setQuestion] = useState(initialTopic ? `Give me a hint for ${initialTopic}.` : '');
  const [consent, setConsent] = useState(false);
  const [includeContext, setIncludeContext] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [transient, setTransient] = useState(null);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [bannerHidden, setBannerHidden] = useState(false);
  const [now, setNow] = useState(() => new Date());
  const current = useRef(null);
  const generation = useRef(0);
  const input = useRef(null);
  const session = sessions.find(item => item.id === selected);
  const selectedContext = mentorContext(state, initialTopic, now);
  const {
    entry,
    data
  } = selectedContext;
  const reminder = learningReminder(state, now);
  const learningWindow = activeLearningWindow(state, now);
  const mode = mentorMode(modeId);
  const turns = session?.turns ?? [];
  const visible = transient && !turns.some(turn => turn.id === transient.id) ? [...turns, transient] : turns;
  const capacity = mentorCapacity(sessions, session);
  const [geminiKey, setGeminiKey] = useState('');
  const provider = geminiKey ? 'Google Gemini' : 'Cloudflare Workers AI';
  const unavailable = !config.mentor && !geminiKey;
  const gated = unavailable || !user;
  const showPlan = entry && !bannerHidden && (reminder || !routineFor(state).windows.some(window => window.remind));
  function stop(restore = false) {
    generation.current++;
    current.current?.abort();
    current.current = null;
    setBusy(false);
    if (restore && transient) setQuestion(transient.question);
    setTransient(null);
  }
  function openSession(id) {
    stop();
    setSelected(id);
    setMode(mentorMode(sessions.find(item => item.id === id)?.turns.at(-1)?.mode).id);
    setQuestion('');
    setError('');
    setNotice('');
    setHistoryOpen(false);
    onSelectSession?.(id);
  }
  function fresh() {
    openSession(null);
    setMode('tutor');
    setConsent(false);
    setIncludeContext(true);
  }
  function choose(id, prompt) {
    setMode(id);
    setQuestion(prompt);
    setError('');
    input.current?.focus();
  }
  useEffect(() => {
    setSelected(initialSessionId);
    setMode(initialTopic ? 'hint' : mentorMode(sessions.find(item => item.id === initialSessionId)?.turns.at(-1)?.mode).id);
    setTransient(null);
    setError('');
    setQuestion(initialTopic ? `Give me a hint for ${initialTopic}.` : '');
    setConsent(false);
    generation.current++;
    current.current?.abort();
    current.current = null;
    setBusy(false);
  }, [initialSessionId, initialTopic, user?.id]);
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 15000);
    return () => clearInterval(timer);
  }, []);
  useEffect(() => () => {
    generation.current++;
    current.current?.abort();
  }, []);
  useEffect(() => {
    const next = () => fresh();
    const history = () => setHistoryOpen(true);
    window.addEventListener('mentor-new-session', next);
    window.addEventListener('mentor-history', history);
    return () => {
      window.removeEventListener('mentor-new-session', next);
      window.removeEventListener('mentor-history', history);
    };
  });
  async function persist(turn, sessionId) {
    return act({
      type: 'mentor-turn',
      sessionId,
      turnId: turn.id,
      mode: turn.mode,
      question: turn.question,
      answer: turn.answer,
      context: turn.context
    });
  }
  async function send(event) {
    event.preventDefault();
    if (recording || current.current || busy || gated || !consent || !question.trim() || capacity) return;
    const instruction = replyLanguage ? '\nPlease respond in ' + replyLanguage + '.' : '';
    if (question.trim().length + instruction.length > mentorLimits.question) {
      setError('Shorten the question or use the default response language to stay within the message limit.');
      return;
    }
    const sessionId = selected || crypto.randomUUID();
    const controller = new AbortController();
    const version = ++generation.current;
    current.current = controller;
    const turn = {
      id: crypto.randomUUID(),
      mode: mode.provider,
      question: question.trim(),
      context: includeContext ? data : {
        plan: '',
        topic: '',
        role: '',
        experience: ''
      },
      at: new Date().toISOString()
    };
    setError('');
    setNotice('');
    setBusy(true);
    setSelected(sessionId);
    setTransient(turn);
    setQuestion('');
    let received = false;
    try {
      const result = await request('/mentor', {
        method: 'POST',
        signal: controller.signal,
        data: {
          mode: mode.provider,
          prompt: mentorPrompt(turn.question + instruction, turns, includeContext ? data : null),
          ...(geminiKey ? { gemini: { owner: user.id, key: geminiKey } } : {}),
          consent: true
        }
      });
      if (controller.signal.aborted || generation.current !== version) return;
      if (typeof result.answer !== 'string' || !result.answer.trim()) throw new Error('The mentor returned an empty reply. Try again.');
      turn.answer = result.answer.trim();
      received = true;
      setTransient({
        ...turn
      });
      await persist(turn, sessionId);
      if (controller.signal.aborted || generation.current !== version) return;
      setTransient(null);
      onSelectSession?.(sessionId);
    } catch (failure) {
      if (controller.signal.aborted || generation.current !== version) return;
      if (received) {
        setTransient({
          ...turn,
          unsaved: true,
          sessionId
        });
        setError('Your reply could not be saved: ' + failure.message);
      } else {
        setTransient({
          ...turn,
          failed: true
        });
        setQuestion(turn.question);
        setError(failure.message);
      }
    } finally {
      if (generation.current === version) {
        setBusy(false);
        current.current = null;
      }
    }
  }
  const [sessionToDelete, setSessionToDelete] = useState(null);
  const remove = async session => {
    setSessionToDelete(null);
    try {
      await act({
        type: 'mentor-session-delete',
        id: session.id
      });
      if (selected === session.id) fresh();
    } catch (failure) {
      setError(failure.message);
    }
  };
  const historyContent = sessions.length ? <List disablePadding className="am-history-list">{sessions.map(session => <ListItem disablePadding className={session.id === selected ? 'am-history-row selected' : 'am-history-row'} key={session.id}><ListItemButton component="button" type="button" disableGutters selected={session.id === selected} onClick={() => openSession(session.id)}><Box component="span">{session.title}</Box><Typography component="small" variant="inherit">{session.id === selected ? 'Active' : when(session.updatedAt)}</Typography></ListItemButton><IconButton type="button" className="am-delete-session" aria-label={'Delete session ' + session.title} disabled={busy} onClick={() => setSessionToDelete(session)} size="small"><MuiIcon baseClassName="material-symbols-outlined" className="am-icon" aria-hidden="true">{'delete'}</MuiIcon></IconButton></ListItem>)}</List> : <Typography component="p" variant="inherit" className="am-muted">Your conversations will appear here after the first reply.</Typography>;
  return <Box className="mentor-design">
    {showPlan && <Box component="section" className="am-plan-banner" aria-label="Mentor plan context"><MuiIcon baseClassName="material-symbols-outlined" className="am-icon" aria-hidden="true">{'notifications_active'}</MuiIcon><ToggleButton value="toggle" selected={includeContext} type="button" className="am-plan-copy" aria-label={includeContext ? 'Plan context is included. Select to exclude it.' : 'Select to include plan context.'} onClick={() => setIncludeContext(value => !value)}><Typography component="strong" variant="inherit" className="am-desktop">{reminder ? 'Your plan session is ready' : 'Continue your pinned plan'}<Box component="span" className="am-desktop"> · {data.plan}</Box></Typography><Box component="span" className="am-phone">{data.plan} · {durationLabel(learningWindow?.remaining ?? state.preferences.dailyMinutes)}</Box><Typography component="small" variant="inherit"><Box component="span" className="am-desktop">{durationLabel(learningWindow?.remaining ?? state.preferences.dailyMinutes)} available · </Box>Context: {includeContext ? data.topic || 'General learning' : 'Not attached'}</Typography></ToggleButton><Box className="am-plan-actions"><MuiButton component={RouterLink} to={'/app/plans?run=' + entry.id + '&view=Today'} variant="contained" size="small"><Box component="span" className="am-desktop">Open session</Box><Box component="span" className="am-phone">Open</Box></MuiButton>{reminder && <><MuiButton variant="outlined" type="button" className="am-desktop" onClick={async () => {
            try {
              await act({
                type: 'plan-reminder',
                windowKey: reminder.id,
                action: 'snooze'
              });
              setBannerHidden(true);
            } catch (failure) {
              setError(failure.message);
            }
          }} size="small">In 15 min</MuiButton><MuiButton variant="text" type="button" className="am-desktop" onClick={async () => {
            try {
              await act({
                type: 'plan-reminder',
                windowKey: reminder.id,
                action: 'skip'
              });
              setBannerHidden(true);
            } catch (failure) {
              setError(failure.message);
            }
          }} size="small">Skip</MuiButton></>}</Box></Box>}
    <Box component="header" className="am-heading"><Box><Typography component="h1" variant="inherit">AI mentor</Typography><Typography component="p" variant="inherit">Get structured explanations, progressive hints, or solution feedback grounded in your active sprint.</Typography></Box><MuiButton variant="contained" type="button" className="am-desktop" onClick={fresh}><MuiIcon baseClassName="material-symbols-outlined" className="am-icon" aria-hidden="true">{'add'}</MuiIcon> New session</MuiButton></Box>
    <Box className="am-mode-row"><Tabs variant="scrollable" scrollButtons="auto" allowScrollButtonsMobile className="am-modes" aria-label="Teaching modes" selectionFollowsFocus value={mentorModes.slice(0, 4).some(item => item.id === mode.id) ? mode.id : false} onChange={(_, value) => setMode(value)} sx={{ "& .MuiTab-root": { px: 1.25, minWidth: 0 }, "& .MuiTabs-scrollButtons": { width: 28 } }}>
      {mentorModes.slice(0, 4).map(item => <Tab value={item.id} label={item.title} disabled={busy} key={item.id} id={"mentor-tab-" + item.id} aria-controls="mentor-mode-panel" />)}
    </Tabs><TextField value={['article', 'revision'].includes(mode.id) ? mode.id : ''} disabled={busy} onChange={event => {
        if (event.target.value) setMode(event.target.value);
      }} slotProps={{
        htmlInput: {
          "aria-label": "Additional teaching modes"
        },
        inputLabel: { shrink: true },
        select: {
          native: true
        }
      }} label="Additional teaching modes" size="small" fullWidth={true} select={true} sx={[{
        minWidth: 0
      }, {
        flex: "0 0 170px",
        minWidth: 170
      }]}><option value="">More</option>{mentorModes.slice(4).map(item => <option value={item.id} key={item.id}>{item.title}</option>)}</TextField></Box>
    <Box className="am-layout"><Box className="am-main" role="tabpanel" id="mentor-mode-panel" aria-labelledby={mentorModes.slice(0, 4).some(item => item.id === mode.id) ? "mentor-tab-" + mode.id : undefined} aria-label={mentorModes.slice(0, 4).some(item => item.id === mode.id) ? undefined : mode.title}>
      {user && <PersonalGemini active={!!geminiKey} disabled={busy} onChange={key => {
        setGeminiKey(key);
        setConsent(false);
        setError('');
      }} />}
      {gated && <Box className="am-access-notice" role="status"><MuiIcon baseClassName="material-symbols-outlined" className="am-icon" aria-hidden="true">{unavailable ? 'info' : 'lock'}</MuiIcon><Box component="span">{user ? 'Add your Gemini key to ask a question. Saved replies are still available.' : 'Sign in to ask the mentor and save conversations to your account.'}</Box>{!user && <MuiButton component={RouterLink} to="/login" variant="outlined" size="small">Sign in</MuiButton>}</Box>}
      {!visible.length ? <Paper component="section" elevation={0} className="am-panel am-empty"><Box className="am-empty-symbol"><MuiIcon baseClassName="material-symbols-outlined" className="am-icon" aria-hidden="true">{'auto_awesome'}</MuiIcon></Box><Typography component="h2" variant="inherit"><Box component="span" className="am-desktop">What are we working on today?</Box><Box component="span" className="am-phone">What are we working on?</Box></Typography><Typography component="p" variant="inherit" className="am-desktop">No question asked yet. Choose a teaching mode above or pick a starter below{data.plan ? `—your mentor can use your ${data.plan} context.` : '.'}</Typography><Typography component="p" variant="inherit" className="am-phone">No question asked yet. Pick a mode above or tap a starter below.</Typography><Box className="am-starters" sx={{ "&&": { gridTemplateColumns: "repeat(auto-fit,minmax(min(100%,220px),1fr))" } }}>{mentorStarters.map(item => <MuiButton variant="outlined" sx={{ flexDirection: "column", textAlign: "left", alignItems: "flex-start", p: 1.5, gap: 0.5, borderColor: "divider" }} type="button" key={item.mode} disabled={busy} onClick={() => choose(item.mode, item.prompt)}><Typography component="strong" variant="inherit">{item.title}</Typography><Box component="span" className="am-desktop">{item.description}</Box><Box component="span" className="am-phone">{item.short}</Box></MuiButton>)}</Box></Paper> : <Box className="am-transcript" aria-label="Mentor conversation">{visible.map(turn => <Reply key={turn.id} turn={turn} context={context} choose={choose} busy={busy} retrySave={async turn => {
            try {
              await persist(turn, turn.sessionId);
              setTransient(null);
              setError('');
              onSelectSession?.(turn.sessionId);
            } catch (failure) {
              setError(failure.message);
            }
          }} />)}</Box>}
      <Box component="form" className="am-panel am-composer" onSubmit={send}><Box className="am-composer-meta"><ToggleButton value="toggle" type="button" className="am-context-chip" selected={includeContext} title="Include only the displayed plan topic, target role and experience level with your question." disabled={busy} onClick={() => setIncludeContext(value => !value)} size="small"><MuiIcon baseClassName="material-symbols-outlined" className="am-icon" aria-hidden="true">{'attach_file'}</MuiIcon> Context: {includeContext ? data.topic || 'General learning' : 'Not attached'}</ToggleButton><Typography component="small" variant="inherit">Mode: {mode.title}</Typography></Box><TextField multiline inputRef={input} required value={question} onChange={event => setQuestion(event.target.value)} rows={3} placeholder="Ask a question, paste code or use your voice…" disabled={busy} slotProps={{
            htmlInput: {
              "aria-label": "Question or selected context",
              "maxLength": mentorLimits.question
            }
          }} size="small" fullWidth={true} sx={{
            minWidth: 0
          }} />
      <div className="voice-choice"><Voice key={[user?.id,selected,modeId,initialTopic].join(':')} value={question} onChange={setQuestion} limit={mentorLimits.question} disabled={busy} label="Ask using your voice" />
        <select className="voice-lang" aria-label="Response language" disabled={busy||recording} value={replyLanguage} onChange={e=>setReplyLanguage(e.target.value)}>
          <option value="">Response language · Default</option>
          {['English','Tamil','Hindi','Telugu','Kannada','Malayalam','Marathi','Urdu'].map(name=><option key={name} value={name}>Respond in {name}</option>)}
        </select>
      </div>
      <Box className="am-composer-footer"><Typography component="small" variant="inherit" className="am-desktop">Verify important details in the response.</Typography><FormControlLabel control={<Checkbox size="small" checked={consent} onChange={event => setConsent(event.target.checked)} disabled={busy} slotProps={{
              input: {
                "aria-label": 'Allow sending this question to ' + provider
              }
            }} />} label={geminiKey ? 'Gemini' : 'Cloudflare AI'} sx={{
              m: 0,
              gap: 1,
              alignItems: "center"
            }} />{busy ? <MuiButton variant="outlined" type="button" onClick={() => {
              stop(true);
              setNotice('Request cancelled. Your question is still in the composer.');
            }}>Cancel response</MuiButton> : <MuiButton type="submit" disabled={recording || gated || !question.trim() || !consent || Boolean(capacity)} variant="contained"><MuiIcon baseClassName="material-symbols-outlined" className="am-icon" aria-hidden="true">{'auto_awesome'}</MuiIcon> Ask mentor</MuiButton>}</Box>{includeContext && data.role && <Typography component="small" variant="inherit" className="am-context-disclosure am-desktop">Includes the plan topic and displayed interview goal. Turn Context off to send only your question and conversation.</Typography>}{error || capacity ? <Alert severity="error" className="error">{error || capacity}</Alert> : null}{notice && <Typography component="p" variant="inherit" role="status" className="am-muted">{notice}</Typography>}</Box>
      <FormControlLabel control={<Checkbox size="small" checked={includeContext} disabled={busy} onChange={event => setIncludeContext(event.target.checked)} slotProps={{
          input: {
            "aria-label": "Include the displayed plan topic and interview goal"
          }
        }} />} label={<><Box component="span">Include learning context{data.role ? ` · ${[data.role, data.experience].filter(Boolean).join(' · ')}` : ''}. Verify important details in the reply.</Box></>} sx={{
          m: 0,
          gap: 1,
          alignItems: "center"
        }} />
    </Box><Box component="aside" className="am-aside"><Paper component="section" elevation={0} className="am-panel"><Box className="am-between"><Typography component="h2" variant="inherit">Session context</Typography><Box component="span" className="am-context-status">Current</Box></Box><Box className="am-context-item"><Typography component="small" variant="inherit">Active plan</Typography>{entry ? <MuiLink component={RouterLink} underline="none" to={'/app/plans?run=' + entry.id}>{data.plan}</MuiLink> : <MuiLink component={RouterLink} underline="none" to="/app/plans">Choose a learning plan</MuiLink>}</Box><Box className="am-context-item"><Typography component="small" variant="inherit">Target role & level</Typography>{data.role || data.experience ? <Box component="span">{[data.role, data.experience].filter(Boolean).join(' · ')}</Box> : <MuiLink component={RouterLink} underline="none" to="/app/today">Set your interview goal</MuiLink>}</Box></Paper>
      <Paper component="section" elevation={0} className="am-panel"><Typography component="h2" variant="inherit">Quick prompts</Typography><Box className="am-quick-prompts">{mentorQuickPrompts.map(item => <MuiButton type="button" key={item.prompt} disabled={busy} onClick={() => choose(item.mode, item.prompt)}>{item.label || item.prompt.trim()}</MuiButton>)}</Box></Paper><Paper component="section" elevation={0} className="am-panel am-history">
      <Typography id="mentor-history-title" component="h2" variant="inherit">Recent sessions</Typography>
      {historyContent}
    </Paper>
    </Box></Box>
    <MuiDialog aria-labelledby="mentor-history-title" open={historyOpen} disablePortal onClose={() => setHistoryOpen(false)} slotProps={{
      paper: {
        'aria-label': 'Recent mentor sessions',
        className: 'am-history-dialog'
      }
    }}>
      <DialogTitle id="mentor-history-heading" component="header" className="am-between" sx={{
        p: 0
      }}>
        <Typography component="h2" variant="inherit" id="mentor-history-title">Recent sessions</Typography>
        <IconButton aria-label="Close recent sessions" onClick={() => setHistoryOpen(false)}>
          <MuiIcon className="am-icon">close</MuiIcon>
        </IconButton>
      </DialogTitle>
      {historyContent}
    </MuiDialog>
    <MuiDialog open={Boolean(sessionToDelete)} onClose={() => setSessionToDelete(null)} aria-labelledby="mentor-delete-title">
      <DialogTitle id="mentor-delete-title">{sessionToDelete && `Delete the mentor session “${sessionToDelete.title}”? Saved Vault notes will remain.`}</DialogTitle>
      <DialogActions>
        <MuiButton autoFocus onClick={() => setSessionToDelete(null)}>Cancel</MuiButton>
        <MuiButton color="error" variant="contained" onClick={() => sessionToDelete && remove(sessionToDelete)}>Delete session</MuiButton>
      </DialogActions>
    </MuiDialog>
  </Box>;
}
export default function MentorDesign() {
  const context = useApp();
  const [params, setParams] = useSearchParams();
  return <MentorExperience key={context.user?.id ?? 'guest'} context={context} initialSessionId={params.get('session')} initialTopic={params.get('topic') || ''} onSelectSession={id => setParams(id ? {
    session: id
  } : {})} />;
}
