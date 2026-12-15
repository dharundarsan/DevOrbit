import React, { useEffect, useRef, useState } from 'react';
import { useIsFocused } from '@react-navigation/native';
import { query } from './api';
import { useRemote, useWorkspace } from './state';
import { MobilePlanReminder } from './planning';
import { Actions, Avatar, Body, Button, Card, Confirm, Empty, Field, Hero, Icon, IconButton, Metrics, Muted, Notice, Page, Pill, Progress, Remote, Row, SearchField, Section, Segments, Select, Title, useAction } from './ui';

function CommunityAccess({ navigation, profile = true }) {
  const { user } = useWorkspace();
  return <Empty icon="people" title={user ? 'Create your DevOrbit profile' : 'Join the developer community'} description={user ? 'Choose a public name and handle to connect with other learners.' : 'Sign in for friends, requests, and timed challenges.'}>
    <Button icon={user ? 'profile' : 'lock'} onPress={() => navigation.navigate(user && profile ? 'EditProfile' : 'SignIn')}>{user ? 'Set up profile' : 'Sign in'}</Button>
  </Empty>;
}

const communityTabs = ['Discover', 'Friends', 'Requests', 'Blocked'];
export function CommunityScreen({ navigation, route }) {
  const { user, api } = useWorkspace();
  const [view, setView] = useState(route.params?.view ?? 'Discover');
  const [text, setText] = useState('');
  const [search, setSearch] = useState('');
  const focus = useIsFocused();
  const remote = useRemote(user?.profile ? query('/developers', { q: search }) : null, { interval: 15000, enabled: focus });
  const action = useAction();
  const relationship = (person, type) => action.run(async () => {
    await api('/relationships', { method: 'POST', data: { handle: person.handle, action: type } });
    remote.refresh();
  });
  return <Page navigation={navigation} title="Community" trailing={<IconButton name="trophy" label="Leaderboard" onPress={() => navigation.navigate('Leaderboard')} />}
    refresh={user?.profile ? remote.refresh : undefined} refreshing={remote.loading}>
    <Title subtitle="Find peers, manage requests, and challenge a friend.">Community</Title>
    {!user?.profile ? <CommunityAccess navigation={navigation} /> : <>
      <Segments items={communityTabs} value={view} onChange={setView} />
      {view === 'Discover' && <><SearchField placeholder="Find developers by name or stack" value={text} onChangeText={setText} onSubmitEditing={() => setSearch(text.trim())} />
        <Button variant="secondary" icon="search" onPress={() => setSearch(text.trim())}>Search</Button></>}
      {action.error && <Notice error>{action.error}</Notice>}
      <Remote result={remote}>{data => {
        const visible = view === 'Discover' ? data.people : view === 'Blocked' ? (data.blocked ?? [])
          : data.connections.filter(item => item.status === (view === 'Friends' ? 'accepted' : 'pending'));
        return visible.length ? visible.map(person => <Card key={person.handle}>
          <Row avatar={person.displayName} title={person.displayName} description={[`@${person.handle}`, person.role || person.stack].filter(Boolean).join(' · ')}
            onPress={person.visibility === 'public' ? () => navigation.navigate('PublicProfile', { handle: person.handle }) : undefined} />
          {!!person.bio && <Muted>{person.bio}</Muted>}
          <Actions>
            {view === 'Discover' && (!person.status ? <Button icon="people" disabled={action.busy} onPress={() => relationship(person, 'request')}>Add friend</Button>
              : <Pill>{person.status === 'accepted' ? 'Friend' : 'Request pending'}</Pill>)}
            {view === 'Friends' && <><Button icon="battle" onPress={() => navigation.navigate('Arena', { handle: person.handle })}>Challenge</Button>
              <Confirm title="Remove friend" message={`Remove your connection with ${person.displayName}?`} onConfirm={async () => {
                await api('/relationships', { method: 'POST', data: { handle: person.handle, action: 'remove' } }); remote.refresh();
              }}>Remove</Confirm></>}
            {view === 'Requests' && (person.direction === 'incoming' ? <>
              <Button disabled={action.busy} icon="check" onPress={() => relationship(person, 'accept')}>Accept</Button>
              <Button disabled={action.busy} variant="secondary" onPress={() => relationship(person, 'decline')}>Decline</Button>
            </> : <Button disabled={action.busy} variant="secondary" onPress={() => relationship(person, 'cancel')}>Cancel request</Button>)}
            {view === 'Blocked' ? <Button variant="secondary" disabled={action.busy} onPress={() => relationship(person, 'unblock')}>Unblock</Button>
              : <Confirm title="Block developer" message={`This removes your connection with ${person.displayName} and prevents contact through DevOrbit.`} onConfirm={async () => {
                await api('/relationships', { method: 'POST', data: { handle: person.handle, action: 'block' } }); remote.refresh();
              }}>Block</Confirm>}
          </Actions>
        </Card>) : <Empty icon="people" title={view === 'Discover' ? 'No developers found' : `No ${view.toLowerCase()} here`} />;
      }}</Remote>
    </>}
    <Button variant="secondary" icon="battle" onPress={() => navigation.navigate('Arena')}>Open Battle Arena</Button>
  </Page>;
}

export function PublicProfileScreen({ navigation, route }) {
  const { user } = useWorkspace();
  const handle = route.params.handle;
  const remote = useRemote(`/profiles/${encodeURIComponent(handle)}`);
  return <Page navigation={navigation} title="Developer profile"><Remote result={remote}>{profile => <>
    <Avatar name={profile.displayName} large /><Title label={`@${profile.handle}`} subtitle={profile.role}>{profile.displayName}</Title>
    {profile.bio && <Body>{profile.bio}</Body>}{profile.stack && <Pill>{profile.stack}</Pill>}
    <Section title="Published plans">{profile.plans.length ? profile.plans.map(plan => <Row key={plan.id} icon="plan" title={plan.title}
      onPress={() => navigation.navigate('PlanDetails', { publicationId: plan.id })} />) : <Muted>No public plans yet.</Muted>}</Section>
    {user?.profile?.handle !== handle && user?.profile && <Actions>
      <Button variant="secondary" icon="battle" onPress={() => navigation.navigate('Arena', { handle })}>Challenge</Button>
      <Button variant="quiet" icon="flag" onPress={() => navigation.navigate('Report', { kind: 'profile', target: handle })}>Report profile</Button>
    </Actions>}
  </>}</Remote></Page>;
}

export function NotificationsScreen({ navigation }) {
  const { user, api } = useWorkspace();
  const focused = useIsFocused();
  const result = useRemote(user?.profile ? '/notifications' : null, { enabled: focused, interval: 20000 });
  const action = useAction();
  return <Page navigation={navigation} title="Inbox" refresh={user?.profile ? result.refresh : undefined} refreshing={result.loading}>
    <Title>Notifications</Title>
    <MobilePlanReminder navigation={navigation} />
    <ViewForProfile navigation={navigation}><Remote result={result}>{items => <>
      {items.some(item => item.unread) && <Button variant="secondary" icon="check" busy={action.busy} onPress={() => action.run(async () => {
        await api('/notifications/read', { method: 'PUT' }); result.refresh();
      })}>Mark all read</Button>}
      {!items.some(item => item.unread) && !!items.length && <Notice icon="done">You’re caught up.</Notice>}
      {items.length ? items.map(item => <Row key={item.id} icon={item.unread ? 'bell' : 'done'} title={item.text} description={new Date(item.at).toLocaleDateString()}
        trailing={item.unread ? 'Unread' : 'Read'} onPress={() => {
          const battle = /^\/app\/battles\/([a-f0-9-]+)$/i.exec(item.path);
          if (battle) navigation.navigate('Battle', { id: battle[1] });
          else navigation.navigate('Community', { view: 'Requests' });
        }} />) : <Empty icon="bell" title="You’re caught up" />}
    </>}</Remote></ViewForProfile>
    {action.error && <Notice error>{action.error}</Notice>}
  </Page>;
}

function ViewForProfile({ navigation, children }) {
  const { user } = useWorkspace();
  return user?.profile ? children : <CommunityAccess navigation={navigation} />;
}

const modes = [{ name: 'Tech quiz', minutes: 3 }, { name: 'Bug hunt', minutes: 5 }, { name: 'System design', minutes: 8 }];
const battleIcon = { 'Tech quiz': 'practice', 'Bug hunt': 'bug', 'System design': 'design' };
const battleStatus = { invited: 'Invited', lobby: 'Ready lobby', active: 'In progress', finalized: 'Completed', expired: 'Expired', declined: 'Declined', forfeited: 'Forfeited' };
export function ArenaScreen({ navigation, route }) {
  const { user, config, api } = useWorkspace();
  const focused = useIsFocused();
  const history = useRemote(user?.profile ? '/battles' : null, { enabled: focused, interval: 12000 });
  const [mode, setMode] = useState(modes[0].name);
  const [handle, setHandle] = useState(route.params?.handle ?? '');
  const invitation = useRef(null);
  const action = useAction();
  return <Page navigation={navigation} title="Battle Arena" trailing={<IconButton name="trophy" label="Open leaderboard" onPress={() => navigation.navigate('Leaderboard')} />}>
    <Hero label="Challenge a friend" title="Battle Arena" description="A timed learning challenge with a peer." icon="battle" />
    <Section title="Choose a mode">{(config.battleModes ?? modes).map(item => <Row key={item.name} icon={battleIcon[item.name]} title={item.name} description={`${item.minutes} min`}
      selected={mode === item.name} trailing={mode === item.name ? <Icon name="check" /> : undefined} onPress={() => { setMode(item.name); invitation.current = null; }} />)}</Section>
    <Muted>Timed quizzes, bug hunts, and design rounds are available. Coding duels require code judging.</Muted>
    <ViewForProfile navigation={navigation}>
      <Section title="Invite a friend">
        <Field label="Friend’s handle" value={handle} onChangeText={value => { setHandle(value); invitation.current = null; }} maxLength={30} />
        <Button icon="battle" disabled={handle.trim().length < 3} busy={action.busy} onPress={() => action.run(async () => {
          invitation.current ??= globalThis.crypto.randomUUID();
          const match = await api('/battles/actions', { method: 'POST', data: { action: 'invite', handle, mode, id: invitation.current } });
          invitation.current = null; history.refresh(); navigation.navigate('Battle', { id: match.id });
        })}>Send invitation</Button>
      </Section>
      {action.error && <Notice error>{action.error}</Notice>}
      <Section title="Match history"><Remote result={history}>{items => items.length ? items.map(match => <Row key={match.id} icon={battleIcon[match.mode]}
        title={`${match.mode} · ${match.opponent}`} description={battleStatus[match.state]} onPress={() => navigation.navigate('Battle', { id: match.id })} />)
        : <Empty icon="battle" title="No matches yet" />}</Remote></Section>
    </ViewForProfile>
  </Page>;
}

export function BattleScreen({ navigation, route }) {
  const { user, api } = useWorkspace();
  const id = route.params.id;
  const focused = useIsFocused();
  const remote = useRemote(user?.profile ? `/battles/${encodeURIComponent(id)}` : null, { enabled: focused, interval: 3500 });
  const action = useAction();
  const [now, setNow] = useState(Date.now());
  const [step, setStep] = useState(0);
  const [answers, setAnswers] = useState({});
  const [submitted, setSubmitted] = useState(false);
  const match = remote.data;
  useEffect(() => {
    if (!focused || match?.state !== 'active') return;
    const tick = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(tick);
  }, [match?.state, focused]);
  const remaining = match?.deadline ? Math.max(0, Math.floor((Date.parse(match.deadline) - now) / 1000)) : 0;
  const send = (type, values = {}) => action.run(async () => {
    await api('/battles/actions', { method: 'POST', data: { action: type, id, ...values } });
    if (type === 'submit') setSubmitted(true);
    remote.refresh();
  });
  const question = match?.questions?.[step];
  const last = question && step === match.questions.length - 1;
  const readyToSubmit = last && match.questions.every((_, index) => answers[index] !== undefined);
  return <Page navigation={navigation} title="Battle" trailing={match && <Pill>{battleStatus[match.state]}</Pill>}>
    <ViewForProfile navigation={navigation}><Remote result={remote}>{match => <>
      <Title label="Battle Arena" subtitle={`Matched with ${match.opponent}`}>{match.mode}</Title>
      {match.state === 'invited' && (match.incoming ? <Actions>
        <Button icon="check" busy={action.busy} onPress={() => send('accept')}>Accept invitation</Button>
        <Button variant="secondary" disabled={action.busy} onPress={() => send('decline')}>Decline</Button></Actions> : <Notice icon="time">Waiting for your friend to accept.</Notice>)}
      {match.state === 'lobby' && <Section title="Players">
        <Row avatar={user.profile.displayName} title="You" description={match.ready ? 'Ready' : 'Getting ready'} />
        <Row avatar={match.opponent} title={match.opponent} description={match.opponentReady ? 'Ready' : 'Getting ready'} />
        <Muted>The timer starts when both players are ready.</Muted>
        <Button busy={action.busy} disabled={match.ready} icon="check" onPress={() => send('ready')}>{match.ready ? 'Waiting for opponent' : 'I’m ready'}</Button>
      </Section>}
      {match.state === 'active' && <>
        <Pill>{`${Math.floor(remaining / 60)}:${String(remaining % 60).padStart(2, '0')} left`}</Pill>
        {match.submitted || submitted ? <Notice icon="lock">Answers submitted. Results appear after both players finish or time runs out.</Notice> : question && <>
          <Progress value={(step + 1) * 100 / match.questions.length} label="Question position" />
          <Card emphasized><Muted>{`Question ${step + 1} of ${match.questions.length}`}</Muted><Body>{question.prompt}</Body></Card>
          {question.choices.map((choice, i) => <Row key={i} icon={answers[step] === i ? 'done' : 'circle'} title={choice}
            selected={answers[step] === i} onPress={() => setAnswers(previous => ({ ...previous, [step]: i }))} />)}
          <Actions>
            {step > 0 && <Button variant="secondary" onPress={() => setStep(step - 1)}>Previous question</Button>}
            {last ? <Button disabled={!remaining || !readyToSubmit} busy={action.busy} icon="check"
              onPress={() => send('submit', { choices: match.questions.map((_, index) => answers[index]) })}>Submit final answers</Button>
              : <Button disabled={answers[step] === undefined || !remaining} icon="arrow" onPress={() => setStep(step + 1)}>Next question</Button>}
          </Actions>
        </>}
      </>}
      {match.result && <>
        <Hero icon="trophy" label="Match complete" title={match.result.won ? 'You won' : match.result.winner ? `${match.result.winner} won` : 'Draw'}
          description={match.result.contested ? 'Both players submitted answers.' : 'An uncontested match earns no ranked XP.'} />
        <Metrics items={match.result.scores.map(score => [`${score.score}/${match.questions.length}`, score.name])} />
        <Section title="Answer review">{match.questions.map((item, index) => <Card key={`${item.prompt}-${index}`}>
          <Body>{item.prompt}</Body><Pill>{item.choices[item.correct]}</Pill><Muted>{item.explanation}</Muted>
        </Card>)}</Section>
        <Button variant="secondary" icon="trophy" onPress={() => navigation.navigate('Leaderboard')}>Open leaderboard</Button>
      </>}
      {['invited', 'lobby', 'active'].includes(match.state) && <Confirm title="Leave match" message="Leaving forfeits the current match." onConfirm={async () => {
        await api('/battles/actions', { method: 'POST', data: { id, action: 'forfeit' } }); remote.refresh();
      }} />}
      {action.error && <Notice error>{action.error}</Notice>}
    </>}</Remote></ViewForProfile>
  </Page>;
}

export function LeaderboardScreen({ navigation }) {
  const { user } = useWorkspace();
  const focused = useIsFocused();
  const [scope, setScope] = useState('Overall');
  const result = useRemote(scope === 'Friends' && !user ? null : query('/leaderboard', { period: scope === 'Overall' ? 'overall' : 'weekly', scope: scope === 'Friends' ? 'friends' : 'global' }), { enabled: focused, interval: 30000 });
  return <Page navigation={navigation} title="Leaderboard"><Title subtitle="Compare eligible reading, review, and battle XP.">Leaderboard</Title>
    <Segments items={['Overall', 'Weekly', 'Friends']} value={scope} onChange={setScope} />
    {scope === 'Friends' && !user ? <CommunityAccess navigation={navigation} /> : <Remote result={result}>{data => <>
      {data.mine && <Hero label="Your rank" title={`#${data.mine.rank}`} icon="trophy" description={`${data.mine.xp} XP · ${data.mine.wins} wins`} />}
      {data.startsAt && <Muted>{`Week of ${data.startsAt.slice(0, 10)} UTC`}</Muted>}
      {data.items.length ? data.items.map((item, index) => <Row key={item.handle} avatar={item.displayName} title={`#${item.rank} · ${item.displayName}`}
        description={`${item.wins} wins`} trailing={<Pill tone={index < 3 ? 'gold' : 'accent'}>{`${item.xp} XP`}</Pill>}
        onPress={() => navigation.navigate('PublicProfile', { handle: item.handle })} />) : <Empty title="No ranked results yet" icon="trophy" />}
      {data.mine && <Section title="Your breakdown"><Metrics items={Object.entries(data.mine.breakdown).map(([label, number]) => [number, `${label} XP`])} /></Section>}
      <Muted>Public profiles opt in to rankings. Reading XP is eligible after opening the original source and marking it read.</Muted>
    </>}</Remote>}
  </Page>;
}

export function ReportScreen({ navigation, route }) {
  const { api } = useWorkspace();
  const [reason, setReason] = useState('');
  const action = useAction();
  return <Page navigation={navigation} title="Report">
    <Title compact subtitle="Give the review team enough context to understand the concern.">Submit a report</Title>
    <Field label="Reason" value={reason} onChangeText={setReason} multiline maxLength={500} />
    {action.error && <Notice error>{action.error}</Notice>}
    <Button icon="flag" disabled={reason.trim().length < 10} busy={action.busy} onPress={() => action.run(async () => {
      await api('/reports', { method: 'POST', data: { kind: route.params.kind, target: route.params.target, reason } }); navigation.goBack();
    })}>Send report</Button>
  </Page>;
}
