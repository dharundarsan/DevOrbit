import { useState } from 'react';
import AICredits from './ai-credits.jsx';
import { Link, Navigate, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { ArrowRight, ArrowUpRight, Braces, Cable, Eye, EyeOff, GitBranch, Globe2, LockKeyhole, LogIn, Plug, ShieldCheck, Terminal, Unplug, UserRound } from 'lucide-react';
import { connectors } from '../shared/catalog.js';
import { Badge, Brand, Button, Empty, ErrorBox, External, Field, Page, Panel, Remote, SectionTitle, SignInPrompt, Tabs, ThemeToggle, api, brandTagline, dateText, downloadJSON, useApp, useRemote, useSubmit } from './ui.jsx';

const authCopy = {
  login: ['Sign in to DevOrbit', 'Pick up your learning wherever you left off.'],
  register: ['Create your account', 'Set up your personal developer workspace.'],
  'forgot-password': ['Reset your password', 'We’ll send you a reset link if your email matches an account.'],
  'reset-password': ['Set a new password', 'Use the recovery link from your email before setting a password.'],
  'verify-email': ['Check your email', 'Open the confirmation link from the browser you registered in to finish setting up your account.'],
};

export function AccountScreen({ mode }) {
  const { state, user, config, configRemote, refreshSession, notify, guestTransfer } = useApp();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const [show, setShow] = useState(false);
  const flow = useSubmit(async event => {
    const values = Object.fromEntries(new FormData(event.currentTarget));
    const data = mode === 'register' ? { ...values, terms: values.terms === 'on' } : values;
    const result = await api('/auth/' + mode, { method: 'POST', data });
    if (mode === 'register' && result.confirmationRequired) navigate('/verify-email');
    else if (mode === 'forgot-password') notify('If an account exists, a reset link has been sent.');
    else if (mode === 'reset-password') { notify('Password updated. Sign in again.'); navigate('/login'); }
    else { await refreshSession(); navigate('/app/today'); }
  });
  if (user && ['login', 'register'].includes(mode)) return <Navigate to="/app/today" replace />;
  const [title, copy] = authCopy[mode];
  const error = { unavailable: 'That sign-in provider is unavailable. Check the project configuration or choose email.', interrupted: 'Sign-in or confirmation could not finish. Start again in this browser.' }[params.get('auth')];
  return <div className="auth-layout">
    <div className="auth-intro">
      <div className="brand-row"><Brand showTagline={false} /><ThemeToggle /></div>
      <div className="auth-art"><h1>{brandTagline}</h1><p>Learn, practice, build, and connect with other developers in one workspace.</p></div>
      <Link to="/app/today" className="inline-link">Explore as a guest <ArrowRight size={15} /></Link>
    </div>
    <div className="auth-form"><Panel><div className="empty-icon"><LockKeyhole size={22} /></div><h1>{title}</h1><p className="muted">{copy}</p>
      <ErrorBox error={configRemote.error || error || flow.error} />
      {!config.auth && !configRemote.loading && mode !== 'verify-email' && <p className="notice">Account sign-in is unavailable until Supabase Auth is configured. You can use the guest workspace.</p>}
      {['login', 'register'].includes(mode) && state.version > 0 && <p className="notice">Your guest progress stays in this browser.{guestTransfer && ' After signing in, you can review and copy it into your account.'}</p>}
      {['login', 'register'].includes(mode) && config.oauth?.length > 0 && <div className="oauth-list">{config.oauth.map(provider => <a key={provider} className="button oauth" href={'/api/v1/auth/oauth/' + provider}>{provider === 'github' ? <GitBranch size={17} /> : <b className="google">G</b>} Continue with {provider === 'github' ? 'GitHub' : 'Google'}</a>)}</div>}
      {mode !== 'verify-email' && <form className="form-stack" onSubmit={flow.submit}>
        {mode === 'register' && <><Field label="Display name"><input name="displayName" required minLength={2} maxLength={80} autoComplete="name" /></Field><Field label="Handle"><input name="handle" required minLength={3} maxLength={30} pattern="[A-Za-z0-9][A-Za-z0-9_\\-]{2,29}" autoComplete="username" /></Field></>}
        {mode !== 'reset-password' && <Field label="Email address"><input name="email" type="email" required autoComplete="email" placeholder="you@example.com" /></Field>}
        {mode !== 'forgot-password' && <Field label="Password"><span className="password-input"><input name="password" required type={show ? 'text' : 'password'} minLength={mode === 'login' ? 1 : 10} maxLength={100} autoComplete={mode === 'login' ? 'current-password' : 'new-password'} /><button type="button" className="icon-button" aria-label={show ? 'Hide password' : 'Show password'} onClick={() => setShow(!show)}>{show ? <EyeOff size={17} /> : <Eye size={17} />}</button></span></Field>}
        {mode === 'register' && <label className="checkbox-field"><input type="checkbox" name="terms" required /> I accept that DevOrbit stores my account and learning data to provide the workspace.</label>}
        {mode === 'login' && <Link to="/forgot-password" className="inline-link">Forgot password?</Link>}
        <Button kind="primary" disabled={flow.pending || !config.auth}>{flow.pending ? 'Working…' : { login: 'Sign in', register: 'Create account', 'forgot-password': 'Send reset link', 'reset-password': 'Set password' }[mode]} <ArrowRight size={16} /></Button>
      </form>}
      <div className="auth-links">{mode === 'login' ? <>New to DevOrbit? <Link to="/register">Create an account</Link></> : <Link to="/login">Back to sign in</Link>}<Link to="/app/today">Continue as guest</Link></div>
    </Panel></div>
  </div>;
}

function ConnectorCard({ provider }) {
  const { state, act, user, pending, notify } = useApp();
  const connector = connectors[provider];
  const connection = state.connectors[provider];
  const [value, setValue] = useState(connection?.url || connection?.handle || '');
  const save = useSubmit(async () => {
    await act({ type: 'connector', provider, value });
    notify(value.trim() ? connector.name + ' profile saved.' : connector.name + ' profile removed.');
  });
  const disconnect = async () => {
    try { await act({ type: 'connector', provider, value: '' }); setValue(''); notify(connector.name + ' profile removed.'); }
    catch (error) { save.setError(error.message); }
  };
  const Icon = provider === 'leetcode' ? Terminal : Braces;
  return <Panel className="connector-card">
    <div className="connector-header"><span className={'connector-icon ' + provider}><Icon size={24} /></span><div><h2>{connector.name}</h2><p>Practice connector</p></div><Badge tone={connection ? 'green' : ''}>{connection ? 'Profile linked' : 'Not linked'}</Badge></div>
    <p>{provider === 'leetcode' ? 'Save your LeetCode username to sync your public profile, statistics and recent submissions from Practice.' : 'Sign in on NeetCode and add a practice capture in Practice to import completed and starred problems.'}</p>
    <div className="row"><External url={connector.signIn} kind="primary">Sign in to {connector.name}</External><External url={connection?.url || connector.home}>{connection?.url ? 'View profile' : provider === 'neetcode' ? 'Open roadmap' : 'Browse problems'}</External></div>
    <form className="form-stack connector-form" onSubmit={save.submit}>
      <Field label="Profile URL or username"><input value={value} onChange={event => setValue(event.target.value)} maxLength={1000} placeholder={provider === 'leetcode' ? 'https://leetcode.com/u/username/' : 'Username or neetcode.io profile URL'} /></Field>
      <ErrorBox error={save.error} />
      <div className="row"><Button disabled={pending || save.pending || !value.trim()}><Plug size={15} /> Save profile</Button>{connection && <Button type="button" kind="text" disabled={pending} onClick={disconnect}><Unplug size={15} /> Remove</Button>}</div>
    </form>
    <div className="connector-foot"><ShieldCheck size={15} /><span>{provider === 'leetcode' ? 'Public progress sync' : 'Practice capture import'}{connection ? ' · Updated ' + dateText(connection.updatedAt) : user ? ' · Saved to your account' : ' · Saved in this browser'}</span></div>
  </Panel>;
}

function PreferencesForm() {
  const { state, act, pending } = useApp();
  const form = useSubmit(async event => {
    const values = Object.fromEntries(new FormData(event.currentTarget));
    await act({ type: 'preferences', values: { ...values, dailyMinutes: Number(values.dailyMinutes) } }, { message: 'Learning preferences saved.' });
  });
  const preferences = state.preferences;
  return <Panel><SectionTitle>Learning preferences</SectionTitle><form className="form-stack" onSubmit={form.submit}>
    <p className="muted">Manage your shared learning windows and reminders in Plans.</p><Button to="/app/plans?availability=1">Learning availability in Plans</Button>
    <div className="form-grid"><Field label="Default session minutes"><input type="number" name="dailyMinutes" min="5" max="1440" required defaultValue={preferences.dailyMinutes} /></Field><Field label="Timezone"><input name="timezone" required defaultValue={preferences.timezone} placeholder="Asia/Kolkata" /></Field></div>
    <Field label="Experience"><select name="experience" defaultValue={preferences.experience}><option value="">Select experience</option>{['Beginner', 'Intermediate', 'Advanced'].map(value => <option key={value}>{value}</option>)}</select></Field>
    <Field label="Learning goals"><textarea name="goals" maxLength={250} defaultValue={preferences.goals} placeholder="System design, interviews, open source…" /></Field>
    <Field label="Languages and tools"><input name="stack" maxLength={250} defaultValue={preferences.stack} placeholder="TypeScript, Node.js, MongoDB…" /></Field>
    <ErrorBox error={form.error} /><Button kind="primary" disabled={pending || form.pending}>Save preferences</Button>
  </form></Panel>;
}

const settingsTabs = ['Connectors', 'Preferences', 'Account', 'About'];

const guestProgressLabels = {
  plans: ['plan run', 'plan runs'], drafts: ['plan draft', 'plan drafts'], notes: ['note', 'notes'],
  attempts: ['practice attempt', 'practice attempts'], solutions: ['solution version', 'solution versions'],
  savedProblems: ['saved problem', 'saved problems'],
};

function GuestProgressTransfer({ transfer }) {
  const { user, act, pending } = useApp();
  const copy = useSubmit(async () => {
    await act({ type: 'guest-import', owner: user.id, progress: transfer.progress }, { message: 'Guest progress copied to your account.' });
  });
  return <Panel>
    <SectionTitle>Review guest progress</SectionTitle>
    <p className="muted">Copy these items to {user.email}. Your guest copy stays in this browser.</p>
    <form className="form-stack" onSubmit={copy.submit}>
      <div className="row">{Object.entries(transfer.counts).filter(([, count]) => count > 0).map(([type, count]) =>
        <Badge key={type}>{count} {guestProgressLabels[type][count === 1 ? 0 : 1]}</Badge>)}</div>
      <ErrorBox error={copy.error} />
      <Button kind="primary" disabled={pending || copy.pending}>{copy.pending ? 'Copying…' : 'Copy to my account'}</Button>
    </form>
  </Panel>;
}

export function Settings() {
  const { state, user, config, notify, guestTransfer } = useApp();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const tab = params.get('tab') || 'Connectors';
  const [confirm, setConfirm] = useState('');
  const remove = useSubmit(async () => {
    await api('/account', { method: 'DELETE', data: { confirmation: confirm } });
    window.location.assign('/app/today');
  });
  return <Page eyebrow="Preferences" title="Settings & Integrations" description="Manage your learning preferences, connectors and account.">
    <Tabs items={settingsTabs} value={tab} onChange={value => setParams({ tab: value })} className="settings-tabs" label="Settings sections" />
    {tab === 'Connectors' && <div className="stack settings-stack">
      <div className="settings-intro"><span className="feature-icon"><Cable size={22} /></span><div><h2>Practice connectors</h2><p>Link your profiles, then open Practice to sync or import progress.</p></div><Button to="/app/coding" kind="text">Practice <ArrowUpRight size={15} /></Button></div>
      <div className="grid two"><ConnectorCard provider="leetcode" /><ConnectorCard provider="neetcode" /></div>
    </div>}
    {tab === 'Preferences' && <PreferencesForm />}
    {tab === 'Account' && <div className="stack"><Panel><SectionTitle>Account workspace</SectionTitle><p className="muted">{user ? user.email : 'You’re in the guest workspace.'}</p><div className="row">
      {user ? <Button to="/app/profile">Edit your profile</Button> : <Button to="/login" kind="primary"><LogIn size={16} /> Sign in</Button>}
      <Button onClick={() => { downloadJSON('devorbit-workspace.json', state); notify('Workspace export downloaded.'); }}>Export learning data</Button></div></Panel>
      <AICredits/>
      {user && guestTransfer && <GuestProgressTransfer transfer={guestTransfer} />}
      {user && <Panel><SectionTitle>Delete account</SectionTitle><p className="muted">Deletes your DevOrbit identity, learning data, publications and connected community records.</p>
        {config.accountDeletion ? <form className="form-stack" onSubmit={remove.submit}><Field label="Type DELETE to confirm"><input value={confirm} onChange={event => setConfirm(event.target.value)} /></Field><Button kind="danger" disabled={confirm !== 'DELETE' || remove.pending}>Permanently delete account</Button><ErrorBox error={remove.error} /></form> : <p className="notice">Account deletion requires the Supabase admin key to be configured.</p>}
      </Panel>}
    </div>}
    {tab === 'About' && <div className="stack">
      <Panel>
        <SectionTitle>Our mission</SectionTitle>
        <p className="muted">Help developers build lasting skills by bringing learning plans, coding practice, revision, and community together in one workspace.</p>
      </Panel>
      <Panel>
        <SectionTitle>Our vision</SectionTitle>
        <p className="muted">Become the all-in-one ecosystem where developers can learn, build, and grow together at every stage of their careers.</p>
      </Panel>
    </div>}
    {!settingsTabs.includes(tab) && <Button onClick={() => navigate('/app/settings')}>Open connectors</Button>}
  </Page>;
}

export function MyProfile() {
  const { user, refreshSession, notify } = useApp();
  const values = user?.profile ?? user?.suggestion ?? {};
  const save = useSubmit(async event => {
    const data = Object.fromEntries(new FormData(event.currentTarget));
    await api('/profile', { method: 'PUT', data: { ...data, ranked: data.ranked === 'on' } });
    await refreshSession(); notify('Profile saved.');
  });
  return <Page eyebrow="Community" title="Your profile" description="Choose what other developers can see.">
    {!user ? <SignInPrompt detail="Create a profile to find other developers, publish plans and join battles." /> : <Panel>
      <SectionTitle>{user.profile ? 'Profile details' : 'Create your public identity'} {values.visibility === 'private' && <Badge>Private</Badge>}</SectionTitle>
      <form className="form-stack" onSubmit={save.submit}>
        <div className="form-grid"><Field label="Display name"><input name="displayName" defaultValue={values.displayName} minLength={2} maxLength={80} required /></Field><Field label="Handle"><input name="handle" defaultValue={values.handle} minLength={3} maxLength={30} required /></Field></div>
        <div className="form-grid"><Field label="Role"><input name="role" defaultValue={values.role} maxLength={80} /></Field><Field label="Stack"><input name="stack" defaultValue={values.stack} maxLength={180} /></Field></div>
        <Field label="Bio"><textarea name="bio" defaultValue={values.bio} maxLength={400} /></Field>
        <Field label="Visibility"><select name="visibility" defaultValue={values.visibility || 'private'}><option value="private">Private</option><option value="public">Public and discoverable</option></select></Field>
        <label className="checkbox-field"><input type="checkbox" name="ranked" defaultChecked={Boolean(values.ranked)} /> Include my public profile in rankings</label>
        <ErrorBox error={save.error} /><div className="row"><Button kind="primary" disabled={save.pending}>Save profile</Button>{values.visibility === 'public' && <Button to={'/developers/' + values.handle}>View public profile <ArrowRight size={15} /></Button>}</div>
      </form>
    </Panel>}
  </Page>;
}

export function PublicProfile() {
  const { handle } = useParams();
  const profile = useRemote('/profiles/' + encodeURIComponent(handle));
  return <Remote remote={profile}>{data => <Page title={data.displayName} eyebrow={'@' + data.handle} description={data.role || 'DevOrbit developer'} action={<Button to="/app/friends">Developer community</Button>}>
    <div className="grid two"><Panel><div className="row"><div className="empty-icon"><UserRound size={23} /></div><Badge tone="green"><Globe2 size={13} /> Public profile</Badge></div><p>{data.bio || 'No bio added yet.'}</p>{data.stack && <Badge>{data.stack}</Badge>}</Panel>
    <Panel><SectionTitle>Published plans</SectionTitle>{data.plans.length ? data.plans.map(plan => <Link className="list-row" to={'/plans/' + plan.id} key={plan.id}>{plan.title}<ArrowRight size={15} /></Link>) : <Empty title="No published plans" />}</Panel></div>
  </Page>}</Remote>;
}
