// Local fixture for the signed-in live-processing controls.
import React from 'react';
import { registerRootComponent } from 'expo';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { WorkspaceContext } from '../src/state';
import { ThemeProvider } from '../src/theme';
import { IntelligenceScreen, OrbitCommandScreen, OrbitSettings } from '../src/OrbitIntelligence';
import { VaultScreen } from '../src/vault';
import { newWorkspace } from '../../shared/model.js';

const Stack = createNativeStackNavigator();
const state = newWorkspace();
state.notes.push({ id: 'one', title: 'SQL indexing', tag: 'SQL', body: 'Private test note', updatedAt: new Date().toISOString() });
const context = {
  state, user: { id: 'demo' }, accountId: 'demo', config: { intelligence: true },
  async api(path, { data, method, signal }) {
    const response = await fetch(path, { signal, method, body: JSON.stringify(data) });
    if (!response.ok) throw new Error('Unavailable');
    return response.json();
  },
};
function Preview() {
  return <SafeAreaProvider><ThemeProvider><WorkspaceContext.Provider value={context}>
    <OrbitSettings><NavigationContainer><Stack.Navigator screenOptions={{ headerShown: false, animation: 'none' }}>
      <Stack.Screen name="Intelligence" component={IntelligenceScreen} />
      <Stack.Screen name="DecisionLab" component={OrbitCommandScreen} />
      <Stack.Screen name="OrbitCommand" component={OrbitCommandScreen} />
      <Stack.Screen name="Vault" component={VaultScreen} />
    </Stack.Navigator></NavigationContainer></OrbitSettings>
  </WorkspaceContext.Provider></ThemeProvider></SafeAreaProvider>;
}
registerRootComponent(Preview);
