import React from 'react';
import { View } from 'react-native';
import { localDay, planProgress } from '../../shared/model.js';
import { dailyRevision } from '../../shared/daily-revision.js';
import { libraryResources } from '../../shared/learning-library.js';
import { destination, destinations } from './workspace-links';
import { useWorkspace } from './state';
import { StitchTheme, useTheme } from './theme';
import { Avatar, DesignPage, Icon, IconButton, Notice, Sheet, useAction } from './ui';
import { Action, Badge, Copy, Surface, Tap, layout as s, useColors, useWorkspaceClock } from './native-design';

const sections = [
  ['Learn & build', ['Roadmaps', 'Library', 'Projects', 'Vault', 'Mentor']],
  ['Discover', ['Feed', 'Reels', 'GitHub', 'ReadingShelf', 'Events']],
  ['Community', ['Community', 'Arena', 'Leaderboard']],
  ['Progress & settings', ['Analytics', 'ProfileHome', 'Intelligence', 'Settings']],
];
const hub = [['Daily preparation', ['TodayHome', 'Plans', 'PracticeHome', 'ReviewHome']], ...sections];
const quick = ['Feed', 'ReviewHome', 'Community', 'Settings'];
const sheet = [['Quick access', quick], ...sections.map(([name, keys]) =>
  [name, keys.filter(key => key !== 'Reels' && !quick.includes(key))])];

function useIdentity() {
  const { user } = useWorkspace();
  const name = user?.profile?.displayName || user?.suggestion?.displayName || (user ? 'Learner' : 'Guest learner');
  return { name, user, detail: user?.profile?.handle ? '@' + user.profile.handle : user?.email || 'Your guest progress stays on this device' };
}

function Directory({ groups, open }) {
  const color = useColors();
  const { state } = useWorkspace();
  const day = localDay(useWorkspaceClock(), state.preferences.timezone);
  const counts = {
    ReviewHome: dailyRevision(state, day).total + ' due',
    Library: String(libraryResources(state).length),
  };
  return <>
    {groups.map(([label, keys]) => <View key={label} style={s.stack}>
      <Copy kind="mono" heading tone="secondary" style={{ letterSpacing: 1, paddingLeft: 4 }}>{label.toUpperCase()}</Copy>
      <Surface style={{ padding: 0, gap: 0, overflow: 'hidden' }}>
        {keys.map((key, i) => {
          const [title, icon] = destinations[key];
          return <Tap key={key}
            style={[s.row, { gap: 12, paddingHorizontal: 14, paddingVertical: 12,
              borderTopWidth: i ? 1 : 0, borderColor: color.edge }]}
            onPress={() => open(key)}>
            <Icon name={icon} size={19} tint={color.accent} />
            <Copy kind="title" style={s.grow}>{title}</Copy>
            {counts[key] ? <Badge>{counts[key]}</Badge> : <Icon name="next" size={17} tint={color.secondary} />}
          </Tap>;
        })}
      </Surface>
    </View>)}
  </>;
}

export function WorkspaceHub({ navigation }) {
  const { state } = useWorkspace();
  const { name, user, detail } = useIdentity();
  const { mode, savePreference } = useTheme();
  const next = mode === 'dark' ? 'light' : 'dark';
  const color = useColors();
  const action = useAction();
  const entry = state.enrollments.find(item => item.id === state.activePlan && !item.completedAt);
  const open = screen => destination(navigation, screen);
  return <DesignPage main title="Workspace" contentStyle={[s.page, { gap: 18 }]} trailing={<>
    <IconButton name={next === 'light' ? 'sun' : 'moon'} label={'Switch to ' + next + ' theme'} onPress={event => {
      const { pageX, pageY } = event.nativeEvent;
      action.run(() => savePreference(next, { pageX, pageY }));
    }} />
    <IconButton name="bell" label="Notifications" onPress={() => open('Notifications')} />
  </>}>
    {!!action.error && <Notice error>{action.error}</Notice>}
    <Surface style={[s.row, { gap: 12 }]}>
      <Avatar name={user ? name : 'G'} />
      <View style={s.grow}><Copy kind="title">{name}</Copy><Copy kind="small" tone="secondary">{detail}</Copy></View>
      <Action compact primary onPress={() => open(user ? 'ProfileHome' : 'SignIn')}>{user ? 'Profile' : 'Sign in'}</Action>
    </Surface>
    <Tap accessibilityLabel="Search workspace" onPress={() => open('Search')} style={[s.row, { backgroundColor: color.panel,
      paddingHorizontal: 14, paddingVertical: 12, borderRadius: 12, borderColor: color.edge, borderWidth: 1 }]}>
      <Icon name="search" size={19} tint={color.secondary} /><Copy tone="secondary" style={s.grow}>Search workspace</Copy>
    </Tap>
    {entry && <Tap accessibilityLabel="Resume plan" style={s.row} onPress={() => navigation.navigate('PlanDetails', { enrollmentId: entry.id })}>
      <Copy kind="action" style={s.grow}>{entry.plan.title}</Copy><Badge>{planProgress(entry).percent}% complete</Badge>
      <Icon name="next" size={18} />
    </Tap>}
    <Directory groups={hub} open={open} />
  </DesignPage>;
}

export function MoreSheet({ close, open }) {
  const { name, user, detail } = useIdentity();
  return <StitchTheme>
    <Sheet title="More destinations" onClose={close} leading={<Avatar name={user ? name : 'G'} />}
      subtitle={name + ' · ' + (user ? detail : 'On this device')}
      dock={<Action primary icon="orbit" onPress={() => open('WorkspaceHub')}>Open workspace</Action>}>
      <Directory groups={sheet} open={open} />
    </Sheet>
  </StitchTheme>;
}
