// Only bundled by test:system. Authentication and synchronization are isolated.
import React from 'react';
import { registerRootComponent } from 'expo';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { WorkspaceContext } from '../src/state';
import { ThemeProvider } from '../src/theme';
import { Action } from '../src/native-design';
import { Application } from '../src/App';
import { DigestSheet } from '../src/revision';
import { PracticeSyncScreen } from '../src/practice';
import { newWorkspace } from '../../shared/model.js';

const Stack = createNativeStackNavigator();
const state = newWorkspace();
state.connectors.leetcode = { handle: 'demo' };

const Expire = React.createContext(null);
function Start({ navigation }) {
  const expire = React.useContext(Expire);
  const [open, setOpen] = React.useState(false);
  return <>
    <Action onPress={() => setOpen(true)}>Reminders</Action>
    <Action onPress={expire}>Expired</Action>
    <Action onPress={() => navigation.navigate('PracticeSync')}>Sync</Action>
    {open && <DigestSheet onClose={() => setOpen(false)} />}
  </>;
}
function Preview() {
  const [expired, setExpired] = React.useState(false);
  const [restart, setRestart] = React.useState(0);
  const context = { state, guest: state, accountId: restart ? null : 'fixture', user: restart ? null : { id: 'fixture' },
    config: { revisionPush: !expired && !restart }, ready: true, expired, restart, intro: true,
    restartSignIn: () => { setExpired(false); setRestart(1); },
    refreshAccount: async () => { throw new Error('Session unavailable'); },
    act: async action => {
      if (action.type !== 'leetcode-sync') throw new Error('Unexpected action');
      const response = await fetch('/fixture/sync');
      if (!response.ok) throw new Error('Sync failed');
      return response.json();
    } };
  return <SafeAreaProvider><ThemeProvider><WorkspaceContext.Provider value={context}>
    {expired || restart ? <Application /> : <Expire.Provider value={() => setExpired(true)}><NavigationContainer><Stack.Navigator screenOptions={{ headerShown: false, animation: 'none' }}>
      <Stack.Screen name="Start" component={Start} />
      <Stack.Screen name="PracticeSync" component={PracticeSyncScreen} />
    </Stack.Navigator></NavigationContainer></Expire.Provider>}
  </WorkspaceContext.Provider></ThemeProvider></SafeAreaProvider>;
}
registerRootComponent(Preview);
