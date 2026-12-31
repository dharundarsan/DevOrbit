// Standalone local test bundle. No provider sessions or emails are created.
import React from 'react';
import { registerRootComponent } from 'expo';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { WorkspaceContext } from '../src/state';
import { ThemeProvider } from '../src/theme';
import { Action } from '../src/native-design';
import { SignInScreen, RegisterScreen, VerifyScreen, RecoveryScreen, ResetPasswordScreen, LinkFailureScreen, GuestTransferScreen } from '../src/account';

const Stack = createNativeStackNavigator();
const screens = { SignIn: SignInScreen, Register: RegisterScreen, Verify: VerifyScreen, Recovery: RecoveryScreen,
  ResetPassword: ResetPasswordScreen, LinkFailure: LinkFailureScreen, GuestTransfer: GuestTransferScreen };
const user = { id: 'preview', email: 'learner@example.test' };
const auth = Object.fromEntries(['signInWithPassword', 'signUp', 'resend', 'resetPasswordForEmail', 'updateUser', 'signOut'].map(method =>
  [method, async (...args) => {
    const response = await fetch('/fixture/' + method, { method: 'POST', body: JSON.stringify(args) });
    if (!response.ok) throw new Error('Could not complete request');
    return { data: await response.json() };
  }]));
function Start({ navigation }) {
  return <>{['SignIn', 'Register', 'ResetPassword', 'LinkFailure'].map(name =>
    <Action key={name} onPress={() => navigation.navigate(name, { reset: true })}>{name}</Action>)}</>;
}
function Preview() {
  const [account, setAccount] = React.useState(null);
  const [recovery, setRecovery] = React.useState(true);
  const context = { auth, signOutLocal: () => auth.signOut({ scope: 'local' }), recovery, setRecovery, config: { oauth: ['github', 'google'] }, guest: { version: 1 },
    user: account, continueIntro: async () => {}, loadAccount: async () => { setAccount(user); return user; },
    transfer: { counts: { notes: 1, attempts: 2 }, progress: { notes: [{ id: 'local' }] } },
    act: async data => {
      const response = await fetch('/fixture/transfer', { method: 'POST', body: JSON.stringify(data) });
      if (!response.ok) throw new Error('Could not copy progress');
    } };
  return <SafeAreaProvider><ThemeProvider><WorkspaceContext.Provider value={context}>
    <NavigationContainer><Stack.Navigator screenOptions={{ headerShown: false, animation: 'none' }}>
      <Stack.Screen name="Start" component={Start} />
      {Object.entries(screens).map(([name, component]) => <Stack.Screen key={name} name={name} component={component} />)}
    </Stack.Navigator></NavigationContainer>
  </WorkspaceContext.Provider></ThemeProvider></SafeAreaProvider>;
}
registerRootComponent(Preview);
