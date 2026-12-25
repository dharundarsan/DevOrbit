import { useState } from 'react';
import SettingsDesign from './settings-design.jsx';
import { Link, Navigate, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { ArrowRight, Eye, EyeOff, GitBranch, Globe2, LockKeyhole, UserRound } from 'lucide-react';
import { Badge, Brand, Button, Empty, ErrorBox, Field, Page, Panel, Remote, SectionTitle, SignInPrompt, ThemeToggle, api, brandTagline, useApp, useRemote, useSubmit } from './ui.jsx';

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
  return <SettingsDesign GuestProgressTransfer={GuestProgressTransfer} />;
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
