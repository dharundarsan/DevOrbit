import React, { useState } from 'react';
import { View } from 'react-native';
import { useIsFocused } from '@react-navigation/native';
import { localDay } from '../../shared/model.js';
import { useRemote, useWorkspace } from './state';
import { MobilePlanReminder } from './planning';
import { Action, Copy, layout as s, useWorkspaceClock } from './native-design';
import { DesignPage, Empty, IconButton, Notice, Remote, Row, Segments, useAction } from './ui';

function received(date, now, timeZone) {
  const minutes = Math.floor((now - date) / 60000);
  if (minutes < 1) return 'Just now';
  if (minutes < 60) return minutes + 'm ago';
  if (minutes < 1440) return Math.floor(minutes / 60) + 'h ago';
  return date.toLocaleDateString(undefined, { timeZone, month: 'short', day: 'numeric' });
}

function Inbox({ items, navigation, refresh }) {
  const { api, state } = useWorkspace();
  const [filter, select] = useState('All');
  const action = useAction();
  const now = useWorkspaceClock();
  const zone = state.preferences.timezone;
  const today = localDay(now, zone);
  const unread = items.filter(item => item.unread).length;
  const groups = { Today: [], Earlier: [] };
  for (const item of items) {
    if (filter !== 'All' && item.unread !== (filter === 'Unread')) continue;
    groups[localDay(new Date(item.at), zone) === today ? 'Today' : 'Earlier'].push(item);
  }
  if (!items.length) return <Empty icon="bell" title="You’re all caught up" description="New friend requests and battle invitations will appear here.">
    <Action primary icon="settings" onPress={() => navigation.navigate('Preferences')}>Notification settings</Action>
  </Empty>;
  return <>
    <View style={s.row}>
      <Copy kind="title" style={s.grow} accessibilityLiveRegion="polite">{unread ? unread + ' unread' : 'You’re caught up.'}</Copy>
      {!!unread && <Action compact icon="check" disabled={action.busy} onPress={() => action.run(async () => {
        await api('/notifications/read', { method: 'PUT' });
        refresh();
      })}>{action.busy ? 'Marking…' : 'Mark all read'}</Action>}
    </View>
    {!!action.error && <Notice error>{action.error}</Notice>}
    <Segments label="Notification status" items={['All', 'Unread', 'Read']} value={filter} onChange={select} />
    {Object.entries(groups).map(([name, rows]) => rows.length ? <View key={name} style={s.stack}>
      <Copy kind="title" heading>{name}</Copy>
      {rows.map(item => {
        const battle = /^\/app\/battles\/([a-f0-9-]+)$/i.exec(item.path);
        const accepted = item.text === 'Friend request accepted';
        return <Row key={item.id} icon={battle ? 'battle' : 'people'} title={item.text}
          description={received(new Date(item.at), now, zone)} trailing={item.unread ? 'Unread' : 'Read'}
          onPress={() => battle ? navigation.navigate('Battle', { id: battle[1] })
            : navigation.navigate('Community', { view: accepted ? 'Friends' : 'Requests' })} />;
      })}
    </View> : null)}
    {!groups.Today.length && !groups.Earlier.length && <Empty icon="done" title={'No ' + filter.toLowerCase() + ' notifications'}>
      <Action onPress={() => select('All')}>Show all</Action>
    </Empty>}
  </>;
}

export function NotificationsScreen({ navigation }) {
  const { user } = useWorkspace();
  const focused = useIsFocused();
  const result = useRemote(user?.profile ? '/notifications' : null, { enabled: focused });
  return <DesignPage navigation={navigation} title="Notifications" contentStyle={[s.page, { gap: 16 }]}
    trailing={<IconButton name="settings" label="Reminder preferences" onPress={() => navigation.navigate('Preferences')} />}
    refresh={user?.profile ? result.refresh : undefined} refreshing={result.loading}>
    <MobilePlanReminder navigation={navigation} />
    {user?.profile ? <Remote result={result}>{items => <Inbox items={items} navigation={navigation} refresh={result.refresh} />}</Remote>
      : <Empty icon="people" title={user ? 'Create your DevOrbit profile' : 'Join the developer community'}
        description={user ? 'Choose a public name and handle to connect with other learners.' : 'Sign in for friends, requests, and timed challenges.'}>
        <Action primary icon={user ? 'profile' : 'lock'} onPress={() => navigation.navigate(user ? 'EditProfile' : 'SignIn')}>
          {user ? 'Set up profile' : 'Sign in'}
        </Action>
      </Empty>}
  </DesignPage>;
}
