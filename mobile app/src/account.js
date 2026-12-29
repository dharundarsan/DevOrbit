import React, { useEffect, useState } from 'react';
import SettingsDesign from './SettingsDesign';
import { Platform, StyleSheet, View } from 'react-native';
import { Action, Copy, Surface, layout as s, useWorkspaceClock } from './native-design';
import { handleSchema, summarize, validate } from '../../shared/model.js';
import { auth, authBrowser, authRedirect, fromAuth, openLink } from './api';
import { HeaderTools } from './learning';
import { useWorkspace } from './state';
import { disableRevisionPush } from './revision-push';
import { stitchPalettes, useTheme } from './theme';
import { DesignPage, Actions, Avatar, Body, Brand, Button, Card, Empty, Field, Hero, Icon, IconButton, Notice, OrbitArt, Page, Row, Section, ThemeSwitch, Title, useAction } from './ui';

const budgets = [30, 60, 90, 120];
const displayBudget = value => `${value} minutes`;
const goToApp = (navigation, initial, transfer = false) => {
  if (initial) navigation.reset({ routes: [{ name: 'Workspace' }, ...(transfer ? [{ name: 'GuestTransfer', params: { initial: true } }] : [])] });
  else if (transfer) navigation.replace('GuestTransfer');
  else if (navigation.canGoBack()) navigation.goBack();
  else navigation.navigate('Workspace');
};

export function WelcomeScreen({ navigation }) {
  const { color } = useTheme();
  const { continueIntro } = useWorkspace();
  const action = useAction();
  return <Page navigation={navigation} title="DevOrbit" trailing={<IconButton name="sun" label="Appearance" onPress={() => navigation.navigate('Appearance')} />}>
    <View style={[local.welcomeArt, { backgroundColor: color.art, borderColor: color.heroBorder }]}><OrbitArt size={238} icon="code" /></View>
    <Title subtitle="Make a plan, practice a skill, and keep what you learn.">Build your developer edge</Title>
    <Button icon="arrow" onPress={() => navigation.navigate('Goal')}>Choose a learning goal</Button>
    <Button variant="secondary" busy={action.busy} onPress={() => action.run(async () => { await continueIntro(); goToApp(navigation, true); })}>Continue as guest</Button>
    <Button variant="quiet" icon="lock" onPress={() => navigation.navigate('SignIn', { initial: true })}>Sign in</Button>
    {action.error && <Notice error>{action.error}</Notice>}
  </Page>;
}

export function GoalScreen({ navigation }) {
  const { continueIntro } = useWorkspace();
  const [goal, setGoal] = useState('Prepare for interviews');
  const action = useAction();
  return <Page navigation={navigation} title="Your learning goal" dock={<Button icon="arrow" busy={action.busy} onPress={() => action.run(async () => {
    await continueIntro();
    navigation.reset({ routes: [{ name: 'Workspace', params: { screen: 'Learn', params: { screen: 'PlanEditor', params: { initialGoal: goal }, initial: false } } }] });
  })}>Create my plan</Button>}>
    <Title subtitle="Your goal and learning time will live together in your plan.">What are you working on?</Title>
    <Section title="Focus">{['Prepare for interviews', 'Build better software', 'Explore a new topic'].map((item, i) => <Row key={item} icon={['practice','work','mentor'][i]} title={item}
      selected={goal === item} trailing={goal === item ? <Icon name="check" /> : undefined} onPress={() => setGoal(item)} />)}</Section>
    {action.error && <Notice error>{action.error}</Notice>}
  </Page>;
}

export function SignInScreen({ navigation, route }) {
  const { config, guest, loadAccount, finishAuth, continueIntro } = useWorkspace();
  const initial = Boolean(route.params?.initial);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const action = useAction();
  const unavailable = Platform.OS === 'web' ? 'Open the native DevOrbit app to sign in.' : config.auth
    ? 'The connected API does not support mobile sign-in yet.' : 'The account service is unavailable. You can continue with your guest workspace.';
  const enter = async () => { await continueIntro(); goToApp(navigation, initial, guest.version > 0); };
  const signIn = () => action.run(async () => {
    const { session } = fromAuth(await auth.signInWithPassword({ email: email.trim(), password }));
    if (!session) throw new Error('Confirm your email before signing in.');
    if (await loadAccount(session)) await enter();
  });
  return <Page navigation={navigation} title="Sign in">
    <Brand /><Title subtitle="Sign in to use your DevOrbit workspace across devices.">Welcome back</Title>
    {!auth && <Notice icon="lock">{unavailable}</Notice>}
      {auth && (config.oauth ?? []).map(provider => <Button key={provider} variant="secondary" icon={provider === 'github' ? 'repo' : 'external'} disabled={action.busy}
        onPress={() => action.run(async () => { const url = await authBrowser(provider); if (url && await finishAuth(url)) await enter(); })}>
        {`Continue with ${provider === 'github' ? 'GitHub' : 'Google'}`}</Button>)}
      <Field label="Email address" value={email} keyboardType="email-address" autoComplete="email" onChangeText={setEmail} maxLength={254} />
      <Field label="Password" value={password} secureTextEntry autoComplete="current-password" onChangeText={setPassword} maxLength={100} />
      {guest.version > 0 && <Notice icon="shield">Review your device’s guest progress after signing in.</Notice>}
      {action.error && <Notice error>{action.error}</Notice>}
      <Button icon="arrow" busy={action.busy} disabled={!auth || !email.trim() || !password} onPress={signIn}>Sign in</Button>
      <Actions><Button variant="quiet" onPress={() => navigation.navigate('Recovery')}>Forgot password?</Button>
        <Button variant="quiet" onPress={() => navigation.navigate('Register', { initial })}>Create account</Button></Actions>
      {initial && <Button variant="secondary" onPress={() => action.run(async () => { await continueIntro(); goToApp(navigation, true); })}>Continue as guest</Button>}
  </Page>;
}

export function RegisterScreen({ navigation, route }) {
  const { guest, continueIntro, loadAccount } = useWorkspace();
  const initial = Boolean(route.params?.initial);
  const [form, setForm] = useState({ displayName: '', handle: '', email: '', password: '' });
  const [terms, setTerms] = useState(false);
  const action = useAction();
  const field = (key, label, props) => <Field label={label} value={form[key]} onChangeText={value => setForm(item => ({ ...item, [key]: value }))} {...props} />;
  return <Page navigation={navigation} title="Create account" dock={<Button busy={action.busy} disabled={!auth || !terms || !form.email.trim() || form.displayName.trim().length < 2 || form.password.length < 10} icon="arrow"
    onPress={() => action.run(async () => {
      const handle = validate(handleSchema, form.handle);
      const email = form.email.trim();
      const { session } = fromAuth(await auth.signUp({ email, password: form.password, options: { emailRedirectTo: authRedirect('callback'), data: { handle, display_name: form.displayName.trim() } } }));
      if (session && await loadAccount(session)) { await continueIntro(); goToApp(navigation, initial, guest.version > 0); }
      else navigation.replace('Verify', { email, initial });
    })}>Create account</Button>}>
    <Title subtitle="Keep learning progress and join developer challenges.">Create your account</Title>
    {field('displayName','Display name',{ maxLength:80,autoCapitalize:'words' })}{field('handle','Handle',{ maxLength:30 })}
    {field('email','Email address',{ maxLength:254,keyboardType:'email-address',autoComplete:'email' })}
    {field('password','Password',{ secureTextEntry:true,maxLength:100,autoComplete:'new-password',placeholder:'At least 10 characters' })}
    <Row title="I agree to store my account and learning data in DevOrbit" trailing={<ThemeSwitch accessibilityLabel="Agree to save my account and workspace" value={terms} onValueChange={setTerms} />} />
    {action.error && <Notice error>{action.error}</Notice>}
  </Page>;
}

export function VerifyScreen({ navigation, route }) {
  const { user, guest, continueIntro } = useWorkspace();
  const { email, initial } = route.params;
  const [message, setMessage] = useState('');
  const action = useAction();
  useEffect(() => {
    if (user) continueIntro().then(() => goToApp(navigation, initial, guest.version > 0));
  }, [continueIntro, guest.version, initial, navigation, user]);
  return <Page navigation={navigation} title="Verify email"><Hero label="Email confirmation" title="Check your inbox" description={email} icon="mail" />
    <Body>Open the verification link on this device to finish setting up DevOrbit.</Body>
    <Button variant="secondary" icon="repeat" busy={action.busy} disabled={!auth} onPress={() => action.run(async () => {
      fromAuth(await auth.resend({ type: 'signup', email, options: { emailRedirectTo: authRedirect('callback') } })); setMessage('Check your email for a new link.');
    })}>Resend verification email</Button>
    {message && <Notice icon="mail">{message}</Notice>}{action.error && <Notice error>{action.error}</Notice>}
  </Page>;
}

export function RecoveryScreen({ navigation }) {
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState(false);
  const action = useAction();
  return <Page navigation={navigation} title="Password recovery">
    <Title subtitle="Enter the email address for your DevOrbit account.">Reset your password</Title>
    <Field label="Email address" value={email} keyboardType="email-address" autoComplete="email" maxLength={254} onChangeText={setEmail} />
    <Button icon="mail" disabled={!auth || !email.trim()} busy={action.busy} onPress={() => action.run(async () => {
      fromAuth(await auth.resetPasswordForEmail(email.trim(), { redirectTo: authRedirect('recovery') })); setSent(true);
    })}>Send reset link</Button>
    {sent && <Notice icon="mail">If an account exists, open its password reset link on this device.</Notice>}
    {action.error && <Notice error>{action.error}</Notice>}
  </Page>;
}

export function ResetPasswordScreen({ navigation }) {
  const { recovery, setRecovery, api, accountId } = useWorkspace();
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const action = useAction();
  return <Page navigation={navigation} title="Password recovery"><Title subtitle="Use at least 10 characters.">Choose a new password</Title>
    <Field label="New password" value={password} secureTextEntry onChangeText={setPassword} maxLength={100} />
    <Field label="Confirm password" value={confirm} secureTextEntry onChangeText={setConfirm} maxLength={100} />
    <Button icon="check" busy={action.busy} disabled={!auth || !recovery || password.length < 10 || password !== confirm} onPress={() => action.run(async () => {
      fromAuth(await auth.updateUser({ password }));
      await disableRevisionPush(api, accountId).catch(() => {});
      fromAuth(await auth.signOut({ scope: 'local' }));
      setRecovery(false); navigation.replace('SignIn', { initial: !navigation.canGoBack() });
    })}>Set password</Button>
    {action.error && <Notice error>{action.error}</Notice>}
  </Page>;
}

const countNames = { plans: 'Plan runs', drafts: 'Plan drafts', notes: 'Notes', attempts: 'Practice attempts', solutions: 'Solution versions', savedProblems: 'Saved problems' };
export function GuestTransferScreen({ navigation, route }) {
  const { user, transfer, act } = useWorkspace();
  const initial = Boolean(route.params?.initial);
  const [copied, setCopied] = useState(false);
  const action = useAction();
  const copy = () => action.run(async () => {
    const pending = transfer;
    if (!user || !pending) return;
    await act({ type: 'guest-import', owner: user.id, progress: pending.progress });
    setCopied(true);
  });
  return <Page navigation={navigation} title="Guest progress">
    {copied ? <Hero label="Guest progress" title="Progress copied" description="Your learning records are ready in your account." icon="done" /> : <>
      <Title compact subtitle="Review the records you started on this device.">Bring your progress</Title>
      {user && <Card><Body>Copy to {user.email}</Body></Card>}
      {transfer ? <>
        <Section title="Ready to copy">{Object.entries(transfer.counts).filter(([, value]) => value).map(([key, value]) => <Row key={key} icon="copy" title={countNames[key] || key} trailing={String(value)} />)}</Section>
        <Notice icon="shield">Your guest copy stays on this device. Existing account records are kept.</Notice>
        <Button icon="copy" busy={action.busy} onPress={copy}>Copy to my account</Button>
      </> : <Empty icon="copy" title={user ? 'No guest records to copy' : 'Sign in to copy progress'} description={user ? 'New eligible records will appear here.' : 'Your device workspace remains available as a guest.'} />}
    </>}
    {action.error && <Notice error>{action.error}</Notice>}
    <Button variant={copied || !transfer ? 'primary' : 'quiet'} icon="arrow" onPress={() => goToApp(navigation, initial)}>{!copied && transfer ? 'Skip for now' : initial ? 'Go to Today' : 'Done'}</Button>
  </Page>;
}

export function ProfileScreen({ navigation }) {
  const { user, state } = useWorkspace();
  const name = user?.profile?.displayName || user?.suggestion?.displayName || (user ? 'Learner' : 'Guest learner');
  const now = useWorkspaceClock();
  const stats = summarize(state, now);
  return <DesignPage main title="Profile" contentStyle={[s.page, { gap: 16 }]} trailing={<HeaderTools navigation={navigation} />}>
    <Surface>
      <View style={s.row}>
        <Avatar name={name} large />
        <View style={s.grow}>
          <Copy heading kind="headline">{name}</Copy>
          <Copy kind="mono" tone="accent">{user?.profile ? '@' + user.profile.handle : user?.email || 'On this device'}</Copy>
          {!!user?.profile && <Copy tone="secondary" kind="small">{user.profile.visibility === 'public'
            ? user.profile.ranked ? 'Public · Rankings enabled' : 'Public · Rankings hidden' : 'Private · Rankings hidden'}</Copy>}
        </View>
      </View>
      <View style={s.row}>
        {[[stats.streak, 'Day streak'], [stats.solved, 'Problems solved'], [stats.due, 'Cards due']].map(([value, label]) =>
          <View key={label} style={[s.grow, { alignItems: 'center' }]}>
            <Copy kind="headline">{value}</Copy><Copy kind="small" tone="secondary" style={{ textAlign: 'center' }}>{label}</Copy>
          </View>)}
      </View>
      {user ? <Action primary onPress={() => navigation.navigate('EditProfile')}>{user.profile ? 'Edit profile' : 'Set up profile'}</Action> : <>
        <Copy tone="secondary">Sign in to sync progress across devices and connect with developers.</Copy>
        <Action primary onPress={() => navigation.navigate('SignIn')}>Sign in</Action>
      </>}
    </Surface>
    <Copy heading kind="title">Your workspace</Copy>
    <View style={s.stack}>
      <Row icon="chart" title="Growth Analytics" description="Streaks and time logged" onPress={() => navigation.navigate('Analytics')} />
      <Row icon="work" title="Build Projects" description="Goals, progress, and evidence" onPress={() => navigation.navigate('Projects')} />
      <Row icon="people" title="Friends and community" onPress={() => navigation.navigate('Community')} />
      <Row icon="battle" title="Battle Arena" onPress={() => navigation.navigate('Arena')} />
      <Row icon="trophy" title="Leaderboard" onPress={() => navigation.navigate('Leaderboard')} />
      <Row icon="settings" title="Settings" onPress={() => navigation.navigate('Settings')} />
    </View>
  </DesignPage>;
}

export function EditProfileScreen({ navigation }) {
  const { user, api, refreshAccount } = useWorkspace();
  const profile = user?.profile || user?.suggestion;
  const [form, setForm] = useState({ displayName: profile?.displayName ?? '', handle: profile?.handle ?? '', role: profile?.role ?? '',
    bio: profile?.bio ?? '', stack: profile?.stack ?? '', visibility: profile?.visibility ?? 'private', ranked: profile?.ranked ?? false });
  const action = useAction();
  const update = (key, value) => { action.setError(''); setForm(previous => ({ ...previous, [key]: value })); };
  const visible = form.visibility === 'public';
  const save = () => action.run(async () => {
    const displayName = form.displayName.trim();
    if (displayName.length < 2) throw new Error('Enter at least two characters for your display name.');
    const handle = validate(handleSchema, form.handle);
    await api('/profile', { method: 'PUT', data: { ...form, displayName, handle, ranked: visible && form.ranked } });
    await refreshAccount();
    navigation.goBack();
  });
  return <DesignPage navigation={navigation} title="Your profile" contentStyle={[s.page, { gap: 16 }]}
    trailing={visible && user?.profile?.visibility === 'public' && <Action compact onPress={() =>
      navigation.navigate('PublicProfile', { handle: user.profile.handle })}>View public</Action>}
    dock={user && <View style={s.stack}>
      {!!action.error && <Notice error>{action.error}</Notice>}
      <Action primary disabled={action.busy} icon="check" onPress={save}>Save profile</Action>
    </View>}>
    {!user ? <Action primary onPress={() => navigation.navigate('SignIn')}>Sign in</Action> : <>
      <Surface>
        {[['displayName','Display name',80],['handle','Handle',30],['role','Role',80],['stack','Technology stack',180],['bio','Biography',400]].map(([key,label,maxLength]) =>
          <Field key={key} label={label} maxLength={maxLength} value={form[key]} editable={!action.busy}
            multiline={key === 'bio'} autoCorrect={key !== 'handle'} onChangeText={value => update(key,value)} />)}
      </Surface>
      <Surface>
        <Copy heading kind="title">Profile privacy</Copy>
        <View style={s.row}>
          {['private', 'public'].map(option => <Action key={option} compact style={s.grow}
            primary={form.visibility === option} aria-pressed={form.visibility === option}
            accessibilityState={{ selected: form.visibility === option }} disabled={action.busy}
            onPress={() => {
              update('visibility', option);
              if (option === 'private') update('ranked', false);
            }}>{option === 'public' ? 'Public & discoverable' : 'Private'}</Action>)}
        </View>
        <View style={s.row}>
          <View style={s.grow}>
            <Copy kind="action">Participate in rankings</Copy>
            <Copy kind="small" tone="secondary">{visible ? 'Show my XP on Leaderboard' : 'Private profiles are hidden from search and rankings.'}</Copy>
          </View>
          <ThemeSwitch accessibilityLabel="Include profile in rankings" disabled={!visible || action.busy}
            value={visible && form.ranked} onValueChange={value => update('ranked', value)} />
        </View>
      </Surface>
    </>}
  </DesignPage>;
}

export function SettingsScreen({ navigation, route }) {
  return <SettingsDesign navigation={navigation} initialTab={route.params?.section} />;
}

export function AppearanceScreen({ navigation }) {
  const { preference, systemMode, savePreference } = useTheme();
  const [choice, setChoice] = useState(preference);
  const action = useAction();
  const preview = stitchPalettes[choice === 'system' ? systemMode : choice];
  return <DesignPage navigation={navigation} title="Appearance" contentStyle={s.page}
    dock={<Action primary disabled={action.busy} onPress={event => {
      const { pageX, pageY } = event.nativeEvent;
      action.run(async () => { await savePreference(choice, { pageX, pageY }); navigation.goBack(); });
    }}>Use this appearance</Action>}>
    <Copy tone="secondary">Choose how DevOrbit looks on this device.</Copy>
    <Surface style={[s.row, { backgroundColor: preview.bg, borderColor: preview.edge }]}>
      <Icon name="orbit" size={32} tint={preview.accent} />
      <Copy kind="title" style={{ color: preview.text }}>DevOrbit</Copy>
    </Surface>
    {['light', 'dark', 'system'].map(value => <Action key={value} primary={choice === value}
      aria-pressed={choice === value} accessibilityState={{ selected: choice === value }} onPress={() => setChoice(value)}>
      {value === 'system' ? 'Match system' : value === 'light' ? 'Light' : 'Dark'}
    </Action>)}
    {!!action.error && <Notice error>{action.error}</Notice>}
  </DesignPage>;
}

export function PreferencesScreen({ navigation }) {
  return <SettingsDesign navigation={navigation} initialTab="Preferences" />;
}


export function ConnectionsScreen({ navigation }) {
  return <SettingsDesign navigation={navigation} initialTab="Connectors" />;
}

export function AccountDataScreen({ navigation }) {
  return <SettingsDesign navigation={navigation} initialTab="Account" />;
}

export function AboutScreen({ navigation }) {
  return <SettingsDesign navigation={navigation} initialTab="About" />;
}

const local = StyleSheet.create({
  welcomeArt: { height: 246, alignItems: 'center', justifyContent: 'center', borderRadius: 29, borderWidth: 1, overflow: 'hidden' },
});
