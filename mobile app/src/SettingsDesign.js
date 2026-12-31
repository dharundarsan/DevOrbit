import { BriefingSettings } from './Briefing';
import { MomentumMark } from './startup';
import React, { useState } from 'react';
import { View } from 'react-native';
import { useIsFocused } from '@react-navigation/native';
import appConfig from '../app.json';
import { checkoutPreviewNotice, creditPacks, planFeatures, settingsMobileFeatures, settingsMobileMission, settingsMobileVision, workspaceFeatures } from '../../shared/settings.js';
import { durationLabel, routineSummary } from '../../shared/planning.js';
import { useRemote, useWorkspace } from './state';
import { openLink } from './api';
import { exportJSON } from './files';
import { disableRevisionPush } from './revision-push';
import { DigestSheet } from './revision';
import { useTheme } from './theme';
import { DesignPage, Field, Icon, Notice, Progress, Row, Select, Sheet, ThemeSwitch, useAction } from './ui';
import { Action, Badge, Copy, Surface, Tap, layout as s } from './native-design';

const version = appConfig.expo.version;
const sections = [
  ['Account', 'profile', 'Email, guest transfer, data & sign-out', 'AccountData'],
  ['Preferences', 'settings', 'Appearance, schedule, notifications', 'Preferences'],
  ['Connectors', 'repo', 'GitHub, LeetCode & practice sync', 'Connections'],
  ['About DevOrbit', 'orbit', 'Version ' + version + ' · Support & legal', 'About'],
];

function Home({ navigation, access }) {
  const { user } = useWorkspace();
  const { data } = access;
  const balance = !user ? 'Sign in to view your balance' : access.error ? 'Balance unavailable' : !data ? 'Checking plan…'
    : !data.pro ? 'Free · 0 contextual credits' : data.storageReady === false ? 'Pro · Balance unavailable'
    : 'Pro · ' + data.credits.remaining + ' / ' + data.credits.total + ' credits left';
  return <>
    <Tap style={{ alignItems: 'stretch' }} onPress={() => navigation.push('Settings', { section: 'Plan & AI Credits' })}>
      <Surface featured style={s.row}>
        <Icon name="star" /><View style={s.grow}>
          <Copy kind="title">Plan & AI Credits</Copy>
          <Copy kind="mono" tone="accent">{balance}</Copy>
        </View><Icon name="next" />
      </Surface>
    </Tap>
    <Surface style={{ gap: 4 }}>
      {sections.map(([name, icon, detail, screen]) => <Tap key={name}
        onPress={() => navigation.navigate(screen)} style={[s.row, { paddingVertical: 14 }]}>
        <Icon name={icon} />
        <View style={s.grow}><Copy kind="title">{name}</Copy><Copy kind="small" tone="secondary">{detail}</Copy></View>
        <Icon name="next" />
      </Tap>)}
    </Surface>
    {user && <Action icon="lock" onPress={() => navigation.navigate('EditProfile')}>Profile privacy</Action>}
  </>;
}

function Preferences({ navigation }) {
  const { user, state, act } = useWorkspace();
  const { preference, savePreference, reduceMotion, systemReduced, saveMotion } = useTheme();
  const [form, setForm] = useState(state.preferences);
  const [saved, setSaved] = useState(false);
  const [reminder, setReminder] = useState(false);
  const action = useAction();
  const update = (key, value) => { setSaved(false); setForm(prev => ({ ...prev, [key]: value })); };
  const zones = [...new Set([form.timezone, 'UTC', ...(Intl.supportedValuesOf?.('timeZone') ?? ['Asia/Kolkata', 'America/New_York', 'Europe/London'])])];
  const digest = state.revision?.digest;
  const schedule = routineSummary(state).minutes;
  return <>
    <Surface>
      <Copy heading kind="title">Appearance</Copy>
      <View style={s.row}>{['light', 'dark', 'system'].map(value =>
        <Action compact style={s.grow} key={value} primary={preference === value} disabled={action.busy}
          accessibilityState={{ selected: preference === value }} aria-pressed={preference === value}
          onPress={({ nativeEvent }) => action.run(() => savePreference(value, nativeEvent))}>
          {value[0].toUpperCase() + value.slice(1)}
        </Action>)}</View>
      <View style={s.row}>
        <View style={s.grow}><Copy kind="action">Reduce motion</Copy>
          <Copy kind="small" tone="secondary">{systemReduced ? 'Your device requests reduced motion.' : reduceMotion ? 'Instant theme transitions' : 'Theme colors spread from your tap.'}</Copy>
        </View>
        <ThemeSwitch accessibilityLabel="Reduce motion" disabled={systemReduced || action.busy}
          value={reduceMotion || systemReduced} onValueChange={value => action.run(() => saveMotion(value))} />
      </View>
    </Surface>
    <Row icon="plan" title="Learning schedule" description={(schedule ? durationLabel(schedule) + '/week' : 'Flexible') + ' · ' + state.preferences.timezone}
      onPress={() => navigation.navigate('PlanAvailability')} />
    <Row icon="bell" title="Revision reminders" description={!user ? 'Sign in to manage reminders' : digest?.enabled ? 'Daily at ' + digest.time : 'Off'}
      onPress={() => user ? setReminder(true) : navigation.navigate('SignIn')} />
    <BriefingSettings />
    {reminder && <DigestSheet onClose={() => setReminder(false)} />}
    <Surface>
      <Field label="Default session minutes" keyboardType="number-pad" value={String(form.dailyMinutes)} onChangeText={value => update('dailyMinutes', value)} />
      <Select label="Timezone" items={zones} value={form.timezone} onChange={value => update('timezone', value)} />
      <Select label="Experience level" items={['', 'Beginner', 'Intermediate', 'Advanced']} format={value => value || 'Select experience'}
        value={form.experience} onChange={value => update('experience', value)} />
      <Field label="Primary learning goals" value={form.goals} onChangeText={value => update('goals', value)} maxLength={250} />
      <Field label="Languages and tools" value={form.stack} onChangeText={value => update('stack', value)} maxLength={250} />
      <Action primary disabled={action.busy} onPress={() => action.run(async () => {
        const { timezone, experience, goals, stack } = form;
        const minutes = Number(form.dailyMinutes);
        if (!Number.isInteger(minutes) || minutes < 5 || minutes > 1440) throw new Error('Enter a whole number from 5 to 1,440 minutes.');
        await act({ type: 'preferences', values: { timezone, experience, goals, stack, dailyMinutes: minutes } });
        setSaved(true);
      })}>Save preferences</Action>
      {saved && <Copy accessibilityLiveRegion="polite">Learning preferences saved.</Copy>}
    </Surface>
    {!!action.error && <Notice error>{action.error}</Notice>}
  </>;
}

function Account({ navigation }) {
  const { user, transfer, state, config, api, signOutLocal } = useWorkspace();
  const [panel, setPanel] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const action = useAction();
  const close = () => { if (!action.busy) { setPanel(''); setConfirmation(''); action.setError(''); } };
  const signOut = async () => {
    await signOutLocal();
    navigation.getParent('AppStack')?.reset({ routes: [{ name: 'Workspace' }] });
  };
  return <>
    <Surface>
      <Copy kind="label" tone="secondary">{user ? 'Signed in as' : 'On this device'}</Copy>
      <Copy heading kind="title">{user?.email || 'Guest learner'}</Copy>
      {!!user?.profile && <Copy tone="accent">{user.profile.displayName} · @{user.profile.handle}</Copy>}
      <Action primary onPress={() => navigation.navigate(user ? 'EditProfile' : 'SignIn')}>
        {user?.profile ? 'Edit profile' : user ? 'Set up profile' : 'Sign in'}
      </Action>
    </Surface>
    <Row title="Review guest progress" icon="copy" description={transfer ? 'Review records ready to copy' : 'Learning saved on this device'}
      onPress={() => navigation.navigate('GuestTransfer')} />
    <Action icon="download" disabled={action.busy} onPress={() => action.run(() => exportJSON('devorbit-workspace.json', state))}>Export account data (JSON)</Action>
    <Action onPress={() => navigation.navigate('Appearance')}>Appearance</Action>
    {user && <>
      <Action onPress={() => navigation.navigate('EditProfile')}>Profile privacy</Action>
      <Action onPress={() => navigation.navigate('Community', { view: 'Blocked' })}>Blocked accounts</Action>
      <Action icon="logOut" onPress={() => setPanel('signout')}>Sign out</Action>
      <Surface>
        <Copy heading kind="title" tone="danger">Delete account</Copy>
        <Copy>{config.accountDeletion ? 'Permanently remove your account and saved learning data.' : 'Account deletion is unavailable in this workspace.'}</Copy>
        <Action disabled={!config.accountDeletion} onPress={() => setPanel('delete')}>Delete account</Action>
      </Surface>
    </>}
    {!panel && !!action.error && <Notice error>{action.error}</Notice>}
    {panel === 'signout' && <Sheet title="Sign out of DevOrbit?" onClose={close}>
      <Copy>You can sign back in to access your account on this device.</Copy>
      <Action primary disabled={action.busy} onPress={() => action.run(async () => {
        await disableRevisionPush(api, user.id).catch(() => {});
        await signOut();
      })}>Confirm sign out</Action>
      <Action disabled={action.busy} onPress={close}>Cancel</Action>
      {!!action.error && <Notice error>{action.error}</Notice>}
    </Sheet>}
    {panel === 'delete' && <Sheet title="Delete account" onClose={close}>
      <Copy tone="danger">This permanently removes your identity, workspace, publications and community records. This cannot be undone.</Copy>
      <Field label="Type DELETE to confirm" value={confirmation} onChangeText={setConfirmation} maxLength={6} autoCapitalize="characters" />
      <Action disabled={confirmation !== 'DELETE' || action.busy} onPress={() => action.run(async () => {
        await api('/account', { method: 'DELETE', data: { confirmation } });
        await signOut();
      })}>Permanently delete account</Action>
      <Action disabled={action.busy} onPress={close}>Keep account</Action>
      {!!action.error && <Notice error>{action.error}</Notice>}
    </Sheet>}
  </>;
}

function Connector({ provider, navigation }) {
  const { state, act, user } = useWorkspace();
  const current = state.connectors[provider];
  const github = provider === 'github';
  const saved = (github ? current?.handle : current?.url) || '';
  const [value, setValue] = useState(saved);
  const [status, setStatus] = useState('');
  const action = useAction();
  const connect = input => action.run(async () => {
    const result = await act({ type: 'connector', provider, value: input });
    const linked = result.state.connectors[provider];
    setValue((github ? linked?.handle : linked?.url) || '');
    setStatus(linked ? 'Profile saved.' : 'Profile disconnected.');
  });
  return <Surface>
    <View style={s.row}>
      <Icon name={github ? 'repo' : 'practice'} />
      <Copy heading kind="title" style={s.grow}>{github ? 'GitHub' : 'LeetCode'}</Copy>
      <Badge>{current ? 'Connected' : 'Not linked'}</Badge>
    </View>
    <Field label={github ? 'GitHub handle' : 'Profile URL'} value={value} autoCorrect={false} maxLength={1000}
      placeholder={github ? '@your-handle' : 'https://leetcode.com/u/username/'}
      onChangeText={input => { setValue(input); setStatus(''); }} />
    <Copy kind="small" tone="secondary">{github ? (state.repoCollections?.length ?? 0) + ' saved collections · ' + state.repos.length + ' saved repos'
      : current?.lastSync?.at ? 'Last synced ' + new Date(current.lastSync.at).toLocaleDateString() + ' · ' + (current.progressTotals?.solved ?? 0) + ' solved'
      : current ? 'Profile linked · Ready to sync in Practice' : 'Connect your profile to get started'}</Copy>
    <View style={s.wrap}>
      {!current || value.trim() !== saved ? <Action compact primary disabled={action.busy || !value.trim()} onPress={() => connect(value.trim())}>
        {current ? 'Save profile' : 'Connect profile'}</Action> :
        <Action compact primary disabled={action.busy} onPress={() => github ? navigation.navigate('GitHub') : !user ? navigation.navigate('SignIn')
          : action.run(async () => { await act({ type: 'leetcode-sync' }); setStatus('LeetCode progress synced.'); })}>
          {github ? 'Saved repos' : user ? 'Sync now' : 'Sign in to sync'}</Action>}
      <Action compact onPress={() => action.run(() => openLink(current?.url || (github ? 'https://github.com/' : 'https://leetcode.com/')))}>{github ? 'Open' : 'View'}</Action>
      {!!current && <Action compact disabled={action.busy} onPress={() => connect('')}>Disconnect</Action>}
    </View>
    {!!status && <Copy accessibilityLiveRegion="polite">{status}</Copy>}
    {!!action.error && <Notice error>{action.error}</Notice>}
  </Surface>;
}

function Plans({ access, navigation }) {
  const { user } = useWorkspace();
  const { data, refresh, loading, error } = access;
  const credits = data?.credits;
  const [cycle, setCycle] = useState('Annual');
  const [checkout, setCheckout] = useState(null);
  const [method, setMethod] = useState('Card');
  const [notice, setNotice] = useState('');
  const annual = cycle === 'Annual';
  const billing = <View style={s.row}>{['Monthly', 'Annual'].map(option =>
    <Action key={option} style={s.grow} compact primary={cycle === option} aria-pressed={cycle === option}
      onPress={() => setCycle(option)}>{option === 'Annual' ? 'Annual · Save 33%' : option}</Action>)}</View>;
  const open = pack => { setCheckout(pack); setNotice(''); };
  return <>
    <Surface featured>
      <Copy heading kind="title">{data ? data.pro ? 'DevOrbit Pro' : 'Free plan' : user ? 'Account credits' : 'Guest learner'}</Copy>
      {credits && (!data.pro || data.storageReady !== false) ? <>
        <View style={s.row}>
          {[[credits.remaining, 'Remaining'], [credits.used, 'Used'], [credits.total, 'Allowance']].map(([amount, label]) =>
            <View key={label} style={s.grow}><Copy kind="headline">{amount}</Copy><Copy kind="small">{label}</Copy></View>)}
        </View>
        <Progress value={credits.total ? credits.remaining * 100 / credits.total : 0} label="Remaining credits" />
        {data.pro && !!credits.resetAt && <Copy>Resets {new Date(credits.resetAt).toLocaleDateString()}</Copy>}
      </> : <Copy>{!user ? 'Sign in to view your account credits.' : loading ? 'Checking credits…' : 'Balance unavailable'}</Copy>}
      <Copy kind="small" tone="secondary">Monthly contextual credits for Article Reader and Smart Revision. Standard Mentor chats have separate limits.</Copy>
      {user ? <Action disabled={loading} onPress={refresh}>Refresh credits</Action> : <Action onPress={() => navigation.navigate('SignIn')}>Sign in</Action>}
      {!!error && <Notice error>{error}</Notice>}
    </Surface>
    <Copy heading kind="title">Manage billing</Copy>
    {billing}
    <Surface>
      <Copy kind="title">Free · $0/month</Copy>
      {planFeatures.free.map(text => <Copy key={text}>{text}</Copy>)}
      <Copy>0 contextual AI credits</Copy>
    </Surface>
    <Surface>
      <View style={s.row}><Copy kind="title">DevOrbit Pro</Copy>{data?.pro && <Badge>Active</Badge>}</View>
      <Copy kind="action" tone="accent">{annual ? '$8/month · billed $96/year' : '$12/month · billed monthly'}</Copy>
      {planFeatures.pro.map((text, i) => <Copy key={text}>{i === 0 && data?.pro && data.storageReady !== false ? credits.total + ' AI credits per month' : text}</Copy>)}
      {data?.pro ? <Copy>Contact your workspace administrator for billing changes.</Copy> :
        <Action primary onPress={() => open(0)}>Start 7-day free trial</Action>}
      <Copy kind="small" tone="secondary">{checkoutPreviewNotice}</Copy>
    </Surface>
    <Surface>
      <Copy heading kind="title">Extra AI credits · Pro only</Copy>
      {creditPacks.map(([count, price]) => <Action key={count} onPress={() => open(count)}>{'+' + count + ' credits · $' + price + ' one-time'}</Action>)}
    </Surface>
    {checkout !== null && <Sheet title="Checkout preview" onClose={() => setCheckout(null)}>
      {checkout ? <Copy>{'+' + checkout + ' AI credits · $' + creditPacks.find(([count]) => count === checkout)[1] + ' · Requires Pro'}</Copy> :
        <><Copy>7 days free, then {annual ? '$96/year' : '$12/month'}</Copy>{billing}</>}
      <Copy>Payment fields are disabled in this preview.</Copy>
      <View style={s.row}>{['Card', 'UPI'].map(value => <Action key={value} style={s.grow} primary={method === value}
        onPress={() => setMethod(value)}>{value}</Action>)}</View>
      <Field label="Billing email" editable={false} value={user?.email || ''} />
      {(method === 'Card' ? ['Card number', 'Expiry', 'CVC'] : ['UPI ID']).map(label => <Field key={label} label={label} editable={false} />)}
      <Action primary onPress={() => setNotice(checkoutPreviewNotice)}>{checkout ? 'Add credit pack' : 'Start 7-day free trial'}</Action>
      {!!notice && <Copy accessibilityLiveRegion="polite">{notice}</Copy>}
    </Sheet>}
  </>;
}

function About({ navigation }) {
  const { color } = useTheme();
  const [dialog, setDialog] = useState('');
  const [feedback, setFeedback] = useState('');
  const action = useAction();
  const info = {
    'Privacy Policy': 'Guest progress stays on this device. Account progress syncs with your workspace. Contact your workspace administrator for the full privacy policy.',
    'Terms of Service': 'Contact your workspace administrator for the terms that apply to your account.',
    'Release notes': 'DevOrbit v' + version + ' includes learning plans, spaced revision, contextual article explanations and credit tracking.',
    'Help & Support': 'For account or billing support, contact your workspace administrator. You can export feedback to share with them.',
  };
  return <>
    <Surface>
      <MomentumMark width={42} color={color.accent} />
      <Copy heading kind="headline">DevOrbit</Copy>
      <Copy kind="mono" tone="accent">Version {version}</Copy>
      <Copy>Study plans, coding practice, technical reading and spaced revision in one workspace.</Copy>
    </Surface>
    {Object.keys(info).map(title => <Action key={title} onPress={() => setDialog(title)}>{title}</Action>)}
    <Action primary onPress={() => setDialog('Send feedback')}>Send feedback</Action>
    <Surface>
      <Copy heading kind="title">Our mission</Copy><Copy>{settingsMobileMission}</Copy>
      <Copy heading kind="title">Our vision</Copy><Copy>{settingsMobileVision}</Copy>
    </Surface>
    <Copy heading kind="title">What powers your workspace</Copy>
    {workspaceFeatures.map(([, title, , , screen], i) => <Row key={title} title={settingsMobileFeatures[i]} onPress={() => navigation.navigate(screen)} />)}
    {!!dialog && <Sheet title={dialog} onClose={() => setDialog('')}>
      {dialog === 'Send feedback' ? <>
        <Field label="Your feedback" value={feedback} onChangeText={setFeedback} multiline maxLength={3000} />
        <Action primary disabled={!feedback.trim() || action.busy} onPress={() => action.run(() => exportJSON('devorbit-feedback.json', { version, feedback }))}>Export feedback</Action>
        {!!action.error && <Notice error>{action.error}</Notice>}
      </> : <Copy>{info[dialog]}</Copy>}
    </Sheet>}
  </>;
}

export default function SettingsDesign({ navigation, initialTab = 'Settings' }) {
  const { user } = useWorkspace();
  const focused = useIsFocused();
  const plan = initialTab === 'Plan & AI Credits';
  const access = useRemote(user && (plan || initialTab === 'Settings') ? '/article-ai/access' : null, { enabled: focused });
  return <DesignPage title={initialTab === 'About' ? 'About DevOrbit' : initialTab} navigation={navigation}
    contentStyle={[s.page, { gap: 16 }]}>
    {initialTab === 'Settings' && <Home navigation={navigation} access={access} />}
    {initialTab === 'Account' && <Account navigation={navigation} />}
    {initialTab === 'Preferences' && <Preferences navigation={navigation} />}
    {initialTab === 'Connectors' && <>
      <Connector provider="github" navigation={navigation} />
      <Connector provider="leetcode" navigation={navigation} />
      <Action onPress={() => navigation.navigate('PracticeSync')}>Practice sync</Action>
    </>}
    {initialTab === 'About' && <About navigation={navigation} />}
    {plan && <Plans access={access} navigation={navigation} />}
  </DesignPage>;
}
