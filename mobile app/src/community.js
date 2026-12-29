import React from 'react';
import { useIsFocused } from '@react-navigation/native';
import { useRemote, useWorkspace } from './state';
import { MobilePlanReminder } from './planning';
import { Button, Empty, Notice, Page, Remote, Row, Title, useAction } from './ui';

function CommunityAccess({ navigation, profile = true }) {
  const { user } = useWorkspace();
  return <Empty icon="people" title={user ? 'Create your DevOrbit profile' : 'Join the developer community'} description={user ? 'Choose a public name and handle to connect with other learners.' : 'Sign in for friends, requests, and timed challenges.'}>
    <Button icon={user ? 'profile' : 'lock'} onPress={() => navigation.navigate(user && profile ? 'EditProfile' : 'SignIn')}>{user ? 'Set up profile' : 'Sign in'}</Button>
  </Empty>;
}

export function NotificationsScreen({ navigation }) {
  const { user, api } = useWorkspace();
  const focused = useIsFocused();
  const result = useRemote(user?.profile ? '/notifications' : null, { enabled: focused });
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
