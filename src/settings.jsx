import { logoPath, momentum } from '../shared/momentum.js';
import { InputAdornment, TextField, Alert, Box, Checkbox, IconButton, Button as MuiButton, Chip as MuiChip, Icon as MuiIcon, Link as MuiLink, Paper, Skeleton, Typography, FormControlLabel, List, ListItem, ListItemButton } from '@mui/material';
import { useEffect, useState } from 'react';
import { Link as RouterLink, Navigate, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { api, brandTagline, useApp, useRemote, useSubmit } from './ui.jsx';
export { default as Settings } from './settings-design.jsx';
const authCopy = {
  login: ['Sign in to DevOrbit', 'Pick up your learning wherever you left off.'],
  register: ['Create your account', 'Set up your personal developer workspace.'],
  'forgot-password': ['Reset your password', 'We’ll send you a reset link if your email matches an account.'],
  'reset-password': ['Set a new password', 'Use the recovery link from your email before setting a password.'],
  'verify-email': ['Check your email', 'Open the confirmation link from the browser you registered in to finish setting up your account.']
};
export function AccountScreen({
  mode
}) {
  const {
    theme,
    changeTheme,
    state,
    user,
    config,
    configRemote,
    refreshSession,
    notify,
    guestTransfer
  } = useApp();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const [show, setShow] = useState(false);
  const flow = useSubmit(async event => {
    const values = Object.fromEntries(new FormData(event.currentTarget));
    const data = mode === 'register' ? {
      ...values,
      terms: values.terms === 'on'
    } : values;
    const result = await api('/auth/' + mode, {
      method: 'POST',
      data
    });
    if (mode === 'register' && result.confirmationRequired) navigate('/verify-email');else if (mode === 'forgot-password') notify('If an account exists, a reset link has been sent.');else if (mode === 'reset-password') {
      notify('Password updated. Sign in again.');
      navigate('/login');
    } else {
      await refreshSession();
      navigate('/app/today');
    }
  });
  if (user && ['login', 'register'].includes(mode)) return <Navigate to="/app/today" replace />;
  const [title, copy] = authCopy[mode];
  const error = {
    unavailable: 'That sign-in provider is unavailable. Check the project configuration or choose email.',
    interrupted: 'Sign-in or confirmation could not finish. Start again in this browser.'
  }[params.get('auth')];
  return <Box className="auth-layout" component="main">
    <Box className="auth-intro">
      <Box className="brand-row"><MuiLink component={RouterLink} to="/app/today" underline="none" aria-label="DevOrbit home" className="brand"> <Box component="svg" className="brand-mark" viewBox="0 0 100 72" aria-hidden="true" width={39} height={39}><path d={logoPath} fill={momentum[theme].mark} /></Box><Box component="span"><Typography component="b" variant="inherit">DevOrbit</Typography></Box></MuiLink><IconButton type="button" aria-label={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"} title={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"} onClick={changeTheme}><MuiIcon aria-hidden="true" sx={{
            fontSize: 18
          }}>{theme === "dark" ? "light_mode" : "dark_mode"}</MuiIcon></IconButton></Box>
      <Box className="auth-art"><Typography component="h1" variant="inherit">{brandTagline}</Typography><Typography component="p" variant="inherit">Learn, practice, build, and connect with other developers in one workspace.</Typography></Box>
      <MuiLink component={RouterLink} underline="none" to="/app/today" className="inline-link">Explore as a guest <MuiIcon aria-hidden="true" sx={{
          fontSize: 15
        }}>{'arrow_forward'}</MuiIcon></MuiLink>
    </Box>
    <Box className="auth-form"><Paper component="section" elevation={0} sx={{
        minWidth: 0,
        border: 1,
        borderColor: "divider",
        borderRadius: 2,
        bgcolor: "background.paper",
        p: 2.5
      }}><Box className="empty-icon"><MuiIcon aria-hidden="true" sx={{
            fontSize: 22
          }}>{'lock'}</MuiIcon></Box><Typography component="h1" variant="inherit">{title}</Typography><Typography component="p" variant="inherit" sx={{
          color: "text.secondary"
        }}>{copy}</Typography>
      {configRemote.error || error || flow.error ? <Alert severity="error" className="error">{configRemote.error || error || flow.error}</Alert> : null}
      {!config.auth && !configRemote.loading && mode !== 'verify-email' && <Alert severity="info">Account sign-in is unavailable until Supabase Auth is configured. You can use the guest workspace.</Alert>}
      {['login', 'register'].includes(mode) && state.version > 0 && <Alert severity="info">Your guest progress stays in this browser.{guestTransfer && ' After signing in, you can review and copy it into your account.'}</Alert>}
      {['login', 'register'].includes(mode) && config.oauth?.length > 0 && <Box className="oauth-list">{config.oauth.map(provider => <MuiButton variant="outlined" key={provider} className="oauth" href={'/api/v1/auth/oauth/' + provider}>{provider === 'github' ? <MuiIcon aria-hidden="true" sx={{
              fontSize: 17
            }}>{'account_tree'}</MuiIcon> : <Typography component="b" variant="inherit" className="google">G</Typography>} Continue with {provider === 'github' ? 'GitHub' : 'Google'}</MuiButton>)}</Box>}
      {mode !== 'verify-email' && <Box component="form" onSubmit={flow.submit} sx={{
          display: "grid",
          gap: 1.75
        }}>
        {mode === 'register' && <><TextField name="displayName" required autoComplete="name" slotProps={{
              htmlInput: {
                "minLength": 2,
                "maxLength": 80,
                "aria-label": "Display name"
              }
            }} label="Display name" fullWidth={true} size="small" sx={[{
              minWidth: 0
            }, {
              minWidth: 0
            }]} /><TextField name="handle" required autoComplete="username" slotProps={{
              htmlInput: {
                "minLength": 3,
                "maxLength": 30,
                "pattern": "[A-Za-z0-9][A-Za-z0-9_\\-]{2,29}",
                "aria-label": "Handle"
              }
            }} label="Handle" fullWidth={true} size="small" sx={[{
              minWidth: 0
            }, {
              minWidth: 0
            }]} /></>}
        {mode !== 'reset-password' && <TextField name="email" type="email" required autoComplete="email" placeholder="you@example.com" label="Email address" fullWidth={true} size="small" slotProps={{
            htmlInput: {
              "aria-label": "Email address"
            }
          }} sx={[{
            minWidth: 0
          }, {
            minWidth: 0
          }]} />}
        {mode !== 'forgot-password' && <TextField label="Password" name="password" required size="small" type={show ? 'text' : 'password'} autoComplete={mode === 'login' ? 'current-password' : 'new-password'} slotProps={{
            htmlInput: {
              'aria-label': 'Password',
              minLength: mode === 'login' ? 1 : 10,
              maxLength: 100
            },
            input: {
              endAdornment: <InputAdornment position="end">
                <IconButton aria-label={show ? 'Hide password' : 'Show password'} onClick={() => setShow(value => !value)}>
                  <MuiIcon aria-hidden="true">{show ? 'visibility_off' : 'visibility'}</MuiIcon>
                </IconButton>
              </InputAdornment>
            }
          }} sx={{
            minWidth: 0
          }} />}
        {mode === 'register' && <FormControlLabel control={<Checkbox size="small" name="terms" slotProps={{
            input: {
              "required": true
            }
          }} />} label={<> I accept that DevOrbit stores my account and learning data to provide the workspace.</>} sx={{
            m: 0,
            gap: 1,
            alignItems: "center"
          }} />}
        {mode === 'login' && <MuiLink component={RouterLink} underline="none" to="/forgot-password" className="inline-link">Forgot password?</MuiLink>}
        <MuiButton variant="contained" type="submit" disabled={flow.pending || !config.auth}>{flow.pending ? 'Working…' : {
              login: 'Sign in',
              register: 'Create account',
              'forgot-password': 'Send reset link',
              'reset-password': 'Set password'
            }[mode]} <MuiIcon aria-hidden="true" sx={{
              fontSize: 16
            }}>{'arrow_forward'}</MuiIcon></MuiButton>
      </Box>}
      <Box className="auth-links" sx={{ alignItems: "center", "& a": { display: "inline-flex", alignItems: "center", minHeight: 36 }, "@media(max-width:480px)": { justifyContent: "center", "& a:last-child": { flexBasis: "100%", justifyContent: "center" } } }}>{mode === 'login' ? <>New to DevOrbit? <MuiLink component={RouterLink} underline="none" to="/register">Create an account</MuiLink></> : <MuiLink component={RouterLink} underline="none" to="/login">Back to sign in</MuiLink>}<MuiLink component={RouterLink} underline="none" to="/app/today">Continue as guest</MuiLink></Box>
    </Paper></Box>
  </Box>;
}
export function MyProfile() {
  const {
    user,
    refreshSession,
    notify
  } = useApp();
  const values = user?.profile ?? user?.suggestion ?? {};
  const [ranked, setRanked] = useState(Boolean(values.ranked));
  useEffect(() => setRanked(Boolean(values.ranked)), [values.ranked]);
  const save = useSubmit(async event => {
    const data = Object.fromEntries(new FormData(event.currentTarget));
    await api('/profile', {
      method: 'PUT',
      data: {
        ...data,
        ranked: data.ranked === 'on'
      }
    });
    await refreshSession();
    notify('Profile saved.');
  });
  return <> <Box component="header" className="page-heading"><Box><Typography component="div" variant="inherit" className="eyebrow">{"Community"}</Typography><Typography component="h1" variant="inherit">{"Your profile"}</Typography><Typography component="p" variant="inherit">{"Choose what other developers can see."}</Typography></Box></Box>
    {!user ? <Paper component="section" elevation={0} sx={{
      minWidth: 0,
      border: 1,
      borderColor: "divider",
      borderRadius: 2,
      bgcolor: "background.paper",
      p: 2.5
    }}><Box sx={{
        display: "grid",
        justifyItems: "center",
        textAlign: "center",
        gap: 1.5,
        p: { xs: 1, sm: 3 },
        "& strong": { color: "text.primary", fontWeight: 600 },
        color: "text.secondary"
      }}><Typography component="strong" variant="inherit">{"Sign in to continue"}</Typography><Typography component="p" variant="inherit">{"Create a profile to find other developers, publish plans and join battles."}</Typography>{<MuiButton variant="contained" component={RouterLink} to="/login">Sign in <MuiIcon aria-hidden="true" sx={{
            fontSize: 15
          }}>{'arrow_forward'}</MuiIcon></MuiButton>}</Box></Paper> : <Paper component="section" elevation={0} sx={{
      minWidth: 0,
      border: 1,
      borderColor: "divider",
      borderRadius: 2,
      bgcolor: "background.paper",
      p: 2.5
    }}>
      <Box sx={{
        display: "flex",
        justifyContent: "space-between",
        alignItems: "center",
        flexWrap: "wrap",
        gap: 1.5,
        mb: 1.5
      }}><Typography component="h2" variant="inherit">{user.profile ? 'Profile details' : 'Create your public identity'} {values.visibility === 'private' && <MuiChip size="small" label={<> Private</>} />}</Typography></Box>
      <Box component="form" onSubmit={save.submit} sx={{
        display: "grid",
        gap: 1.75
      }}>
        <Box sx={{
          display: "grid",
          gridTemplateColumns: {
            xs: "minmax(0,1fr)",
            sm: "repeat(2,minmax(0,1fr))"
          },
          gap: 2
        }}><TextField name="displayName" defaultValue={values.displayName} required slotProps={{
            htmlInput: {
              "minLength": 2,
              "maxLength": 80,
              "aria-label": "Display name"
            }
          }} label="Display name" fullWidth={true} size="small" sx={[{
            minWidth: 0
          }, {
            minWidth: 0
          }]} /><TextField name="handle" defaultValue={values.handle} required slotProps={{
            htmlInput: {
              "minLength": 3,
              "maxLength": 30,
              "aria-label": "Handle"
            }
          }} label="Handle" fullWidth={true} size="small" sx={[{
            minWidth: 0
          }, {
            minWidth: 0
          }]} /></Box>
        <Box sx={{
          display: "grid",
          gridTemplateColumns: {
            xs: "minmax(0,1fr)",
            sm: "repeat(2,minmax(0,1fr))"
          },
          gap: 2
        }}><TextField name="role" defaultValue={values.role} slotProps={{
            htmlInput: {
              "maxLength": 80,
              "aria-label": "Role"
            }
          }} label="Role" fullWidth={true} size="small" sx={[{
            minWidth: 0
          }, {
            minWidth: 0
          }]} /><TextField name="stack" defaultValue={values.stack} slotProps={{
            htmlInput: {
              "maxLength": 180,
              "aria-label": "Stack"
            }
          }} label="Stack" fullWidth={true} size="small" sx={[{
            minWidth: 0
          }, {
            minWidth: 0
          }]} /></Box>
        <TextField multiline name="bio" defaultValue={values.bio} slotProps={{
          htmlInput: {
            "maxLength": 400,
            "aria-label": "Bio"
          }
        }} label="Bio" fullWidth={true} size="small" sx={[{
          minWidth: 0
        }, {
          minWidth: 0
        }]} />
        <TextField name="visibility" defaultValue={values.visibility || 'private'} label="Visibility" fullWidth={true} size="small" slotProps={{
          htmlInput: {
            "aria-label": "Visibility"
          },
          inputLabel: { shrink: true },
          select: {
            native: true
          }
        }} select={true} sx={[{
          minWidth: 0
        }, {
          minWidth: 0
        }]}><option value="private">Private</option><option value="public">Public and discoverable</option></TextField>
        <FormControlLabel control={<Checkbox size="small" name="ranked" checked={ranked} onChange={event => setRanked(event.target.checked)} />} label={<> Include my public profile in rankings</>} sx={{
          m: 0,
          gap: 1,
          alignItems: "center"
        }} />
        {save.error ? <Alert severity="error" className="error">{save.error}</Alert> : null}<Box sx={{
          display: "flex",
          alignItems: "center",
          gap: 1,
          flexWrap: "wrap"
        }}><MuiButton variant="contained" type="submit" disabled={save.pending}>Save profile</MuiButton>{values.visibility === 'public' && <MuiButton variant="outlined" component={RouterLink} to={'/developers/' + values.handle}>View public profile <MuiIcon aria-hidden="true" sx={{
              fontSize: 15
            }}>{'arrow_forward'}</MuiIcon></MuiButton>}</Box>
      </Box>
    </Paper>}
  </>;
}
export function PublicProfile() {
  const {
    handle
  } = useParams();
  const profile = useRemote('/profiles/' + encodeURIComponent(handle));
  const _data = profile.data;
  return <> {profile.loading && !profile.data ? <Skeleton variant="rounded" animation="wave" height={70} role="status" aria-label="Loading" /> : <>{profile.error && <Alert severity="error" className="error" action={profile.refresh ? <MuiButton color="inherit" onClick={profile.refresh}>Retry</MuiButton> : null}>{profile.error}</Alert>}{profile.data != null && <> <Box component="header" className="page-heading"><Box>{'@' + _data.handle && <Typography component="div" variant="inherit" className="eyebrow">{'@' + _data.handle}</Typography>}<Typography component="h1" variant="inherit">{_data.displayName}</Typography><Typography component="p" variant="inherit">{_data.role || 'DevOrbit developer'}</Typography></Box>{<MuiButton variant="outlined" component={RouterLink} to="/app/friends">Developer community</MuiButton>}</Box>
    <Box sx={{
          display: "grid",
          gap: 2,
          alignItems: "start",
          gridTemplateColumns: {
            xs: "minmax(0,1fr)",
            sm: "repeat(2,minmax(0,1fr))",
            lg: "repeat(2,minmax(0,1fr))"
          }
        }}><Paper component="section" elevation={0} sx={{
            minWidth: 0,
            border: 1,
            borderColor: "divider",
            borderRadius: 2,
            bgcolor: "background.paper",
            p: 2.5
          }}><Box sx={{
              display: "flex",
              alignItems: "center",
              gap: 1,
              flexWrap: "wrap"
            }}><Box className="empty-icon"><MuiIcon aria-hidden="true" sx={{
                  fontSize: 23
                }}>{'person'}</MuiIcon></Box><MuiChip size="small" icon={<MuiIcon aria-hidden="true" sx={{
                fontSize: 13
              }}>{'public'}</MuiIcon>} label="Public profile" color="success" /></Box><Typography component="p" variant="inherit">{_data.bio || 'No bio added yet.'}</Typography>{_data.stack && <MuiChip size="small" label={<> {_data.stack}</>} />}</Paper>
    <Paper component="section" elevation={0} sx={{
            minWidth: 0,
            border: 1,
            borderColor: "divider",
            borderRadius: 2,
            bgcolor: "background.paper",
            p: 2.5
          }}><Box sx={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              flexWrap: "wrap",
              gap: 1.5,
              mb: 1.5
            }}><Typography component="h2" variant="inherit">Published plans</Typography></Box>{_data.plans.length ? <List disablePadding>{_data.plans.map(plan => <ListItem key={plan.id} disablePadding><ListItemButton component={RouterLink} to={'/plans/' + plan.id} sx={{
                  gap: 1.5,
                  "& > :first-child": {
                    flex: 1,
                    minWidth: 0
                  }
                }}>{plan.title}<MuiIcon aria-hidden="true" sx={{
                    fontSize: 15
                  }}>{'arrow_forward'}</MuiIcon></ListItemButton></ListItem>)}</List> : <Box sx={{
              display: "grid",
              justifyItems: "center",
              textAlign: "center",
              gap: 1.5,
              p: { xs: 1, sm: 3 },
              "& strong": { color: "text.primary", fontWeight: 600 },
              color: "text.secondary"
            }}><Typography component="strong" variant="inherit">{"No published plans"}</Typography></Box>}</Paper></Box>
  </>}</>}</>;
}
