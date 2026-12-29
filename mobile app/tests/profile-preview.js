// Local signed-in fixture for profile and settings screens.
import React, { useState } from 'react';
import { registerRootComponent } from 'expo';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { WorkspaceContext } from '../src/state';
import { ThemeProvider } from '../src/theme';
import { applyAction, newWorkspace } from '../../shared/model.js';
import { PublicProfileScreen } from '../src/CommunityDesign';
import { ProfileScreen, EditProfileScreen, SettingsScreen, AppearanceScreen, PreferencesScreen,
  ConnectionsScreen, AccountDataScreen, AboutScreen } from '../src/account';

const Stack = createNativeStackNavigator();
const screens = { Profile: ProfileScreen, EditProfile: EditProfileScreen, PublicProfile: PublicProfileScreen,
  Settings: SettingsScreen, Appearance: AppearanceScreen, Preferences: PreferencesScreen,
  Connections: ConnectionsScreen, AccountData: AccountDataScreen, About: AboutScreen };
const initial = { displayName: 'Alex Rivera', handle: 'alex_dev', role: 'Backend Engineer', stack: 'Go, Rust, PostgreSQL',
  bio: 'Building distributed storage engines and practicing DSA patterns daily.', visibility: 'public', ranked: true };
async function api(path, { signal, method, data } = {}) {
  const response = await fetch(path, { signal, method, body: JSON.stringify(data) });
  if (!response.ok) throw new Error('This handle is already taken.');
  return response.json();
}
function Preview() {
  const [profile, setProfile] = useState(initial);
  const [state, setState] = useState(() => newWorkspace());
  const context = {
    state, accountId: 'player', user: { profile, id: 'player', email: 'alex@example.test' }, config: { accountDeletion: true },
    api, refreshAccount: async () => setProfile(await api('/fixture-profile')),
    act: async action => {
      const result = applyAction(state, action);
      setState(result.state);
      return result;
    },
  };
  return <SafeAreaProvider><ThemeProvider><WorkspaceContext.Provider value={context}>
    <NavigationContainer><Stack.Navigator screenOptions={{ headerShown: false, animation: 'none' }}>
      {Object.entries(screens).map(([name, component]) => <Stack.Screen key={name} name={name} component={component} />)}
    </Stack.Navigator></NavigationContainer>
  </WorkspaceContext.Provider></ThemeProvider></SafeAreaProvider>;
}
registerRootComponent(Preview);
