import { Analytics } from './Analytics';
import {
  TextField,
  InputAdornment,
  Tab,
  Tabs as MuiTabs,
  Paper,
  Table,
  TableHead,
  TableBody,
  TableCell,
  TableRow,
  LinearProgress,
} from '@mui/material';
import { Button } from './Controls';
import { Link } from 'react-router-dom';
import React, { useState } from 'react';
import { Plus, Download, Search, Ellipsis } from 'lucide-react';
import { demo, date, fmt, href, download, initials } from './data';
export { Actions } from './Actions';

function Tabs({ items, value, onChange }) {
  return (
    <MuiTabs
      aria-label="Filter"
      variant="scrollable"
      scrollButtons="auto"
      value={value}
      onChange={(_, v) => onChange(v)}
      sx={{ borderBottom: 1, borderColor: 'divider', px: 1 }}
    >
      {items.map((n) => (
        <Tab key={n} value={n} label={n} sx={{ minWidth: 0, px: 1.5 }} />
      ))}
    </MuiTabs>
  );
}
function Summary({ users }) {
  const items = [
    ['Users in batch', users.length],
    ['Active', users.filter((u) => u.status === 'Active').length],
    ['Pro accounts', users.filter((u) => u.plan === 'Pro').length],
    ['Suspended', users.filter((u) => u.status === 'Suspended').length],
  ];
  return (
    <div className="stats">
      {items.map(([name, value]) => (
        <Paper component="section" variant="outlined" key={name}>
          <span>{name}</span>
          <b>{fmt(value)}</b>
        </Paper>
      ))}
    </div>
  );
}
export function Person({ u }) {
  return (
    <div className="row">
      <b className="avatar">{initials(u.name)}</b>
      <div>
        {u.name}
        <small>{u.email}</small>
      </div>
    </div>
  );
}
export function Balance({ u }) {
  if (u.plan === 'Unknown') return <span>—</span>;
  return (
    <div>
      {u.remaining} / {u.total}
      <LinearProgress
        aria-label="Remaining credits"
        variant="determinate"
        value={(100 * u.remaining) / (u.total || 1)}
        sx={{ mt: 0.7, width: 90, borderRadius: 2 }}
      />
    </div>
  );
}
export function Events({ events, open }) {
  return (
    <div className="scroll">
      <Table>
        <TableHead>
          <TableRow>
            {['Time', 'Account', 'Change', 'Before → After', 'Reason', 'Status'].map((n) => (
              <TableCell key={n}>{n}</TableCell>
            ))}
          </TableRow>
        </TableHead>
        <TableBody>
          {events.map((e) => (
            <TableRow key={e.id} onClick={() => open({ kind: 'event', event: e })}>
              <TableCell>
                <Button>{new Date(e.at).toLocaleString()}</Button>
              </TableCell>
              <TableCell>{e.email}</TableCell>
              <TableCell>
                {e.kind} {e.delta > 0 ? ' +' : ''}
                {e.delta}
              </TableCell>
              <TableCell>
                {e.before} → {e.after}
              </TableCell>
              <TableCell>{e.reason}</TableCell>
              <TableCell>{e.status}</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
      {!events.length && <p>No matching admin changes.</p>}
    </div>
  );
}
function Profile({ u, state, open }) {
  const [tab, pick] = useState('Overview');
  const learning = demo ? { plans: 3, projects: 8, resources: 42, cards: 86 } : (u.learning ?? {});
  return (
    <main>
      <Link to={href('users')}>← Users</Link>
      <div className="spread wrap">
        <div>
          <h1>{u.name}</h1>
          <p>
            {u.email} · {u.status}
          </p>
        </div>
        <div className="row wrap">
          <Button onClick={() => open({ kind: 'access', u })}>Manage subscription</Button>
          {u.plan === 'Pro' && (
            <Button className="primary" onClick={() => open({ kind: 'credits', u })}>
              Add credits
            </Button>
          )}
        </div>
      </div>
      <Tabs items={['Overview', 'Admin history']} value={tab} onChange={pick} />
      {tab === 'Overview' ? (
        <div className="grid">
          <section>
            <h2>Account information</h2>
            {Object.entries({
              'User ID': u.id,
              'Sign-in provider': u.provider,
              Joined: date(u.joined),
              'Last sign-in': date(u.last),
              'Account status': u.status,
            }).map(([k, v]) => (
              <p className="spread wrap" key={k}>
                {k}
                <strong>{v}</strong>
              </p>
            ))}
            {(demo || u.canSuspend) && (
              <Button onClick={() => open({ kind: 'status', u })}>
                {u.status === 'Suspended' ? 'Reactivate' : 'Suspend'} account
              </Button>
            )}
            <hr />
            <h2>Learning activity</h2>
            {Object.entries({
              'Plans enrolled': learning.plans,
              Projects: learning.projects,
              'Saved resources': learning.resources,
              'Revision cards': learning.cards,
            }).map(([k, v]) => (
              <p className="spread" key={k}>
                {k}
                <strong>{v}</strong>
              </p>
            ))}
          </section>
          <section>
            <h2>{u.plan} access</h2>
            <p>{u.expires ? 'Expiry · ' + date(u.expires) : 'No expiry'}</p>
            <hr />
            <h2>Monthly AI credits</h2>
            <Balance u={u} />
            <p>Reset · {date(state.resetAt)} UTC</p>
          </section>
        </div>
      ) : (
        <Events events={state.events.filter((e) => e.target === u.id)} open={open} />
      )}
    </main>
  );
}
export function Workspace({ state, page, sub, open, batch, revision }) {
  const { users, events } = state;
  const [q, search] = useState(''),
    [filter, pick] = useState('All'),
    [offset, move] = useState(0);
  const credits = page === 'credits',
    subs = page === 'subscriptions',
    overview = page === 'overview',
    audit = page === 'audit',
    history = audit || (credits && sub === 'history');
  const selected = state.person ?? users.find((u) => u.id === sub);
  if (page === 'users' && sub)
    return selected ? (
      <Profile u={selected} {...{ state, open }} />
    ) : (
      <main>
        Account unavailable in this batch. <Link to={href('users')}>Back to users</Link>
      </main>
    );
  const match = (s) => s.toLowerCase().includes(q.toLowerCase());
  const rows = history
    ? events.filter((e) => (audit || e.kind === 'credits') && match(Object.values(e).join(' ')))
    : users.filter(
        (u) =>
          match([u.id, u.name, u.email].join(' ')) &&
          (filter === 'All' ||
            [u.plan, u.status].includes(filter) ||
            (filter === 'Exhausted' && u.plan === 'Pro' && !u.remaining) ||
            (filter === 'Expiring' && u.plan === 'Pro' && Date.parse(u.expires) < Date.now() + 604800000)),
      );
  const [title, subtitle] = audit
    ? ['Audit Logs', 'Recent access, account and credit adjustments.']
    : credits
      ? ['AI Credits', 'Manage monthly balances, allocations and adjustments.']
      : subs
        ? ['Subscriptions', 'Manage manual Pro access and expiry dates.']
        : overview
          ? ['Overview', 'Monitor DevOrbit’s growth and platform activity.']
          : ['Users', 'Manage accounts, access and subscriptions.'];
  const per = overview ? 5 : 10;
  return (
    <main>
      <div className="spread wrap">
        <div>
          <h1>{title}</h1>
          <p>{subtitle}</p>
        </div>
        <div className="row wrap">
          <Button disabled={!rows.length} onClick={() => download(rows)}>
            <Download />
            Export CSV
          </Button>
          {!history && (
            <Button
              className="primary"
              disabled={!users.length}
              onClick={() => open({ kind: credits ? 'credits' : 'access' })}
            >
              <Plus />
              {credits ? 'Grant credits' : 'Grant Pro access'}
            </Button>
          )}
        </div>
      </div>
      {state.workspaceDirectory && !history && (
        <small>
          Live workspace directory · Emails and existing Supabase plans appear after each user signs in.
          Verify the account ID before changing an unknown plan.
        </small>
      )}
      {!demo && !history && (
        <div className="spread wrap">
          <small>
            Batch {batch} · Table search and export cover these {users.length} accounts only.
          </small>
          <div className="row">
            {batch > 1 && <Link to={'?batch=' + (batch - 1)}>Previous batch</Link>}
            {state.next && <Link to={'?batch=' + (batch + 1)}>Next batch</Link>}
          </div>
        </div>
      )}
      {credits && (
        <div className="tabs">
          <Link className={!history ? 'selected' : ''} to={href('credits')}>
            User balances
          </Link>
          <Link className={history ? 'selected' : ''} to={href('credits/history')}>
            Adjustment history
          </Link>
        </div>
      )}
      {!history &&
        (overview || credits || subs ? (
          <Analytics {...{ page, revision }} />
        ) : (
          <Summary {...{ users, page }} />
        ))}
      <section className="directory">
        {overview ? (
          <div className="spread">
            <h2>{demo ? 'Recent users' : 'Accounts'}</h2>
            <Link to={href('users')}>View all users</Link>
          </div>
        ) : (
          <>
            {!history && (
              <Tabs
                items={[
                  'All',
                  'Pro',
                  'Free',
                  ...(subs ? ['Expiring'] : credits ? ['Exhausted'] : ['Active', 'Suspended', 'Pending']),
                ]}
                value={filter}
                onChange={(v) => {
                  pick(v);
                  move(0);
                }}
              />
            )}
            <div className="spread wrap">
              <TextField
                size="small"
                sx={{ width: 320, maxWidth: '100%' }}
                slotProps={{
                  input: {
                    startAdornment: (
                      <InputAdornment position="start">
                        <Search />
                      </InputAdornment>
                    ),
                  },
                  htmlInput: { 'aria-label': 'Search records' },
                }}
                placeholder={history ? 'Search changes…' : 'Search name, email or user ID'}
                value={q}
                onChange={(e) => {
                  search(e.target.value);
                  move(0);
                }}
              />

              {audit && demo && <Link to={href('audit/example')}>Preview admin permissions</Link>}
              <span>{rows.length} results</span>
            </div>
          </>
        )}
        {history ? (
          <Events events={rows} open={open} />
        ) : (
          <div className="scroll">
            <Table>
              <TableHead>
                <TableRow>
                  {[
                    'User',
                    'Plan',
                    'Account status',
                    'AI credits',
                    subs ? 'Expiry' : credits ? 'Reset (UTC)' : 'Joined',
                    'Last sign-in',
                    'Actions',
                  ].map((n) => (
                    <TableCell key={n}>{n}</TableCell>
                  ))}
                </TableRow>
              </TableHead>
              <TableBody>
                {rows.slice(offset, offset + per).map((u) => (
                  <TableRow key={u.id} onClick={() => open({ kind: 'quick', u })}>
                    <TableCell>
                      <Button>
                        <Person u={u} />
                      </Button>
                    </TableCell>
                    <TableCell>
                      <em className={u.plan}>{u.plan}</em>
                    </TableCell>
                    <TableCell>
                      <span className={u.status}>● {u.status}</span>
                    </TableCell>
                    <TableCell>
                      <Balance u={u} />
                    </TableCell>
                    <TableCell>{date(subs ? u.expires : credits ? state.resetAt : u.joined)}</TableCell>
                    <TableCell>{date(u.last)}</TableCell>
                    <TableCell>
                      <Button
                        aria-label={'Manage ' + u.name}
                        onClick={(e) => {
                          e.stopPropagation();
                          open({
                            kind: subs ? 'access' : credits && u.plan === 'Pro' ? 'credits' : 'quick',
                            u,
                          });
                        }}
                      >
                        {subs ? 'Manage' : credits && u.plan === 'Pro' ? 'Add credits' : <Ellipsis />}
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
            {!rows.length && <p>No accounts match these filters.</p>}
          </div>
        )}
        {!overview && !history && rows.length > per && (
          <div className="spread">
            <span>
              {offset + 1}–{Math.min(offset + per, rows.length)} of {rows.length}
            </span>
            <div className="row">
              <Button disabled={!offset} onClick={() => move(offset - per)}>
                Previous
              </Button>
              <Button disabled={offset + per >= rows.length} onClick={() => move(offset + per)}>
                Next
              </Button>
            </div>
          </div>
        )}
      </section>
    </main>
  );
}
