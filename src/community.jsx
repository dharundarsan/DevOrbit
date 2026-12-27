import { Avatar, Table, TableBody, TableCell, TableContainer, TableHead, TableRow, Alert, Box, FormControl, FormLabel, InputBase, Button as MuiButton, Chip as MuiChip, Icon as MuiIcon, Link as MuiLink, Paper, Radio, Skeleton, ToggleButton, ToggleButtonGroup, Typography } from '@mui/material';
import { useEffect, useRef, useState } from 'react';
import { Link as RouterLink, useLocation, useNavigate } from 'react-router-dom';

import { api, dateText, useApp, useRemote, useSubmit } from './ui.jsx';

export function Friends() {
  const { user, notify, confirm } = useApp();
  const [tab, setTab] = useState('Discover');
  const [query, setQuery] = useState('');
  const [search, setSearch] = useState('');
  const data = useRemote(user?.profile ? '/developers?' + new URLSearchParams({ q: search }) : null, { poll: 15000 });
  const update = useSubmit(async event => {
    const values = Object.fromEntries(new FormData(event.currentTarget, event.nativeEvent.submitter));
    if (['remove', 'block'].includes(values.action) && !await confirm(values.action === 'block' ? 'Block this developer?' : 'Remove this friendship?')) return;
    await api('/relationships', { method: 'POST', data: values });
    notify({ request: 'Friend request sent.', accept: 'Friend request accepted.', remove: 'Friendship removed.', block: 'Developer blocked.', unblock: 'Developer unblocked.' }[values.action] || 'Request updated.');
    data.refresh();
  });
  return <> <Box component="header" className="page-heading"><Box><Typography component="div" variant="inherit" className="eyebrow">{"Community"}</Typography><Typography component="h1" variant="inherit">{"Friends & developers"}</Typography><Typography component="p" variant="inherit">{"Find people to learn with and invite friends to a challenge."}</Typography></Box></Box>
    {!user ? <Paper component="section" elevation={0} className="panel"><Box className="empty"><Typography component="strong" variant="inherit">{"Sign in to continue"}</Typography><Typography component="p" variant="inherit">{"Verified accounts can connect with other developers and compete in live matches."}</Typography>{<MuiButton variant="contained" component={RouterLink} to="/login" className="button primary">Sign in <MuiIcon aria-hidden="true" sx={{ fontSize: 15 }}>{'arrow_forward'}</MuiIcon></MuiButton>}</Box></Paper> : !user.profile ? <Paper component="section" elevation={0} className="panel"><Box className="empty"><Box className="empty-icon"><MuiIcon aria-hidden="true" sx={{ fontSize: 22 }}>{"group"}</MuiIcon></Box><Typography component="strong" variant="inherit">{"Set up your profile"}</Typography><Typography component="p" variant="inherit">{"Choose your display name, unique handle and privacy settings to continue."}</Typography>{<MuiButton variant="contained" className="button primary" component={RouterLink} to="/app/profile">Create profile <MuiIcon aria-hidden="true" sx={{ fontSize: 15 }}>{'arrow_forward'}</MuiIcon></MuiButton>}</Box></Paper> : <><Box className="stack">
      <ToggleButtonGroup exclusive aria-label="Filter" className="tabs" value={tab} onChange={(_, next) => { if (next !== null) (setTab)(next); }}>{(['Discover', 'Friends', 'Requests', 'Blocked']).map(item => { const [key, label] = Array.isArray(item) ? item : [item, item]; return <ToggleButton key={key} value={key} className={key === tab ? "tab selected" : "tab"}>{label}</ToggleButton>; })}</ToggleButtonGroup>
      {tab === 'Discover' && <Box component="form" className="filter-row" onSubmit={event => { event.preventDefault(); setSearch(query.trim()); }}><FormLabel component="label" className="search-field"><MuiIcon aria-hidden="true" sx={{ fontSize: 16 }}>{'search'}</MuiIcon><InputBase placeholder="Search handles, names or stacks…" value={query} onChange={e => setQuery(e.target.value)} slotProps={{ input: { "aria-label": "Find developers" } }} /></FormLabel><MuiButton variant="outlined" className="button" type="submit">Search</MuiButton></Box>}
      {update.error ? <Alert severity="error" className="error">{update.error}</Alert> : null}
      <> {(data).loading && !(data).data ? <Skeleton variant="rounded" animation="wave" height={70} role="status" aria-label="Loading" /> : <>{(data).error && <Alert severity="error" className="error" action={data.refresh ? <MuiButton color="inherit" onClick={data.refresh}>Retry</MuiButton> : null}>{data.error}</Alert>}{(data).data != null && (({ people, connections, blocked = [] }) => {
        const visible = tab === 'Discover' ? people : tab === 'Friends' ? connections.filter(item => item.status === 'accepted') : tab === 'Blocked' ? blocked : connections.filter(item => item.status === 'pending');
        return visible.length ? <Box className="grid three">{visible.map(person => <Paper component="section" elevation={0} className="panel resource-card" key={person.handle}>
          <Box className="row"><Avatar className="avatar large">{person.displayName[0]?.toUpperCase()}</Avatar><Box><Typography component="h2" variant="inherit">{person.displayName}</Typography><Typography component="small" variant="inherit" className="muted">@{person.handle}</Typography></Box></Box>
          <Typography component="p" variant="inherit">{person.bio || person.role}</Typography>{person.stack && <MuiChip size="small" className="badge" label={<> {person.stack}</>} />}
          <Box component="form" className="row" onSubmit={update.submit}><InputBase type="hidden" name="handle" value={person.handle} />
            {tab === 'Blocked' ? <MuiButton variant="outlined" className="button" type="submit" name="action" value="unblock" disabled={update.pending}>Unblock</MuiButton> :
            <>{person.visibility === 'public' && <MuiButton variant="outlined" className="button" component={RouterLink} to={'/developers/' + person.handle}>Profile</MuiButton>}
            {tab === 'Discover' && (!person.status ? <MuiButton variant="contained" className="button primary" type="submit" name="action" value="request" disabled={update.pending}><MuiIcon aria-hidden="true" sx={{ fontSize: 15 }}>{'person_add'}</MuiIcon> Add friend</MuiButton> : <MuiChip size="small" className="badge" label={<> {person.status === 'accepted' ? 'Friend' : 'Request pending'}</>} />)}
            {tab === 'Friends' && <><MuiButton variant="contained" className="button primary" component={RouterLink} to={'/app/battles?invite=' + encodeURIComponent(person.handle)}><MuiIcon aria-hidden="true" sx={{ fontSize: 15 }}>{'swords'}</MuiIcon> Challenge</MuiButton><MuiButton variant="outlined" className="button" type="submit" name="action" value="remove" disabled={update.pending}>Remove</MuiButton></>}
            {tab === 'Requests' && (person.direction === 'incoming' ? <><MuiButton variant="contained" className="button primary" type="submit" name="action" value="accept" disabled={update.pending}>Accept</MuiButton><MuiButton variant="outlined" className="button" type="submit" name="action" value="decline" disabled={update.pending}>Decline</MuiButton></> : <MuiButton variant="outlined" className="button" type="submit" name="action" value="cancel" disabled={update.pending}>Cancel request</MuiButton>)}
            <MuiButton variant="text" className="button text" type="submit" name="action" value="block" disabled={update.pending}><MuiIcon aria-hidden="true" sx={{ fontSize: 14 }}>{'shield'}</MuiIcon> Block</MuiButton></>}
          </Box>
        </Paper>)}</Box> : <Paper component="section" elevation={0} className="panel"><Box className="empty"><Box className="empty-icon"><MuiIcon aria-hidden="true" sx={{ fontSize: 22 }}>{"group"}</MuiIcon></Box><Typography component="strong" variant="inherit">{tab === 'Discover' ? 'No developers found' : tab === 'Friends' ? 'No friends yet' : tab === 'Blocked' ? 'No blocked developers' : 'No pending requests'}</Typography>{(tab === 'Discover' ? 'Try another search or check back when more profiles are public.' : undefined) && <Typography component="p" variant="inherit">{tab === 'Discover' ? 'Try another search or check back when more profiles are public.' : undefined}</Typography>}</Box></Paper>;
      })((data).data)}</>}</>
    </Box></>}
  </>;
}

const stateLabel = { invited: 'Invited', lobby: 'Lobby', active: 'In progress', finalized: 'Completed', expired: 'Expired', declined: 'Declined', forfeited: 'Forfeited' };

function ActiveBattle({ id }) {
  const { notify, confirm } = useApp();
  const [choices, select] = useState({});
  const [now, clock] = useState(Date.now());
  const [version, setVersion] = useState(null);
  const remote = useRemote('/battles/' + encodeURIComponent(id), { poll: 3500 });
  const match = remote.data;
  const action = useSubmit(async event => {
    const type = event.nativeEvent.submitter.value;
    if (type === 'forfeit' && !await confirm('Leave this match?')) return;
    await api('/battles/actions', { method: 'POST', data: { id, action: type, ...(type === 'submit' ? { choices: match.questions.map((_, index) => Number(choices[index])) } : {}) } });
    if (type === 'submit') notify('Answer submitted.');
    remote.refresh(); setVersion(type);
  });
  useEffect(() => {
    if (match?.state !== 'active') return;
    const timer = setInterval(() => clock(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [match?.state]);
  const seconds = match?.deadline ? Math.max(0, Math.floor((Date.parse(match.deadline) - now) / 1000)) : 0;
  return <> <Box component="header" className="page-heading"><Box><Typography component="div" variant="inherit" className="eyebrow">{"Community / Battle arena"}</Typography><Typography component="h1" variant="inherit">{match?.mode || 'Battle'}</Typography>{(match ? 'Matched with ' + match.opponent : undefined) && <Typography component="p" variant="inherit">{match ? 'Matched with ' + match.opponent : undefined}</Typography>}</Box>{<MuiButton variant="outlined" className="button" component={RouterLink} to="/app/battles">Battle history</MuiButton>}</Box>
    <> {(remote).loading && !(remote).data ? <Skeleton variant="rounded" animation="wave" height={70} role="status" aria-label="Loading" /> : <>{(remote).error && <Alert severity="error" className="error" action={remote.refresh ? <MuiButton color="inherit" onClick={remote.refresh}>Retry</MuiButton> : null}>{remote.error}</Alert>}{(remote).data != null && (item => <Box className="stack">
      <Paper component="section" elevation={0} className="panel"><Box className="between"><MuiChip size="small" className={"badge " + (item.state === 'active' ? 'green' : 'violet')} label={<> {stateLabel[item.state]}</>} />{item.state === 'active' && <MuiChip size="small" className="badge amber" label={<> <MuiIcon aria-hidden="true" sx={{ fontSize: 15 }}>{'schedule'}</MuiIcon> {Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, '0')}</>} />}</Box>
      <Box component="form" className="form-stack" onSubmit={action.submit}>
        {item.state === 'invited' && (item.incoming ? <Box className="row"><MuiButton variant="contained" className="button primary" type="submit" name="action" value="accept" disabled={action.pending}>Accept invitation</MuiButton><MuiButton variant="outlined" className="button" type="submit" name="action" value="decline" disabled={action.pending}>Decline</MuiButton></Box> : <Typography component="p" variant="inherit" className="muted">Waiting for {item.opponent} to accept the invitation.</Typography>)}
        {item.state === 'lobby' && <><Typography component="p" variant="inherit" className="muted">{item.opponent} is {item.opponentReady ? 'ready' : 'getting ready'}. The timer starts when both players are ready.</Typography><MuiButton variant="contained" className="button primary" type="submit" name="action" value="ready" disabled={item.ready || action.pending}>{item.ready ? 'Waiting for opponent' : 'I’m ready'}</MuiButton></>}
        {item.state === 'active' && (item.submitted || version === 'submit' ? <Typography component="p" variant="inherit" className="muted">Your answers are locked. Results appear when both players finish or time runs out.</Typography> :
          <>{item.questions.map((question, index) => <Box component="fieldset" className="question" key={question.prompt}><Box component="legend">{index + 1}. {question.prompt}</Box>{question.choices.map((choice, option) => <FormLabel component="label" className="checkbox-field" key={choice}><Radio size="small" name={'question-' + index} checked={choices[index] === option} onChange={() => select(values => ({ ...values, [index]: option }))} /> {choice}</FormLabel>)}</Box>)}
          <MuiButton variant="contained" className="button primary" type="submit" name="action" value="submit" disabled={Object.keys(choices).length !== item.questions.length || !seconds || action.pending}>Submit final answers</MuiButton></>)}
        {['invited', 'lobby', 'active'].includes(item.state) && <MuiButton variant="outlined" className="button danger forfeit" type="submit" name="action" value="forfeit" disabled={action.pending}>Leave match</MuiButton>}
        {action.error ? <Alert severity="error" className="error">{action.error}</Alert> : null}
      </Box></Paper>
      {item.result && <Box className="grid two"><Paper component="section" elevation={0} className="panel"><Box className="section-title"><Typography component="h2" variant="inherit">{item.result.winner ? item.result.won ? 'You won' : item.result.winner + ' won' : 'Draw'}</Typography></Box>
        <Typography component="p" variant="inherit" className="muted">{item.result.contested ? 'Both participants submitted answers.' : 'At least one participant did not submit. The match earns no competitive XP.'}</Typography>
        {item.result.scores.map((score, index) => <Box className="list-row" key={index}><Typography component="strong" variant="inherit">{score.name}</Typography><MuiChip size="small" className="badge" label={<> {score.score}/{item.questions.length}{score.elapsed != null ? ' · ' + (score.elapsed / 1000).toFixed(1) + 's' : ''}</>} /></Box>)}</Paper>
        <Paper component="section" elevation={0} className="panel"><Box className="section-title"><Typography component="h2" variant="inherit">Answer review</Typography></Box>{item.questions.map(question => <Box className="review-answer" key={question.prompt}><Typography component="strong" variant="inherit">{question.prompt}</Typography><Typography component="p" variant="inherit">{question.choices[question.correct]} · {question.explanation}</Typography></Box>)}</Paper></Box>}
    </Box>)((remote).data)}</>}</>
  </>;
}

export function Battles() {
  const { user, config, notify } = useApp();
  const location = useLocation();
  const navigate = useNavigate();
  const active = location.pathname.split('/')[3];
  const matchList = useRemote(user?.profile && !active ? '/battles' : null, { poll: 12000 });
  const [mode, setMode] = useState('Tech quiz');
  const invited = new URLSearchParams(location.search).get('invite');
  const inviteId = useRef(crypto.randomUUID());
  const invite = useSubmit(async event => {
    const handle = String(new FormData(event.currentTarget).get('handle'));
    const data = await api('/battles/actions', { method: 'POST', data: { action: 'invite', handle, mode, id: inviteId.current } });
    inviteId.current = crypto.randomUUID(); notify('Battle invitation sent.'); navigate('/app/battles/' + data.id);
  });
  if (active && user?.profile) return <ActiveBattle key={active} id={active} />;
  return <> <Box component="header" className="page-heading"><Box><Typography component="div" variant="inherit" className="eyebrow">{"Community"}</Typography><Typography component="h1" variant="inherit">{"Battle arena"}</Typography><Typography component="p" variant="inherit">{"Invite a friend and face the same timed challenge."}</Typography></Box></Box>
    <Box className="stack"><Box className="grid four">{[...(config.battleModes ?? []), { name: 'Coding duel' }].map(item => <Paper component="section" elevation={0} className="panel resource-card" key={item.name}>
      <Box component="span" className="feature-icon"><MuiIcon aria-hidden="true" sx={{ fontSize: 21 }}>{'swords'}</MuiIcon></Box><Typography component="h2" variant="inherit">{item.name}</Typography>{item.minutes ? <ToggleButton value="toggle" className={"button " + (mode === item.name ? 'selected' : '')} type="submit" selected={mode === item.name} onClick={() => setMode(item.name)}>{item.minutes} min</ToggleButton> : <MuiChip size="small" className="badge amber" label={<> Isolated judge required</>} />}
    </Paper>)}</Box>{!user ? <Paper component="section" elevation={0} className="panel"><Box className="empty"><Typography component="strong" variant="inherit">{"Sign in to continue"}</Typography><Typography component="p" variant="inherit">{"Verified accounts can connect with other developers and compete in live matches."}</Typography>{<MuiButton variant="contained" component={RouterLink} to="/login" className="button primary">Sign in <MuiIcon aria-hidden="true" sx={{ fontSize: 15 }}>{'arrow_forward'}</MuiIcon></MuiButton>}</Box></Paper> : !user.profile ? <Paper component="section" elevation={0} className="panel"><Box className="empty"><Box className="empty-icon"><MuiIcon aria-hidden="true" sx={{ fontSize: 22 }}>{"group"}</MuiIcon></Box><Typography component="strong" variant="inherit">{"Set up your profile"}</Typography><Typography component="p" variant="inherit">{"Choose your display name, unique handle and privacy settings to continue."}</Typography>{<MuiButton variant="contained" className="button primary" component={RouterLink} to="/app/profile">Create profile <MuiIcon aria-hidden="true" sx={{ fontSize: 15 }}>{'arrow_forward'}</MuiIcon></MuiButton>}</Box></Paper> : <>
      <Box className="grid two"><Paper component="section" elevation={0} className="panel"><Box className="section-title"><Typography component="h2" variant="inherit">Invite a friend</Typography></Box><Box component="form" className="form-stack" onSubmit={invite.submit}><FormControl component="label" className="field"><Typography component="span" variant="inherit">{"Friend’s DevOrbit handle"}</Typography><InputBase name="handle" defaultValue={invited || ''} required slotProps={{ input: { "minLength": 3, "maxLength": 30 } }} /></FormControl><Typography component="p" variant="inherit" className="muted">Mode: {mode}. Invitations expire after 10 minutes.</Typography>{invite.error ? <Alert severity="error" className="error">{invite.error}</Alert> : null}<MuiButton variant="contained" className="button primary" type="submit" disabled={invite.pending}>Send invitation <MuiIcon aria-hidden="true" sx={{ fontSize: 15 }}>{'arrow_forward'}</MuiIcon></MuiButton></Box></Paper>
      <Paper component="section" elevation={0} className="panel"><Box className="section-title"><Typography component="h2" variant="inherit">Match history</Typography></Box><> {(matchList).loading && !(matchList).data ? <Skeleton variant="rounded" animation="wave" height={70} role="status" aria-label="Loading" /> : <>{(matchList).error && <Alert severity="error" className="error" action={matchList.refresh ? <MuiButton color="inherit" onClick={matchList.refresh}>Retry</MuiButton> : null}>{matchList.error}</Alert>}{(matchList).data != null && (matches => matches.length ? matches.map(item => <MuiLink component={RouterLink} underline="none" className="list-row" to={'/app/battles/' + item.id} key={item.id}><Box><Typography component="strong" variant="inherit">{item.mode} · {item.opponent}</Typography><Typography component="small" variant="inherit">{dateText(item.createdAt)}</Typography></Box><MuiChip size="small" className="badge" label={<> {stateLabel[item.state]}</>} /></MuiLink>) : <Box className="empty"><Box className="empty-icon"><MuiIcon aria-hidden="true" sx={{ fontSize: 22 }}>{"flag"}</MuiIcon></Box><Typography component="strong" variant="inherit">{"No matches yet"}</Typography><Typography component="p" variant="inherit">{"Send a friend an invitation to get started."}</Typography></Box>)((matchList).data)}</>}</></Paper></Box>
    </>}</Box>
  </>;
}

export function Leaderboard() {
  const { user } = useApp();
  const [mode, setMode] = useState('Overall');
  const remote = useRemote(mode === 'Friends' && !user ? null : '/leaderboard?' + new URLSearchParams({ period: mode === 'Overall' ? 'overall' : 'weekly', scope: mode === 'Friends' ? 'friends' : 'global' }), { poll: 30000 });
  return <> <Box component="header" className="page-heading"><Box><Typography component="div" variant="inherit" className="eyebrow">{"Community"}</Typography><Typography component="h1" variant="inherit">{"Leaderboard"}</Typography><Typography component="p" variant="inherit">{"Compare eligible reading, revision and battle XP."}</Typography></Box></Box>
    <ToggleButtonGroup exclusive aria-label="Filter" className="tabs" value={mode} onChange={(_, next) => { if (next !== null) (setMode)(next); }}>{(['Overall', 'Weekly', 'Friends']).map(item => { const [key, label] = Array.isArray(item) ? item : [item, item]; return <ToggleButton key={key} value={key} className={key === mode ? "tab selected" : "tab"}>{label}</ToggleButton>; })}</ToggleButtonGroup>
    {mode === 'Friends' && !user ? <Paper component="section" elevation={0} className="panel"><Box className="empty"><Typography component="strong" variant="inherit">{"Sign in to continue"}</Typography><Typography component="p" variant="inherit">{"Sign in to see rankings among your friends."}</Typography>{<MuiButton variant="contained" component={RouterLink} to="/login" className="button primary">Sign in <MuiIcon aria-hidden="true" sx={{ fontSize: 15 }}>{'arrow_forward'}</MuiIcon></MuiButton>}</Box></Paper> : <> {(remote).loading && !(remote).data ? <Skeleton variant="rounded" animation="wave" height={70} role="status" aria-label="Loading" /> : <>{(remote).error && <Alert severity="error" className="error" action={remote.refresh ? <MuiButton color="inherit" onClick={remote.refresh}>Retry</MuiButton> : null}>{remote.error}</Alert>}{(remote).data != null && (data => <Box className="stack">
      <Paper component="section" elevation={0} className="panel"><Box className="section-title"><Typography component="h2" variant="inherit">Rankings</Typography>{data.startsAt ? <MuiChip size="small" className="badge" label={<> Week of {new Date(data.startsAt).toISOString().slice(0, 10)} UTC</>} /> : null}</Box>
        {data.items.length ? <TableContainer className="table-scroller"><Table><TableHead><TableRow><TableCell>Rank</TableCell><TableCell>Developer</TableCell><TableCell>XP</TableCell><TableCell>Wins</TableCell></TableRow></TableHead><TableBody>{data.items.map(row => <TableRow key={row.handle}><TableCell>{row.rank}</TableCell><TableCell><MuiLink component={RouterLink} underline="none" to={'/developers/' + row.handle}>{row.displayName}</MuiLink><Typography component="small" variant="inherit">@{row.handle}</Typography></TableCell><TableCell>{row.xp}</TableCell><TableCell>{row.wins}</TableCell></TableRow>)}</TableBody></Table></TableContainer> :
          <Box className="empty"><Box className="empty-icon"><MuiIcon aria-hidden="true" sx={{ fontSize: 22 }}>{"emoji_events"}</MuiIcon></Box><Typography component="strong" variant="inherit">{"No ranked results yet"}</Typography><Typography component="p" variant="inherit">{"Eligible matches from public, opted-in profiles appear here."}</Typography></Box>}</Paper>
      <Paper component="section" elevation={0} className="panel"><Box className="section-title"><Typography component="h2" variant="inherit">How XP works</Typography></Box><Typography component="p" variant="inherit" className="muted">Open a source in DevOrbit and mark it read for 5 XP per article, up to 25 XP per UTC day. Reviewing a due flashcard earns 10 XP per due cycle, up to 50 per UTC day. Tech Quiz wins earn 30 XP. Bug Hunt and System Design wins earn 40 XP. Ranked matches must be distinct and contested, with a three-win-per-pair daily cap. External coding progress counts toward personal learning.</Typography>{data.mine && <Box className="row"><MuiChip size="small" className="badge violet" label={<> Your rank: {data.mine.rank}</>} />{Object.entries(data.mine.breakdown).map(([kind, value]) => <MuiChip size="small" className="badge" label={<> {kind} · {value} XP</>} key={kind} />)}</Box>}</Paper>
    </Box>)((remote).data)}</>}</>}
  </>;
}
