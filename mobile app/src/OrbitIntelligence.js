import React, { useRef, useState } from 'react';
import { View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { decisionTasks } from '../../shared/intelligence.js';
import { useWorkspace } from './state';
import { destination } from './workspace-links';
import { alternatives, decideCommand, needsClarification, recommendation, suggestedTopic } from './orbit-decisions';
import { lookupProblem } from './practice';
import { DesignPage, Field, Icon, IconButton, Notice, OrbitArt, Progress, Row, Sheet, ThemeSwitch, useAction } from './ui';
import { Action, Badge, Copy, Surface, layout as s, useWorkspaceClock } from './native-design';

const content = [s.page, { gap: 16 }];
const examples = ['Find my notes about retries', 'I want to compete with a friend', 'I have 15 minutes today'];
const Settings = React.createContext(null);

export function OrbitSettings({ children }) {
  const [threshold, setThreshold] = useState(72);
  const [outage, setOutage] = useState(false);
  return <Settings.Provider value={{ threshold, setThreshold, outage, setOutage }}>{children}</Settings.Provider>;
}

export function IntelligenceScreen({ navigation }) {
  const { state } = useWorkspace();
  const recent = Object.entries(state.practice).filter(([, record]) => record.attempts.length)
    .sort((a, b) => String(b[1].attempts[0].updatedAt ?? '').localeCompare(a[1].attempts[0].updatedAt ?? ''))[0];
  const problem = recent && lookupProblem(state, recent[0]);
  const topic = suggestedTopic(state);
  const lab = () => navigation.navigate('DecisionLab');
  return <DesignPage navigation={navigation} title="Orbit Intelligence" contentStyle={content}
    trailing={<IconButton name="settings" label="Decision settings" onPress={lab} />}>
    <View style={s.wrap}><Badge>Local processing mode</Badge><Copy kind="small" tone="success">Workspace connected</Copy></View>
    <Surface featured>
      <View style={s.row}>
        <View style={s.grow}>
          <Copy heading kind="headline">Your workspace, connected.</Copy>
          <Copy tone="secondary">A little less searching. A little more learning.</Copy>
        </View>
        <OrbitArt icon="mentor" size={90} />
      </View>
      <Action primary icon="code" onPress={() => navigation.navigate('OrbitCommand')}>Open Orbit Command</Action>
    </Surface>
    <Row icon="orbit" title="Workspace" description="Plans, Vault and logs" onPress={() =>
      navigation.getParent().navigate('More', { screen: 'WorkspaceHub', pop: true })} />
    <Row icon="settings" title="Decision Lab" description="Thresholds and fallback" onPress={lab} />
    <Surface>
      <Copy kind="mono" tone="accent">MENTOR ROUTING</Copy>
      <Copy heading kind="title">Progressive Hint</Copy>
      <Copy tone="secondary">{problem ? 'Continue your recent attempt on ' + problem.title + ' with a hint.' : 'Get a hint for a coding problem without revealing the solution.'}</Copy>
      <Action onPress={() => navigation.navigate('Mentor', { initialMode: 'hint', topic: problem?.title })}>Open Mentor in Progressive Hint</Action>
    </Surface>
    <Surface>
      <Copy kind="mono" tone="accent">TOPIC SUGGESTIONS</Copy>
      <Copy heading kind="title">{topic?.title ?? 'Connect your notes'}</Copy>
      <Copy tone="secondary">{topic ? 'Matches ' + topic.count + (topic.count === 1 ? ' Vault note' : ' Vault notes') : 'Describe an idea to find a learning area.'}</Copy>
      <Action icon="search" onPress={() => topic ? navigation.navigate('Vault', { area: topic.choice })
        : navigation.navigate('OrbitCommand', { task: 'topics' })}>Explore</Action>
    </Surface>
  </DesignPage>;
}

function DecisionResult({ answer, navigation, refine, retry, busy }) {
  const { state } = useWorkspace();
  const { threshold } = React.useContext(Settings);
  const now = useWorkspaceClock();
  const { task, text, confidence, fallback, simulated } = answer;
  const match = choice => recommendation(task, choice, text, state, now);
  const selected = match(answer.choice);
  const clarify = needsClarification(answer, threshold);
  const open = item => destination(navigation, item.screen, item.params);
  return <Surface featured>
    <View style={s.wrap} accessibilityLiveRegion="polite">
      <Badge>{confidence === null ? 'Local mode' : 'Live Clef · Cloudflare'}</Badge>
      <Copy kind="small" tone="secondary">{confidence === null ? 'On-device rules' : 'Confidence ' + confidence.toFixed(2)}</Copy>
    </View>
    <Copy tone="secondary">“{text}”</Copy>
    {fallback && <>
      <Copy heading kind="title">Switched to local fallback</Copy>
      <Notice icon="offline">{simulated ? 'Provider outage simulated. This request stayed on your device.' :
        'Live Clef was unavailable. Local rules matched your request without a model confidence score.'}</Notice>
      {!simulated && <Action compact disabled={busy} icon="repeat" onPress={retry}>{busy ? 'Retrying…' : 'Retry live'}</Action>}
    </>}
    {clarify ? <>
      <Copy heading kind="headline">Clarification needed</Copy>
      {confidence !== null && confidence < threshold / 100 &&
        <Copy kind="mono" tone="accent">{confidence.toFixed(2)} &lt; {(threshold / 100).toFixed(2)}</Copy>}
      <Copy tone="secondary">{answer.choice === 'unknown' ? 'Add a clear action or choose an option below.' : 'Which destination did you mean?'}</Copy>
      {alternatives(task, answer).map(choice => {
        const item = match(choice);
        return <Row key={choice} title={item.title} icon="arrow" onPress={() => open(item)} />;
      })}
    </> : <>
      <Copy kind="label" tone="secondary">Recommended destination</Copy>
      <Copy heading kind="headline">{selected.title}</Copy>
      <Copy>{selected.detail}</Copy>
      <Action primary icon="arrow" onPress={() => open(selected)}>Navigate there</Action>
    </>}
    <Action disabled={busy} onPress={refine}>Refine request</Action>
  </Surface>;
}

export function OrbitCommandScreen({ navigation, route }) {
  const { accountId } = useWorkspace();
  return <Command key={accountId ?? 'guest'} navigation={navigation} lab={route.name === 'DecisionLab'} initial={route.params?.task} />;
}

function Command({ navigation, lab, initial = 'navigation' }) {
  const { api, config, user } = useWorkspace();
  const { threshold, setThreshold, outage, setOutage } = React.useContext(Settings);
  const [task, setTask] = useState(initial);
  const [text, setText] = useState('');
  const [answer, setAnswer] = useState(null);
  const [consent, setConsent] = useState(false);
  const [history, setHistory] = useState([]);
  const scroll = useRef(null);
  const request = useRef(null);
  const action = useAction();
  const canLive = Boolean(config.intelligence && user);
  const valid = text.trim().length >= 3;
  const definition = decisionTasks[task];
  useFocusEffect(React.useCallback(() => () => {
    request.current?.abort();
    setConsent(false);
  }, []));
  function edit(value) {
    action.setError('');
    setText(value);
    setAnswer(null);
  }
  const run = live => action.run(async () => {
    setConsent(false);
    if (!valid || (live && (!canLive || outage))) return;
    const controller = new AbortController();
    request.current = controller;
    const result = await decideCommand({ text: text.trim(), task, live, outage, api, signal: controller.signal });
    if (controller.signal.aborted) return;
    const next = { ...result, text: text.trim(), task };
    setAnswer(next);
    if (lab) setHistory(previous => [next, ...previous].slice(0, 12));
    scroll.current?.scrollTo({ y: 0, animated: false });
  });
  const refine = () => { setAnswer(null); scroll.current?.scrollTo({ y: 0, animated: false }); };
  return <DesignPage navigation={navigation} title={lab ? 'Decision Lab' : 'Orbit Command'} scrollRef={scroll} contentStyle={content}
    trailing={!lab && <IconButton name="settings" label="Decision Lab" onPress={() => navigation.navigate('DecisionLab')} />}>
    {!!action.error && <Notice error>{action.error}</Notice>}
    {answer && <DecisionResult answer={answer} navigation={navigation} refine={refine}
      busy={action.busy} retry={() => setConsent(true)} />}
    {lab && <Surface>
      <View style={s.row}>
        <Copy heading kind="title" style={s.grow}>Confidence threshold</Copy>
        <Copy kind="mono" tone="accent">{(threshold / 100).toFixed(2)}</Copy>
      </View>
      <Progress value={threshold} label="Confidence threshold" />
      <View style={s.wrap}>
        <Action compact accessibilityLabel="Decrease threshold" disabled={threshold === 50 || action.busy} onPress={() => setThreshold(threshold - 1)}>− 0.01</Action>
        <Action compact accessibilityLabel="Increase threshold" disabled={threshold === 99 || action.busy} onPress={() => setThreshold(threshold + 1)}>+ 0.01</Action>
        <Action compact disabled={action.busy} onPress={() => setThreshold(72)}>Reset</Action>
      </View>
      <Copy kind="small" tone="secondary">Live results below this threshold ask for clarification. Local rules have no confidence score.</Copy>
      <View style={s.row}><Copy kind="action" style={s.grow}>Simulate provider outage</Copy>
        <ThemeSwitch accessibilityLabel="Simulate provider outage" value={outage} disabled={action.busy}
          onValueChange={value => { setOutage(value); setAnswer(null); }} /></View>
    </Surface>}
    {!answer && <>
      <Copy heading kind="headline">What do you want to do?</Copy>
      <View style={s.wrap}>
        {Object.entries(decisionTasks).map(([key, item]) =>
          <Action key={key} compact primary={task === key} accessibilityState={{ selected: task === key }}
            disabled={action.busy} onPress={() => { if (key !== task) { setTask(key); edit(''); } }}>{item.title}</Action>)}
      </View>
      <Field label="Your request" multiline value={text} editable={!action.busy} maxLength={3000}
        placeholder={definition.example} onChangeText={edit} />
      <View style={s.stack}>{(task === 'navigation' ? examples : [definition.example]).map(example =>
        <Action key={example} compact disabled={action.busy} onPress={() => edit(example)}>{example}</Action>)}</View>
      <View style={s.row}><Icon name="shield" /><Copy tone="secondary" style={s.grow}>Local rules run on this device.</Copy></View>
      {outage && <Notice icon="offline">Provider outage simulation is on. Only local rules will run.</Notice>}
      <Action primary icon="arrow" disabled={!valid || action.busy} onPress={() => run(false)}>
        {action.busy ? 'Finding a match…' : 'Find my next step'}
      </Action>
      {canLive && !outage && <Action icon="mentor" disabled={!valid || action.busy} onPress={() => setConsent(true)}>Try live Clef</Action>}
      {!canLive && lab && <Surface>
        <Copy heading kind="title">{config.intelligence ? 'Sign in for live Clef' : 'Server configuration unavailable'}</Copy>
        <Copy tone="secondary">{config.intelligence ? 'Live requests require an account.' : 'Live Clef routing is not configured for this environment. Local rules remain available.'}</Copy>
        {config.intelligence && <Action onPress={() => navigation.navigate('SignIn')}>Sign in</Action>}
      </Surface>}
      {!lab && <Action compact icon="settings" onPress={() => navigation.navigate('DecisionLab')}>Open Decision Lab</Action>}
    </>}
    {lab && !!history.length && <Surface>
      <Copy heading kind="title">Decision history</Copy>
      <Copy kind="small" tone="secondary">Kept in memory until you leave this lab.</Copy>
      {history.map((item, i) => <View key={i} style={s.stack}>
        <Copy numberOfLines={2}>{item.text}</Copy>
        <Copy kind="small" tone="secondary">{decisionTasks[item.task].title} · {item.source} · {item.choice}</Copy>
      </View>)}
      <Action onPress={() => setHistory([])}>Clear history</Action>
    </Surface>}
    {consent && <Sheet title="Live Clef processing" onClose={() => setConsent(false)}>
      <Copy kind="mono" tone="accent">EXPLICIT OPT-IN REQUIRED</Copy>
      <Copy heading kind="headline">Switch to live Clef processing?</Copy>
      <Copy>DevOrbit will send this request to Cloudflare Workers AI (Clef) for intent matching. Your notes and activity history are not included.</Copy>
      <Surface><Copy selectable>{text.trim()}</Copy></Surface>
      <Action primary disabled={!canLive || action.busy || outage} onPress={() => run(true)}>Use live Clef for this request</Action>
      <Action onPress={() => setConsent(false)}>Stay in Local mode</Action>
    </Sheet>}
  </DesignPage>;
}
