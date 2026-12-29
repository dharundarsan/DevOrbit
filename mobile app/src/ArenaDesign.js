import React, { useEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import { useIsFocused } from '@react-navigation/native';
import { randomUUID } from 'expo-crypto';
import { handleSchema } from '../../shared/model.js';
import { useRemote, useWorkspace } from './state';
import { Confirm, DesignPage, Field, Icon, IconButton, Notice, Progress, Remote, useAction } from './ui';
import { Action, Badge, Copy, Surface, Tap, layout as s, useColors } from './native-design';

const defaults = [{ name: 'Tech quiz', minutes: 3 }, { name: 'Bug hunt', minutes: 5 }, { name: 'System design', minutes: 8 }];
const formats = {
  'Tech quiz': ['practice', 'Rapid multiple-choice fundamentals'],
  'Bug hunt': ['bug', 'Spot regressions and edge-case flaws'],
  'System design': ['design', 'Architecture trade-offs and bottlenecks'],
};
const labels = { invited: 'Invitation sent', lobby: 'Ready lobby', active: 'In progress', finalized: 'Battle results',
  expired: 'Invitation expired', declined: 'Invitation declined', forfeited: 'Match forfeited' };
const live = match => ['invited', 'lobby', 'active'].includes(match.state);
const duration = seconds => [Math.floor(seconds / 60), seconds % 60].map(n => String(n).padStart(2, '0')).join(':');
const post = (api, data) => api('/battles/actions', { method: 'POST', data });
const outcome = result => result.won ? 'Victory' : result.winner ? 'Defeat' : 'Draw';

function Access({ navigation, user }) {
  return <Surface>
    <Copy heading kind="title">{user ? 'Create your DevOrbit profile' : 'Join the developer community'}</Copy>
    <Copy tone="secondary">{user ? 'Choose a public name and handle to challenge friends.' : 'Sign in for friends, requests, and timed challenges.'}</Copy>
    <Action primary onPress={() => navigation.navigate(user ? 'EditProfile' : 'SignIn')}>{user ? 'Set up profile' : 'Sign in'}</Action>
  </Surface>;
}

function MatchList({ matches, navigation }) {
  const c = useColors();
  if (!matches.length) return <Copy tone="secondary">No matches yet</Copy>;
  return <Surface style={{ paddingVertical: 4, gap: 0 }}>{matches.map((match, i) => {
    const result = match.result;
    const status = result ? outcome(result) : match.state === 'invited' && match.incoming ? 'Invitation received' : labels[match.state];
    const date = new Date(match.createdAt).toLocaleDateString();
    return <Tap key={match.id} accessibilityLabel={match.mode + ' vs ' + match.opponent + ', ' + status}
      onPress={() => navigation.push('Battle', { id: match.id })}
      style={[s.row, { borderTopWidth: i ? 1 : 0, borderColor: c.edge, paddingVertical: 14 }]}>
      <View style={s.grow}>
        <Copy kind="action">{match.mode} vs {match.opponent}</Copy>
        <Copy kind="small" tone="secondary">{date} · {status}</Copy>
      </View>
      {result ? <Copy kind="mono" tone="accent">{orderedScores(result).map(row => row.score).join(' – ')}</Copy> : <Icon name="next" />}
    </Tap>;
  })}</Surface>;
}

export function HistoryScreen({ navigation }) {
  const { user } = useWorkspace();
  const focused = useIsFocused();
  const history = useRemote(user?.profile ? '/battles' : null, { enabled: focused, interval: 12000 });
  return <DesignPage navigation={navigation} title="Match history" contentStyle={s.page} refresh={history.refresh} refreshing={history.loading}>
    {!user?.profile ? <Access user={user} navigation={navigation} /> :
      <Remote result={history}>{matches => <MatchList navigation={navigation} matches={matches} />}</Remote>}
  </DesignPage>;
}

export function ArenaScreen({ navigation, route }) {
  const { user, config } = useWorkspace();
  const focused = useIsFocused();
  const history = useRemote(user?.profile ? '/battles' : null, { enabled: focused, interval: 12000 });
  const c = useColors();
  const leaderboard = () => navigation.navigate('Leaderboard');
  return <DesignPage navigation={navigation} title="Battle Arena" contentStyle={[s.page, { gap: 16 }]}
    trailing={<IconButton name="trophy" label="Open leaderboard" onPress={leaderboard} />}>
    <Surface style={{ backgroundColor: c.accentSoft, gap: 6 }}>
      <Copy kind="caption" tone="accent">1V1 FRIEND CHALLENGES</Copy>
      <Copy heading kind="headline">Challenge a friend head‑to‑head</Copy>
      <Copy tone="secondary">Pick a format and send a 10-minute direct invite to a friend’s DevOrbit handle.</Copy>
    </Surface>
    {!user?.profile ? <Access navigation={navigation} user={user} /> : <Remote result={history}>{matches => {
      const open = matches.filter(live);
      return open.length ? <View style={s.stack}>
        <Copy heading kind="title">Open challenges</Copy><MatchList matches={open} navigation={navigation} />
      </View> : null;
    }}</Remote>}
    <View style={s.stack}>
      <Copy heading kind="title">Select challenge</Copy>
      {[...(config.battleModes ?? defaults).filter(item => formats[item.name]), { name: 'Coding duel' }].map(({ name, minutes }) => {
        const [icon, description] = formats[name] ?? ['lock', 'Isolated judge required'];
        return <Tap key={name} accessibilityLabel={name} disabled={!minutes} style={{ alignItems: 'stretch' }}
          onPress={() => navigation.navigate('BattleInvite', { mode: name, handle: route.params?.handle })}>
          <Surface style={[s.row, { borderRadius: 12, padding: 14, gap: 12 }]}>
            <View style={{ backgroundColor: c.accentSoft, borderRadius: 12, padding: 10 }}><Icon name={icon} size={20} /></View>
            <View style={s.grow}>
              <Copy kind="title">{name}</Copy>
              <Copy kind="small" tone="secondary">{description}</Copy>
              <Copy kind="label" tone="accent">{minutes ? minutes + ' min · Ready' : 'Unavailable on mobile'}</Copy>
            </View>
            {minutes ? <Icon name="next" /> : <Badge>Locked</Badge>}
          </Surface>
        </Tap>;
      })}
    </View>
    <View style={s.row}>
      <Action style={s.grow} icon="history" onPress={() => navigation.navigate('MatchHistory')}>Match history</Action>
      <Action style={s.grow} icon="trophy" onPress={leaderboard}>Leaderboard</Action>
    </View>
  </DesignPage>;
}

export function InviteScreen({ navigation, route }) {
  const { user, config, api } = useWorkspace();
  const focused = useIsFocused();
  const remote = useRemote(user?.profile ? '/developers' : null, { enabled: focused });
  const friends = remote.data?.connections.filter(person => person.status === 'accepted') ?? [];
  const [mode, setMode] = useState(route.params.mode);
  const [change, setChange] = useState(false);
  const [handle, setHandle] = useState(route.params.handle ?? '');
  const invitation = useRef(null);
  const action = useAction();
  const modes = (config.battleModes ?? defaults).filter(item => formats[item.name]);
  const selected = modes.find(item => item.name === mode);
  const parsed = handleSchema.safeParse(handle.trim().replace(/^@/, ''));
  const update = value => { invitation.current = null; action.setError(''); setHandle(value); };
  const send = () => action.run(async () => {
    invitation.current ??= randomUUID();
    const match = await post(api, { action: 'invite', mode, handle: parsed.data, id: invitation.current });
    navigation.replace('Battle', { id: match.id, handle: parsed.data, sent: true });
  });
  return <DesignPage title="Invite a friend" navigation={navigation} contentStyle={s.page}
    dock={user?.profile && <Action primary icon="battle" disabled={!selected || !parsed.success || action.busy} onPress={send}>Send invitation</Action>}>
    <Surface>
      <Copy kind="caption" tone="secondary">SELECTED CHALLENGE</Copy>
      <View style={s.row}>
        <Copy kind="title" style={s.grow}>{mode} · {selected?.minutes} min</Copy>
        <Action compact disabled={action.busy} onPress={() => setChange(!change)}>Change</Action>
      </View>
      {change && modes.map(item => <Action key={item.name} primary={mode === item.name} disabled={action.busy}
        onPress={() => { setMode(item.name); setChange(false); update(handle); }}>{item.name}</Action>)}
    </Surface>
    {!user?.profile ? <Access user={user} navigation={navigation} /> : <>
      <View style={s.stack}>
        <Field label="Friend’s DevOrbit handle" placeholder="@handle" autoCorrect={false} maxLength={31}
          editable={!action.busy} value={handle} onChangeText={update} />
        {!!handle && !parsed.success && <Copy kind="small">{parsed.error.issues[0].message}</Copy>}
        <View style={s.wrap}>{friends.slice(0, 6).map(person => <Action key={person.handle} compact disabled={action.busy}
          primary={parsed.data === person.handle} onPress={() => update(person.handle)}>@{person.handle}</Action>)}</View>
        {!!remote.error && <Notice error>{remote.error}</Notice>}
      </View>
      <Surface>
        <Copy heading kind="title">10-minute invitation window</Copy>
        <Copy tone="secondary">Your friend has 10 minutes to accept. Both players must be ready before the invitation expires.</Copy>
      </Surface>
      {!!action.error && <Notice error>{action.error}</Notice>}
    </>}
  </DesignPage>;
}

// The server orders attempts by score and then elapsed time, with the winner first.
function orderedScores(result) {
  return result.winner && !result.won ? [...result.scores].reverse() : result.scores;
}

export function AnswerReviewScreen({ navigation, route }) {
  const { questions, choices } = route.params;
  return <DesignPage navigation={navigation} title="Answer review" contentStyle={[s.page, { gap: 14 }]}>
    {questions.map((question, i) => <Surface key={i}>
      <View style={s.row}>
        <Copy kind="title" heading style={s.grow}>Q{i + 1} · {question.prompt}</Copy>
        {choices && <Badge>{choices[i] === question.correct ? 'Correct' : 'Missed'}</Badge>}
      </View>
      {choices && choices[i] !== question.correct && <Copy tone="secondary">Your answer · {question.choices[choices[i]]}</Copy>}
      <Copy kind="action" tone="accent">Correct answer · {question.choices[question.correct]}</Copy>
      <Copy>{question.explanation}</Copy>
    </Surface>)}
  </DesignPage>;
}

function Results({ match, navigation, rematch, choices }) {
  const { result, questions, mode, opponent } = match;
  const [mine, theirs] = orderedScores(result);
  const c = useColors();
  return <>
    <Surface style={{ backgroundColor: c.accentSoft }}>
      <Copy kind="label" tone="accent">{outcome(result).toUpperCase()} · {mode.toUpperCase()}</Copy>
      <View style={s.row}>
        <Copy kind="title" style={s.grow}>You</Copy>
        <Copy heading kind="display">{mine.score} – {theirs.score}</Copy>
        <Copy kind="title" style={[s.grow, { textAlign: 'right' }]}>{opponent}</Copy>
      </View>
      <Copy>{mine.elapsed == null ? 'No submission' : 'Completed in ' + duration(Math.floor(mine.elapsed / 1000)) +
        ' · Avg ' + Math.round(mine.elapsed / 1000 / questions.length) + 's per question'}</Copy>
      {theirs.elapsed != null && <Copy kind="small" tone="secondary">{opponent} · {duration(Math.floor(theirs.elapsed / 1000))}</Copy>}
      {!result.contested && <Copy>An uncontested match earns no ranked XP.</Copy>}
    </Surface>
    <Action primary onPress={() => navigation.navigate('AnswerReview', { questions, choices })}>Answer review</Action>
    <Action icon="battle" onPress={rematch}>Rematch</Action>
    <View style={s.row}>
      <Action style={s.grow} icon="history" onPress={() => navigation.navigate('MatchHistory')}>Match history</Action>
      <Action style={s.grow} icon="trophy" onPress={() => navigation.navigate('Leaderboard')}>Leaderboard</Action>
    </View>
  </>;
}

export function BattleScreen({ navigation, route }) {
  const { user } = useWorkspace();
  return user?.profile ? <Match key={user.id + route.params.id} navigation={navigation} params={route.params} /> :
    <DesignPage title="Battle Arena" navigation={navigation} contentStyle={s.page}><Access navigation={navigation} user={user} /></DesignPage>;
}

function Match({ navigation, params }) {
  const { api, config } = useWorkspace();
  const { id, handle } = params;
  const focused = useIsFocused();
  const c = useColors();
  const action = useAction();
  const [sent, setSent] = useState(!!params.sent);
  const [step, setStep] = useState(0);
  const [answers, setAnswers] = useState([]);
  const [submitted, setSubmitted] = useState();
  const [now, setNow] = useState(Date.now);
  const [updated, setUpdated] = useState(null);
  const [finished, setFinished] = useState(false);
  const remote = useRemote('/battles/' + encodeURIComponent(id), { enabled: focused && !action.busy && !finished, interval: 3500 });
  const match = updated ?? remote.data;
  const state = match?.state;
  const invited = state === 'invited';
  const active = state === 'active';
  const lobby = state === 'lobby';
  const locked = active && (match.submitted || !!submitted);
  const end = active ? Date.parse(match.deadline) : Date.parse(match?.createdAt) + 600000;
  const remaining = Math.max(0, Math.ceil((end - now) / 1000));
  const running = active || invited || lobby;
  useEffect(() => {
    if (remote.data) setUpdated(null);
  }, [remote.data]);
  useEffect(() => {
    if (state && !running) setFinished(true);
    action.setError('');
  }, [state, running, action.setError]);
  useEffect(() => {
    if (!focused || !running) return;
    setNow(Date.now());
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [focused, running, end]);
  useEffect(() => { if (focused && running && remaining === 0) remote.refresh(); }, [remaining === 0, focused, running, remote.refresh]);
  const send = (type, values = {}) => action.run(async () => {
    const next = await post(api, { id, action: type, ...values });
    if (type === 'submit') setSubmitted(values.choices);
    setUpdated(next);
    remote.refresh();
  });
  const question = match?.questions?.[step];
  const count = match?.questions?.length;
  const last = step === count - 1;
  const mode = match?.mode;
  const minutes = (config.battleModes ?? defaults).find(item => item.name === mode)?.minutes;
  const opponent = handle ? '@' + handle : match?.opponent;
  const rematch = () => navigation.push('BattleInvite', { mode, handle });
  const title = invited ? match.incoming ? 'Battle invitation' : sent ? 'Invitation sent' : 'Waiting for opponent'
    : locked ? 'Battle completed' : active ? mode + ' · Q' + (step + 1) + ' of ' + count : labels[state] ?? 'Battle';
  const blocked = action.busy || remaining === 0;
  const cancel = invited && !match.incoming;
  return <DesignPage navigation={navigation} title={title} titleStyle={{ fontSize: 18 }} contentStyle={[s.page, { gap: 16 }]}
    trailing={active && <Copy kind="mono" tone="accent">{duration(remaining)}</Copy>}>
    {!!action.error && <Notice error>{action.error}</Notice>}
    <Remote result={remote}>{() => <>
      {invited && <Surface style={{ backgroundColor: c.accentSoft }}>
        <Copy kind="label" tone="accent">1V1 CHALLENGE · EXPIRES IN {duration(remaining)}</Copy>
        <Copy heading kind="headline">{match.incoming ? opponent + ' challenged you' : sent ? 'Challenge sent to ' + opponent : 'Waiting for ' + opponent + ' to join'}</Copy>
        <Copy>{mode} · {minutes} min · Both players must be ready to start.</Copy>
        {match.incoming ? <View style={s.row}>
          <Action style={s.grow} disabled={blocked} onPress={() => send('decline')}>Decline</Action>
          <Action style={s.grow} primary disabled={blocked} onPress={() => send('accept')}>Accept invitation</Action>
        </View> : sent && <Action primary onPress={() => setSent(false)}>Go to waiting room</Action>}
      </Surface>}
      {lobby && <Surface>
        <Copy kind="mono" tone="accent">Expires in {duration(remaining)}</Copy>
        <Copy heading kind="headline">{mode} · {minutes} min</Copy>
        <Copy>You · {match.ready ? 'Ready' : 'Getting ready'}</Copy>
        <Copy>{opponent} · {match.opponentReady ? 'Ready' : 'Getting ready'}</Copy>
        <Copy tone="secondary">The timer starts when both players are ready.</Copy>
        <Action primary disabled={blocked || match.ready} onPress={() => send('ready')}>{match.ready ? 'Waiting for opponent' : 'I’m ready'}</Action>
      </Surface>}
      {active && (locked ? <Surface>
        <Copy heading kind="headline">All {count} questions completed</Copy>
        <Copy>Your answers are locked in. Results appear when {opponent} finishes or time runs out.</Copy>
        <Action primary disabled={remote.loading} onPress={remote.refresh}>Check for results</Action>
      </Surface> : question && <>
        <View style={s.row}>
          <Copy kind="mono" tone="accent" style={s.grow}>VS {opponent}</Copy>
          <Copy kind="mono">{answers.length} / {count} answered</Copy>
        </View>
        <Progress value={(step + 1) * 100 / count} label="Question position" />
        <Copy heading kind="title">{question.prompt}</Copy>
        <View style={s.stack}>{question.choices.map((choice, i) => {
          const selected = answers[step] === i;
          return <Tap key={i} accessibilityLabel={choice} aria-pressed={selected} accessibilityState={{ selected }}
            disabled={blocked} onPress={() => setAnswers(previous => { const next = [...previous]; next[step] = i; return next; })}
            style={[s.row, { padding: 14, borderWidth: 1, borderColor: selected ? c.accent : c.edge,
              backgroundColor: selected ? c.accentSoft : c.panel, borderRadius: 12 }]}>
            <Copy style={s.grow}>{choice}</Copy>{selected && <Icon name="check" />}
          </Tap>;
        })}</View>
        <Action primary disabled={blocked || answers[step] === undefined} onPress={() => last
          ? send('submit', { choices: answers }) : setStep(step + 1)}>{last ? 'Submit final answers' : 'Submit answer'}</Action>
        {step > 0 && <Action disabled={blocked} onPress={() => setStep(step - 1)}>Previous question</Action>}
        <Copy kind="small" tone="secondary">Review your choices before submitting all answers on the last question.</Copy>
      </>)}
      {running && remaining === 0 && <Copy accessibilityLiveRegion="polite">Time is up. Checking match status…</Copy>}
      {match.result && <Results match={match} navigation={navigation} rematch={rematch} choices={submitted} />}
      {!running && !match.result && <Surface>
        <Copy heading kind="headline">{title}</Copy>
        <Copy>{mode} · {opponent}</Copy>
        {state === 'expired' && <Copy>The 10-minute invitation window has closed.</Copy>}
        <Action primary onPress={rematch}>Send new invitation</Action>
      </Surface>}
      {running && !blocked && !(invited && match.incoming) &&
        <Confirm title={cancel ? 'Cancel invitation' : 'Leave match'} message={cancel ? 'This will end the invitation.' : 'Leaving forfeits the current match.'}
          onConfirm={async () => {
            setUpdated(await post(api, { id, action: 'forfeit' }));
            remote.refresh();
          }} />}
    </>}</Remote>
  </DesignPage>;
}
