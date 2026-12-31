import { BriefingSettings } from './briefing.jsx';
import { logoPath, momentum } from '../shared/momentum.js';
import { Chip as MuiChip, Avatar, ToggleButton, ToggleButtonGroup, DialogTitle, IconButton, Tabs, Tab, Dialog as MuiDialog, Alert, Box, LinearProgress, Button as MuiButton, Icon as MuiIcon, Paper, Typography, TextField, List, ListItem } from '@mui/material';
import { useEffect, useRef, useState } from 'react';
import { Link as RouterLink, useSearchParams } from 'react-router-dom';
import { api, downloadJSON, useApp, useRemote, useSubmit } from './ui.jsx';
import { appVersion, checkoutPreviewNotice, creditPacks, planFeatures, settingsDescriptions, settingsMission, settingsMobileFeatures, settingsMobileMission, settingsMobileVision, settingsSections, settingsVision, workspaceFeatures } from '../shared/settings.js';
import './settings-design.css';
function Connector({
  provider
}) {
  const {
    state,
    act,
    pending,
    user,
    notify
  } = useApp();
  const connection = state.connectors[provider];
  const github = provider === 'github';
  const name = github ? 'GitHub' : 'LeetCode';
  const savedValue = (github ? connection?.handle : connection?.url) || '';
  const [value, setValue] = useState(savedValue);
  const changed = value.trim() !== savedValue;
  const submit = useSubmit(async () => {
    const result = await act({
      type: 'connector',
      provider,
      value: value.trim()
    });
    setValue((github ? result.state.connectors[provider]?.handle : result.state.connectors[provider]?.url) || '');
    notify(name + ' profile saved.');
  });
  const sync = useSubmit(async () => {
    const {
      sync: result
    } = await act({
      type: 'leetcode-sync'
    });
    notify(`LeetCode synced · ${result?.solved ?? 'Your'} solved problems.`);
  });
  const disconnect = useSubmit(async () => {
    await act({
      type: 'connector',
      provider,
      value: ''
    });
    setValue('');
    notify(name + ' profile disconnected.');
  });
  return <Paper component="section" elevation={0} className="st-connector" aria-label={name + ' connector'} sx={{
    minWidth: 0,
    border: 1,
    borderColor: "divider",
    borderRadius: 2,
    bgcolor: "background.paper",
    p: {
      xs: 2,
      md: 3
    }
  }}>
    <Box className="st-connector-header"><Avatar aria-hidden="true" className="st-icon-tile" sx={{
        bgcolor: "workspace.accentBackground",
        color: "primary.main"
      }}><MuiIcon baseClassName="material-symbols-outlined" className="st-symbol" aria-hidden="true">{github ? 'deployed_code' : 'code'}</MuiIcon></Avatar><Box><Typography component="h2" variant="inherit">{name}</Typography><Typography component="p" variant="inherit">{github ? 'Save repos and organize study collections' : 'Sync solved DSA problems & daily streak'}</Typography></Box><MuiChip label={connection ? 'Connected' : 'Not connected'} size="small" variant="outlined" color={connection ? "success" : "default"} /></Box>
    <Box component="form" id={'st-connect-' + provider} onSubmit={submit.submit}><TextField value={value} onChange={event => setValue(event.target.value)} placeholder={github ? '@your-handle' : 'https://leetcode.com/u/username/'} required autoComplete="off" slotProps={{
        htmlInput: {
          "maxLength": 1000,
          "aria-label": github ? 'GitHub handle' : 'Profile URL'
        }
      }} label={github ? 'GitHub handle' : 'Profile URL'} fullWidth={true} size="small" sx={[{
        minWidth: 0
      }, {
        minWidth: 0
      }]} /></Box>
    <Typography component="p" variant="inherit" className="st-mono st-connector-meta">{github ? `${state.repoCollections?.length ?? 0} saved collections · ${state.repos.length} saved repos` : connection?.lastSync?.at ? `Last synced ${new Date(connection.lastSync.at).toLocaleString()}${connection.progressTotals ? ' · ' + connection.progressTotals.solved + ' solved' : ''}` : connection ? 'Profile linked · Ready to sync in Practice' : 'Connect your profile to get started'}</Typography>
    {submit.error || sync.error || disconnect.error ? <Alert severity="error" className="error">{submit.error || sync.error || disconnect.error}</Alert> : null}
    <Box component="footer" className="st-connector-actions"><Box>{!connection || changed ? <MuiButton variant="outlined" form={'st-connect-' + provider} disabled={pending || submit.pending || !value.trim()} type="submit">{submit.pending ? 'Saving…' : connection ? 'Save profile' : 'Connect profile'}</MuiButton> : github ? <MuiButton component={RouterLink} to="/app/github" variant="outlined">Saved repos</MuiButton> : user ? <MuiButton variant="outlined" type="button" onClick={sync.submit} disabled={pending || sync.pending}>{sync.pending ? 'Syncing…' : 'Sync now'}</MuiButton> : <MuiButton component={RouterLink} to="/login" variant="outlined">Sign in to sync</MuiButton>}
      <MuiButton href={connection?.url || (github ? 'https://github.com/' : 'https://leetcode.com/')} target="_blank" rel="noopener noreferrer" variant="outlined">{github ? 'Open GitHub' : 'View profile'}</MuiButton></Box>{connection && <MuiButton variant="text" type="button" disabled={pending || disconnect.pending} onClick={disconnect.submit} color="error">Disconnect</MuiButton>}</Box>
  </Paper>;
}
function Preferences() {
  const {
    state,
    act,
    pending
  } = useApp();
  const form = useSubmit(async event => {
    const values = Object.fromEntries(new FormData(event.currentTarget));
    await act({
      type: 'preferences',
      values: {
        ...values,
        dailyMinutes: Number(values.dailyMinutes)
      }
    }, {
      message: 'Learning preferences saved.'
    });
  });
  const preferences = state.preferences;
  const timezones = [...new Set([preferences.timezone, 'UTC', ...(Intl.supportedValuesOf?.('timeZone') ?? ['Asia/Kolkata', 'America/New_York', 'Europe/London'])])];
  return <Box sx={{
    display: "flex",
    flexDirection: "column",
    gap: 3
  }}><Paper component="section" elevation={0} className="st-availability" sx={{
      minWidth: 0,
      border: 1,
      borderColor: "divider",
      borderRadius: 2,
      bgcolor: "background.paper",
      p: {
        xs: 2,
        md: 3
      }
    }}><Avatar aria-hidden="true" className="st-icon-tile" sx={{
        bgcolor: "workspace.accentBackground",
        color: "primary.main"
      }}><MuiIcon baseClassName="material-symbols-outlined" className="st-symbol" aria-hidden="true">{'schedule'}</MuiIcon></Avatar><Box><Typography component="h2" variant="inherit"><Box component="span" className="st-desktop">Weekly learning availability</Box><Box component="span" className="st-mobile">Learning availability</Box></Typography><Typography component="p" variant="inherit"><Box component="span" className="st-desktop">Set your weekly hours and blackout days used to pace Today and Plans.</Box><Box component="span" className="st-mobile">Weekly hours & blackout days</Box></Typography></Box><MuiButton component={RouterLink} to="/app/plans?availability=1" variant="outlined"><Box component="span" className="st-desktop">Edit availability</Box><Box component="span" className="st-mobile">Edit</Box></MuiButton></Paper>
    <Paper component="section" elevation={0} sx={{
      minWidth: 0,
      border: 1,
      borderColor: "divider",
      borderRadius: 2,
      bgcolor: "background.paper",
      p: {
        xs: 2,
        md: 3
      }
    }}><Box component="form" className="st-preferences" onSubmit={form.submit}><Box sx={{
          display: "grid",
          gridTemplateColumns: {
            xs: "minmax(0,1fr)",
            sm: "repeat(2,minmax(0,1fr))"
          },
          gap: 2
        }}>
      <TextField name="dailyMinutes" type="number" required defaultValue={preferences.dailyMinutes} slotProps={{
            htmlInput: {
              "min": 5,
              "max": 1440,
              "aria-label": "Default session minutes"
            }
          }} label="Default session minutes" fullWidth={true} size="small" sx={[{
            minWidth: 0
          }, {
            minWidth: 0
          }]} />
      <TextField name="timezone" defaultValue={preferences.timezone} label="Timezone" fullWidth={true} size="small" slotProps={{
            htmlInput: {
              "aria-label": "Timezone"
            },
            inputLabel: { shrink: true },
            select: {
              native: true
            }
          }} select={true} sx={[{
            minWidth: 0
          }, {
            minWidth: 0
          }]}>{timezones.map(zone => <option key={zone} value={zone}>{zone === 'UTC' ? 'UTC (Coordinated Universal Time)' : zone.replaceAll('_', ' ')}</option>)}</TextField>
      <TextField name="experience" defaultValue={preferences.experience} label="Experience level" fullWidth={true} size="small" slotProps={{
            htmlInput: {
              "aria-label": "Experience level"
            },
            inputLabel: { shrink: true },
            select: {
              native: true
            }
          }} select={true} sx={[{
            minWidth: 0
          }, {
            minWidth: 0
          }]}><option value="">Select experience</option>{['Beginner', 'Intermediate', 'Advanced'].map(level => <option key={level}>{level}</option>)}</TextField>
      <TextField name="goals" defaultValue={preferences.goals} placeholder="System design, Distributed systems" slotProps={{
            htmlInput: {
              "maxLength": 250,
              "aria-label": "Primary learning goals"
            }
          }} label="Primary learning goals" fullWidth={true} size="small" sx={[{
            minWidth: 0
          }, {
            minWidth: 0
          }]} />
      <TextField name="stack" defaultValue={preferences.stack} placeholder="React, C#, TypeScript, PostgreSQL" slotProps={{
            htmlInput: {
              "maxLength": 250,
              "aria-label": "Languages and tools"
            }
          }} label="Languages and tools" fullWidth={true} size="small" sx={[{
            gridColumn: "1/-1",
            minWidth: 0
          }, {
            minWidth: 0
          }]} />
    </Box>{form.error ? <Alert severity="error" className="error">{form.error}</Alert> : null}<Box component="footer" className="st-form-actions"><MuiButton variant="contained" disabled={pending || form.pending} type="submit">{form.pending ? 'Saving…' : 'Save preferences'}</MuiButton></Box></Box></Paper><BriefingSettings /></Box>;
}
const guestProgressLabels = {
  plans: ['plan run', 'plan runs'],
  drafts: ['plan draft', 'plan drafts'],
  notes: ['note', 'notes'],
  attempts: ['practice attempt', 'practice attempts'],
  solutions: ['solution version', 'solution versions'],
  savedProblems: ['saved problem', 'saved problems']
};
function GuestProgressTransfer({
  transfer
}) {
  const {
    user,
    act,
    pending
  } = useApp();
  const copy = useSubmit(async () => {
    await act({
      type: 'guest-import',
      owner: user.id,
      progress: transfer.progress
    }, {
      message: 'Guest progress copied to your account.'
    });
  });
  return <Paper component="section" elevation={0} sx={{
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
    }}><Typography component="h2" variant="inherit">Review guest progress</Typography></Box>
    <Typography component="p" variant="inherit" sx={{
      color: "text.secondary"
    }}>Copy these items to {user.email}. Your guest copy stays in this browser.</Typography>
    <Box component="form" onSubmit={copy.submit} sx={{
      display: "grid",
      gap: 1.75
    }}>
      <Box sx={{
        display: "flex",
        alignItems: "center",
        gap: 1,
        flexWrap: "wrap"
      }}>{Object.entries(transfer.counts).filter(([, count]) => count > 0).map(([type, count]) => <MuiChip size="small" label={<> {count} {guestProgressLabels[type][count === 1 ? 0 : 1]}</>} key={type} />)}</Box>
      {copy.error ? <Alert severity="error" className="error">{copy.error}</Alert> : null}
      <MuiButton variant="contained" type="submit" disabled={pending || copy.pending}>{copy.pending ? 'Copying…' : 'Copy to my account'}</MuiButton>
    </Box>
  </Paper>;
}
function Account() {
  const {
    state,
    user,
    config,
    notify,
    guestTransfer,
    refreshSession
  } = useApp();
  const profile = user?.profile || user?.suggestion || {};
  const name = profile.displayName || (user ? user.email?.split('@')[0] || 'Learner' : 'Guest learner');
  const [displayName, setDisplayName] = useState(name);
  const [deleting, setDeleting] = useState(false);
  const [confirmation, setConfirmation] = useState('');
  const save = useSubmit(async () => {
    await api('/profile', {
      method: 'PUT',
      data: {
        ...profile,
        displayName
      }
    });
    await refreshSession();
    notify('Profile saved.');
  });
  const remove = useSubmit(async () => {
    await api('/account', {
      method: 'DELETE',
      data: {
        confirmation
      }
    });
    window.location.assign('/app/today');
  });
  return <Box sx={{
    display: "flex",
    flexDirection: "column",
    gap: 3
  }}><Paper component="section" elevation={0} sx={{
      minWidth: 0,
      border: 1,
      borderColor: "divider",
      borderRadius: 2,
      bgcolor: "background.paper",
      p: {
        xs: 2,
        md: 3
      }
    }}><Box component="form" onSubmit={save.submit} className="st-account-form"><Box className="st-profile-heading"><Avatar className="st-avatar" sx={{
            bgcolor: "workspace.accentBackground",
            color: "primary.main"
          }}>{name.split(/\s+/).slice(0, 2).map(word => word[0]).join('').toUpperCase()}</Avatar><Box><Typography component="h2" variant="inherit">{name}</Typography><Typography component="p" variant="inherit">{user?.email || 'Your personal workspace on this browser'}</Typography></Box>{user?.profile ? <MuiButton variant="contained" disabled={save.pending || displayName.trim().length < 2} type="submit" sx={{
            gridColumn: {
              xs: "1/-1",
              md: "auto"
            },
            width: {
              xs: "100%",
              md: "auto"
            },
            mb: {
              xs: 1.5,
              md: 0
            }
          }}>{save.pending ? 'Saving…' : 'Save profile'}</MuiButton> : <MuiButton component={RouterLink} to={user ? '/app/profile' : '/login'} variant="contained" sx={{
            gridColumn: {
              xs: "1/-1",
              md: "auto"
            },
            width: {
              xs: "100%",
              md: "auto"
            },
            mb: {
              xs: 1.5,
              md: 0
            }
          }}>{user ? 'Set up profile' : 'Sign in'}</MuiButton>}</Box>
      <Box sx={{
          display: "grid",
          gridTemplateColumns: {
            xs: "minmax(0,1fr)",
            sm: "repeat(2,minmax(0,1fr))"
          },
          gap: 2,
          gridColumn: "1/-1"
        }}><TextField value={displayName} onChange={event => setDisplayName(event.target.value)} required autoComplete="name" slotProps={{
            htmlInput: {
              "minLength": 2,
              "maxLength": 80,
              "aria-label": "Display name"
            },
            input: {
              readOnly: !user?.profile
            }
          }} label="Display name" fullWidth={true} size="small" sx={[{
            minWidth: 0
          }, {
            minWidth: 0
          }]} /><TextField type={user ? 'email' : 'text'} value={user?.email || 'Sign in to add your email'} autoComplete="email" label="Email address" fullWidth={true} size="small" slotProps={{
            htmlInput: {
              "aria-label": "Email address"
            },
            input: {
              readOnly: true
            }
          }} sx={[{
            minWidth: 0
          }, {
            minWidth: 0
          }]} /></Box>{save.error ? <Alert severity="error" className="error">{save.error}</Alert> : null}</Box></Paper>
    <Paper component="section" elevation={0} className="st-account-row" sx={{
      minWidth: 0,
      border: 1,
      borderColor: "divider",
      borderRadius: 2,
      bgcolor: "background.paper",
      p: {
        xs: 2,
        md: 3
      }
    }}><Box><Typography component="h2" variant="inherit">Export learning data</Typography><Typography component="p" variant="inherit">Download your learning plans, Knowledge Vault notes, highlights, and Smart Revision decks as JSON.</Typography></Box><MuiButton variant="outlined" type="button" onClick={() => {
        downloadJSON('devorbit-workspace.json', state);
        notify('Workspace export downloaded.');
      }}><MuiIcon baseClassName="material-symbols-outlined" className="st-symbol" aria-hidden="true">{'download'}</MuiIcon>Export data</MuiButton></Paper>
    {user && guestTransfer && <GuestProgressTransfer transfer={guestTransfer} />}
    <Paper component="section" elevation={0} className="st-account-row st-delete-card" sx={{
      minWidth: 0,
      border: 1,
      borderColor: "divider",
      borderRadius: 2,
      bgcolor: "background.paper",
      p: {
        xs: 2,
        md: 3
      }
    }}><Box><Typography component="h2" variant="inherit">Delete account</Typography><Typography component="p" variant="inherit">Permanently delete your DevOrbit account, learning plans, and all saved notes. This action cannot be undone.</Typography></Box><MuiButton variant="contained" type="button" disabled={!user || !config.accountDeletion} onClick={() => setDeleting(true)} color="error">Delete account</MuiButton>{!user && <Typography component="small" variant="inherit" className="st-account-hint">Sign in to manage your account.</Typography>}{user && !config.accountDeletion && <Typography component="small" variant="inherit" className="st-account-hint">Account deletion is unavailable in this workspace.</Typography>}</Paper>
    {deleting && <MuiDialog open disablePortal onClose={() => {
      if (!remove.pending) setDeleting(false);
    }} slotProps={{
      paper: {
        "aria-label": "Delete account",
        className: 'st-dialog'
      }
    }} aria-labelledby={"settings-dialog-1"}>
      <DialogTitle component="header" sx={{
        p: 0
      }} id={"settings-dialog-1-heading"}><Typography component="h2" variant="inherit" id={"settings-dialog-1"}>{"Delete account"}</Typography><IconButton aria-label="Close dialog" onClick={() => {
          if (!remove.pending) setDeleting(false);
        }}><MuiIcon aria-hidden="true" className="st-symbol">{'close'}</MuiIcon></IconButton></DialogTitle>
      <Typography component="p" variant="inherit">This permanently removes your identity, workspace, publications, and community records.</Typography><Box component="form" onSubmit={remove.submit}><TextField value={confirmation} onChange={event => setConfirmation(event.target.value)} autoComplete="off" label="Type DELETE to confirm" fullWidth={true} size="small" slotProps={{
          htmlInput: {
            "aria-label": "Type DELETE to confirm"
          }
        }} sx={[{
          minWidth: 0
        }, {
          minWidth: 0
        }]} />{remove.error ? <Alert severity="error" className="error">{remove.error}</Alert> : null}<Box sx={{
          display: "flex",
          alignItems: "center",
          gap: 1,
          flexWrap: "wrap"
        }}><MuiButton variant="outlined" type="button" disabled={remove.pending} onClick={() => setDeleting(false)}>Cancel</MuiButton><MuiButton variant="contained" disabled={confirmation !== 'DELETE' || remove.pending} type="submit" color="error">{remove.pending ? 'Deleting…' : 'Permanently delete account'}</MuiButton></Box></Box>
    </MuiDialog>}
  </Box>;
}
function Plans({
  cycle,
  setCycle,
  onCheckout
}) {
  const {
    user,
    notify
  } = useApp();
  const remote = useRemote(user ? '/article-ai/access' : null);
  const pro = remote.data?.pro ?? false;
  const credits = remote.data?.credits || {
    total: 0,
    used: 0,
    remaining: 0
  };
  return <Box sx={{
    display: "flex",
    flexDirection: "column",
    gap: 3
  }}><Paper component="section" elevation={0} className="st-credits" sx={{
      minWidth: 0,
      border: 1,
      borderColor: "divider",
      borderRadius: 2,
      bgcolor: "background.paper",
      p: {
        xs: 2,
        md: 3
      }
    }}><Box className="st-credit-copy"><Box className="st-credit-label"><MuiChip size="small" label={<> {pro ? 'Pro account' : 'Free account'}</>} /><Box component="span" className="st-mono">{pro ? 'Contextual AI enabled' : 'Contextual AI requires Pro'}</Box></Box><Box className="st-credit-title"><Typography component="h2" variant="inherit"><Box component="span" className="st-desktop">{credits.remaining} AI credits remaining</Box><Box component="span" className="st-mobile">{credits.remaining} AI credits left</Box></Typography><Box component="span" className="st-mono"><Box component="span" className="st-desktop">Total: {credits.total} · Used: {credits.used}{credits.resetAt && ' · Resets ' + new Date(credits.resetAt).toLocaleDateString(undefined, {
                day: '2-digit',
                month: 'short',
                year: 'numeric'
              })}</Box><Box component="span" className="st-mobile">{credits.used} / {credits.total} used</Box></Box></Box><LinearProgress variant="determinate" value={credits.remaining * 100 / credits.total || 1} aria-label="AI credits remaining" sx={{
          my: 1.5,
          maxWidth: 448,
          height: 8,
          borderRadius: 1
        }} /><Typography component="p" variant="inherit"><Box component="span" className="st-desktop">1 credit per successful Contextual AI response in Tech Feed Article Reader, code explanations, and Smart Revision deck generation.</Box><Box component="span" className="st-mobile">Contextual AI in Article Reader requires Pro. 1 credit = 1 AI response.</Box></Typography></Box><Box sx={{
        display: "flex",
        alignItems: "center",
        gap: 1,
        flexWrap: "wrap"
      }}><MuiButton variant="outlined" type="button" disabled={remote.loading} onClick={() => {
          if (user) remote.refresh();else notify('Sign in to view your account credits.');
        }}><MuiIcon baseClassName="material-symbols-outlined" className="st-symbol" aria-hidden="true">{'refresh'}</MuiIcon>{remote.loading ? 'Refreshing…' : 'Refresh credits'}</MuiButton>{!pro && <MuiButton variant="contained" type="button" onClick={onCheckout}><MuiIcon baseClassName="material-symbols-outlined" className="st-symbol" aria-hidden="true">{'auto_awesome'}</MuiIcon>Subscribe to Pro</MuiButton>}</Box>{remote.error ? <Alert severity="error" className="error">{remote.error}</Alert> : null}</Paper>
    <Box component="section" className="st-plans-section"><Box component="header" className="st-section-heading" sx={{ "@media(max-width:520px)": { flexDirection: "column", "&.st-section-heading": { alignItems: "stretch" }, "& .MuiToggleButton-root": { flex: 1, whiteSpace: "nowrap" } } }}><Box><Typography component="h2" variant="inherit">Choose your plan</Typography><Typography component="p" variant="inherit">Unlock Contextual AI across articles, code snippets, and revision decks.</Typography></Box><ToggleButtonGroup exclusive className="st-cycle" aria-label="Billing cycle" value={cycle} onChange={(_, value) => {
          if (value !== null) setCycle(value);
        }}>
      {['Monthly', 'Annual'].map(value => <ToggleButton value={value} key={value} type="button">
        {value}{value === 'Annual' && <Box component="span" className="st-savings">Save 33%</Box>}
      </ToggleButton>)}
    </ToggleButtonGroup></Box><Box className="st-grid st-plan-grid">
      <Paper component="section" elevation={0} className="st-free-plan" sx={{
          minWidth: 0,
          border: 1,
          borderColor: "divider",
          borderRadius: 2,
          bgcolor: "background.paper",
          p: {
            xs: 2,
            md: 3
          }
        }}><Box sx={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 1.5,
            flexWrap: "wrap"
          }}><Typography component="h3" variant="inherit">Free<Box component="span" className="st-mobile"> · $0/mo</Box></Typography><MuiChip label={pro ? 'Free plan' : <><Box component="span" className="st-desktop">Current plan</Box><Box component="span" className="st-mobile">Active</Box></>} size="small" variant="outlined" color="default" /></Box><Typography component="p" variant="inherit"><Box component="span" className="st-desktop">Core learning plans, roadmaps, and manual tracking.</Box><Box component="span" className="st-mobile">Unlimited Learning Plans, Roadmaps, Library, Tech Feed, and LeetCode & GitHub profile links. 0 AI credits.</Box></Typography><Box className="st-price">$0 <Box component="span">/ month</Box></Box><List component="ul">{planFeatures.free.map(feature => <ListItem component="li" key={feature} sx={{
              gap: 1.25,
              alignItems: "flex-start",
              px: 0
            }}><MuiIcon baseClassName="material-symbols-outlined" className="st-symbol" aria-hidden="true">{'check_circle'}</MuiIcon>{feature}</ListItem>)}<ListItem component="li" className="st-muted" sx={{
              gap: 1.25,
              alignItems: "flex-start",
              px: 0
            }}><MuiIcon baseClassName="material-symbols-outlined" className="st-symbol" aria-hidden="true">{'lock'}</MuiIcon>0 Contextual AI credits (Ask AI locked)</ListItem></List><MuiButton variant="outlined" type="button" disabled={!pro} onClick={() => notify('Contact your workspace administrator to change your existing plan.')} sx={[{
            mt: "auto"
          }, {
            width: "100%",
            mt: "auto"
          }]}>{pro ? 'Manage plan' : 'Active plan'}</MuiButton></Paper>
      <Paper component="section" elevation={0} className="st-pro-plan" sx={{
          minWidth: 0,
          border: 1,
          borderColor: "divider",
          borderRadius: 2,
          bgcolor: "background.paper",
          p: {
            xs: 2,
            md: 3
          }
        }}><Box sx={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 1.5,
            flexWrap: "wrap"
          }}><Typography component="h3" variant="inherit">DevOrbit Pro</Typography><MuiChip size="small" label={<> Recommended</>} color="primary" /></Box><Typography component="p" variant="inherit" className="st-desktop">Full Contextual AI assistant and automated revision workflows.</Typography><Box className="st-price">${cycle === 'Annual' ? 8 : 12} <Box component="span">/ month{cycle === 'Annual' ? ' · billed $96/yr' : ' · billed monthly'}</Box></Box><List component="ul">{planFeatures.pro.map((feature, index) => <ListItem component="li" key={feature} sx={{
              gap: 1.25,
              alignItems: "flex-start",
              px: 0
            }}><MuiIcon baseClassName="material-symbols-outlined" className="st-symbol" aria-hidden="true">{index === 0 ? 'auto_awesome' : 'check_circle'}</MuiIcon>{feature}</ListItem>)}</List><MuiButton variant="contained" type="button" onClick={pro ? () => notify('Your Pro access is active. Contact your workspace administrator for billing changes.') : onCheckout} sx={{
            width: "100%",
            mt: "auto"
          }}><MuiIcon baseClassName="material-symbols-outlined" className="st-symbol" aria-hidden="true">{'workspace_premium'}</MuiIcon>{pro ? 'Manage Pro plan' : 'Start 7-day free trial'}</MuiButton><Typography component="p" variant="inherit" className="st-plan-note">Cancel anytime · Instant access to 300 AI credits</Typography></Paper>
    </Box></Box>
    <Paper component="section" elevation={0} className="st-topups" sx={{
      minWidth: 0,
      border: 1,
      borderColor: "divider",
      borderRadius: 2,
      bgcolor: "background.paper",
      p: {
        xs: 2,
        md: 3
      }
    }}><Box sx={{
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        gap: 1.5,
        flexWrap: "wrap"
      }}><Box><Typography component="h2" variant="inherit"><Box component="span" className="st-desktop">Need extra AI credits?</Box><Box component="span" className="st-mobile">Extra AI credits</Box></Typography><Typography component="p" variant="inherit">Available on Pro plans. Top-up credits never expire while your subscription is active.</Typography></Box><Box component="span" className="st-mono"><Box component="span" className="st-desktop">1 credit = 1 AI response</Box><Box component="span" className="st-mobile">Pro only</Box></Box></Box><Box className="st-pack-grid">{creditPacks.map(([count, price]) => <Box className="st-pack" key={count}><Box><Typography component="strong" variant="inherit">+{count} credits</Typography><Box component="span" className="st-mono">${price} one-time</Box></Box><MuiButton variant="outlined" type="button" onClick={() => onCheckout(count)}>Add pack</MuiButton></Box>)}</Box></Paper>
  </Box>;
}
function Checkout({
  cycle,
  setCycle,
  onBack,
  pack
}) {
  const {
    user
  } = useApp();
  const [method, setMethod] = useState('Card');
  const [notice, setNotice] = useState('');
  return <Box className="st-checkout"><MuiButton sx={{ mb: 2 }} variant="outlined" type="button" onClick={onBack}><MuiIcon baseClassName="material-symbols-outlined" className="st-symbol" aria-hidden="true">{'arrow_back'}</MuiIcon>Back to Plan & AI Credits</MuiButton><Box component="header" className="st-heading"><Typography component="h1" variant="inherit">{pack ? `Add ${pack} AI credits` : 'Upgrade to DevOrbit Pro'}</Typography><Typography component="p" variant="inherit">{pack ? 'Top up your Contextual AI balance.' : 'Start your 7-day free trial and unlock 300 monthly AI credits immediately.'}</Typography></Box><Alert severity="info">Checkout preview · Payments are not configured.</Alert><Box className="st-checkout-grid"><Box sx={{
        display: "flex",
        flexDirection: "column",
        gap: 3
      }}><Paper component="section" elevation={0} sx={{
          minWidth: 0,
          border: 1,
          borderColor: "divider",
          borderRadius: 2,
          bgcolor: "background.paper",
          p: {
            xs: 2,
            md: 3
          }
        }}><Typography component="h2" variant="inherit">1. Billing cycle</Typography><Box className="st-billing-options" sx={{ "&.st-billing-options": { gridTemplateColumns: "repeat(auto-fit,minmax(min(100%,145px),1fr))" } }}>{['Annual', 'Monthly'].map(value => <ToggleButton value="toggle" type="button" className={"" + (cycle === value ? "" : '')} key={value} selected={cycle === value} onClick={() => setCycle(value)} sx={{
              display: "flex",
              flexDirection: "column",
              alignItems: "stretch",
              textAlign: "left",
              p: 2,
              gap: 1
            }}><Box component="span" sx={{ display: "flex", flexWrap: "wrap", gap: 1, alignItems: "center" }}>{value}{value === 'Annual' && <MuiChip size="small" label={<> Save 33%</>} color="success" />}</Box><Typography component="small" variant="inherit" className="st-mono">{value === 'Annual' ? '$8/mo · billed $96/yr' : '$12/mo · billed monthly'}</Typography></ToggleButton>)}</Box></Paper><Paper component="section" elevation={0} className="st-payment" sx={{
          minWidth: 0,
          border: 1,
          borderColor: "divider",
          borderRadius: 2,
          bgcolor: "background.paper",
          p: {
            xs: 2,
            md: 3
          }
        }}><Box sx={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 1.5,
            flexWrap: "wrap"
          }}><Typography component="h2" variant="inherit">2. Payment method</Typography><Box sx={{
              display: "flex",
              alignItems: "center",
              gap: 1,
              flexWrap: "wrap"
            }}>{['Card', 'UPI'].map(value => <ToggleButton value="toggle" type="button" className={"" + ("" + (method === value ? "" : ''))} key={value} selected={method === value} onClick={() => setMethod(value)}>{value}</ToggleButton>)}</Box></Box><TextField value={user?.email || ''} placeholder="you@example.com" label="Billing email" fullWidth={true} size="small" slotProps={{
            htmlInput: {
              "aria-label": "Billing email"
            },
            input: {
              readOnly: true
            }
          }} sx={[{
            minWidth: 0
          }, {
            minWidth: 0
          }]} />{method === 'Card' ? <><TextField placeholder="Name on card" label="Cardholder name" fullWidth={true} size="small" slotProps={{
              htmlInput: {
                "aria-label": "Cardholder name"
              },
              input: {
                readOnly: true
              }
            }} sx={[{
              minWidth: 0
            }, {
              minWidth: 0
            }]} /><TextField disabled placeholder="4242 •••• •••• 4242" label="Card number" fullWidth={true} size="small" slotProps={{
              htmlInput: {
                "aria-label": "Card number"
              }
            }} sx={[{
              minWidth: 0
            }, {
              minWidth: 0
            }]} /><Box sx={{
              display: "grid",
              gridTemplateColumns: "repeat(2,minmax(0,1fr))",
              gap: 2
            }}><TextField disabled placeholder="MM / YY" label="Expiry" fullWidth={true} size="small" slotProps={{
                htmlInput: {
                  "aria-label": "Expiry"
                }
              }} sx={[{
                minWidth: 0
              }, {
                minWidth: 0
              }]} /><TextField disabled placeholder="123" label="CVC" fullWidth={true} size="small" slotProps={{
                htmlInput: {
                  "aria-label": "CVC"
                }
              }} sx={[{
                minWidth: 0
              }, {
                minWidth: 0
              }]} /></Box></> : <TextField disabled placeholder="yourname@bank" label="UPI ID" fullWidth={true} size="small" slotProps={{
            htmlInput: {
              "aria-label": "UPI ID"
            }
          }} sx={[{
            minWidth: 0
          }, {
            minWidth: 0
          }]} />}<Typography component="small" variant="inherit">Payment fields are disabled in this preview.</Typography></Paper></Box><Paper component="section" elevation={0} className="st-order" sx={{
        minWidth: 0,
        border: 1,
        borderColor: "divider",
        borderRadius: 2,
        bgcolor: "background.paper",
        p: {
          xs: 2,
          md: 3
        }
      }}><Box sx={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 1.5,
          flexWrap: "wrap"
        }}><Box><Typography component="h2" variant="inherit">{pack ? `+${pack} AI credits` : `DevOrbit Pro (${cycle})`}</Typography><Typography component="p" variant="inherit">{pack ? 'One-time credit pack' : '7-day free trial included'}</Typography></Box><Box component="span" className="st-mono">${pack ? creditPacks.find(([count]) => count === pack)?.[1] : cycle === 'Annual' ? '96.00 / yr' : '12.00 / mo'}</Box></Box><Box className="st-order-lines"><Box><Box component="span">{pack ? 'Extra AI credits' : 'Monthly AI credits'}</Box><Box component="span" className="st-mono">{pack || '300 / month'}</Box></Box>{!pack && <Box><Box component="span">7-day trial discount</Box><Box component="span" className="st-savings">-${cycle === 'Annual' ? '96.00' : '12.00'}</Box></Box>}</Box><Box sx={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 1.5,
          flexWrap: "wrap"
        }}><Typography component="strong" variant="inherit">Due today</Typography><Box component="span" className="st-price">${pack ? creditPacks.find(([count]) => count === pack)?.[1] + '.00' : '0.00'}</Box></Box><Typography component="p" variant="inherit">{pack ? 'Credit packs are available with an active Pro subscription.' : `After your trial, the selected plan is $${cycle === 'Annual' ? '96.00/year' : '12.00/month'}. Cancel anytime in Settings.`}</Typography><MuiButton variant="contained" type="button" onClick={() => setNotice(checkoutPreviewNotice)}><MuiIcon baseClassName="material-symbols-outlined" className="st-symbol" aria-hidden="true">{'auto_awesome'}</MuiIcon>{pack ? 'Add credit pack' : 'Start 7-day free trial'}</MuiButton>{notice && <Alert role="status" severity="info">{notice}</Alert>}</Paper></Box></Box>;
}
function About() {
  const { theme } = useApp();
  const [dialog, setDialog] = useState('');
  const [feedback, setFeedback] = useState('');
  const [copied, setCopied] = useState(false);
  const [copyError, setCopyError] = useState('');
  return <Box sx={{
    display: "flex",
    flexDirection: "column",
    gap: 3
  }}><Paper component="section" elevation={0} className="st-about-hero" sx={{
      minWidth: 0,
      border: 1,
      borderColor: "divider",
      borderRadius: 2,
      bgcolor: "background.paper",
      p: {
        xs: 2,
        md: 3
      }
    }}><Box component="svg" className="brand-mark" viewBox="0 0 100 72" aria-hidden="true" width={48} height={48}><path d={logoPath} fill={momentum[theme].mark} /></Box><Box><Box sx={{
          display: "flex",
          alignItems: "center",
          gap: 1,
          flexWrap: "wrap"
        }}><Typography component="h2" variant="inherit"><Box component="span" className="st-desktop">Your entire developer universe.</Box><Box component="span" className="st-mobile">Your entire<br />developer universe.</Box></Typography><MuiChip size="small" label={<> v{appVersion}</>} color="primary" /></Box><Typography component="p" variant="inherit"><Box component="span" className="st-desktop">Stop scattering your growth across browser tabs, half-finished playlists, and forgotten notes. DevOrbit brings your study plans, roadmaps, coding streaks, technical reading, and contextual AI into one calm workspace.</Box><Box component="span" className="st-mobile">Stop scattering your growth across tabs and playlists. DevOrbit unites your study plans, roadmaps, coding streaks, technical reading, and contextual AI into one calm workspace.</Box></Typography></Box><Box sx={{
        display: "flex",
        alignItems: "center",
        gap: 1,
        flexWrap: "wrap"
      }}><MuiButton variant="outlined" type="button" onClick={() => setDialog('Release notes')}><MuiIcon baseClassName="material-symbols-outlined" className="st-symbol" aria-hidden="true">{'new_releases'}</MuiIcon>Release notes</MuiButton><MuiButton variant="contained" type="button" onClick={() => setDialog('Send feedback')}><MuiIcon baseClassName="material-symbols-outlined" className="st-symbol" aria-hidden="true">{'rate_review'}</MuiIcon>Send feedback</MuiButton></Box></Paper>
    <Box className="st-grid">{[['rocket_launch', 'Our mission', settingsMission, settingsMobileMission], ['explore', 'Our vision', settingsVision, settingsMobileVision]].map(([icon, title, copy, mobileCopy]) => <Paper component="section" elevation={0} className="st-mission" key={title} sx={{
        minWidth: 0,
        border: 1,
        borderColor: "divider",
        borderRadius: 2,
        bgcolor: "background.paper",
        p: {
          xs: 2,
          md: 3
        }
      }}><Box sx={{
          display: "flex",
          alignItems: "center",
          gap: 1,
          flexWrap: "wrap"
        }}><Avatar aria-hidden="true" className="st-icon-tile" sx={{
            bgcolor: "workspace.accentBackground",
            color: "primary.main"
          }}><MuiIcon baseClassName="material-symbols-outlined" className="st-symbol" aria-hidden="true">{icon}</MuiIcon></Avatar><Typography component="h2" variant="inherit">{title}</Typography></Box><Typography component="p" variant="inherit"><Box component="span" className="st-desktop">{copy}</Box><Box component="span" className="st-mobile">{mobileCopy}</Box></Typography></Paper>)}</Box>
    <Box component="section" className="st-workspace-features"><Typography component="h2" variant="inherit">What powers your workspace</Typography><Box className="st-grid">{workspaceFeatures.map(([icon, title, copy, to], index) => <Paper component={RouterLink} to={to} key={title} className="st-feature" sx={{
          minWidth: 0,
          border: 1,
          borderColor: "divider",
          borderRadius: 2,
          bgcolor: "background.paper",
          p: {
            xs: 2,
            md: 3
          }
        }} elevation={0}><Avatar aria-hidden="true" className="st-icon-tile" sx={{
            bgcolor: "workspace.accentBackground",
            color: "primary.main"
          }}><MuiIcon baseClassName="material-symbols-outlined" className="st-symbol" aria-hidden="true">{icon}</MuiIcon></Avatar><Box><Typography component="h3" variant="inherit"><Box component="span" className="st-desktop">{title}</Box><Box component="span" className="st-mobile">{settingsMobileFeatures[index]}</Box></Typography><Typography component="p" variant="inherit">{copy}</Typography></Box></Paper>)}</Box></Box>
    <Box component="footer" className="st-about-footer"><Box component="span" className="st-mono">DevOrbit v{appVersion} · Built for focused engineers</Box><Box>{['Changelog', 'Privacy Policy', 'Terms of Service'].map(title => <MuiButton type="button" key={title} onClick={() => setDialog(title)}>{title}</MuiButton>)}</Box></Box>
    {dialog && <MuiDialog open disablePortal onClose={() => setDialog('')} slotProps={{
      paper: {
        "aria-label": dialog,
        className: 'st-dialog'
      }
    }} aria-labelledby={"settings-dialog-2"}>
      <DialogTitle component="header" sx={{
        p: 0
      }} id={"settings-dialog-2-heading"}><Typography component="h2" variant="inherit" id={"settings-dialog-2"}>{dialog}</Typography><IconButton aria-label="Close dialog" onClick={() => setDialog('')}><MuiIcon aria-hidden="true" className="st-symbol">{'close'}</MuiIcon></IconButton></DialogTitle>
      {dialog === 'Send feedback' ? <><Typography component="p" variant="inherit">Write your feedback and copy it to share with your workspace administrator.</Typography><TextField multiline value={feedback} onChange={event => {
          setFeedback(event.target.value);
          setCopied(false);
        }} rows={5} slotProps={{
          htmlInput: {
            "maxLength": 3000,
            "aria-label": "Your feedback"
          }
        }} label="Your feedback" fullWidth={true} size="small" sx={[{
          minWidth: 0
        }, {
          minWidth: 0
        }]} /><MuiButton variant="contained" type="button" disabled={!feedback.trim()} onClick={async () => {
          try {
            await navigator.clipboard.writeText(feedback);
            setCopied(true);
            setCopyError('');
          } catch {
            setCopyError('Clipboard unavailable. Select and copy your feedback manually.');
          }
        }}>{copied ? 'Copied' : 'Copy feedback'}</MuiButton>{copyError ? <Alert severity="error" className="error">{copyError}</Alert> : null}</> : ['Changelog', 'Release notes'].includes(dialog) ? <><Typography component="p" variant="inherit">DevOrbit v{appVersion}</Typography><List component="ul"><ListItem component="li" sx={{
            gap: 1.25,
            alignItems: "flex-start",
            px: 0
          }}>Dedicated settings for your plan, account, preferences, and connectors.</ListItem><ListItem component="li" sx={{
            gap: 1.25,
            alignItems: "flex-start",
            px: 0
          }}>Contextual article explanations with account credit tracking.</ListItem><ListItem component="li" sx={{
            gap: 1.25,
            alignItems: "flex-start",
            px: 0
          }}>Learning plans, roadmaps, a personal library, and spaced revision.</ListItem></List></> : <Typography component="p" variant="inherit">{dialog === 'Privacy Policy' ? 'Guest progress is saved in this browser. Signed-in progress is stored with your account. You can export your learning data from Account settings. Contact your workspace administrator for the full privacy policy.' : 'Contact your workspace administrator for the terms that apply to your DevOrbit workspace. Subscription checkout is currently a preview and does not create a paid agreement.'}</Typography>}
    </MuiDialog>}
  </Box>;
}
export default function SettingsDesign() {
  const [params, setParams] = useSearchParams();
  const requested = params.get('tab');
  const tab = settingsSections.some(([name]) => name === requested) ? requested : 'Plan & AI Credits';
  const checkout = params.get('view') === 'checkout';
  const pack = creditPacks.some(([count]) => count === Number(params.get('pack'))) ? Number(params.get('pack')) : null;
  const [cycle, setCycle] = useState('Annual');
  const tabRefs = useRef({});
  useEffect(() => {
    tabRefs.current[tab]?.scrollIntoView({
      block: 'nearest',
      inline: 'nearest'
    });
  }, [tab]);
  const selectTab = value => {
    setParams({
      tab: value
    });
  };
  const openCheckout = count => {
    setParams({
      tab: 'Plan & AI Credits',
      view: 'checkout',
      ...(typeof count === 'number' ? {
        pack: String(count)
      } : {})
    });
    window.scrollTo(0, 0);
  };
  return <Box className="settings-design">{checkout ? <Checkout cycle={cycle} setCycle={setCycle} onBack={() => selectTab('Plan & AI Credits')} pack={pack} /> : <><Box component="header" className="st-heading"><Typography component="h1" variant="inherit">Settings</Typography><Typography component="p" variant="inherit">{settingsDescriptions[tab]}</Typography></Box><Tabs className="st-tabs" aria-label="Settings sections" value={tab} onChange={(_, value) => selectTab(value)} selectionFollowsFocus variant="scrollable" scrollButtons="auto" allowScrollButtonsMobile sx={{
        "& .MuiTabs-scrollButtons": { width: 28 },
        minHeight: 44,
        "& .MuiTab-root": {
          minHeight: 44,
          px: {
            xs: 1.5,
            md: 2
          },
          fontSize: {
            xs: 12,
            md: 14
          }
        }
      }}>
      {settingsSections.map(([name, icon], index) => <Tab key={name} value={name} id={'st-tab-' + index} aria-controls="st-tab-content" ref={element => {
          tabRefs.current[name] = element;
        }} icon={<MuiIcon aria-hidden="true" className="st-symbol">{icon}</MuiIcon>} iconPosition="start" label={name} />)}
    </Tabs><Box id="st-tab-content" role="tabpanel" aria-labelledby={'st-tab-' + settingsSections.findIndex(([name]) => name === tab)} key={tab}>{tab === 'Connectors' ? <Box className="st-grid"><Connector provider="leetcode" /><Connector provider="github" /></Box> : tab === 'Preferences' ? <Preferences /> : tab === 'Account' ? <Account /> : tab === 'About' ? <About /> : <Plans cycle={cycle} setCycle={setCycle} onCheckout={openCheckout} />}</Box></>}</Box>;
}
