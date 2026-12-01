import { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ArrowRight, Clock3, Flag, Search, Shield, Swords, Trophy, UserPlus, Users } from 'lucide-react';
import { Badge, Button, Empty, ErrorBox, Field, Page, Panel, Remote, SectionTitle, SignInPrompt, Tabs, api, dateText, useApp, useRemote, useSubmit } from './ui.jsx';

function RequiresProfile({ children }) {
  const { user } = useApp();
  if (!user) return <SignInPrompt detail="Verified accounts can connect with other developers and compete in live matches." />;
  if (!user.profile) return <Panel><Empty icon={Users} title="Set up your profile" detail="Choose your display name, unique handle and privacy settings to continue." action={<Button to="/app/profile" kind="primary">Create profile <ArrowRight size={15} /></Button>} /></Panel>;
  return children;
}

export function Friends() {
  const { user, notify } = useApp();
  const [tab, setTab] = useState('Discover');
  const [query, setQuery] = useState('');
  const [search, setSearch] = useState('');
  const data = useRemote(user?.profile ? '/developers?' + new URLSearchParams({ q: search }) : null, { poll: 15000 });
  const update = useSubmit(async event => {
    const values = Object.fromEntries(new FormData(event.currentTarget, event.nativeEvent.submitter));
    if (['remove', 'block'].includes(values.action) && !window.confirm(values.action === 'block' ? 'Block this developer?' : 'Remove this friendship?')) return;
    await api('/relationships', { method: 'POST', data: values });
    notify({ request: 'Friend request sent.', accept: 'Friend request accepted.', remove: 'Friendship removed.', block: 'Developer blocked.', unblock: 'Developer unblocked.' }[values.action] || 'Request updated.');
    data.refresh();
  });
  return <Page eyebrow="Community" title="Friends & developers" description="Find people to learn with and invite friends to a challenge.">
    <RequiresProfile><div className="stack">
      <Tabs items={['Discover', 'Friends', 'Requests', 'Blocked']} value={tab} onChange={setTab} />
      {tab === 'Discover' && <form className="filter-row" onSubmit={event => { event.preventDefault(); setSearch(query.trim()); }}><label className="search-field"><Search size={16} /><input aria-label="Find developers" placeholder="Search handles, names or stacks…" value={query} onChange={e => setQuery(e.target.value)} /></label><Button>Search</Button></form>}
      <ErrorBox error={update.error} />
      <Remote remote={data}>{({ people, connections, blocked = [] }) => {
        const visible = tab === 'Discover' ? people : tab === 'Friends' ? connections.filter(item => item.status === 'accepted') : tab === 'Blocked' ? blocked : connections.filter(item => item.status === 'pending');
        return visible.length ? <div className="grid three">{visible.map(person => <Panel key={person.handle} className="resource-card">
          <div className="row"><div className="avatar large">{person.displayName[0]?.toUpperCase()}</div><div><h2>{person.displayName}</h2><small className="muted">@{person.handle}</small></div></div>
          <p>{person.bio || person.role}</p>{person.stack && <Badge>{person.stack}</Badge>}
          <form className="row" onSubmit={update.submit}><input type="hidden" name="handle" value={person.handle} />
            {tab === 'Blocked' ? <Button name="action" value="unblock" disabled={update.pending}>Unblock</Button> :
            <>{person.visibility === 'public' && <Button to={'/developers/' + person.handle}>Profile</Button>}
            {tab === 'Discover' && (!person.status ? <Button name="action" value="request" kind="primary" disabled={update.pending}><UserPlus size={15} /> Add friend</Button> : <Badge>{person.status === 'accepted' ? 'Friend' : 'Request pending'}</Badge>)}
            {tab === 'Friends' && <><Button to={'/app/battles?invite=' + encodeURIComponent(person.handle)} kind="primary"><Swords size={15} /> Challenge</Button><Button name="action" value="remove" disabled={update.pending}>Remove</Button></>}
            {tab === 'Requests' && (person.direction === 'incoming' ? <><Button name="action" value="accept" kind="primary" disabled={update.pending}>Accept</Button><Button name="action" value="decline" disabled={update.pending}>Decline</Button></> : <Button name="action" value="cancel" disabled={update.pending}>Cancel request</Button>)}
            <Button kind="text" name="action" value="block" disabled={update.pending}><Shield size={14} /> Block</Button></>}
          </form>
        </Panel>)}</div> : <Panel><Empty icon={Users} title={tab === 'Discover' ? 'No developers found' : tab === 'Friends' ? 'No friends yet' : tab === 'Blocked' ? 'No blocked developers' : 'No pending requests'} detail={tab === 'Discover' ? 'Try another search or check back when more profiles are public.' : undefined} /></Panel>;
      }}</Remote>
    </div></RequiresProfile>
  </Page>;
}

const stateLabel = { invited: 'Invited', lobby: 'Lobby', active: 'In progress', finalized: 'Completed', expired: 'Expired', declined: 'Declined', forfeited: 'Forfeited' };

function ActiveBattle({ id }) {
  const { notify } = useApp();
  const [choices, select] = useState({});
  const [now, clock] = useState(Date.now());
  const [version, setVersion] = useState(null);
  const remote = useRemote('/battles/' + encodeURIComponent(id), { poll: 3500 });
  const match = remote.data;
  const action = useSubmit(async event => {
    const type = event.nativeEvent.submitter.value;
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
  return <Page eyebrow="Community / Battle arena" title={match?.mode || 'Battle'} description={match ? 'Matched with ' + match.opponent : undefined} action={<Button to="/app/battles">Battle history</Button>}>
    <Remote remote={remote}>{item => <div className="stack">
      <Panel><div className="between"><Badge tone={item.state === 'active' ? 'green' : 'violet'}>{stateLabel[item.state]}</Badge>{item.state === 'active' && <Badge tone="amber"><Clock3 size={15} /> {Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, '0')}</Badge>}</div>
      <form className="form-stack" onSubmit={action.submit}>
        {item.state === 'invited' && (item.incoming ? <div className="row"><Button name="action" value="accept" kind="primary" disabled={action.pending}>Accept invitation</Button><Button name="action" value="decline" disabled={action.pending}>Decline</Button></div> : <p className="muted">Waiting for {item.opponent} to accept the invitation.</p>)}
        {item.state === 'lobby' && <><p className="muted">{item.opponent} is {item.opponentReady ? 'ready' : 'getting ready'}. The timer starts when both players are ready.</p><Button name="action" value="ready" kind="primary" disabled={item.ready || action.pending}>{item.ready ? 'Waiting for opponent' : 'I’m ready'}</Button></>}
        {item.state === 'active' && (item.submitted || version === 'submit' ? <p className="muted">Your answers are locked. Results appear when both players finish or time runs out.</p> :
          <>{item.questions.map((question, index) => <fieldset className="question" key={question.prompt}><legend>{index + 1}. {question.prompt}</legend>{question.choices.map((choice, option) => <label className="checkbox-field" key={choice}><input type="radio" name={'question-' + index} checked={choices[index] === option} onChange={() => select(values => ({ ...values, [index]: option }))} /> {choice}</label>)}</fieldset>)}
          <Button name="action" value="submit" kind="primary" disabled={Object.keys(choices).length !== item.questions.length || !seconds || action.pending}>Submit final answers</Button></>)}
        {['invited', 'lobby', 'active'].includes(item.state) && <Button className="forfeit" name="action" value="forfeit" kind="danger" disabled={action.pending} onClick={event => { if (!window.confirm('Leave this match?')) event.preventDefault(); }}>Leave match</Button>}
        <ErrorBox error={action.error} />
      </form></Panel>
      {item.result && <div className="grid two"><Panel><SectionTitle>{item.result.winner ? item.result.won ? 'You won' : item.result.winner + ' won' : 'Draw'}</SectionTitle>
        <p className="muted">{item.result.contested ? 'Both participants submitted answers.' : 'At least one participant did not submit. The match earns no competitive XP.'}</p>
        {item.result.scores.map((score, index) => <div className="list-row" key={index}><strong>{score.name}</strong><Badge>{score.score}/{item.questions.length}{score.elapsed != null ? ' · ' + (score.elapsed / 1000).toFixed(1) + 's' : ''}</Badge></div>)}</Panel>
        <Panel><SectionTitle>Answer review</SectionTitle>{item.questions.map(question => <div className="review-answer" key={question.prompt}><strong>{question.prompt}</strong><p>{question.choices[question.correct]} · {question.explanation}</p></div>)}</Panel></div>}
    </div>}</Remote>
  </Page>;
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
  if (active) return <RequiresProfile><ActiveBattle key={active} id={active} /></RequiresProfile>;
  return <Page eyebrow="Community" title="Battle arena" description="Invite a friend and face the same timed challenge.">
    <div className="stack"><div className="grid four">{[...(config.battleModes ?? []), { name: 'Coding duel' }].map(item => <Panel key={item.name} className="resource-card">
      <span className="feature-icon"><Swords size={21} /></span><h2>{item.name}</h2>{item.minutes ? <Button kind={mode === item.name ? 'selected' : ''} aria-pressed={mode === item.name} onClick={() => setMode(item.name)}>{item.minutes} min</Button> : <Badge tone="amber">Isolated judge required</Badge>}
    </Panel>)}</div><RequiresProfile>
      <div className="grid two"><Panel><SectionTitle>Invite a friend</SectionTitle><form className="form-stack" onSubmit={invite.submit}><Field label="Friend’s DevOrbit handle"><input name="handle" defaultValue={invited || ''} required minLength={3} maxLength={30} /></Field><p className="muted">Mode: {mode}. Invitations expire after 10 minutes.</p><ErrorBox error={invite.error} /><Button kind="primary" disabled={invite.pending}>Send invitation <ArrowRight size={15} /></Button></form></Panel>
      <Panel><SectionTitle>Match history</SectionTitle><Remote remote={matchList}>{matches => matches.length ? matches.map(item => <Link className="list-row" to={'/app/battles/' + item.id} key={item.id}><div><strong>{item.mode} · {item.opponent}</strong><small>{dateText(item.createdAt)}</small></div><Badge>{stateLabel[item.state]}</Badge></Link>) : <Empty icon={Flag} title="No matches yet" detail="Send a friend an invitation to get started." />}</Remote></Panel></div>
    </RequiresProfile></div>
  </Page>;
}

export function Leaderboard() {
  const { user } = useApp();
  const [mode, setMode] = useState('Overall');
  const remote = useRemote(mode === 'Friends' && !user ? null : '/leaderboard?' + new URLSearchParams({ period: mode === 'Overall' ? 'overall' : 'weekly', scope: mode === 'Friends' ? 'friends' : 'global' }), { poll: 30000 });
  return <Page eyebrow="Community" title="Leaderboard" description="Compare eligible reading, revision and battle XP.">
    <Tabs items={['Overall', 'Weekly', 'Friends']} value={mode} onChange={setMode} />
    {mode === 'Friends' && !user ? <SignInPrompt detail="Sign in to see rankings among your friends." /> : <Remote remote={remote}>{data => <div className="stack">
      <Panel><SectionTitle action={data.startsAt ? <Badge>Week of {new Date(data.startsAt).toISOString().slice(0, 10)} UTC</Badge> : null}>Rankings</SectionTitle>
        {data.items.length ? <div className="table-scroller"><table><thead><tr><th>Rank</th><th>Developer</th><th>XP</th><th>Wins</th></tr></thead><tbody>{data.items.map(row => <tr key={row.handle}><td>{row.rank}</td><td><Link to={'/developers/' + row.handle}>{row.displayName}</Link><small>@{row.handle}</small></td><td>{row.xp}</td><td>{row.wins}</td></tr>)}</tbody></table></div> :
          <Empty icon={Trophy} title="No ranked results yet" detail="Eligible matches from public, opted-in profiles appear here." />}</Panel>
      <Panel><SectionTitle>How XP works</SectionTitle><p className="muted">Open a source in DevOrbit and mark it read for 5 XP per article, up to 25 XP per UTC day. Reviewing a due flashcard earns 10 XP per due cycle, up to 50 per UTC day. Tech Quiz wins earn 30 XP. Bug Hunt and System Design wins earn 40 XP. Ranked matches must be distinct and contested, with a three-win-per-pair daily cap. External coding progress counts toward personal learning.</p>{data.mine && <div className="row"><Badge tone="violet">Your rank: {data.mine.rank}</Badge>{Object.entries(data.mine.breakdown).map(([kind, value]) => <Badge key={kind}>{kind} · {value} XP</Badge>)}</div>}</Panel>
    </div>}</Remote>}
  </Page>;
}
