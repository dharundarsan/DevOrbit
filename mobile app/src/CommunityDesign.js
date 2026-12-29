import React, { useState } from 'react';
import { View } from 'react-native';
import { useIsFocused } from '@react-navigation/native';
import { query } from './api';
import { useRemote, useWorkspace } from './state';
import { Avatar, DesignPage, Field, Icon, IconButton, Notice, Remote, Sheet, useAction } from './ui';
import { Action, Badge, Copy, Surface, Tap, layout as s, useColors } from './native-design';

const tabs = ['Discover', 'Friends', 'Requests', 'Blocked'];
const scopes = ['Overall', 'Weekly', 'Friends'];
const leaderboardPath = scope => query('/leaderboard', {
  period: scope === 'Overall' ? 'overall' : 'weekly', scope: scope === 'Friends' ? 'friends' : 'global',
});
const xp = value => value.toLocaleString('en-US') + ' XP';

function Selector({ items, value, onChange }) {
  const c = useColors();
  return <View style={[s.row, { gap: 2, padding: 4, backgroundColor: c.panel, borderRadius: 32, borderWidth: 1, borderColor: c.edge }]}>
    {items.map(item => <Tap key={item} aria-pressed={item === value} accessibilityState={{ selected: item === value }}
      style={[s.grow, { borderRadius: 26, backgroundColor: item === value ? c.lowest : 'transparent' }]}
      onPress={() => onChange(item)}>
      <Copy kind="label" tone={item === value ? 'text' : 'secondary'} style={{ textAlign: 'center' }}>{item}</Copy>
    </Tap>)}
  </View>;
}

function Access({ navigation, user }) {
  return <Surface>
    <Copy heading kind="title">{user ? 'Create your DevOrbit profile' : 'Join the developer community'}</Copy>
    <Copy tone="secondary">{user ? 'Choose a public name and handle to connect with other learners.' : 'Sign in for friends, requests, and timed challenges.'}</Copy>
    <Action primary onPress={() => navigation.navigate(user ? 'EditProfile' : 'SignIn')}>{user ? 'Set up profile' : 'Sign in'}</Action>
  </Surface>;
}

function ConnectionActions({ person, navigation, remote, profile, blocked }) {
  const { api } = useWorkspace();
  const [confirm, setConfirm] = useState('');
  const action = useAction();
  const { handle, status, direction } = person;
  const friend = status === 'accepted';
  const pending = status === 'pending';
  const busy = action.busy || remote.loading;
  const change = type => action.run(async () => {
    await api('/relationships', { method: 'POST', data: { handle, action: type } });
    setConfirm('');
    remote.refresh();
    if (profile && type === 'block') navigation.goBack();
  });
  const prompt = type => { action.setError(''); setConfirm(type); };
  const close = () => { if (!action.busy) { setConfirm(''); action.setError(''); } };
  return <>
    <View style={s.wrap}>
      {!profile && person.visibility === 'public' && <Action compact onPress={() => navigation.navigate('PublicProfile', { handle })}>View profile</Action>}
      {blocked ? <Action compact disabled={busy} onPress={() => change('unblock')}>Unblock</Action>
        : friend ? <Action compact primary icon="battle" onPress={() => navigation.navigate('Arena', { handle })}>{profile ? 'Invite to Battle' : 'Challenge'}</Action>
        : pending && !direction ? <Badge>Request pending</Badge>
        : pending ? direction === 'incoming' ? <>
          <Action compact primary disabled={busy} onPress={() => change('accept')}>Accept</Action>
          <Action compact disabled={busy} onPress={() => change('decline')}>Decline</Action>
        </> : <Action compact disabled={busy} onPress={() => change('cancel')}>Cancel request</Action>
        : <Action compact primary disabled={busy} onPress={() => change('request')}>Add friend</Action>}
      {profile && !friend && <Copy kind="small" tone="secondary">Battle invitations require an accepted friend request.</Copy>}
      {friend && <Tap disabled={busy} onPress={() => prompt('remove')}><Copy kind="label" tone="secondary">Remove</Copy></Tap>}
      {!blocked && <Tap disabled={busy} onPress={() => prompt('block')}><Copy kind="label" tone="secondary">Block</Copy></Tap>}
    </View>
    {!confirm && !!action.error && <Notice error>{action.error}</Notice>}
    {!!confirm && <Sheet title={(confirm === 'block' ? 'Block @' : 'Remove @') + handle + '?'} onClose={close}>
      <Copy>{confirm === 'block' ? 'Blocking removes your connection and prevents friend requests, profile access and new battle invitations.'
        : 'Removing this friend ends your connection. You can send a new request later.'}</Copy>
      {!!action.error && <Notice error>{action.error}</Notice>}
      <Action primary disabled={action.busy} onPress={() => change(confirm)}>{confirm === 'block' ? 'Confirm block' : 'Remove friend'}</Action>
      <Action disabled={action.busy} onPress={close}>Cancel</Action>
    </Sheet>}
  </>;
}

function People({ people, remote, navigation, blocked = false }) {
  return people.map(person => {
    const visible = person.visibility === 'public' && !blocked;
    return <Surface key={person.handle} style={{ gap: 8 }}>
      <View style={s.row}>
        <View style={s.grow}>
          <Copy kind="title" tone={visible ? 'accent' : 'text'}>{visible ? person.displayName + ' (@' + person.handle + ')' : '@' + person.handle}</Copy>
          {visible && !!(person.role || person.stack) && <Copy tone="secondary" kind="small">{[person.role, person.stack].filter(Boolean).join(' · ')}</Copy>}
          {!visible && !blocked && <Copy kind="small" tone="secondary">Private profile · Ranking hidden</Copy>}
        </View>
        {visible ? <Badge>{person.status === 'accepted' ? 'Friend' : person.status === 'pending' ? 'Pending' : 'Public'}</Badge> : <Icon name="lock" />}
      </View>
      {visible && !!person.bio && <Copy tone="secondary" kind="small">{person.bio}</Copy>}
      <ConnectionActions person={person} remote={remote} navigation={navigation} blocked={blocked} />
    </Surface>;
  });
}

export function CommunityScreen({ navigation, route }) {
  const { user } = useWorkspace();
  const [view, setView] = useState(route.params?.view ?? 'Discover');
  const [text, setText] = useState('');
  const [search, setSearch] = useState('');
  const focused = useIsFocused();
  const remote = useRemote(user?.profile ? query('/developers', { q: search }) : null, { interval: 15000, enabled: focused });
  const submit = () => text.trim() === search ? remote.refresh() : setSearch(text.trim());
  const title = view === 'Requests' ? 'Friend requests' : view === 'Blocked' ? 'Blocked accounts' : 'Friends & Developers';
  return <DesignPage navigation={navigation} title={title} titleStyle={{ fontSize: 18 }} contentStyle={[s.page, { gap: 16 }]}
    trailing={<IconButton name="trophy" label="Leaderboard" onPress={() => navigation.navigate('Leaderboard')} />}
    refresh={user?.profile ? remote.refresh : undefined} refreshing={remote.loading}>
    {!user?.profile ? <Access navigation={navigation} user={user} /> : <>
      <Selector items={tabs} value={view} onChange={setView} />
      {view === 'Discover' && <View style={s.row}>
        <View style={s.grow}><Field labelHidden label="Find developers by name or stack" placeholder="Search by handle, name or stack…"
          value={text} onChangeText={value => { setText(value); if (!value) setSearch(''); }}
          returnKeyType="search" autoCorrect={false} maxLength={80} onSubmitEditing={submit} /></View>
        <IconButton name="search" label="Search" onPress={submit} />
      </View>}
      {view === 'Blocked' && <Copy tone="secondary">Blocked developers cannot send friend requests, challenge you in Battle Arena or view your profile.</Copy>}
      <Remote result={remote}>{({ people, connections, blocked = [] }) => {
        if (remote.error) return null;
        const list = rows => <People people={rows} navigation={navigation} remote={remote} blocked={view === 'Blocked'} />;
        if (view === 'Requests') return ['incoming', 'outgoing'].map(direction => {
          const rows = connections.filter(item => item.status === 'pending' && item.direction === direction);
          return <View key={direction} style={s.stack}>
            <Copy heading kind="title">{direction === 'incoming' ? 'Incoming' : 'Outgoing'} ({rows.length})</Copy>
            {rows.length ? list(rows) : <Copy tone="secondary">No {direction} requests</Copy>}
          </View>;
        });
        const contacts = new Map(connections.map(item => [item.handle, item]));
        const rows = view === 'Friends' ? connections.filter(item => item.status === 'accepted') : view === 'Blocked' ? blocked
          : people.map(person => contacts.get(person.handle) ?? person);
        return <>
          {view === 'Blocked' && <Copy heading kind="title">Blocked list ({rows.length})</Copy>}
          {rows.length ? list(rows) : <Copy tone="secondary">{view === 'Discover' ? 'No developers found' : view === 'Friends' ? 'No friends yet' : 'No blocked accounts'}</Copy>}
        </>;
      }}</Remote>
    </>}
    <Action icon="battle" onPress={() => navigation.navigate('Arena')}>Open Battle Arena</Action>
  </DesignPage>;
}

export function PublicProfileScreen({ navigation, route }) {
  const { user } = useWorkspace();
  const handle = route.params.handle;
  const focused = useIsFocused();
  const other = user?.profile && user.profile.handle !== handle;
  const remote = useRemote('/profiles/' + encodeURIComponent(handle), { enabled: focused });
  const contacts = useRemote(other ? '/developers' : null, { enabled: focused });
  const weekly = useRemote(leaderboardPath('Weekly'), { enabled: focused && remote.data?.visibility === 'public' && !remote.error });
  const rank = weekly.data?.items.find(item => item.handle === handle) ?? (weekly.data?.mine?.handle === handle ? weekly.data.mine : null);
  return <DesignPage navigation={navigation} title="Public profile" contentStyle={[s.page, { gap: 16 }]}>
    <Remote result={remote}>{profile => !remote.error && <>
      <Surface>
        <View style={s.row}>
          <Avatar large name={profile.displayName} />
          <View style={s.grow}>
            <Copy heading kind="headline">{profile.displayName}</Copy>
            <Copy kind="mono" tone="accent">{['@' + profile.handle, profile.role].filter(Boolean).join(' · ')}</Copy>
          </View>
        </View>
        {!!profile.bio && <Copy tone="secondary">{profile.bio}</Copy>}
        {!!profile.stack && <View style={s.wrap}>{profile.stack.split(',').map(tag => tag.trim()).filter(Boolean)
          .map((tag, i) => <Badge key={i}>{tag}</Badge>)}</View>}
      </Surface>
      {!!rank && !weekly.error && profile.visibility === 'public' && <View style={s.row}>
        <Surface style={s.grow}><Copy kind="label">Weekly XP</Copy><Copy kind="headline" tone="accent">{xp(rank.xp)}</Copy></Surface>
        <Surface style={s.grow}><Copy kind="label">Weekly rank</Copy><Copy kind="headline">#{rank.rank}</Copy></Surface>
      </View>}
      {!!other && <Remote result={contacts}>{data => !contacts.error && <ConnectionActions profile navigation={navigation} remote={contacts}
        person={data.connections.find(item => item.handle === handle) ?? profile} />}</Remote>}
      <Copy heading kind="title">Published plans</Copy>
      {profile.plans.length ? profile.plans.map(plan => <Action key={plan.id} icon="plan"
        onPress={() => navigation.navigate('PlanDetails', { publicationId: plan.id })}>{plan.title}</Action>) :
        <Copy tone="secondary">No public plans yet.</Copy>}
      {!!other && <Action icon="flag" onPress={() => navigation.navigate('Report', { kind: 'profile', target: handle })}>Report profile</Action>}
    </>}</Remote>
  </DesignPage>;
}

function Rank({ item, mine, navigation }) {
  const c = useColors();
  const { handle, displayName, rank, wins, breakdown } = item;
  return <Tap accessibilityLabel={'Rank ' + rank + ', @' + handle + ', ' + xp(item.xp)}
    style={{ alignItems: 'stretch' }} onPress={() => navigation.navigate('PublicProfile', { handle })}>
    <Surface style={{ backgroundColor: mine ? c.accentSoft : c.lowest, borderRadius: 12, padding: 14, gap: 8 }}>
      <View style={s.row}>
        <View style={{ minWidth: 34, padding: 7, alignItems: 'center', borderRadius: 24, backgroundColor: rank === 1 ? c.container : c.panel }}>
          <Copy kind="mono" tone={rank === 1 ? 'onContainer' : 'text'}>#{rank}</Copy>
        </View>
        <View style={s.grow}>
          <Copy kind="action">{mine ? 'You' : displayName}</Copy>
          <Copy kind="small" tone="secondary">@{handle} · {wins} {wins === 1 ? 'win' : 'wins'}</Copy>
        </View>
        <Copy kind="action" tone="accent" style={{ maxWidth: '40%', textAlign: 'right' }}>{xp(item.xp)}</Copy>
      </View>
      {mine && breakdown && <Copy kind="small">Reading {breakdown.Reading} · Revision {breakdown.Review} · Battle {breakdown.Battle}</Copy>}
    </Surface>
  </Tap>;
}

export function LeaderboardScreen({ navigation }) {
  const { user } = useWorkspace();
  const focused = useIsFocused();
  const [scope, setScope] = useState('Overall');
  const [filters, setFilters] = useState(false);
  const gated = scope === 'Friends' && !user;
  const result = useRemote(gated ? null : leaderboardPath(scope), { enabled: focused, interval: 30000 });
  return <DesignPage navigation={navigation} title="Leaderboard" contentStyle={[s.page, { gap: 14 }]}
    trailing={<IconButton name="settings" label="Ranking filters" onPress={() => setFilters(true)} />}
    refresh={gated ? undefined : result.refresh} refreshing={result.loading}>
    <Selector items={scopes} value={scope} onChange={setScope} />
    <Surface style={{ gap: 6 }}>
      <Copy kind="label" tone="accent">ELIGIBLE XP SOURCES</Copy>
      <Copy tone="secondary">Tech Reels reading, Daily Revision and Battle Arena count toward XP. Only public profiles with ranking enabled appear.</Copy>
    </Surface>
    {gated ? <Access navigation={navigation} /> : <Remote result={result}>{data => !result.error && <>
      {!!data.startsAt && <Copy kind="small" tone="secondary">Week of {data.startsAt.slice(0, 10)} UTC</Copy>}
      {!!data.mine && <Rank item={data.mine} mine navigation={navigation} />}
      <View style={s.stack}>
        {data.items.filter(item => item.handle !== data.mine?.handle).map(item =>
          <Rank key={item.handle} item={item} navigation={navigation} />)}
        {!data.items.length && !data.mine && <Copy>No ranked results yet</Copy>}
      </View>
      <Copy kind="small" tone="secondary">Reading XP is eligible after opening the original source and marking it read.</Copy>
    </>}</Remote>}
    {filters && <Sheet title="Ranking filters" onClose={() => setFilters(false)}>
      {scopes.map(item => <Action key={item} primary={scope === item} onPress={() => { setScope(item); setFilters(false); }}>
        {item === 'Friends' ? 'Friends this week' : item}</Action>)}
    </Sheet>}
  </DesignPage>;
}

export function ReportScreen({ navigation, route }) {
  const { api } = useWorkspace();
  const { kind, target } = route.params;
  const [reason, setReason] = useState('');
  const action = useAction();
  return <DesignPage navigation={navigation} title="Submit a report" contentStyle={s.page}
    dock={<Action icon="flag" primary disabled={reason.trim().length < 10 || action.busy} onPress={() => action.run(async () => {
      await api('/reports', { method: 'POST', data: { kind, target, reason: reason.trim() } });
      navigation.goBack();
    })}>Send report</Action>}>
    <Surface>
      <Copy kind="label" tone="secondary">REPORTING</Copy>
      <Copy kind="title">{kind === 'profile' ? '@' + target + ' · Public profile' : kind + ' · ' + target}</Copy>
    </Surface>
    <Field label="Reason" multiline maxLength={500} value={reason} onChangeText={setReason} />
    <Copy kind="small" tone="secondary">Describe the concern in 10–500 characters.</Copy>
    {!!action.error && <Notice error>{action.error}</Notice>}
  </DesignPage>;
}
