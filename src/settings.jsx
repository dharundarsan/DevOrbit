import { InputAdornment, TextField, Alert, Box, Checkbox, FormControl, FormLabel, IconButton, InputBase, Button as MuiButton, Chip as MuiChip, Icon as MuiIcon, Link as MuiLink, NativeSelect, Paper, Skeleton, Typography } from '@mui/material';
import { useState } from 'react';
import { Link as RouterLink, Navigate, useNavigate, useParams, useSearchParams } from 'react-router-dom';

import { api, brandTagline, useApp, useRemote, useSubmit } from './ui.jsx';


export { default as Settings } from './settings-design.jsx';

const authCopy = {
  login: ['Sign in to DevOrbit', 'Pick up your learning wherever you left off.'],
  register: ['Create your account', 'Set up your personal developer workspace.'],
  'forgot-password': ['Reset your password', 'We’ll send you a reset link if your email matches an account.'],
  'reset-password': ['Set a new password', 'Use the recovery link from your email before setting a password.'],
  'verify-email': ['Check your email', 'Open the confirmation link from the browser you registered in to finish setting up your account.'],
};

export function AccountScreen({ mode }) {
  const { theme, changeTheme, state, user, config, configRemote, refreshSession, notify, guestTransfer } = useApp();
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
  return <Box className="auth-layout">
    <Box className="auth-intro">
      <Box className="brand-row"><MuiLink component={RouterLink} to="/app/today" underline="none" aria-label="DevOrbit home" className="brand"> <Box component="img" className="brand-mark" src="/devorbit.svg" alt="" width={39} height={39} /><Box component="span"><Typography component="b" variant="inherit">DevOrbit</Typography></Box></MuiLink><IconButton type="button" className="icon-button" aria-label={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"} title={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"} onClick={() => changeTheme(theme === "dark" ? "light" : "dark")}><MuiIcon aria-hidden="true" sx={{ fontSize: 18 }}>{theme === "dark" ? "light_mode" : "dark_mode"}</MuiIcon></IconButton></Box>
      <Box className="auth-art"><Typography component="h1" variant="inherit">{brandTagline}</Typography><Typography component="p" variant="inherit">Learn, practice, build, and connect with other developers in one workspace.</Typography></Box>
      <MuiLink component={RouterLink} underline="none" to="/app/today" className="inline-link">Explore as a guest <MuiIcon aria-hidden="true" sx={{ fontSize: 15 }}>{'arrow_forward'}</MuiIcon></MuiLink>
    </Box>
    <Box className="auth-form"><Paper component="section" elevation={0} className="panel"><Box className="empty-icon"><MuiIcon aria-hidden="true" sx={{ fontSize: 22 }}>{'lock'}</MuiIcon></Box><Typography component="h1" variant="inherit">{title}</Typography><Typography component="p" variant="inherit" className="muted">{copy}</Typography>
      {configRemote.error || error || flow.error ? <Alert severity="error" className="error">{configRemote.error || error || flow.error}</Alert> : null}
      {!config.auth && !configRemote.loading && mode !== 'verify-email' && <Typography component="p" variant="inherit" className="notice">Account sign-in is unavailable until Supabase Auth is configured. You can use the guest workspace.</Typography>}
      {['login', 'register'].includes(mode) && state.version > 0 && <Typography component="p" variant="inherit" className="notice">Your guest progress stays in this browser.{guestTransfer && ' After signing in, you can review and copy it into your account.'}</Typography>}
      {['login', 'register'].includes(mode) && config.oauth?.length > 0 && <Box className="oauth-list">{config.oauth.map(provider => <MuiButton variant="outlined" key={provider} className="button oauth" href={'/api/v1/auth/oauth/' + provider}>{provider === 'github' ? <MuiIcon aria-hidden="true" sx={{ fontSize: 17 }}>{'account_tree'}</MuiIcon> : <Typography component="b" variant="inherit" className="google">G</Typography>} Continue with {provider === 'github' ? 'GitHub' : 'Google'}</MuiButton>)}</Box>}
      {mode !== 'verify-email' && <Box component="form" className="form-stack" onSubmit={flow.submit}>
        {mode === 'register' && <><FormControl component="label" className="field"><Typography component="span" variant="inherit">{"Display name"}</Typography><InputBase name="displayName" required autoComplete="name" slotProps={{ input: { "minLength": 2, "maxLength": 80 } }} /></FormControl><FormControl component="label" className="field"><Typography component="span" variant="inherit">{"Handle"}</Typography><InputBase name="handle" required autoComplete="username" slotProps={{ input: { "minLength": 3, "maxLength": 30, "pattern": "[A-Za-z0-9][A-Za-z0-9_\\-]{2,29}" } }} /></FormControl></>}
        {mode !== 'reset-password' && <FormControl component="label" className="field"><Typography component="span" variant="inherit">{"Email address"}</Typography><InputBase name="email" type="email" required autoComplete="email" placeholder="you@example.com" /></FormControl>}
        {mode !== 'forgot-password' && <TextField
          label="Password"
          name="password"
          required
          size="small"
          type={show ? 'text' : 'password'}
          autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
          slotProps={{
            htmlInput: { 'aria-label': 'Password', minLength: mode === 'login' ? 1 : 10, maxLength: 100 },
            input: {
              endAdornment: <InputAdornment position="end">
                <IconButton aria-label={show ? 'Hide password' : 'Show password'} onClick={() => setShow(value => !value)}>
                  <MuiIcon aria-hidden="true">{show ? 'visibility_off' : 'visibility'}</MuiIcon>
                </IconButton>
              </InputAdornment>,
            },
          }}
        />}
        {mode === 'register' && <FormLabel component="label" className="checkbox-field"><Checkbox size="small" name="terms" slotProps={{ input: { "required": true } }} /> I accept that DevOrbit stores my account and learning data to provide the workspace.</FormLabel>}
        {mode === 'login' && <MuiLink component={RouterLink} underline="none" to="/forgot-password" className="inline-link">Forgot password?</MuiLink>}
        <MuiButton variant="contained" className="button primary" type="submit" disabled={flow.pending || !config.auth}>{flow.pending ? 'Working…' : { login: 'Sign in', register: 'Create account', 'forgot-password': 'Send reset link', 'reset-password': 'Set password' }[mode]} <MuiIcon aria-hidden="true" sx={{ fontSize: 16 }}>{'arrow_forward'}</MuiIcon></MuiButton>
      </Box>}
      <Box className="auth-links">{mode === 'login' ? <>New to DevOrbit? <MuiLink component={RouterLink} underline="none" to="/register">Create an account</MuiLink></> : <MuiLink component={RouterLink} underline="none" to="/login">Back to sign in</MuiLink>}<MuiLink component={RouterLink} underline="none" to="/app/today">Continue as guest</MuiLink></Box>
    </Paper></Box>
  </Box>;
}

export function MyProfile() {
  const { user, refreshSession, notify } = useApp();
  const values = user?.profile ?? user?.suggestion ?? {};
  const save = useSubmit(async event => {
    const data = Object.fromEntries(new FormData(event.currentTarget));
    await api('/profile', { method: 'PUT', data: { ...data, ranked: data.ranked === 'on' } });
    await refreshSession(); notify('Profile saved.');
  });
  return <> <Box component="header" className="page-heading"><Box><Typography component="div" variant="inherit" className="eyebrow">{"Community"}</Typography><Typography component="h1" variant="inherit">{"Your profile"}</Typography><Typography component="p" variant="inherit">{"Choose what other developers can see."}</Typography></Box></Box>
    {!user ? <Paper component="section" elevation={0} className="panel"><Box className="empty"><Typography component="strong" variant="inherit">{"Sign in to continue"}</Typography><Typography component="p" variant="inherit">{"Create a profile to find other developers, publish plans and join battles."}</Typography>{<MuiButton variant="contained" component={RouterLink} to="/login" className="button primary">Sign in <MuiIcon aria-hidden="true" sx={{ fontSize: 15 }}>{'arrow_forward'}</MuiIcon></MuiButton>}</Box></Paper> : <Paper component="section" elevation={0} className="panel">
      <Box className="section-title"><Typography component="h2" variant="inherit">{user.profile ? 'Profile details' : 'Create your public identity'} {values.visibility === 'private' && <MuiChip size="small" className="badge" label={<> Private</>} />}</Typography></Box>
      <Box component="form" className="form-stack" onSubmit={save.submit}>
        <Box className="form-grid"><FormControl component="label" className="field"><Typography component="span" variant="inherit">{"Display name"}</Typography><InputBase name="displayName" defaultValue={values.displayName} required slotProps={{ input: { "minLength": 2, "maxLength": 80 } }} /></FormControl><FormControl component="label" className="field"><Typography component="span" variant="inherit">{"Handle"}</Typography><InputBase name="handle" defaultValue={values.handle} required slotProps={{ input: { "minLength": 3, "maxLength": 30 } }} /></FormControl></Box>
        <Box className="form-grid"><FormControl component="label" className="field"><Typography component="span" variant="inherit">{"Role"}</Typography><InputBase name="role" defaultValue={values.role} slotProps={{ input: { "maxLength": 80 } }} /></FormControl><FormControl component="label" className="field"><Typography component="span" variant="inherit">{"Stack"}</Typography><InputBase name="stack" defaultValue={values.stack} slotProps={{ input: { "maxLength": 180 } }} /></FormControl></Box>
        <FormControl component="label" className="field"><Typography component="span" variant="inherit">{"Bio"}</Typography><InputBase multiline name="bio" defaultValue={values.bio} slotProps={{ input: { "maxLength": 400 } }} /></FormControl>
        <FormControl component="label" className="field"><Typography component="span" variant="inherit">{"Visibility"}</Typography><NativeSelect disableUnderline name="visibility" defaultValue={values.visibility || 'private'}><option value="private">Private</option><option value="public">Public and discoverable</option></NativeSelect></FormControl>
        <FormLabel component="label" className="checkbox-field"><Checkbox size="small" name="ranked" defaultChecked={Boolean(values.ranked)} /> Include my public profile in rankings</FormLabel>
        {save.error ? <Alert severity="error" className="error">{save.error}</Alert> : null}<Box className="row"><MuiButton variant="contained" className="button primary" type="submit" disabled={save.pending}>Save profile</MuiButton>{values.visibility === 'public' && <MuiButton variant="outlined" className="button" component={RouterLink} to={'/developers/' + values.handle}>View public profile <MuiIcon aria-hidden="true" sx={{ fontSize: 15 }}>{'arrow_forward'}</MuiIcon></MuiButton>}</Box>
      </Box>
    </Paper>}
  </>;
}

export function PublicProfile() {
  const { handle } = useParams();
  const profile = useRemote('/profiles/' + encodeURIComponent(handle));
  return <> {(profile).loading && !(profile).data ? <Skeleton variant="rounded" animation="wave" height={70} role="status" aria-label="Loading" /> : <>{(profile).error && <Alert severity="error" className="error" action={profile.refresh ? <MuiButton color="inherit" onClick={profile.refresh}>Retry</MuiButton> : null}>{profile.error}</Alert>}{(profile).data != null && (data => <> <Box component="header" className="page-heading"><Box>{('@' + data.handle) && <Typography component="div" variant="inherit" className="eyebrow">{'@' + data.handle}</Typography>}<Typography component="h1" variant="inherit">{data.displayName}</Typography><Typography component="p" variant="inherit">{data.role || 'DevOrbit developer'}</Typography></Box>{<MuiButton variant="outlined" className="button" component={RouterLink} to="/app/friends">Developer community</MuiButton>}</Box>
    <Box className="grid two"><Paper component="section" elevation={0} className="panel"><Box className="row"><Box className="empty-icon"><MuiIcon aria-hidden="true" sx={{ fontSize: 23 }}>{'person'}</MuiIcon></Box><MuiChip size="small" className="badge green" icon={<MuiIcon aria-hidden="true" sx={{ fontSize: 13 }}>{'public'}</MuiIcon>} label="Public profile" /></Box><Typography component="p" variant="inherit">{data.bio || 'No bio added yet.'}</Typography>{data.stack && <MuiChip size="small" className="badge" label={<> {data.stack}</>} />}</Paper>
    <Paper component="section" elevation={0} className="panel"><Box className="section-title"><Typography component="h2" variant="inherit">Published plans</Typography></Box>{data.plans.length ? data.plans.map(plan => <MuiLink component={RouterLink} underline="none" className="list-row" to={'/plans/' + plan.id} key={plan.id}>{plan.title}<MuiIcon aria-hidden="true" sx={{ fontSize: 15 }}>{'arrow_forward'}</MuiIcon></MuiLink>) : <Box className="empty"><Typography component="strong" variant="inherit">{"No published plans"}</Typography></Box>}</Paper></Box>
  </>)((profile).data)}</>}</>;
}
