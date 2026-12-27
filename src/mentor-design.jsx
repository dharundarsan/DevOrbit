import { Chip as MuiChip, DialogActions, DialogTitle, Tabs, Tab, Dialog as MuiDialog, Alert, Box, Checkbox, FormLabel, InputBase, Button as MuiButton, Icon as MuiIcon, Link as MuiLink, NativeSelect, Paper, ToggleButton, Typography } from '@mui/material';
import { Children, Suspense, isValidElement, lazy, useEffect, useRef, useState } from 'react';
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

function CodeBlock({ children }) {
  const child = Children.toArray(children).find(isValidElement);
  const language = /language-([^ ]+)/.exec(child?.props.className ?? '')?.[1] || 'Code';
  const text = String(child?.props.children ?? '').replace(/\n$/, '');
  return <Box className="am-code"><Box className="am-code-heading"><Box component="span">{language}</Box><Box component="span">{text.split('\n').length} lines</Box></Box><Typography component="pre" variant="inherit" tabIndex={0}>{children}</Typography></Box>;
}
const markdown = {
  h1: 'h3', h2: 'h3', pre: CodeBlock,
  a: ({ href, children }) => safeURL(href) ? <MuiLink underline="none" href={safeURL(href)} target="_blank" rel="noopener noreferrer">{children}</MuiLink> : <Box component="span">{children}</Box>,
};

function comparisonCards() {
  return tree => {
    function visit(node) {
      if (!node.children) return;
      for (let index = 0; index < node.children.length; index++) {
        const first = node.children[index];
        if (first.tagName !== 'blockquote') { visit(first); continue; }
        let next = index + 1;
        while (node.children[next]?.type === 'text' && !node.children[next].value.trim()) next++;
        if (node.children[next]?.tagName !== 'blockquote') continue;
        node.children.splice(index, next - index + 1, { type: 'element', tagName: 'div', properties: { className: ['am-comparisons'] }, children: [first, node.children[next]] });
      }
    }
    visit(tree);
  };
}

function Reply({ turn, context, choose, retrySave, busy }) {
  const [copy, setCopy] = useState(false);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const note = turn.answer ? mentorNote(turn) : null;
  const saved = note && context.state.notes.some(item => item.id === note.id);
  const mode = mentorMode(turn.mode);
  async function save() {
    if (saving || saved) return;
    setSaving(true); setError('');
    try { await context.act(note); } catch (failure) { setError(failure.message); } finally { setSaving(false); }
  }
  return <Box className="am-exchange">
    <Box component="article" className="am-question"><Box><Typography component="small" variant="inherit">You · {mode.title}</Typography><Box component="time" dateTime={turn.at}>{when(turn.at)}</Box></Box><Typography component="p" variant="inherit">{turn.question}</Typography>{turn.context?.topic && <Box component="span" className="am-question-topic">{turn.context.topic}</Box>}</Box>
    <Box component="article" className="am-reply" aria-label="Mentor response"><Box component="header"><Box className="am-reply-brand"><Box component="span" className="am-reply-symbol"><MuiIcon baseClassName="material-symbols-outlined" className="am-icon" aria-hidden="true">{'auto_awesome'}</MuiIcon></Box><Typography component="h2" variant="inherit">DevOrbit Mentor</Typography><MuiChip size="small" className="am-mode-tag" label={<> {mode.title}</>} /></Box><Box className="am-reply-actions">{turn.answer && <><MuiButton variant="text" type="button" className="am-button am-small" disabled={saving || saved} onClick={save}><MuiIcon baseClassName="material-symbols-outlined" className="am-icon" aria-hidden="true">{saved ? 'check' : 'bookmark_add'}</MuiIcon><Box component="span" className="am-desktop">{saved ? 'Saved to Vault' : 'Save to Vault'}</Box><Box component="span" className="am-phone">{saved ? 'Saved' : 'Save'}</Box></MuiButton><MuiButton variant="text" type="button" className="am-button am-small am-desktop" onClick={async () => { setError(''); try { await navigator.clipboard.writeText(turn.answer); setCopy(true); } catch { setError('Copy is unavailable. Select and copy the reply text instead.'); } }}><MuiIcon baseClassName="material-symbols-outlined" className="am-icon" aria-hidden="true">{'content_copy'}</MuiIcon>{copy ? 'Copied' : 'Copy'}</MuiButton></>}</Box></Box>
      {turn.answer ? <><Box className="am-markdown"><Suspense fallback={<Typography component="p" variant="inherit" role="status">Formatting reply…</Typography>}><Markdown skipHtml disallowedElements={['img']} components={markdown} rehypePlugins={[comparisonCards]}>{turn.answer}</Markdown></Suspense></Box><Box className="am-followups"><Typography component="small" variant="inherit">Follow up:</Typography>{mentorFollowUps(turn.mode, turn.question).map(prompt => <MuiButton variant="text" type="button" className="am-button am-small" key={prompt} disabled={busy} onClick={() => choose(mode.id, prompt)}>{prompt}</MuiButton>)}</Box></> : <Typography component="p" variant="inherit" role="status" className="am-thinking">{turn.failed ? 'The mentor could not finish this reply. Your question is still in the composer.' : 'Thinking through your question…'}</Typography>}
      {turn.unsaved && turn.answer && <Box className="am-notice"><Box component="span">The reply is visible, but could not be saved to your recent sessions.</Box><MuiButton variant="text" type="button" className="am-button am-small" onClick={() => retrySave(turn)} disabled={busy}>Retry saving</MuiButton></Box>}
      {error ? <Alert severity="error" className="error">{error}</Alert> : null}
    </Box>
  </Box>;
}

function History({ sessions, active, choose, remove, busy, modal, close }) {

  const content = <><Box className="am-between"><Typography component="h2" variant="inherit">Recent sessions</Typography>{modal && <MuiButton variant="text" type="button" className="am-button am-small" aria-label="Close recent sessions" onClick={close}><MuiIcon baseClassName="material-symbols-outlined" className="am-icon" aria-hidden="true">{'close'}</MuiIcon></MuiButton>}</Box>{sessions.length ? <Box className="am-history-list">{sessions.map(session => <Box className={session.id === active ? 'am-history-row selected' : 'am-history-row'} key={session.id}><MuiButton type="button" onClick={() => choose(session.id)}><Box component="span">{session.title}</Box><Typography component="small" variant="inherit">{session.id === active ? 'Active' : when(session.updatedAt)}</Typography></MuiButton><MuiButton variant="text" type="button" className="am-button am-small am-delete-session" aria-label={'Delete session ' + session.title} disabled={busy} onClick={() => remove(session)}><MuiIcon baseClassName="material-symbols-outlined" className="am-icon" aria-hidden="true">{'delete'}</MuiIcon></MuiButton></Box>)}</Box> : <Typography component="p" variant="inherit" className="am-muted">Your conversations will appear here after the first reply.</Typography>}</>;
  return modal ? <MuiDialog open disablePortal onClose={close} slotProps={{ paper: { "aria-label": "Recent mentor sessions", className: "am-history-dialog" } }}>{content}</MuiDialog> : <Paper component="section" elevation={0} className="am-panel am-history">{content}</Paper>;
}

// Kept separate from the application container so the same real view can be
// exercised with an isolated QA service without a production preview mode.
export function MentorExperience({ context, request = api, initialSessionId = null, initialTopic = '', onSelectSession }) {
  const { state, user, config, act } = context;
  const sessions = user ? state.mentorSessions ?? [] : [];
  const [selected, setSelected] = useState(initialSessionId);
  const [modeId, setMode] = useState(initialTopic ? 'hint' : 'tutor');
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
  const { entry, data } = selectedContext;
  const reminder = learningReminder(state, now);
  const learningWindow = activeLearningWindow(state, now);
  const mode = mentorMode(modeId);
  const turns = session?.turns ?? [];
  const visible = transient && !turns.some(turn => turn.id === transient.id) ? [...turns, transient] : turns;
  const capacity = mentorCapacity(sessions, session);
  const unavailable = !config.mentor;
  const gated = unavailable || !user;
  const showPlan = entry && !bannerHidden && (reminder || !routineFor(state).windows.some(window => window.remind));
  function stop(restore = false) {
    generation.current++; current.current?.abort(); current.current = null; setBusy(false);
    if (restore && transient) setQuestion(transient.question);
    setTransient(null);
  }
  function openSession(id) { stop(); setSelected(id); setMode(mentorMode(sessions.find(item => item.id === id)?.turns.at(-1)?.mode).id); setQuestion(''); setError(''); setNotice(''); setHistoryOpen(false); onSelectSession?.(id); }
  function fresh() { openSession(null); setMode('tutor'); setConsent(false); setIncludeContext(true); }
  function choose(id, prompt) { setMode(id); setQuestion(prompt); setError(''); input.current?.focus(); }
  useEffect(() => {
    setSelected(initialSessionId); setMode(initialTopic ? 'hint' : mentorMode(sessions.find(item => item.id === initialSessionId)?.turns.at(-1)?.mode).id); setTransient(null); setError(''); setQuestion(initialTopic ? `Give me a hint for ${initialTopic}.` : ''); setConsent(false);
    generation.current++; current.current?.abort(); current.current = null; setBusy(false);
  }, [initialSessionId, initialTopic, user?.id]);
  useEffect(() => { const timer = setInterval(() => setNow(new Date()), 15000); return () => clearInterval(timer); }, []);
  useEffect(() => () => { generation.current++; current.current?.abort(); }, []);
  useEffect(() => { const next = () => fresh(); const history = () => setHistoryOpen(true); window.addEventListener('mentor-new-session', next); window.addEventListener('mentor-history', history); return () => { window.removeEventListener('mentor-new-session', next); window.removeEventListener('mentor-history', history); }; });
  async function persist(turn, sessionId) {
    return act({ type: 'mentor-turn', sessionId, turnId: turn.id, mode: turn.mode, question: turn.question, answer: turn.answer, context: turn.context });
  }
  async function send(event) {
    event.preventDefault();
    if (current.current || busy || gated || !consent || !question.trim() || capacity) return;
    const sessionId = selected || crypto.randomUUID();
    const controller = new AbortController(); const version = ++generation.current;
    current.current = controller;
    const turn = { id: crypto.randomUUID(), mode: mode.provider, question: question.trim(), context: includeContext ? data : { plan: '', topic: '', role: '', experience: '' }, at: new Date().toISOString() };
    setError(''); setNotice(''); setBusy(true); setSelected(sessionId); setTransient(turn); setQuestion('');
    let received = false;
    try {
      const result = await request('/mentor', { method: 'POST', signal: controller.signal, data: { mode: mode.provider, prompt: mentorPrompt(turn.question, turns, includeContext ? data : null), consent: true } });
      if (controller.signal.aborted || generation.current !== version) return;
      if (typeof result.answer !== 'string' || !result.answer.trim()) throw new Error('The mentor returned an empty reply. Try again.');
      turn.answer = result.answer.trim(); received = true; setTransient({ ...turn });
      await persist(turn, sessionId);
      if (controller.signal.aborted || generation.current !== version) return;
      setTransient(null); onSelectSession?.(sessionId);
    } catch (failure) {
      if (controller.signal.aborted || generation.current !== version) return;
      if (received) { setTransient({ ...turn, unsaved: true, sessionId }); setError('Your reply could not be saved: ' + failure.message); }
      else { setTransient({ ...turn, failed: true }); setQuestion(turn.question); setError(failure.message); }
    } finally { if (generation.current === version) { setBusy(false); current.current = null; } }
  }
  const [sessionToDelete, setSessionToDelete] = useState(null);
  const remove = async session => {
    setSessionToDelete(null);
    try { await act({ type: 'mentor-session-delete', id: session.id }); if (selected === session.id) fresh(); } catch (failure) { setError(failure.message); }
  };
  return <Box className="mentor-design">
    {showPlan && <Box component="section" className="am-plan-banner" aria-label="Mentor plan context"><MuiIcon baseClassName="material-symbols-outlined" className="am-icon" aria-hidden="true">{'notifications_active'}</MuiIcon><ToggleButton value="toggle" selected={includeContext} type="button" className="am-plan-copy" aria-label={includeContext ? 'Plan context is included. Select to exclude it.' : 'Select to include plan context.'} onClick={() => setIncludeContext(value => !value)}><Typography component="strong" variant="inherit" className="am-desktop">{reminder ? 'Your plan session is ready' : 'Continue your pinned plan'}<Box component="span" className="am-desktop"> · {data.plan}</Box></Typography><Box component="span" className="am-phone">{data.plan} · {durationLabel(learningWindow?.remaining ?? state.preferences.dailyMinutes)}</Box><Typography component="small" variant="inherit"><Box component="span" className="am-desktop">{durationLabel(learningWindow?.remaining ?? state.preferences.dailyMinutes)} available · </Box>Context: {includeContext ? data.topic || 'General learning' : 'Not attached'}</Typography></ToggleButton><Box className="am-plan-actions"><MuiLink component={RouterLink} underline="none" className="am-button am-primary am-small" to={'/app/plans?run=' + entry.id + '&view=Today'}><Box component="span" className="am-desktop">Open session</Box><Box component="span" className="am-phone">Open</Box></MuiLink>{reminder && <><MuiButton variant="text" type="button" className="am-button am-small am-desktop" onClick={async () => { try { await act({ type: 'plan-reminder', windowKey: reminder.id, action: 'snooze' }); setBannerHidden(true); } catch (failure) { setError(failure.message); } }}>In 15 min</MuiButton><MuiButton variant="text" type="button" className="am-button am-small am-quiet am-desktop" onClick={async () => { try { await act({ type: 'plan-reminder', windowKey: reminder.id, action: 'skip' }); setBannerHidden(true); } catch (failure) { setError(failure.message); } }}>Skip</MuiButton></>}</Box></Box>}
    <Box component="header" className="am-heading"><Box><Typography component="h1" variant="inherit">AI mentor</Typography><Typography component="p" variant="inherit">Get structured explanations, progressive hints, or solution feedback grounded in your active sprint.</Typography></Box><MuiButton variant="text" type="button" className="am-button am-primary am-desktop" onClick={fresh}><MuiIcon baseClassName="material-symbols-outlined" className="am-icon" aria-hidden="true">{'add'}</MuiIcon> New session</MuiButton></Box>
    <Box className="am-mode-row"><Tabs className="am-modes" aria-label="Teaching modes" selectionFollowsFocus
      value={mentorModes.slice(0, 4).some(item => item.id === mode.id) ? mode.id : false}
      onChange={(_, value) => setMode(value)} slotProps={{ indicator: { sx: { display: 'none' } } }}>
      {mentorModes.slice(0, 4).map(item => <Tab value={item.id} label={item.title} disabled={busy} key={item.id} />)}
    </Tabs><NativeSelect disableUnderline value={['article', 'revision'].includes(mode.id) ? mode.id : ''} disabled={busy} onChange={event => { if (event.target.value) setMode(event.target.value); }} inputProps={{ "aria-label": "Additional teaching modes" }}><option value="">More</option>{mentorModes.slice(4).map(item => <option value={item.id} key={item.id}>{item.title}</option>)}</NativeSelect></Box>
    <Box className="am-layout"><Box className="am-main">
      {gated && <Box className="am-access-notice" role="status"><MuiIcon baseClassName="material-symbols-outlined" className="am-icon" aria-hidden="true">{unavailable ? 'info' : 'lock'}</MuiIcon><Box component="span">{unavailable ? 'AI mentor is temporarily unavailable. You can prepare a question and revisit saved replies.' : 'Sign in to ask the mentor and save conversations to your account.'}</Box>{!user && <MuiLink component={RouterLink} underline="none" className="am-button am-small" to="/login">Sign in</MuiLink>}</Box>}
      {!visible.length ? <Paper component="section" elevation={0} className="am-panel am-empty"><Box className="am-empty-symbol"><MuiIcon baseClassName="material-symbols-outlined" className="am-icon" aria-hidden="true">{'auto_awesome'}</MuiIcon></Box><Typography component="h2" variant="inherit"><Box component="span" className="am-desktop">What are we working on today?</Box><Box component="span" className="am-phone">What are we working on?</Box></Typography><Typography component="p" variant="inherit" className="am-desktop">No question asked yet. Choose a teaching mode above or pick a starter below{data.plan ? `—your mentor can use your ${data.plan} context.` : '.'}</Typography><Typography component="p" variant="inherit" className="am-phone">No question asked yet. Pick a mode above or tap a starter below.</Typography><Box className="am-starters">{mentorStarters.map(item => <MuiButton type="button" key={item.mode} disabled={busy} onClick={() => choose(item.mode, item.prompt)}><Typography component="strong" variant="inherit">{item.title}</Typography><Box component="span" className="am-desktop">{item.description}</Box><Box component="span" className="am-phone">{item.short}</Box></MuiButton>)}</Box></Paper> : <Box className="am-transcript" aria-label="Mentor conversation">{visible.map(turn => <Reply key={turn.id} turn={turn} context={context} choose={choose} busy={busy} retrySave={async turn => { try { await persist(turn, turn.sessionId); setTransient(null); setError(''); onSelectSession?.(turn.sessionId); } catch (failure) { setError(failure.message); } }} />)}</Box>}
      <Box component="form" className="am-panel am-composer" onSubmit={send}><Box className="am-composer-meta"><ToggleButton value="toggle" type="button" className="am-button am-small am-context-chip" selected={includeContext} title="Include only the displayed plan topic, target role and experience level with your question." disabled={busy} onClick={() => setIncludeContext(value => !value)}><MuiIcon baseClassName="material-symbols-outlined" className="am-icon" aria-hidden="true">{'attach_file'}</MuiIcon> Context: {includeContext ? data.topic || 'General learning' : 'Not attached'}</ToggleButton><Typography component="small" variant="inherit">Mode: {mode.title}</Typography><FormLabel component="label" className="am-consent am-desktop"><Checkbox size="small" checked={consent} onChange={event => setConsent(event.target.checked)} disabled={busy} slotProps={{ input: { "required": true, "aria-label": "Send the question and selected context to Cloudflare Workers AI" } }} /> Send to Cloudflare AI</FormLabel></Box><InputBase multiline inputRef={input} required value={question} onChange={event => setQuestion(event.target.value)} rows={3} placeholder="Ask a follow-up or paste code..." disabled={busy} slotProps={{ input: { "aria-label": "Question or selected context", "maxLength": mentorLimits.question } }} /><Box className="am-composer-footer"><Typography component="small" variant="inherit" className="am-desktop">Verify important details in the response.</Typography><FormLabel component="label" className="am-consent am-phone"><Checkbox size="small" checked={consent} onChange={event => setConsent(event.target.checked)} disabled={busy} slotProps={{ input: { "aria-label": "Allow sending this question to Cloudflare Workers AI" } }} /> Cloudflare AI</FormLabel>{busy ? <MuiButton variant="text" type="button" className="am-button" onClick={() => { stop(true); setNotice('Request cancelled. Your question is still in the composer.'); }}>Cancel response</MuiButton> : <MuiButton type="submit" className="am-button am-primary" disabled={gated || !question.trim() || !consent || Boolean(capacity)}><MuiIcon baseClassName="material-symbols-outlined" className="am-icon" aria-hidden="true">{'auto_awesome'}</MuiIcon> Ask mentor</MuiButton>}</Box>{includeContext && data.role && <Typography component="small" variant="inherit" className="am-context-disclosure am-desktop">Includes the plan topic and displayed interview goal. Turn Context off to send only your question and conversation.</Typography>}{error || capacity ? <Alert severity="error" className="error">{error || capacity}</Alert> : null}{notice && <Typography component="p" variant="inherit" role="status" className="am-muted">{notice}</Typography>}</Box>
      <FormLabel component="label" className="am-phone-context am-phone"><Checkbox size="small" checked={includeContext} disabled={busy} onChange={event => setIncludeContext(event.target.checked)} slotProps={{ input: { "aria-label": "Include the displayed plan topic and interview goal" } }} /><Box component="span">Include learning context{data.role ? ` · ${[data.role, data.experience].filter(Boolean).join(' · ')}` : ''}. Verify important details in the reply.</Box></FormLabel>
    </Box><Box component="aside" className="am-aside"><Paper component="section" elevation={0} className="am-panel"><Box className="am-between"><Typography component="h2" variant="inherit">Session context</Typography><Box component="span" className="am-context-status">Current</Box></Box><Box className="am-context-item"><Typography component="small" variant="inherit">Active plan</Typography>{entry ? <MuiLink component={RouterLink} underline="none" to={'/app/plans?run=' + entry.id}>{data.plan}</MuiLink> : <MuiLink component={RouterLink} underline="none" to="/app/plans">Choose a learning plan</MuiLink>}</Box><Box className="am-context-item"><Typography component="small" variant="inherit">Target role & level</Typography>{data.role || data.experience ? <Box component="span">{[data.role, data.experience].filter(Boolean).join(' · ')}</Box> : <MuiLink component={RouterLink} underline="none" to="/app/today">Set your interview goal</MuiLink>}</Box></Paper>
      <Paper component="section" elevation={0} className="am-panel"><Typography component="h2" variant="inherit">Quick prompts</Typography><Box className="am-quick-prompts">{mentorQuickPrompts.map(item => <MuiButton type="button" key={item.prompt} disabled={busy} onClick={() => choose(item.mode, item.prompt)}>{item.label || item.prompt.trim()}</MuiButton>)}</Box></Paper><History {...{ sessions, busy, remove: setSessionToDelete }} active={selected} choose={openSession} />
    </Box></Box>
    {historyOpen && <History sessions={sessions} active={selected} choose={openSession} remove={setSessionToDelete} busy={busy} modal close={() => setHistoryOpen(false)} />}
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
  const context = useApp(); const [params, setParams] = useSearchParams();
  return <MentorExperience context={context} initialSessionId={params.get('session')} initialTopic={params.get('topic') || ''} onSelectSession={id => setParams(id ? { session: id } : {})} />;
}
