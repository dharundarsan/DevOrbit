import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, ScrollView, TextInput, View } from 'react-native';
import * as Clipboard from 'expo-clipboard';
import { randomUUID } from 'expo-crypto';
import { mentorCapacity, mentorCodeParts, mentorContext, mentorFollowUps, mentorLimits, mentorMode, mentorModes, mentorNote, mentorPrompt, mentorStarters } from '../../shared/mentor.js';
import { activeLearningWindow, durationLabel, learningReminder, routineFor } from '../../shared/planning.js';
import { useRemote, useWorkspace } from './state';
import { useTheme } from './theme';
import { Confirm, DesignPage, Notice, Sheet, ThemeSwitch, useAction } from './ui';
import { Action, Copy, Surface, Tap, layout as s, useColors } from './native-design';

function CodeBlock({ part }) {
  const action = useAction();
  const [copied, setCopied] = useState(false);
  const c = useColors();
  return <View style={{ backgroundColor: c.panel, padding: 12, gap: 8, borderRadius: 12 }}>
    <View style={s.row}>
      <Copy kind="mono" style={s.grow}>{part.language}</Copy>
      <Action compact icon="copy" disabled={action.busy} onPress={() => action.run(async () => {
        if (!await Clipboard.setStringAsync(part.text)) throw new Error('Select the code and copy it manually.');
        setCopied(true);
      })}>{copied ? 'Copied' : 'Copy code'}</Action>
    </View>
    <ScrollView horizontal><Copy selectable kind="mono">{part.text}</Copy></ScrollView>
    {!!action.error && <Notice error>{action.error}</Notice>}
  </View>;
}

// Render text and fenced code without interpreting HTML or loading model-supplied images.
export function MentorAnswer({ answer }) {
  return mentorCodeParts(answer).map((part, index) => part.type === 'code'
    ? <CodeBlock key={index} part={part} />
    : part.text.split(/\n\s*\n/).map((paragraph, key) => {
      const heading = /^#{1,6}\s/.test(paragraph);
      const text = paragraph.replace(/^#{1,6}\s+/gm, '').replace(/^>\s?/gm, '');
      return <Copy key={index + '-' + key} selectable heading={heading} kind={heading ? 'title' : 'body'}
        tone={/^>\s/.test(paragraph) ? 'accent' : 'text'}>
        {text.split(/(`[^`]+`|\*\*[^*]+\*\*)/g).map((piece, i) => piece.startsWith('`')
          ? <Copy key={i} kind="mono" tone="accent">{piece.slice(1, -1)}</Copy>
          : piece.startsWith('**') ? <Copy key={i} kind="action">{piece.slice(2, -2)}</Copy> : piece)}
      </Copy>;
    }));
}

function Reply({ turn, context, choose, retrySave, busy }) {
  const c = useColors();
  const action = useAction();
  const saved = context.state.notes.some(note => note.id === 'mentor-' + turn.id);
  return <View style={{ gap: 12 }}>
    <Surface style={{ alignSelf: 'flex-end', maxWidth: '92%', backgroundColor: c.accentSoft, gap: 6 }}>
      <Copy kind="small" tone="secondary">{mentorMode(turn.mode).title} · {when(turn.at)}</Copy>
      <Copy selectable>{turn.question}</Copy>
    </Surface>
    {!!turn.answer && <Surface>
      <MentorAnswer answer={turn.answer} />
      <View style={s.wrap}>
        <Action compact icon={saved ? 'check' : 'save'} disabled={saved || action.busy || busy}
          onPress={() => action.run(() => context.act(mentorNote(turn)))}>{saved ? 'Saved to Vault' : 'Save to Vault'}</Action>
        {mentorFollowUps(turn.mode, turn.question).slice(0, 2).map(prompt =>
          <Action compact key={prompt} disabled={busy || turn.unsaved} onPress={() => choose(mentorMode(turn.mode).id, prompt)}>{prompt}</Action>)}
      </View>
      {turn.unsaved && <>
        <Copy>Couldn’t save this reply to recent conversations.</Copy>
        <Action disabled={action.busy} onPress={() => action.run(() => retrySave(turn))}>Retry saving</Action>
      </>}
      {!!action.error && <Notice error>{action.error}</Notice>}
    </Surface>}
  </View>;
}

function Credits({ access, manage }) {
  const { data, error, loading, refresh } = access;
  const credits = data?.credits;
  const unavailable = data?.pro && (!data.storageReady || !credits);
  return <>
    {loading && <Copy>Checking AI credits…</Copy>}
    {!!error && <Notice error>{error}</Notice>}
    {!!data && <Surface>
      {unavailable ? <Copy heading kind="title">Balance unavailable</Copy> : data.pro ? <>
        <Copy kind="headline" tone="accent">{credits.remaining} / {credits.total}</Copy>
        <Copy kind="label">MONTHLY CREDITS REMAINING</Copy>
        {!credits.remaining && <Copy heading kind="title">Monthly AI credits exhausted</Copy>}
        {!!credits.resetAt && <Copy>Resets {new Date(credits.resetAt).toLocaleDateString()}</Copy>}
      </> : <Copy heading kind="title">Feature requires DevOrbit Pro</Copy>}
      <Copy>Contextual AI for Article Reader and Smart Revision uses Pro credits. Standard AI Mentor conversations have separate request limits.</Copy>
      <Action primary onPress={manage}>{data.pro ? 'Manage Plan & AI Credits' : 'View Plan & AI Credits'}</Action>
    </Surface>}
    <Action disabled={loading} onPress={refresh}>Refresh credits</Action>
  </>;
}
const when = value => { const minutes = Math.max(0, Math.floor((Date.now() - Date.parse(value)) / 60000)); return minutes < 1 ? 'Just now' : minutes < 60 ? `${minutes} min ago` : minutes < 1440 ? `${Math.floor(minutes / 60)} hr ago` : `${Math.floor(minutes / 1440)}d ago`; };

export function MentorExperience({ context, access, navigation, route = {} }) {
  const { state, user, config, api, act } = context;
  const sessions = user ? state.mentorSessions ?? [] : [];
  const [selected, setSelected] = useState(route.params?.session || null);
  const [modeId, setMode] = useState(route.params?.topic ? 'hint' : mentorMode(route.params?.initialMode).id);
  const [question, setQuestion] = useState(route.params?.topic ? `Give me a hint for ${route.params.topic}.` : '');
  const [consent, setConsent] = useState(false);
  const [includeContext, setIncludeContext] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [transient, setTransient] = useState(null);
  const c = useColors();
  const { mode: appearance } = useTheme();
  const [panel, setPanel] = useState('');
  const close = () => setPanel('');
  const historyOpen = panel === 'history';
  const [now, setNow] = useState(() => new Date());
  const current = useRef(null); const generation = useRef(0); const input = useRef(null); const scroll = useRef(null);
  const session = sessions.find(item => item.id === selected);
  const { entry, data } = mentorContext(state, route.params?.topic || '', now);
  const reminder = learningReminder(state, now); const learningWindow = activeLearningWindow(state, now);
  const mode = mentorMode(modeId); const turns = session?.turns ?? [];
  const visible = transient && !turns.some(turn => turn.id === transient.id) ? [...turns, transient] : turns;
  const capacity = mentorCapacity(sessions, session);
  const unavailable = !config.mentor; const gated = unavailable || !user;
  const showPlan = entry && (reminder || !routineFor(state).windows.some(window => window.remind));
  function stop(restore = false) { generation.current++; current.current?.abort(); current.current = null; setBusy(false); if (restore && transient) setQuestion(transient.question); setTransient(null); }
  function openSession(id) { stop(); setSelected(id); setMode(mentorMode(sessions.find(item => item.id === id)?.turns.at(-1)?.mode).id); setQuestion(''); setError(''); setNotice(''); close(); }
  function fresh() { openSession(null); setMode('tutor'); setConsent(false); setIncludeContext(true); scroll.current?.scrollTo({ y: 0, animated: true }); }
  function choose(id, prompt) { setMode(id); setQuestion(prompt); setError(''); scroll.current?.scrollToEnd({ animated: true }); input.current?.focus(); }
  useEffect(() => { generation.current++; current.current?.abort(); current.current = null; setBusy(false); setTransient(null); setSelected(route.params?.session || null); setMode(mentorMode(sessions.find(item => item.id === route.params?.session)?.turns.at(-1)?.mode).id); setQuestion(route.params?.topic ? `Give me a hint for ${route.params.topic}.` : ''); setConsent(false); }, [user?.id]);
  useEffect(() => {
    if (route.params?.followUp) { setQuestion(route.params.followUp); setConsent(false); navigation?.setParams({ followUp: null }); }
  }, [route.params?.followUp]);
  useEffect(() => { if (route.params?.topic) { stop(); setSelected(null); setMode('hint'); setQuestion(`Give me a hint for ${route.params.topic}.`); setConsent(false); } }, [route.params?.topic]);
  useEffect(() => { const timer = setInterval(() => setNow(new Date()), 15000); return () => { clearInterval(timer); generation.current++; current.current?.abort(); }; }, []);
  useEffect(() => {
    if (!selected) return;
    const frame = requestAnimationFrame(() => scroll.current?.scrollToEnd({ animated: false }));
    return () => cancelAnimationFrame(frame);
  }, [selected, turns.length, transient?.answer, error, busy]);
  const persist = (turn, sessionId) => act({ type: 'mentor-turn', sessionId, turnId: turn.id, mode: turn.mode, question: turn.question, answer: turn.answer, context: turn.context });
  async function send() {
    if (current.current || busy || transient?.unsaved || gated || !consent || !question.trim() || capacity) return;
    const sessionId = selected || randomUUID(); const controller = new AbortController(); const version = ++generation.current;
    current.current = controller;
    const turn = { id: randomUUID(), mode: mode.provider, question: question.trim(), context: includeContext ? data : { plan: '', topic: '', role: '', experience: '' }, at: new Date().toISOString() };
    setError(''); setNotice(''); setBusy(true); setSelected(sessionId); setTransient({ ...turn }); setQuestion('');
    let received = false;
    try {
      const result = await api('/mentor', { method: 'POST', signal: controller.signal, data: { mode: mode.provider, prompt: mentorPrompt(turn.question, turns, includeContext ? data : null), consent: true } });
      if (controller.signal.aborted || generation.current !== version) return;
      if (typeof result.answer !== 'string' || !result.answer.trim()) throw new Error('The mentor returned an empty reply. Try again.');
      turn.answer = result.answer.trim(); received = true; setTransient({ ...turn });
      await persist(turn, sessionId);
      if (controller.signal.aborted || generation.current !== version) return;
      setTransient(null);
    } catch (failure) {
      if (controller.signal.aborted || generation.current !== version) return;
      if (received) { setTransient({ ...turn, unsaved: true, sessionId }); setError('Your reply could not be saved: ' + failure.message); }
      else { setTransient({ ...turn, failed: true }); setQuestion(turn.question); setError(failure.message); }
    } finally { if (generation.current === version) { setBusy(false); current.current = null; } }
  }
  const chatting = visible.length > 0;
  const contextFields = Object.values(data).filter(Boolean).join(' · ');
  const history = (historyOpen ? sessions : sessions.slice(0, 2)).map(item => <View key={item.id} style={s.row}>
    <Tap style={[s.grow, { alignItems: 'flex-start' }]} accessibilityLabel={'Open ' + item.title}
      onPress={() => openSession(item.id)}>
      <Copy kind="action" numberOfLines={2}>{item.title}</Copy>
      <Copy kind="small" tone="secondary">{selected === item.id ? 'Active' : when(item.updatedAt)}</Copy>
    </Tap>
    <Confirm title="Delete mentor session?" message="This removes the conversation. Saved Vault notes will remain."
      onConfirm={async () => { await act({ type: 'mentor-session-delete', id: item.id }); if (selected === item.id) fresh(); }}>Delete</Confirm>
  </View>);
  const locked = busy || !!transient?.unsaved;
  const composer = <View style={[s.stack, { width: '100%', maxWidth: 680, alignSelf: 'center' }]}>
    {busy ? <View style={s.row}>
      <ActivityIndicator color={c.accent} />
      <Copy style={s.grow} accessibilityLiveRegion="polite">{transient?.answer ? 'Saving reply…' : 'Generating mentor response…'}</Copy>
      {!transient?.answer && <Action compact onPress={() => { stop(true); setNotice('Request cancelled. Your question is still in the composer.'); }}>Stop</Action>}
    </View> : <>
      <View style={s.row}>
        <TextInput ref={input} accessibilityLabel="Question or selected context" value={question}
          onChangeText={value => { setQuestion(value); setNotice(''); if (transient?.failed) { setTransient(null); setError(''); } }}
          editable={!locked} multiline maxLength={mentorLimits.question} placeholder={chatting ? 'Ask a follow-up…' : 'Ask a question or paste code…'}
          keyboardAppearance={appearance} placeholderTextColor={c.secondary} selectionColor={c.accent}
          style={{ flex: 1, minWidth: 0, minHeight: 48, maxHeight: 112, fontFamily: 'Geist', fontSize: 14, color: c.text,
            backgroundColor: c.panel, padding: 12, borderColor: c.edge, borderWidth: 1, borderRadius: 16 }} />
        <Action compact primary disabled={locked || gated || !consent || !question.trim() || !!capacity} onPress={send}>
          {chatting ? 'Send' : 'Ask'}
        </Action>
      </View>
      <View style={s.row}>
        <ThemeSwitch accessibilityLabel="Allow sending this question to Cloudflare Workers AI" value={consent} onValueChange={setConsent} />
        <Copy kind="small" tone="secondary" style={s.grow}>Allow Cloudflare Workers AI to process this chat</Copy>
      </View>
    </>}
    {!!notice && <Copy accessibilityLiveRegion="polite" kind="small">{notice}</Copy>}
    {!!capacity && <Notice error>{capacity}</Notice>}
  </View>;

  return <DesignPage navigation={navigation} title={chatting ? mode.title : 'AI Mentor'} scrollRef={scroll}
    contentStyle={[s.page, { gap: 16 }]} dock={composer}
    trailing={<Action compact icon="plus" disabled={busy} onPress={fresh}>New chat</Action>}>
    <View style={s.stack}>
      <View style={s.wrap}>
        {chatting ? <>
          <Action compact disabled={busy} onPress={() => setPanel('mode')}>Mode</Action>
          <Action compact disabled={busy} onPress={() => setPanel('history')}>History</Action>
        </> : <Copy kind="label" tone="secondary" style={s.grow}>TEACHING MODE</Copy>}
        <Action compact disabled={busy} onPress={() => setPanel('context')}>{includeContext ? 'Context: Included' : 'Context: Excluded'}</Action>
      </View>
      {!chatting && <View style={s.wrap}>{mentorModes.map(item =>
        <Action key={item.id} compact style={{ width: '48%', borderRadius: 12, paddingHorizontal: 4 }}
          primary={modeId === item.id} aria-pressed={modeId === item.id} accessibilityState={{ selected: modeId === item.id }}
          onPress={() => setMode(item.id)}>{item.title}</Action>)}</View>}
      {showPlan && <View style={s.row}>
        <View style={s.grow}>
          <Copy kind="action">{data.plan}</Copy>
          <Copy kind="small" tone="secondary">{data.topic} · {durationLabel(learningWindow?.remaining ?? state.preferences.dailyMinutes)}</Copy>
        </View>
        <Action compact onPress={() => navigation.navigate('PlanSession', { enrollmentId: entry.id })}>Open plan</Action>
      </View>}
    </View>
    {gated && <Surface>
      <Copy>{unavailable ? 'AI Mentor is temporarily unavailable. Prepare a question or revisit saved replies.' : 'Sign in to ask the mentor and save conversations.'}</Copy>
      {!user && <Action onPress={() => navigation.navigate('SignIn')}>Sign in</Action>}
    </Surface>}
    {!chatting ? <>
      <View style={s.stack}>
        <Copy heading kind="label" tone="secondary">STARTER PROMPTS</Copy>
        {mentorStarters.map(item => <Tap key={item.mode} accessibilityLabel={item.title}
          style={{ alignItems: 'stretch' }} onPress={() => choose(item.mode, item.prompt)}>
          <Surface style={{ gap: 3, padding: 12, borderRadius: 12 }}>
            <Copy kind="label" tone="accent">{item.title}</Copy>
            <Copy kind="small">{item.short}</Copy>
          </Surface>
        </Tap>)}
      </View>
      <View style={s.row}>
        <Copy heading kind="label" tone="secondary" style={s.grow}>RECENT CONVERSATIONS</Copy>
        <Action compact icon="history" onPress={() => setPanel('history')}>History</Action>
      </View>
      {sessions.length ? <Surface>{history}</Surface> : <Copy tone="secondary">Your conversations will appear here after the first reply.</Copy>}
    </> : visible.map(turn => <Reply key={turn.id} turn={turn} context={context} choose={choose} busy={busy}
      retrySave={async item => { await persist(item, item.sessionId); setTransient(null); setError(''); }} />)}
    {!!error && <Surface>
      <Copy heading kind="title">{transient?.failed ? 'Mentor response failed' : 'Conversation sync failed'}</Copy>
      <Copy accessibilityRole="alert">{error}</Copy>
      {transient?.failed && <Action primary onPress={() => setPanel('retry')}>Retry request</Action>}
    </Surface>}
    <View style={s.row}>
      <Copy kind="small" tone="secondary" style={s.grow}>Verify important details in AI replies.</Copy>
      {!!user && <Action compact onPress={() => setPanel('credits')}>Plan & AI Credits</Action>}
    </View>
    {panel === 'mode' && <Sheet title="Teaching mode" onClose={close}>
      {mentorModes.map(item => <Action key={item.id} primary={modeId === item.id} aria-pressed={modeId === item.id} accessibilityState={{ selected: modeId === item.id }}
        onPress={() => { setMode(item.id); close(); }}>{item.title}</Action>)}
    </Sheet>}
    {panel === 'context' && <Sheet title={includeContext ? 'Workspace context included' : 'Workspace context excluded'} onClose={close}>
      <Copy>{includeContext ? contextFields ? 'Sharing ' + contextFields : 'No plan or interview details are available.'
        : 'Plan and interview details will be omitted from the next request.'}</Copy>
      <Copy tone="secondary">Your prompt and recent messages in this chat may be sent. Vault notes and practice logs are never attached automatically.</Copy>
      <Action primary onPress={() => { setIncludeContext(!includeContext); close(); }}>
        {includeContext ? 'Exclude workspace context' : 'Include workspace context'}
      </Action>
    </Sheet>}
    {panel === 'retry' && <Sheet title="Retrying request" onClose={close}>
      <Copy numberOfLines={8}>{question}</Copy>
      <Action onPress={() => { close(); setError(''); setTransient(null); requestAnimationFrame(() => input.current?.focus()); }}>Edit prompt</Action>
      <Action primary disabled={locked || gated || !consent || !!capacity} onPress={() => { close(); send(); }}>Send again</Action>
    </Sheet>}
    {panel === 'credits' && <Sheet title="Plan & AI Credits" onClose={close}>
      <Credits access={access} manage={() => { close(); navigation.navigate('Settings', { section: 'Plan & AI Credits' }); }} />
    </Sheet>}
    {historyOpen && <Sheet title="Recent conversations" onClose={close}>
      {sessions.length ? history : <Copy>Your conversations will appear here after the first reply.</Copy>}
    </Sheet>}
  </DesignPage>;
}

export default function MentorDesign(props) {
  const context = useWorkspace();
  const access = useRemote(context.user ? '/article-ai/access' : null);
  return <MentorExperience key={context.accountId ?? 'guest'} {...props} context={context} access={access} />;
}
