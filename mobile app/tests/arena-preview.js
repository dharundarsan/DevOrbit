// Signed-in fixture only for the standalone preview bundle.
import React from 'react';
import { registerRootComponent } from 'expo';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { WorkspaceContext } from '../src/state';
import { ThemeProvider } from '../src/theme';
import { Action } from '../src/native-design';
import { ArenaScreen, BattleScreen, InviteScreen, HistoryScreen, AnswerReviewScreen } from '../src/ArenaDesign';

const Stack = createNativeStackNavigator();
const context = {
  accountId: 'player', user: { id: 'player', profile: { displayName: 'You' } }, config: {},
  async api(path, { signal, method, data } = {}) {
    const response = await fetch(path, { signal, method, body: JSON.stringify(data) });
    if (!response.ok) throw new Error('Invitation failed');
    return response.json();
  },
};
function Start({ navigation }) {
  return <Action onPress={() => navigation.navigate('Arena')}>Start</Action>;
}
function Preview() {
  return <SafeAreaProvider><ThemeProvider><WorkspaceContext.Provider value={context}>
    <NavigationContainer><Stack.Navigator screenOptions={{ headerShown: false, animation: 'none' }}>
      <Stack.Screen name="Start" component={Start} />
      <Stack.Screen name="Arena" component={ArenaScreen} />
      <Stack.Screen name="BattleInvite" component={InviteScreen} />
      <Stack.Screen name="Battle" component={BattleScreen} />
      <Stack.Screen name="MatchHistory" component={HistoryScreen} />
      <Stack.Screen name="AnswerReview" component={AnswerReviewScreen} />
      <Stack.Screen name="Leaderboard" component={Start} />
    </Stack.Navigator></NavigationContainer>
  </WorkspaceContext.Provider></ThemeProvider></SafeAreaProvider>;
}
registerRootComponent(Preview);
