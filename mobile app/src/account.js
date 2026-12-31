import { MomentumMark } from './startup';
import { useEditorExit } from './SystemStates';
import React, { useEffect, useState } from 'react';
import SettingsDesign from './SettingsDesign';
import { Platform, View } from 'react-native';
import { Action, Copy, Surface, Tap, layout as s, useWorkspaceClock } from './native-design';
import { handleSchema, planSchema, summarize, validate } from '../../shared/model.js';
import { routineFor } from '../../shared/planning.js';
import { curatedPlans } from '../../shared/catalog.js';
import { authBrowser, authRedirect, fromAuth } from './api';
import { HeaderTools } from './learning';
import { useWorkspace } from './state';
import { disableRevisionPush } from './revision-push';
import { stitchPalettes, useTheme } from './theme';
import { DesignPage, Avatar, Empty, Field, Icon, IconButton, Notice, OrbitArt, Progress, Row, ThemeSwitch, useAction } from './ui';

const goToApp = (navigation, initial, transfer = false) => {
  if (initial) navigation.reset({ routes: [{ name: 'Workspace' }, ...(transfer ? [{ name: 'GuestTransfer', params: { initial: true } }] : [])] });
  else if (transfer) navigation.replace('GuestTransfer');
  else if (navigation.canGoBack()) navigation.goBack();
  else navigation.navigate('Workspace');
};

const goals = [
  ['Prepare for interviews', 'Coding patterns, recall and engineering fundamentals', 'practice', 'balanced30'],
  ['System design and backend', 'Scalability, APIs and distributed systems', 'map', 'system28'],
  ['Build better software', 'Backend projects, testing and deployment', 'work', 'backend28'],
  ['Explore a new topic', 'Discover tools and follow engineering news', 'mentor', 'radar7'],
];

export function WelcomeScreen({ navigation }) {
  const { continueIntro } = useWorkspace();
  const action = useAction();
  return <DesignPage title="DevOrbit" contentStyle={[s.page, { gap: 16 }]}
    trailing={<IconButton name="sun" label="Appearance" onPress={() => navigation.navigate('Appearance')} />}>
    <Surface style={{ alignItems: 'center', padding: 0 }}><OrbitArt size={156} icon="code" /></Surface>
    <Copy heading kind="display">Build your developer edge</Copy>
    <Copy tone="secondary">Learn a concept, solve a coding problem and remember it with daily revision.</Copy>
    <View style={s.stack}>
      {[['map', 'Guided roadmaps and short lessons'], ['code', 'Coding and system design practice'], ['bolt', 'Flashcards from your notes']].map(([icon, title]) =>
        <View style={s.row} key={icon}><Icon name={icon} size={19} /><Copy>{title}</Copy></View>)}
    </View>
    <Action primary icon="arrow" onPress={() => navigation.navigate('Goal')}>Choose a learning goal</Action>
    <Action disabled={action.busy} onPress={() => action.run(async () => { await continueIntro(); goToApp(navigation, true); })}>Continue as guest</Action>
    <View style={s.wrap}>
      <Action style={s.grow} onPress={() => navigation.navigate('SignIn', { initial: true })}>Sign in</Action>
      <Action style={s.grow} onPress={() => navigation.navigate('Register', { initial: true })}>Create account</Action>
    </View>
    {!!action.error && <Notice error>{action.error}</Notice>}
  </DesignPage>;
}

// Distribute the chosen daily time across the template without changing the catalog.
function pacedPlan(id, goal, minutes, level, focus) {
  const template = curatedPlans.find(plan => plan.id === id);
  const days = template.days.map(day => {
    const weights = day.tasks.map(task => {
      const emphasize = focus === 'Deep drill' ? task.kind === 'Practice'
        : focus === 'Interview prep' && ['Practice', 'Review'].includes(task.kind);
      return task.minutes * (emphasize ? 2 : 1);
    });
    const total = weights.reduce((sum, value) => sum + value, 0);
    const spare = minutes - day.tasks.length;
    let elapsed = 0;
    const tasks = day.tasks.map((task, index) => {
      const start = Math.round(elapsed * spare / total);
      elapsed += weights[index];
      return { ...task, minutes: 1 + Math.round(elapsed * spare / total) - start };
    });
    return { ...day, tasks };
  });
  return validate(planSchema, { ...template, days, goal, level: level ?? template.level });
}

export function GoalScreen({ navigation, route }) {
  const { continueIntro, state } = useWorkspace();
  const { step = 1, choice = 0, minutes = 30, level, focus = 'Balanced', remind = false } = route.params ?? {};
  const [goal, , , id] = goals[choice];
  const action = useAction();
  const plan = step === 3 ? pacedPlan(id, goal, minutes, level, focus) : null;
  const routine = routineFor(state);
  const morning = remind && !routine.windows.length;
  const initialRoutine = morning ? { ...routine, windows: [
    { id: 'morning', days: [0, 1, 2, 3, 4, 5, 6], start: '08:00', minutes, remind: true },
  ] } : undefined;
  const open = params => action.run(async () => {
    await continueIntro();
    if (!params) return goToApp(navigation, true);
    navigation.reset({ routes: [{ name: 'Workspace', params: { screen: 'PlansTab', params: { screen: 'PlanEditor', params, initial: false } } }] });
  });
  return <DesignPage navigation={navigation} title={'Step ' + step + ' of 3'} contentStyle={[s.page, { gap: 16 }]}
    trailing={<Action compact disabled={action.busy} onPress={() => open()}>Skip</Action>}
    dock={<Action primary icon="arrow" disabled={action.busy} onPress={() => step === 3 ? open({ plan, initialRoutine })
      : navigation.push('Goal', { step: step + 1, choice, minutes, level, focus, remind })}>{['Continue', 'Preview plan', 'Create my plan'][step - 1]}</Action>}>
    <Progress value={step * 100 / 3} label="Onboarding progress" />
    {step === 1 ? <>
      <Copy heading kind="display">What are you focusing on?</Copy>
      <Copy tone="secondary">Choose a goal to find a starting plan. You can edit it before saving.</Copy>
      {goals.map(([name, description, icon], index) => <Row key={name} title={name} description={description} icon={icon}
        selected={choice === index} trailing={choice === index ? <Icon name="check" /> : null}
        onPress={() => navigation.setParams({ choice: index })} />)}
      <Copy heading kind="title">Current experience</Copy>
      <View style={s.wrap}>{[['0–2 yrs', 'Beginner'], ['2–5 yrs', 'Intermediate'], ['5+ yrs', 'Advanced']].map(([label, value]) =>
        <Action key={value} compact primary={level === value} accessibilityState={{ selected: level === value }}
          onPress={() => navigation.setParams({ level: value })}>{label}</Action>)}</View>
    </> : step === 2 ? <>
      <Copy heading kind="display">Set your daily pace</Copy>
      <Copy tone="secondary">Choose how long you want to study each day.</Copy>
      {[15, 30, 45, 60].map((value, index) => <Row key={value} title={value + ' min'} icon="time"
        description={['Quick habit', 'Steady progress', 'Focused sprint', 'Deep study'][index]} selected={minutes === value}
        trailing={minutes === value ? <Icon name="check" /> : null} onPress={() => navigation.setParams({ minutes: value })} />)}
      <Copy heading kind="title">Daily focus mode</Copy>
      <View style={s.wrap}>{['Interview prep', 'Balanced', 'Deep drill'].map(value =>
        <Action key={value} compact primary={focus === value} accessibilityState={{ selected: focus === value }}
          onPress={() => navigation.setParams({ focus: value })}>{value}</Action>)}</View>
      <Copy tone="secondary">{focus === 'Balanced' ? 'Follow the plan’s mix of study, practice and review.'
        : focus === 'Deep drill' ? 'Give more time to problem solving.' : 'Prioritize practice and recall.'}</Copy>
      {routine.windows.length ? <Notice icon="plan">Review your existing study windows in the plan editor.</Notice>
        : <Row title="Morning reminder" description="Add a daily 08:00 study window when you save the plan."
          trailing={<ThemeSwitch accessibilityLabel="Morning reminder" value={remind} onValueChange={value => navigation.setParams({ remind: value })} />} />}
    </> : <>
      <Copy heading kind="display">Your plan is ready</Copy>
      <Copy tone="secondary">{goal} · {minutes} minutes a day</Copy>
      <Copy kind="label" tone="accent">{focus}{morning ? ' · Daily reminder at 08:00' : ''}</Copy>
      <Surface featured>
        <Copy kind="mono" tone="accent">BEST MATCH</Copy>
        <Copy heading kind="headline">{plan.title}</Copy>
        <Copy tone="secondary">{plan.days.length} days · {plan.level}</Copy>
        <Copy kind="title">Day 1</Copy>
        {plan.days[0].tasks.map((task, index) => <View key={index} style={s.row}>
          <Copy style={s.grow}>{task.title}</Copy><Copy kind="mono" tone="accent">{task.minutes}m</Copy>
        </View>)}
      </Surface>
      <Copy kind="title" heading>Your first 3 days</Copy>
      {plan.days.slice(0, 3).map((day, index) => <View style={s.row} key={index}>
        <Copy tone="accent" kind="mono">D{index + 1}</Copy><Copy style={s.grow}>{day.topic}</Copy><Copy>{minutes}m</Copy>
      </View>)}
      <Action disabled={action.busy} onPress={() => open({ initialGoal: goal, initialRoutine })}>Start with a blank plan</Action>
    </>}
    {!!action.error && <Notice error>{action.error}</Notice>}
  </DesignPage>;
}

function PasswordField({ label, value, onChangeText, current = false }) {
  const [visible, setVisible] = useState(false);
  return <View style={[s.row, { alignItems: 'flex-end' }]}>
    <View style={s.grow}><Field label={label} value={value} secureTextEntry={!visible} autoCorrect={false}
      autoComplete={current ? 'current-password' : 'new-password'} maxLength={100} onChangeText={onChangeText} /></View>
    <IconButton name={visible ? 'hide' : 'show'} label={(visible ? 'Hide ' : 'Show ') + label.toLowerCase()} onPress={() => setVisible(!visible)} />
  </View>;
}

const validEmail = value => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim());
const content = [s.page, { gap: 16 }];
const unavailable = Platform.OS === 'web' ? 'Open the native DevOrbit app to sign in.' : 'The account service is unavailable. You can continue with your guest workspace.';

export function SignInScreen({ navigation, route }) {
  const { auth, config, guest, loadAccount, finishAuth, continueIntro } = useWorkspace();
  const initial = Boolean(route.params?.initial);
  const [email, setEmail] = useState(route.params?.email ?? '');
  useEffect(() => {
    if (route.params?.email) setEmail(route.params.email);
  }, [route.params?.email]);
  const [password, setPassword] = useState('');
  const action = useAction();
  const enter = async () => { await continueIntro(); goToApp(navigation, initial, guest.version > 0); };
  const signIn = () => action.run(async () => {
    const { session } = fromAuth(await auth.signInWithPassword({ email: email.trim(), password }));
    if (!session) throw new Error('Confirm your email before signing in.');
    if (await loadAccount(session)) await enter();
  });
  return <DesignPage navigation={navigation} title="DevOrbit" contentStyle={content}>
    <Copy heading kind="display">Welcome back</Copy>
    <Copy tone="secondary">Sign in to resume your learning plan across devices.</Copy>
    {!auth && <Notice icon="lock">{unavailable}</Notice>}
    {auth && !!config.oauth?.length && <>
      {config.oauth.map(provider => <Action key={provider} icon={provider === 'github' ? 'repo' : 'external'} disabled={action.busy}
        onPress={() => action.run(async () => {
          const url = await authBrowser(provider);
          if (url && await finishAuth(url)) await enter();
        })}>{'Continue with ' + (provider === 'github' ? 'GitHub' : 'Google')}</Action>)}
      <Copy tone="secondary" kind="mono" style={{ textAlign: 'center' }}>OR WITH EMAIL</Copy>
    </>}
    <Surface>
      <Field label="Email address" value={email} keyboardType="email-address" autoComplete="email" onChangeText={setEmail} maxLength={254} />
      <PasswordField label="Password" value={password} current onChangeText={setPassword} />
      <Tap style={{ alignSelf: 'flex-end' }} disabled={action.busy} onPress={() => navigation.navigate('Recovery', { email: email.trim(), initial })}>
        <Copy kind="action" tone="accent">Forgot password?</Copy>
      </Tap>
      {guest.version > 0 && <Notice icon="shield">Review your device’s guest progress after signing in.</Notice>}
      {!!action.error && <Notice error>Sign-in could not complete. {action.error}</Notice>}
      <Action primary icon="arrow" disabled={action.busy || !auth || !email.trim() || !password} onPress={signIn}>
        {action.busy ? 'Signing in…' : 'Sign in'}
      </Action>
    </Surface>
    <Action disabled={action.busy} onPress={() => navigation.replace('Register', { initial, email: email.trim() })}>Create account</Action>
    {initial && <Action disabled={action.busy} onPress={() => action.run(async () => { await continueIntro(); goToApp(navigation, true); })}>Continue as guest</Action>}
  </DesignPage>;
}

export function RegisterScreen({ navigation, route }) {
  const { auth, guest, continueIntro, loadAccount } = useWorkspace();
  const initial = Boolean(route.params?.initial);
  const [form, setForm] = useState({ displayName: '', handle: '', email: route.params?.email ?? '', password: '' });
  const [terms, setTerms] = useState(false);
  const action = useAction();
  const update = key => value => {
    action.setError('');
    setForm(previous => ({ ...previous, [key]: value }));
  };
  const email = form.email.trim();
  const submit = () => action.run(async () => {
    const handle = validate(handleSchema, form.handle);
    if (!validEmail(email)) throw new Error('Enter a valid email address.');
    const { session } = fromAuth(await auth.signUp({ email, password: form.password,
      options: { emailRedirectTo: authRedirect('callback'), data: { handle, display_name: form.displayName.trim() } } }));
    if (session && await loadAccount(session)) { await continueIntro(); goToApp(navigation, initial, guest.version > 0); }
    else navigation.replace('Verify', { email, initial });
  });
  return <DesignPage navigation={navigation} title="DevOrbit" contentStyle={content}
    dock={<Action primary icon="arrow" disabled={action.busy || !auth || !terms || !email || !form.handle.trim() || form.displayName.trim().length < 2 || form.password.length < 10}
      onPress={submit}>{action.busy ? 'Creating account…' : 'Create account'}</Action>}>
    <Copy heading kind="display">Create your account</Copy>
    <Copy tone="secondary">Sync your roadmaps, coding practice and flashcards across devices.</Copy>
    {!auth && <Notice icon="lock">{unavailable}</Notice>}
    <Surface>
      <Field label="Display name" value={form.displayName} onChangeText={update('displayName')} maxLength={80} autoCapitalize="words" />
      <Field label="Handle" value={form.handle} onChangeText={update('handle')} maxLength={30} autoCorrect={false} />
      {!!form.handle && !handleSchema.safeParse(form.handle).success && <Notice error>Start with a letter or digit. Use 3–30 letters, digits, hyphens or underscores.</Notice>}
      <Field label="Email address" value={form.email} onChangeText={update('email')} keyboardType="email-address" autoComplete="email" maxLength={254} />
      <PasswordField label="Password" value={form.password} onChangeText={update('password')} />
      <Copy tone={form.password.length >= 10 ? 'success' : 'secondary'} kind="small">At least 10 characters</Copy>
    </Surface>
    <Row title="I agree to store my account and learning data in DevOrbit" trailing={<ThemeSwitch accessibilityLabel="Agree to save my account and workspace" value={terms} onValueChange={setTerms} />} />
    {!!action.error && <Notice error>{action.error}</Notice>}
    <Action disabled={action.busy} onPress={() => navigation.replace('SignIn', { initial })}>Sign in</Action>
  </DesignPage>;
}

export function VerifyScreen({ navigation, route }) {
  const { auth, user, guest, continueIntro } = useWorkspace();
  const { email, initial } = route.params;
  const [message, setMessage] = useState('');
  const action = useAction();
  useEffect(() => {
    if (user) continueIntro().then(() => goToApp(navigation, initial, guest.version > 0));
  }, [continueIntro, guest.version, initial, navigation, user]);
  return <DesignPage navigation={navigation} title="DevOrbit" contentStyle={content}>
    <Copy heading kind="display">Verify your email</Copy>
    <Copy tone="secondary">Open the verification link on this device to finish setting up DevOrbit.</Copy>
    <Surface><Icon name="mail" size={32} /><Copy kind="mono" tone="accent">SENT TO</Copy><Copy kind="title">{email}</Copy></Surface>
    {!!message && <Notice icon="mail">{message}</Notice>}
    {!!action.error && <Notice error>{action.error}</Notice>}
    <Action primary icon="repeat" disabled={!auth || action.busy} onPress={() => action.run(async () => {
      setMessage('');
      fromAuth(await auth.resend({ type: 'signup', email, options: { emailRedirectTo: authRedirect('callback') } }));
      setMessage('Check your email for a new link.');
    })}>{action.busy ? 'Sending…' : 'Resend verification email'}</Action>
    <Action disabled={action.busy} onPress={() => navigation.replace('Register', { initial, email })}>Register with another email</Action>
    <Action onPress={() => navigation.replace('SignIn', { initial, email })}>Return to sign in</Action>
  </DesignPage>;
}

export function RecoveryScreen({ navigation, route }) {
  const { auth } = useWorkspace();
  const [email, setEmail] = useState(route.params?.email ?? '');
  const [sent, setSent] = useState(false);
  const [resent, setResent] = useState(false);
  const action = useAction();
  const send = () => action.run(async () => {
    setResent(false);
    if (!validEmail(email)) throw new Error('Enter a valid email address.');
    fromAuth(await auth.resetPasswordForEmail(email.trim(), { redirectTo: authRedirect('recovery') }));
    setResent(sent);
    setSent(true);
  });
  return <DesignPage navigation={navigation} title="DevOrbit" contentStyle={content}>
    <Copy heading kind="display">{sent ? 'Check your inbox' : 'Reset your password'}</Copy>
    <Copy tone="secondary">{sent ? 'If an account exists, open the newest recovery link on this device.' : 'Enter the email linked to your DevOrbit account to receive a recovery link.'}</Copy>
    {!auth && <Notice icon="lock">{unavailable}</Notice>}
    <Surface>
      {sent ? <><Icon name="mail" size={32} /><Copy kind="title">{email.trim()}</Copy>
        {resent && <Notice icon="mail">Recovery link requested again.</Notice>}</> :
        <Field label="Email address" value={email} keyboardType="email-address" autoComplete="email" maxLength={254}
          onChangeText={value => { action.setError(''); setEmail(value); }} />}
      {!!action.error && <Notice error>{action.error}</Notice>}
      <Action primary icon={sent ? 'repeat' : 'mail'} disabled={action.busy || !auth || !email.trim()} onPress={send}>
        {action.busy ? 'Sending…' : sent ? 'Resend recovery link' : 'Send recovery link'}
      </Action>
      {sent && <Action disabled={action.busy} onPress={() => { setSent(false); action.setError(''); }}>Change email</Action>}
    </Surface>
    <Action onPress={() => navigation.popTo('SignIn', { initial: route.params?.initial, email: email.trim() })}>Return to sign in</Action>
  </DesignPage>;
}

export function LinkFailureScreen({ navigation, route }) {
  const { intro } = useWorkspace();
  const reset = route.params?.reset;
  return <DesignPage navigation={navigation} title="DevOrbit" contentStyle={content}>
    <Surface>
      <Icon name="alert" size={36} />
      <Copy heading kind="headline">{reset ? 'Recovery link unavailable' : 'Sign-in could not complete'}</Copy>
      <Copy tone="secondary">The link may have expired or already been used. Check your connection and open the newest email on this device.</Copy>
    </Surface>
    {reset && <Action primary icon="repeat" onPress={() => navigation.replace('Recovery', { initial: !intro })}>Request new recovery link</Action>}
    <Action primary={!reset} onPress={() => navigation.replace('SignIn', { initial: !intro })}>Return to sign in</Action>
  </DesignPage>;
}

export function ResetPasswordScreen({ navigation }) {
  const { auth, recovery, setRecovery, signOutLocal, api, accountId, intro } = useWorkspace();
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [updated, setUpdated] = useState(false);
  const [done, setDone] = useState(false);
  const action = useAction();
  const save = () => action.run(async () => {
    if (!updated) {
      fromAuth(await auth.updateUser({ password }));
      setUpdated(true);
      setPassword('');
      setConfirm('');
      await disableRevisionPush(api, accountId).catch(() => {});
    }
    await signOutLocal();
    setRecovery(false);
    setDone(true);
  });
  return <DesignPage navigation={done ? undefined : navigation} title="DevOrbit" contentStyle={content}>
    {done ? <>
      <Surface><Icon name="shield" size={36} /><Copy heading kind="display">Password updated</Copy>
        <Copy tone="secondary">Sign in with your new password to continue.</Copy></Surface>
      <Action primary icon="arrow" onPress={() => navigation.replace('SignIn', { initial: !intro })}>Continue to sign in</Action>
    </> : <>
      <Copy heading kind="display">{updated ? 'Finishing sign-out' : 'Create new password'}</Copy>
      {!updated && <Surface>
        <PasswordField label="New password" value={password} onChangeText={setPassword} />
        <Copy kind="small" tone={password.length >= 10 ? 'success' : 'secondary'}>At least 10 characters</Copy>
        <PasswordField label="Confirm password" value={confirm} onChangeText={setConfirm} />
        {!!confirm && password !== confirm && <Notice error>Passwords do not match.</Notice>}
      </Surface>}
      {!!action.error && <Notice error>{action.error}</Notice>}
      <Action primary icon="check" disabled={action.busy || !auth || !recovery || (!updated && (password.length < 10 || password !== confirm))}
        onPress={save}>{action.busy ? 'Saving…' : updated ? 'Retry sign out' : 'Save new password'}</Action>
    </>}
  </DesignPage>;
}

const countNames = { plans: 'Plan runs', drafts: 'Plan drafts', notes: 'Notes', attempts: 'Practice attempts', solutions: 'Solution versions', savedProblems: 'Saved problems' };
export function GuestTransferScreen({ navigation, route }) {
  const { user, transfer, act } = useWorkspace();
  const initial = Boolean(route.params?.initial);
  const [copied, setCopied] = useState(null);
  const action = useAction();
  const copy = () => action.run(async () => {
    if (!user || !transfer) return;
    await act({ type: 'guest-import', owner: user.id, progress: transfer.progress });
    setCopied(transfer.counts);
  });
  const counts = copied ?? transfer?.counts;
  return <DesignPage navigation={navigation} title="DevOrbit" contentStyle={content}>
    <Copy heading kind="display">{copied ? 'Progress transferred' : 'Keep your guest progress?'}</Copy>
    {counts && user ? <>
      <Copy tone="secondary">{copied ? 'Copied to ' : 'Copy your progress from this device to '}{user.email}</Copy>
      <Surface>
        {Object.entries(counts).filter(([, value]) => value).map(([key, value]) => <View style={s.row} key={key}>
          <Icon name={copied ? 'done' : 'copy'} size={18} /><Copy style={s.grow}>{countNames[key] || key}</Copy>
          <Copy kind="mono" tone="accent">{value}</Copy>
        </View>)}
      </Surface>
      {!copied && <>
        <Notice icon="shield">Your guest copy stays on this device. Existing account records are kept.</Notice>
        <Action primary icon="copy" disabled={action.busy} onPress={copy}>{action.busy ? 'Copying…' : 'Copy to my account'}</Action>
      </>}
    </> : <Empty icon="copy" title={user ? 'No guest records to copy' : 'Sign in to copy progress'}
      description={user ? 'New eligible records will appear here.' : 'Your device workspace remains available as a guest.'} />}
    {!!action.error && <Notice error>{action.error}</Notice>}
    <Action primary={!!copied || !transfer} disabled={action.busy} icon="arrow" onPress={() => goToApp(navigation, initial)}>
      {!copied && transfer ? 'Skip for now' : initial ? 'Go to Today' : 'Done'}
    </Action>
  </DesignPage>;
}

export function ProfileScreen({ navigation }) {
  const { user, state } = useWorkspace();
  const name = user?.profile?.displayName || user?.suggestion?.displayName || (user ? 'Learner' : 'Guest learner');
  const now = useWorkspaceClock();
  const stats = summarize(state, now);
  return <DesignPage navigation={navigation} title="Profile" contentStyle={[s.page, { gap: 16 }]} trailing={<HeaderTools navigation={navigation} />}>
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
  const editor = useEditorExit(navigation, form, 'your profile', action.busy);
  const update = (key, value) => { action.setError(''); setForm(previous => ({ ...previous, [key]: value })); };
  const visible = form.visibility === 'public';
  const save = () => action.run(async () => {
    const displayName = form.displayName.trim();
    if (displayName.length < 2) throw new Error('Enter at least two characters for your display name.');
    const handle = validate(handleSchema, form.handle);
    await api('/profile', { method: 'PUT', data: { ...form, displayName, handle, ranked: visible && form.ranked } });
    await refreshAccount();
    editor.finish();
  });
  return <DesignPage navigation={navigation} title="Your profile" contentStyle={[s.page, { gap: 16 }]}
    trailing={visible && user?.profile?.visibility === 'public' && <Action compact onPress={() =>
      navigation.navigate('PublicProfile', { handle: user.profile.handle })}>View public</Action>}
    dock={user && <View style={s.stack}>
      {!!action.error && <Notice error>{action.error}</Notice>}
      <Action primary disabled={action.busy} icon="check" onPress={save}>Save profile</Action>
    </View>}>
    {editor.prompt}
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
      <MomentumMark width={32} color={preview.accent} />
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
