import React, { useEffect, useRef, useState } from 'react';
import { Modal, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { randomUUID } from 'expo-crypto';
import { mentorCapacity, mentorCodeParts, mentorContext, mentorFollowUps, mentorLimits, mentorMode, mentorModes, mentorNote, mentorPrompt, mentorStarters } from '../../shared/mentor.js';
import { activeLearningWindow, durationLabel, learningReminder, routineFor } from '../../shared/planning.js';
import { useWorkspace } from './state';
import { StitchTheme } from './theme';
import { Confirm, Notice, Page } from './ui';

const C = { bg: '#15121b', card: '#1d1a23', field: '#211e27', border: '#494454', text: '#e7e0ed', muted: '#cbc3d7', primary: '#d0bcff' };
const Copy = ({ children, heading, mono, style, ...props }) => <Text {...props} accessibilityRole={heading ? 'header' : undefined} style={[s.text, heading && s.heading, mono && s.mono, style]}>{children}</Text>;
const Symbol = ({ children, size = 16, color = C.muted }) => <Text accessible={false} aria-hidden={true} style={{ fontFamily: 'MaterialSymbols', color, fontSize: size, lineHeight: size + 2 }}>{children}</Text>;
const Card = ({ children, style }) => <View style={[s.card, style]}>{children}</View>;
const Button = ({ children, onPress, primary, selected, disabled, small, style, icon, label }) => <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled: !!disabled, ...(selected !== undefined ? { selected } : {}) }} disabled={disabled} onPress={onPress} style={({ pressed }) => [s.button, primary && s.primary, selected && s.selected, small && s.smallButton, disabled && { opacity: .5 }, pressed && { opacity: .75 }, style]}>{icon && <Symbol color={primary ? '#3c0091' : C.primary} size={14}>{icon}</Symbol>}<Copy style={[s.buttonText, primary && { color: '#3c0091' }, selected && { color: C.primary }]}>{children}</Copy></Pressable>;
const when = value => { const minutes = Math.max(0, Math.floor((Date.now() - Date.parse(value)) / 60000)); return minutes < 1 ? 'Just now' : minutes < 60 ? `${minutes} min ago` : minutes < 1440 ? `${Math.floor(minutes / 60)} hr ago` : `${Math.floor(minutes / 1440)}d ago`; };
const checkboxKeys = (change, disabled) => Platform.OS === 'web' ? event => {
  if (event.key !== ' ') return;
  event.preventDefault();
  if (!disabled && !event.repeat) change(value => !value);
} : undefined;

// Render text and fenced code without interpreting HTML or loading model-supplied images.
function Inline({ text }) {
  return text.split(/(`[^`]+`|\*\*[^*]+\*\*)/g).map((part, index) => part.startsWith('`') ? <Text key={index} style={s.inlineCode}>{part.slice(1, -1)}</Text> : part.startsWith('**') ? <Text key={index} style={{ fontFamily: 'GeistSemiBold', color: C.text }}>{part.slice(2, -2)}</Text> : part);
}
function Markdown({ answer }) {
  return <View style={{ gap: 12 }}>{mentorCodeParts(answer).map((part, index) => part.type === 'code' ? <View style={s.code} key={index}><View style={s.codeHeader}><Copy mono>{part.language}</Copy><Copy mono>{part.text.split('\n').length} lines</Copy></View><ScrollView horizontal showsHorizontalScrollIndicator><Text selectable style={s.codeText}>{part.text}</Text></ScrollView></View> : <View key={index} style={{ gap: 10 }}>{part.text.replace(/<[^>]*>/g, '').replace(/!\[[^\]]*\]\([^)]*\)/g, '').split(/\n\s*\n/).filter(Boolean).map((paragraph, key) => {
    const heading = /^#{1,6}\s/.test(paragraph);
    const quote = /^>\s/m.test(paragraph);
    const text = paragraph.replace(/^#{1,6}\s+/gm, '').replace(/^>\s?/gm, '');
    return <View key={key} style={quote && s.approach}><Copy selectable heading={heading} style={heading ? s.replyHeading : s.replyText}><Inline text={text} /></Copy></View>;
  })}</View>)}</View>;
}
function Reply({ turn, context, choose, retrySave, busy }) {
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const saved = context.state.notes.some(note => note.id === 'mentor-' + turn.id);
  return <View style={{ gap: 16 }}>
    <View style={s.question}><View style={s.between}><Copy style={s.questionMeta}>You · {mentorMode(turn.mode).title}</Copy><Copy mono style={s.questionTime}>{when(turn.at)}</Copy></View><Copy selectable style={s.questionText}>{turn.question}</Copy>{!!turn.context?.topic && <View style={s.topic}><Copy mono style={{ color: '#e7dafa', fontSize: 9 }}>{turn.context.topic}</Copy></View>}</View>
    <Card><View style={[s.between, { alignItems: 'flex-start', paddingBottom: 8, borderBottomColor: C.border, borderBottomWidth: 1, marginBottom: 12 }]}><View style={[s.row, { flex: 1, flexWrap: 'wrap', gap: 6 }]}><View style={s.replySymbol}><Symbol size={14} color={C.primary}>auto_awesome</Symbol></View><Copy style={{ fontFamily: 'SpaceGrotesk', fontSize: 16, lineHeight: 24 }}>DevOrbit Mentor</Copy><View style={s.modeTag}><Copy style={{ fontSize: 9, lineHeight: 14, color: C.primary }}>{mentorMode(turn.mode).title}</Copy></View></View>{!!turn.answer && <Button small icon={saved ? 'check' : 'bookmark_add'} disabled={saving || saved} onPress={async () => { setSaving(true); setError(''); try { await context.act(mentorNote(turn)); } catch (failure) { setError(failure.message); } finally { setSaving(false); } }}>{saved ? 'Saved' : 'Save'}</Button>}</View>
      {turn.answer ? <><Markdown answer={turn.answer} /><View style={s.followups}>{mentorFollowUps(turn.mode, turn.question).slice(0, 2).map(prompt => <Button key={prompt} small disabled={busy} onPress={() => choose(mentorMode(turn.mode).id, prompt)}>{prompt}</Button>)}</View></> : <Copy accessibilityLiveRegion="polite" style={s.muted}>{turn.failed ? 'The mentor could not finish this reply. Your question is still in the composer.' : 'Thinking through your question…'}</Copy>}
      {turn.unsaved && <View style={s.unsaved}><Copy style={s.muted}>The reply is visible, but could not be saved to recent sessions.</Copy><Button small disabled={busy} onPress={() => retrySave(turn)}>Retry saving</Button></View>}{!!error && <Notice error>{error}</Notice>}
    </Card>
  </View>;
}

export function MentorExperience({ context, navigation, route = {} }) {
  const { state, user, config, api, act } = context;
  const sessions = user ? state.mentorSessions ?? [] : [];
  const [selected, setSelected] = useState(route.params?.session || null);
  const [modeId, setMode] = useState(route.params?.topic ? 'hint' : 'tutor');
  const [question, setQuestion] = useState(route.params?.topic ? `Give me a hint for ${route.params.topic}.` : '');
  const [consent, setConsent] = useState(false);
  const [includeContext, setIncludeContext] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [transient, setTransient] = useState(null);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [bannerHidden, setBannerHidden] = useState(false);
  const [now, setNow] = useState(() => new Date());
  const current = useRef(null); const generation = useRef(0); const input = useRef(null); const scroll = useRef(null);
  const session = sessions.find(item => item.id === selected);
  const { entry, data } = mentorContext(state, route.params?.topic || '', now);
  const reminder = learningReminder(state, now); const learningWindow = activeLearningWindow(state, now);
  const mode = mentorMode(modeId); const turns = session?.turns ?? [];
  const visible = transient && !turns.some(turn => turn.id === transient.id) ? [...turns, transient] : turns;
  const capacity = mentorCapacity(sessions, session);
  const unavailable = !config.mentor; const gated = unavailable || !user;
  const showPlan = entry && !bannerHidden && (reminder || !routineFor(state).windows.some(window => window.remind));
  function stop(restore = false) { generation.current++; current.current?.abort(); current.current = null; setBusy(false); if (restore && transient) setQuestion(transient.question); setTransient(null); }
  function openSession(id) { stop(); setSelected(id); setMode(mentorMode(sessions.find(item => item.id === id)?.turns.at(-1)?.mode).id); setQuestion(''); setError(''); setNotice(''); setHistoryOpen(false); }
  function fresh() { openSession(null); setMode('tutor'); setConsent(false); setIncludeContext(true); scroll.current?.scrollTo({ y: 0, animated: true }); }
  function choose(id, prompt) { setMode(id); setQuestion(prompt); setError(''); scroll.current?.scrollToEnd({ animated: true }); input.current?.focus(); }
  useEffect(() => { generation.current++; current.current?.abort(); current.current = null; setBusy(false); setTransient(null); setSelected(route.params?.session || null); setMode(mentorMode(sessions.find(item => item.id === route.params?.session)?.turns.at(-1)?.mode).id); setQuestion(route.params?.topic ? `Give me a hint for ${route.params.topic}.` : ''); setConsent(false); }, [user?.id]);
  useEffect(() => {
    if (route.params?.followUp) { setQuestion(route.params.followUp); setConsent(false); navigation?.setParams({ followUp: null }); }
  }, [route.params?.followUp]);
  useEffect(() => { if (route.params?.topic) { stop(); setSelected(null); setMode('hint'); setQuestion(`Give me a hint for ${route.params.topic}.`); setConsent(false); } }, [route.params?.topic]);
  useEffect(() => { const timer = setInterval(() => setNow(new Date()), 15000); return () => { clearInterval(timer); generation.current++; current.current?.abort(); }; }, []);
  const persist = (turn, sessionId) => act({ type: 'mentor-turn', sessionId, turnId: turn.id, mode: turn.mode, question: turn.question, answer: turn.answer, context: turn.context });
  async function send() {
    if (current.current || busy || gated || !consent || !question.trim() || capacity) return;
    const sessionId = selected || randomUUID(); const controller = new AbortController(); const version = ++generation.current;
    current.current = controller;
    const turn = { id: randomUUID(), mode: mode.provider, question: question.trim(), context: includeContext ? data : { plan: '', topic: '', role: '', experience: '' }, at: new Date().toISOString() };
    setError(''); setNotice(''); setBusy(true); setSelected(sessionId); setTransient(turn); setQuestion('');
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
  return <StitchTheme><Page design navigation={navigation} title="AI mentor" surface={C.bg} scrollRef={scroll} contentStyle={{ paddingHorizontal: 16, paddingTop: 16, gap: 16 }} titleStyle={{ fontFamily: 'SpaceGrotesk', fontSize: 22, color: C.text }} trailing={<View style={[s.row, { gap: 8 }]}><Button small label="Recent mentor sessions" icon="history" onPress={() => setHistoryOpen(true)}>{sessions.length}</Button><Button primary small onPress={fresh}>+ New</Button></View>}>
    {showPlan && <View style={s.banner}><Pressable accessibilityRole="button" accessibilityLabel={includeContext ? 'Plan context is included. Select to exclude it.' : 'Select to include plan context.'} accessibilityState={{ selected: includeContext }} onPress={() => setIncludeContext(value => !value)} style={{ flex: 1, gap: 2 }}><Copy style={{ fontFamily: 'GeistMedium', fontSize: 11, lineHeight: 16 }}>{data.plan} · {durationLabel(learningWindow?.remaining ?? state.preferences.dailyMinutes)}</Copy><Copy mono style={{ fontSize: 10 }}>Context: {includeContext ? data.topic || 'General learning' : 'Not attached'}</Copy></Pressable><Button primary small onPress={() => navigation?.navigate('PlanSession', { enrollmentId: entry.id })}>Open</Button></View>}
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.modes}>{mentorModes.map(item => <Button small key={item.id} selected={modeId === item.id} disabled={busy} onPress={() => setMode(item.id)} style={{ borderRadius: 99 }}>{item.title}</Button>)}</ScrollView>
    {gated && <View style={s.access}><Symbol>{unavailable ? 'info' : 'lock'}</Symbol><Copy style={[s.muted, { flex: 1 }]}>{unavailable ? 'AI mentor is temporarily unavailable. Prepare a question or revisit saved replies.' : 'Sign in to ask the mentor and save conversations.'}</Copy>{!user && <Button small onPress={() => navigation?.navigate('SignIn')}>Sign in</Button>}</View>}
    {!visible.length ? <Card style={s.empty}><View style={s.emptySymbol}><Symbol size={24} color={C.primary}>auto_awesome</Symbol></View><Copy heading style={{ fontSize: 16, lineHeight: 24, textAlign: 'center' }}>What are we working on?</Copy><Copy style={s.emptyDescription}>No question asked yet. Pick a mode above or tap a starter below.</Copy><View style={{ width: '100%', gap: 8 }}>{mentorStarters.slice(0, 3).map(item => <Pressable accessibilityRole="button" accessibilityLabel={item.title} disabled={busy} key={item.mode} onPress={() => choose(item.mode, item.prompt)} style={({ pressed }) => [s.starter, pressed && { borderColor: C.primary }]}><Copy style={{ fontFamily: 'GeistSemiBold', fontSize: 11, lineHeight: 18, textAlign: 'center', color: C.primary }}>{item.title}</Copy><Copy style={{ color: C.muted, fontSize: 12, lineHeight: 16, textAlign: 'center' }}>{item.short}</Copy></Pressable>)}</View></Card> : <View style={{ gap: 20 }}>{visible.map(turn => <Reply key={turn.id} turn={turn} context={context} choose={choose} busy={busy} retrySave={async turn => { try { await persist(turn, turn.sessionId); setTransient(null); setError(''); } catch (failure) { setError(failure.message); } }} />)}</View>}
    <Card style={{ padding: 12 }}><TextInput ref={input} accessibilityLabel="Question or selected context" value={question} onChangeText={setQuestion} editable={!busy} multiline maxLength={mentorLimits.question} placeholder="Ask a follow-up or paste code..." placeholderTextColor="#958ea0" keyboardAppearance="dark" style={s.input} /><View style={[s.between, { marginTop: 10 }]}><Pressable accessibilityRole="checkbox" aria-checked={consent} onKeyDown={checkboxKeys(setConsent, busy)} accessibilityLabel="Allow sending this question to Cloudflare Workers AI" accessibilityState={{ checked: consent, disabled: busy }} disabled={busy} onPress={() => setConsent(value => !value)} style={s.row}><Symbol size={14} color={consent ? C.primary : C.muted}>{consent ? 'check_box' : 'check_box_outline_blank'}</Symbol><Copy style={{ fontSize: 10, color: C.muted }}>Cloudflare AI</Copy></Pressable>{busy ? <Button small onPress={() => { stop(true); setNotice('Request cancelled. Your question is still in the composer.'); }}>Cancel response</Button> : <Button primary small icon="auto_awesome" onPress={send} disabled={gated || !question.trim() || !consent || !!capacity}>Ask mentor</Button>}</View>{!!(error || capacity) && <Notice error>{error || capacity}</Notice>}{!!notice && <Copy accessibilityLiveRegion="polite" style={[s.muted, { marginTop: 10 }]}>{notice}</Copy>}</Card>
    <Pressable accessibilityRole="checkbox" aria-checked={includeContext} onKeyDown={checkboxKeys(setIncludeContext, busy)} accessibilityLabel="Include the displayed plan topic and interview goal" accessibilityState={{ checked: includeContext, disabled: busy }} disabled={busy} onPress={() => setIncludeContext(value => !value)} style={[s.row, { alignItems: 'flex-start' }]}><Symbol color={includeContext ? C.primary : C.muted}>{includeContext ? 'check_box' : 'check_box_outline_blank'}</Symbol><Copy style={[s.muted, { flex: 1 }]}>Include learning context{data.role ? ` · ${[data.role, data.experience].filter(Boolean).join(' · ')}` : ''}. Verify important details in the reply.</Copy></Pressable>
    <Modal visible={historyOpen} transparent animationType="slide" onRequestClose={() => setHistoryOpen(false)}><View style={s.scrim}><View accessibilityViewIsModal style={s.dialog}><View style={s.between}><Copy heading>Recent sessions</Copy><Button small label="Close recent sessions" onPress={() => setHistoryOpen(false)}>Close</Button></View><ScrollView contentContainerStyle={{ gap: 10 }}><Copy style={s.tiny}>{[data.plan, data.role, data.experience].filter(Boolean).join(' · ') || 'Choose a plan and interview goal to add learning context.'}</Copy>{sessions.length ? sessions.map(item => <View style={s.historyRow} key={item.id}><Pressable accessibilityRole="button" onPress={() => openSession(item.id)} style={{ flex: 1, gap: 4 }}><Copy style={{ fontSize: 12 }}>{item.title}</Copy><Copy mono style={{ color: item.id === selected ? C.primary : C.muted }}>{item.id === selected ? 'Active' : when(item.updatedAt)}</Copy></Pressable><Confirm title="Delete mentor session?" message="This removes the conversation. Saved Vault notes will remain." onConfirm={async () => { await act({ type: 'mentor-session-delete', id: item.id }); if (selected === item.id) fresh(); }}>Delete</Confirm></View>) : <Copy style={s.muted}>Your conversations will appear here after the first reply.</Copy>}</ScrollView></View></View></Modal>
  </Page></StitchTheme>;
}

export default function MentorDesign(props) { return <MentorExperience {...props} context={useWorkspace()} />; }

const s = StyleSheet.create({
  text: { fontFamily: 'Geist', color: C.text, fontSize: 12, lineHeight: 20 }, heading: { fontFamily: 'SpaceGrotesk', fontSize: 16, lineHeight: 24 }, mono: { fontFamily: 'SpaceMono', fontSize: 10, lineHeight: 16, color: C.muted }, muted: { fontSize: 11, lineHeight: 18, color: C.muted }, tiny: { fontSize: 11, lineHeight: 16, color: C.muted },
  card: { backgroundColor: C.card, borderWidth: 1, borderColor: C.border, borderRadius: 12, padding: 16 }, row: { flexDirection: 'row', alignItems: 'center', gap: 6 }, between: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  button: { borderWidth: 1, borderColor: C.border, borderRadius: 8, backgroundColor: C.field, paddingHorizontal: 12, paddingVertical: 6, minHeight: 32, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 5 }, buttonText: { fontFamily: 'GeistMedium', fontSize: 11, lineHeight: 16 }, primary: { backgroundColor: C.primary, borderColor: C.primary }, selected: { backgroundColor: '#513e7f', borderColor: '#76658f' }, smallButton: { paddingHorizontal: 10, paddingVertical: 4, minHeight: 28 },
  banner: { borderWidth: 1, borderColor: '#4c3d6f', backgroundColor: '#2a213d', borderRadius: 12, paddingVertical: 10, paddingHorizontal: 12, flexDirection: 'row', alignItems: 'flex-start', gap: 10 }, modes: { flexDirection: 'row', gap: 8 }, access: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 10, borderRadius: 8, borderWidth: 1, borderColor: C.border, backgroundColor: C.field },
  empty: { paddingHorizontal: 20, paddingVertical: 20, alignItems: 'center' }, emptySymbol: { width: 40, height: 40, borderRadius: 10, backgroundColor: '#332b40', alignItems: 'center', justifyContent: 'center', marginBottom: 16 }, emptyDescription: { textAlign: 'center', fontSize: 12, lineHeight: 16, color: C.muted, marginTop: 6, marginBottom: 12, maxWidth: 300 }, starter: { width: '100%', borderWidth: 1, borderColor: C.border, borderRadius: 8, backgroundColor: C.field, paddingHorizontal: 12, paddingVertical: 10, gap: 2 },
  input: { color: C.text, fontFamily: 'Geist', fontSize: 12, lineHeight: 20, backgroundColor: C.field, borderWidth: 1, borderColor: C.border, borderRadius: 8, padding: 12, minHeight: 54, height: 54, textAlignVertical: 'top' },
  question: { width: '92%', alignSelf: 'flex-end', paddingHorizontal: 16, paddingVertical: 12, backgroundColor: '#513e7f', borderColor: '#6e579e', borderWidth: 1, borderRadius: 12, borderBottomRightRadius: 4 }, questionMeta: { fontSize: 10, lineHeight: 16, color: '#e7dafa' }, questionTime: { fontSize: 9, color: '#e7dafa' }, questionText: { fontSize: 12, lineHeight: 19, marginTop: 6 }, topic: { display: 'none', alignSelf: 'flex-start', borderRadius: 4, backgroundColor: '#3c2e5d', paddingVertical: 2, paddingHorizontal: 6, marginTop: 8 },
  replySymbol: { backgroundColor: '#332b40', borderRadius: 6, width: 22, height: 22, alignItems: 'center', justifyContent: 'center' }, modeTag: { display: 'none' }, replyText: { color: C.muted, fontSize: 12, lineHeight: 20 }, replyHeading: { color: C.text, fontSize: 14, lineHeight: 20 }, inlineCode: { fontFamily: 'SpaceMono', fontSize: 10, color: '#e6d9ff', backgroundColor: '#302a3b' }, approach: { backgroundColor: C.field, borderWidth: 1, borderColor: C.border, borderRadius: 8, padding: 12 },
  code: { backgroundColor: '#17141d', borderRadius: 8, borderWidth: 1, borderColor: C.border, overflow: 'hidden' }, codeHeader: { display: 'none', backgroundColor: C.field, borderBottomWidth: 1, borderBottomColor: C.border, paddingVertical: 7, paddingHorizontal: 10, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }, codeText: { padding: 12, fontFamily: 'SpaceMono', color: C.text, fontSize: 10, lineHeight: 19 }, followups: { marginTop: 12, flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 6 }, unsaved: { padding: 10, borderWidth: 1, borderColor: C.border, borderRadius: 8, gap: 10, marginTop: 12 },
  scrim: { flex: 1, backgroundColor: '#0009', alignItems: 'center', justifyContent: 'center', padding: 16 }, dialog: { backgroundColor: C.card, borderRadius: 12, borderWidth: 1, borderColor: C.border, padding: 16, width: '100%', maxWidth: 500, maxHeight: '80%', gap: 16 }, historyRow: { flexDirection: 'row', alignItems: 'center', gap: 12, borderTopWidth: 1, borderTopColor: C.border, paddingVertical: 12 },
});
