import { Children, Suspense, isValidElement, lazy, useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { mentorCapacity, mentorContext, mentorFollowUps, mentorLimits, mentorMode, mentorModes, mentorNote, mentorPrompt, mentorQuickPrompts, mentorStarters } from '../shared/mentor.js';
import { activeLearningWindow, durationLabel, learningReminder, routineFor } from '../shared/planning.js';
import { safeURL } from '../shared/model.js';
import { api, ErrorBox, useApp } from './ui.jsx';
import './mentor-design.css';

const Markdown = lazy(() => import('react-markdown'));
const Icon = ({ children }) => <span className="am-icon" aria-hidden="true">{children}</span>;
const Button = ({ children, primary, className = '', ...props }) => <button type="button" className={`am-button ${primary ? 'am-primary' : ''} ${className}`} {...props}>{children}</button>;
const when = value => {
  const minutes = Math.max(0, Math.floor((Date.now() - Date.parse(value)) / 60000));
  return minutes < 1 ? 'Just now' : minutes < 60 ? `${minutes} min ago` : minutes < 1440 ? `${Math.floor(minutes / 60)} hr ago` : `${Math.floor(minutes / 1440)}d ago`;
};

function CodeBlock({ children }) {
  const child = Children.toArray(children).find(isValidElement);
  const language = /language-([^ ]+)/.exec(child?.props.className ?? '')?.[1] || 'Code';
  const text = String(child?.props.children ?? '').replace(/\n$/, '');
  return <div className="am-code"><div className="am-code-heading"><span>{language}</span><span>{text.split('\n').length} lines</span></div><pre tabIndex={0}>{children}</pre></div>;
}
const markdown = {
  h1: 'h3', h2: 'h3', pre: CodeBlock,
  a: ({ href, children }) => safeURL(href) ? <a href={safeURL(href)} target="_blank" rel="noopener noreferrer">{children}</a> : <span>{children}</span>,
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
  return <div className="am-exchange">
    <article className="am-question"><div><small>You · {mode.title}</small><time dateTime={turn.at}>{when(turn.at)}</time></div><p>{turn.question}</p>{turn.context?.topic && <span className="am-question-topic">{turn.context.topic}</span>}</article>
    <article className="am-reply" aria-label="Mentor response"><header><div className="am-reply-brand"><span className="am-reply-symbol"><Icon>auto_awesome</Icon></span><h2>DevOrbit Mentor</h2><span className="am-mode-tag">{mode.title}</span></div><div className="am-reply-actions">{turn.answer && <><Button className="am-small" disabled={saving || saved} onClick={save}><Icon>{saved ? 'check' : 'bookmark_add'}</Icon><span className="am-desktop">{saved ? 'Saved to Vault' : 'Save to Vault'}</span><span className="am-phone">{saved ? 'Saved' : 'Save'}</span></Button><Button className="am-small am-desktop" onClick={async () => { setError(''); try { await navigator.clipboard.writeText(turn.answer); setCopy(true); } catch { setError('Copy is unavailable. Select and copy the reply text instead.'); } }}><Icon>content_copy</Icon>{copy ? 'Copied' : 'Copy'}</Button></>}</div></header>
      {turn.answer ? <><div className="am-markdown"><Suspense fallback={<p role="status">Formatting reply…</p>}><Markdown skipHtml disallowedElements={['img']} components={markdown} rehypePlugins={[comparisonCards]}>{turn.answer}</Markdown></Suspense></div><div className="am-followups"><small>Follow up:</small>{mentorFollowUps(turn.mode, turn.question).map(prompt => <Button key={prompt} className="am-small" disabled={busy} onClick={() => choose(mode.id, prompt)}>{prompt}</Button>)}</div></> : <p role="status" className="am-thinking">{turn.failed ? 'The mentor could not finish this reply. Your question is still in the composer.' : 'Thinking through your question…'}</p>}
      {turn.unsaved && turn.answer && <div className="am-notice"><span>The reply is visible, but could not be saved to your recent sessions.</span><Button className="am-small" onClick={() => retrySave(turn)} disabled={busy}>Retry saving</Button></div>}
      <ErrorBox error={error} />
    </article>
  </div>;
}

function History({ sessions, active, choose, remove, busy, modal, close }) {
  const dialog = useRef(null);
  useEffect(() => { if (modal) dialog.current?.showModal(); }, [modal]);
  const content = <><div className="am-between"><h2>Recent sessions</h2>{modal && <Button aria-label="Close recent sessions" className="am-small" onClick={close}><Icon>close</Icon></Button>}</div>{sessions.length ? <div className="am-history-list">{sessions.map(session => <div className={session.id === active ? 'am-history-row selected' : 'am-history-row'} key={session.id}><button type="button" onClick={() => choose(session.id)}><span>{session.title}</span><small>{session.id === active ? 'Active' : when(session.updatedAt)}</small></button><Button className="am-small am-delete-session" aria-label={'Delete session ' + session.title} disabled={busy} onClick={() => remove(session)}><Icon>delete</Icon></Button></div>)}</div> : <p className="am-muted">Your conversations will appear here after the first reply.</p>}</>;
  return modal ? <dialog ref={dialog} className="am-history-dialog" aria-label="Recent mentor sessions" onCancel={close} onClick={event => { if (event.target === event.currentTarget) close(); }}>{content}</dialog> : <section className="am-panel am-history">{content}</section>;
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
  const remove = async session => {
    if (!globalThis.confirm(`Delete the mentor session “${session.title}”? Saved Vault notes will remain.`)) return;
    try { await act({ type: 'mentor-session-delete', id: session.id }); if (selected === session.id) fresh(); } catch (failure) { setError(failure.message); }
  };
  return <div className="mentor-design">
    {showPlan && <section className="am-plan-banner" aria-label="Mentor plan context"><Icon>notifications_active</Icon><button type="button" className="am-plan-copy" aria-label={includeContext ? 'Plan context is included. Select to exclude it.' : 'Select to include plan context.'} aria-pressed={includeContext} onClick={() => setIncludeContext(value => !value)}><strong className="am-desktop">{reminder ? 'Your plan session is ready' : 'Continue your pinned plan'}<span className="am-desktop"> · {data.plan}</span></strong><span className="am-phone">{data.plan} · {durationLabel(learningWindow?.remaining ?? state.preferences.dailyMinutes)}</span><small><span className="am-desktop">{durationLabel(learningWindow?.remaining ?? state.preferences.dailyMinutes)} available · </span>Context: {includeContext ? data.topic || 'General learning' : 'Not attached'}</small></button><div className="am-plan-actions"><Link className="am-button am-primary am-small" to={'/app/plans?run=' + entry.id + '&view=Today'}><span className="am-desktop">Open session</span><span className="am-phone">Open</span></Link>{reminder && <><Button className="am-small am-desktop" onClick={async () => { try { await act({ type: 'plan-reminder', windowKey: reminder.id, action: 'snooze' }); setBannerHidden(true); } catch (failure) { setError(failure.message); } }}>In 15 min</Button><Button className="am-small am-quiet am-desktop" onClick={async () => { try { await act({ type: 'plan-reminder', windowKey: reminder.id, action: 'skip' }); setBannerHidden(true); } catch (failure) { setError(failure.message); } }}>Skip</Button></>}</div></section>}
    <header className="am-heading"><div><h1>AI mentor</h1><p>Get structured explanations, progressive hints, or solution feedback grounded in your active sprint.</p></div><Button className="am-desktop" primary onClick={fresh}><Icon>add</Icon> New session</Button></header>
    <div className="am-mode-row"><div className="am-modes" role="tablist" aria-label="Teaching modes">{mentorModes.slice(0, 4).map(item => <button type="button" role="tab" aria-selected={mode.id === item.id} tabIndex={mode.id === item.id || (!mentorModes.slice(0, 4).some(value => value.id === mode.id) && item.id === 'tutor') ? 0 : -1} disabled={busy} key={item.id} onClick={() => setMode(item.id)} onKeyDown={event => { const keys = ['ArrowLeft', 'ArrowRight', 'Home', 'End']; if (!keys.includes(event.key)) return; event.preventDefault(); const index = mentorModes.indexOf(item); const next = event.key === 'Home' ? 0 : event.key === 'End' ? 3 : (index + (event.key === 'ArrowRight' ? 1 : 3)) % 4; setMode(mentorModes[next].id); event.currentTarget.parentElement.children[next].focus(); }}>{item.title}</button>)}</div><select aria-label="Additional teaching modes" value={['article', 'revision'].includes(mode.id) ? mode.id : ''} disabled={busy} onChange={event => { if (event.target.value) setMode(event.target.value); }}><option value="">More</option>{mentorModes.slice(4).map(item => <option value={item.id} key={item.id}>{item.title}</option>)}</select></div>
    <div className="am-layout"><div className="am-main">
      {gated && <div className="am-access-notice" role="status"><Icon>{unavailable ? 'info' : 'lock'}</Icon><span>{unavailable ? 'AI mentor is temporarily unavailable. You can prepare a question and revisit saved replies.' : 'Sign in to ask the mentor and save conversations to your account.'}</span>{!user && <Link className="am-button am-small" to="/login">Sign in</Link>}</div>}
      {!visible.length ? <section className="am-panel am-empty"><div className="am-empty-symbol"><Icon>auto_awesome</Icon></div><h2><span className="am-desktop">What are we working on today?</span><span className="am-phone">What are we working on?</span></h2><p className="am-desktop">No question asked yet. Choose a teaching mode above or pick a starter below{data.plan ? `—your mentor can use your ${data.plan} context.` : '.'}</p><p className="am-phone">No question asked yet. Pick a mode above or tap a starter below.</p><div className="am-starters">{mentorStarters.map(item => <button type="button" key={item.mode} disabled={busy} onClick={() => choose(item.mode, item.prompt)}><strong>{item.title}</strong><span className="am-desktop">{item.description}</span><span className="am-phone">{item.short}</span></button>)}</div></section> : <div className="am-transcript" aria-label="Mentor conversation">{visible.map(turn => <Reply key={turn.id} turn={turn} context={context} choose={choose} busy={busy} retrySave={async turn => { try { await persist(turn, turn.sessionId); setTransient(null); setError(''); onSelectSession?.(turn.sessionId); } catch (failure) { setError(failure.message); } }} />)}</div>}
      <form className="am-panel am-composer" onSubmit={send}><div className="am-composer-meta"><Button className="am-small am-context-chip" aria-pressed={includeContext} title="Include only the displayed plan topic, target role and experience level with your question." disabled={busy} onClick={() => setIncludeContext(value => !value)}><Icon>attach_file</Icon> Context: {includeContext ? data.topic || 'General learning' : 'Not attached'}</Button><small>Mode: {mode.title}</small><label className="am-consent am-desktop"><input type="checkbox" checked={consent} onChange={event => setConsent(event.target.checked)} required disabled={busy} aria-label="Send the question and selected context to Cloudflare Workers AI" /> Send to Cloudflare AI</label></div><textarea ref={input} aria-label="Question or selected context" required maxLength={mentorLimits.question} value={question} onChange={event => setQuestion(event.target.value)} rows={3} placeholder="Ask a follow-up or paste code..." disabled={busy} /><div className="am-composer-footer"><small className="am-desktop">Verify important details in the response.</small><label className="am-consent am-phone"><input type="checkbox" checked={consent} onChange={event => setConsent(event.target.checked)} disabled={busy} aria-label="Allow sending this question to Cloudflare Workers AI" /> Cloudflare AI</label>{busy ? <Button onClick={() => { stop(true); setNotice('Request cancelled. Your question is still in the composer.'); }}>Cancel response</Button> : <button type="submit" className="am-button am-primary" disabled={gated || !question.trim() || !consent || Boolean(capacity)}><Icon>auto_awesome</Icon> Ask mentor</button>}</div>{includeContext && data.role && <small className="am-context-disclosure am-desktop">Includes the plan topic and displayed interview goal. Turn Context off to send only your question and conversation.</small>}<ErrorBox error={error || capacity} />{notice && <p role="status" className="am-muted">{notice}</p>}</form>
      <label className="am-phone-context am-phone"><input type="checkbox" checked={includeContext} disabled={busy} onChange={event => setIncludeContext(event.target.checked)} aria-label="Include the displayed plan topic and interview goal" /><span>Include learning context{data.role ? ` · ${[data.role, data.experience].filter(Boolean).join(' · ')}` : ''}. Verify important details in the reply.</span></label>
    </div><aside className="am-aside"><section className="am-panel"><div className="am-between"><h2>Session context</h2><span className="am-context-status">Current</span></div><div className="am-context-item"><small>Active plan</small>{entry ? <Link to={'/app/plans?run=' + entry.id}>{data.plan}</Link> : <Link to="/app/plans">Choose a learning plan</Link>}</div><div className="am-context-item"><small>Target role & level</small>{data.role || data.experience ? <span>{[data.role, data.experience].filter(Boolean).join(' · ')}</span> : <Link to="/app/today">Set your interview goal</Link>}</div></section>
      <section className="am-panel"><h2>Quick prompts</h2><div className="am-quick-prompts">{mentorQuickPrompts.map(item => <button type="button" key={item.prompt} disabled={busy} onClick={() => choose(item.mode, item.prompt)}>{item.label || item.prompt.trim()}</button>)}</div></section><History {...{ sessions, busy, remove }} active={selected} choose={openSession} />
    </aside></div>
    {historyOpen && <History sessions={sessions} active={selected} choose={openSession} remove={remove} busy={busy} modal close={() => setHistoryOpen(false)} />}
  </div>;
}

export default function MentorDesign() {
  const context = useApp(); const [params, setParams] = useSearchParams();
  return <MentorExperience context={context} initialSessionId={params.get('session')} initialTopic={params.get('topic') || ''} onSelectSession={id => setParams(id ? { session: id } : {})} />;
}
