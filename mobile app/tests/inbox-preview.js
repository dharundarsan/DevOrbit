// Signed-in fixture only for the standalone preview bundle.
import React from 'react';
import { registerRootComponent } from 'expo';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { NotificationsScreen } from '../src/community';
import { newWorkspace } from '../../shared/model.js';
import { WorkspaceContext } from '../src/state';
import { ThemeProvider } from '../src/theme';
import { Action } from '../src/native-design';
const Stack = createNativeStackNavigator();
const context = {
  state: newWorkspace(), accountId: 'player', user: { id: 'player', profile: { displayName: 'You', handle: 'alex' } }, config: {},
  async api(path, { signal, method, data } = {}) {
    const response = await fetch(path, { signal, method, body: JSON.stringify(data) });
    if (!response.ok) throw new Error('Request failed');
    return response.json();
  },
};
function Start({ navigation }) {
  return <Action onPress={() => navigation.navigate('Notifications')}>Inbox</Action>;
}
function Destination({ route, navigation }) {
  return <><Action>{route.params?.view ?? route.params?.id ?? route.name}</Action>
    <Action onPress={() => navigation.goBack()}>Back</Action></>;
}
function Preview() {
  return <SafeAreaProvider><ThemeProvider><WorkspaceContext.Provider value={context}>
    <NavigationContainer><Stack.Navigator screenOptions={{ headerShown: false, animation: 'none' }}>
      <Stack.Screen name="Start" component={Start} />
      <Stack.Screen name="Notifications" component={NotificationsScreen} />
      {['Community', 'Preferences', 'Battle'].map(name => <Stack.Screen key={name} name={name} component={Destination} />)}
    </Stack.Navigator></NavigationContainer>
  </WorkspaceContext.Provider></ThemeProvider></SafeAreaProvider>;
}
registerRootComponent(Preview);
