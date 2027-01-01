import React, { useState } from 'react';
import { Plus, Download, Search, Ellipsis } from 'lucide-react';
import { demo, date, fmt, href, download, initials } from './data';
export { Actions } from './Actions';
function Line({ values, mini = false }) {
  const min = Math.min(...values),
    span = Math.max(1, Math.max(...values) - min);
  const points = values.map((v, i) => [(i * 500) / (values.length - 1), 130 - (115 * (v - min)) / span]);
  return (
    <svg
      className={mini ? 'spark' : 'plot'}
      viewBox="0 0 500 150"
      preserveAspectRatio="none"
      aria-label="Trend"
    >
      {!mini && [15, 55, 95, 135].map((y) => <path key={y} d={'M0 ' + y + 'h500'} stroke="var(--border)" />)}
      {!mini && (
        <polygon points={'0,145 ' + points.join(' ') + ' 500,145'} fill="currentColor" opacity=".08" />
      )}
      <polyline
        points={points.join(' ')}
        stroke="currentColor"
        strokeWidth="1.6"
        vectorEffect="non-scaling-stroke"
        fill="none"
      />
      {!mini &&
        points.map(([x, y], i) => (
          <circle key={x} cx={x} cy={y} r="3" fill="currentColor">
            <title>{fmt(values[i])}</title>
          </circle>
        ))}
    </svg>
  );
}
function Stats({ items }) {
  return (
    <div className="stats">
      {items.map(([name, value, change], i) => (
        <section key={name}>
          <span>{name}</span>
          <b>{value}</b>
          {change && (
            <small>
              <strong>{change}</strong> vs previous period
            </small>
          )}
          {change && (
            <Line
              mini
              values={
                [
                  [1, 3, 3, 6, 7, 9, 12],
                  [1, 3, 4, 5, 8, 9, 12],
                  [1, 2, 5, 7, 10, 10, 12],
                  [2, 4, 4, 8, 9, 11, 14],
                ][i]
              }
            />
          )}
        </section>
      ))}
    </div>
  );
}
function Tabs({ items, value, onChange }) {
  return (
    <div className="tabs">
      {items.map((n) => (
        <button key={n} className={value === n ? 'selected' : ''} onClick={() => onChange(n)}>
          {n}
        </button>
      ))}
    </div>
  );
}
function Growth({ users, page }) {
  const [days, set] = useState(30);
  const data = users.filter((u) => page !== 'subscriptions' || u.plan === 'Pro');
  if (!demo && !data.some((u) => u.joined))
    return (
      <section>
        <h2>Signup history</h2>
        <p>Signup dates appear as users sign in.</p>
      </section>
    );
  const values = Array.from(
    { length: 11 },
    (_, i) => data.filter((u) => Date.parse(u.joined) <= Date.now() - (10 - i) * days * 8640000).length,
  );
  const series = demo
    ? page === 'credits'
      ? [1400, 2100, 1900, 2850, 2500, 3200, 3000, 3700, 3500, 4100, 4500]
      : values.map((x, i) =>
          Math.round(
            (page === 'overview' ? 24892 : 1842) *
              (1 - ([1, 0.87, 0.84, 0.72, 0.67, 0.53, 0.43, 0.27, 0.22, 0.09, 0][i] * days) / 235) +
              x -
              data.length,
          ),
        )
    : values;
  return (
    <section>
      <div className="spread">
        <h2>
          {page === 'credits'
            ? 'Daily credit consumption'
            : page === 'subscriptions'
              ? 'Signups of current Pro users'
              : 'User growth'}
        </h2>
        <select aria-label="Chart period" value={days} onChange={(e) => set(+e.target.value)}>
          {[7, 30, 90].map((n) => (
            <option key={n} value={n}>
              Last {n} days
            </option>
          ))}
        </select>
      </div>
      <p>
        {fmt(series.at(-1))} {page === 'credits' ? 'credits' : 'users'}
      </p>
      <Line values={series} />
      <div className="spread">
        {[0, 2, 4, 6, 8, 10].map((i) => (
          <small key={i}>{date(Date.now() - (10 - i) * days * 8640000).slice(0, 6)}</small>
        ))}
      </div>
    </section>
  );
}
function Usage() {
  return (
    <section>
      <div className="spread">
        <h2>Usage by feature</h2>
        <a href={href('ai')}>View AI operations</a>
      </div>
      {[
        ['Ask AI', 32450],
        ['Explain', 24800],
        ['Quiz', 17600],
        ['Follow-up', 9800],
      ].map(([n, v], i) => (
        <div className="usage" key={n}>
          <div className="spread">
            {n}
            <span>{fmt(v)}</span>
          </div>
          <progress
            max="84650"
            value={v}
            style={{ '--fill': ['var(--accent)', '#91bdff', '#75dfb4', '#f1be7e'][i] }}
          />
        </div>
      ))}
    </section>
  );
}
function Summary({ users, page }) {
  const pro = users.filter((u) => u.plan === 'Pro'),
    sum = (k) => pro.reduce((n, u) => n + u[k], 0),
    used = sum('total') - sum('remaining'),
    count = demo ? 24892 : users.length,
    paid = demo ? 1842 : pro.length;
  const percent = count ? (100 * paid) / count : 0;
  const items =
    page === 'credits'
      ? demo
        ? [
            ['Credits allocated', '184,200', '+12.8%'],
            ['Credits consumed', '84,650', '+22.6%'],
            ['Bonus credits issued', '4,250', '+8.4%'],
            ['Credits refunded', 860, '+3.2%'],
          ]
        : [
            ['Current allocation', sum('total')],
            ['Credits consumed', used],
            ['Available', sum('remaining')],
            ['Exhausted', pro.filter((u) => !u.remaining).length],
          ]
      : page === 'subscriptions'
        ? [
            ['Pro access', paid],
            [
              'Expiring within 7 days',
              pro.filter((u) => Date.parse(u.expires) < Date.now() + 604800000).length,
            ],
            ['No expiry', pro.filter((u) => !u.expires).length],
            ['Expired', users.filter((u) => Date.parse(u.expires) <= Date.now()).length],
          ]
        : page === 'users'
          ? [
              ['Total users', fmt(count)],
              ['Active users', demo ? '16,420' : users.filter((u) => u.status === 'Active').length],
              ['Pro users', fmt(paid)],
              ['Suspended users', demo ? 38 : users.filter((u) => u.status === 'Suspended').length],
            ]
          : demo
            ? [
                ['Total users', '24,892', '+12.8%'],
                ['Active Pro subscriptions', '1,842', '+8.4%'],
                ['Monthly recurring revenue', '₹3,66,558', '+18.2%'],
                ['AI credits consumed', '84,650', '+22.6%'],
              ]
            : [
                ['Total users', count],
                ['Pro accounts', paid],
                ['AI credits allocated', sum('total')],
                ['AI credits consumed', used],
              ];
  return (
    <>
      <Stats items={items} />
      {page === 'overview' && (
        <>
          <div className="grid">
            <Growth {...{ users, page }} />
            <section>
              <div className="spread">
                <h2>Subscription distribution</h2>
                <a href={href('subscriptions')}>View subscriptions</a>
              </div>
              <div className="ring" style={{ '--share': percent + '%' }}>
                <b>
                  {fmt(count)}
                  <small>Total users</small>
                </b>
              </div>
              {[
                ['Free', demo ? count - paid : users.filter((u) => u.plan === 'Free').length],
                ['Pro', paid],
                ...(!demo && users.some((u) => u.plan === 'Unknown')
                  ? [['Unknown', users.filter((u) => u.plan === 'Unknown').length]]
                  : []),
              ].map(([n, v]) => (
                <div className="spread legend" key={n}>
                  <span>{n}</span>
                  {fmt(v)}　{count ? ((100 * v) / count).toFixed(1) : 0}%
                </div>
              ))}
              <hr />
              <small>Pro share</small>
              <strong>{percent.toFixed(1)}%</strong>
            </section>
          </div>
          {demo && (
            <div className="grid equal">
              <section>
                <h2>Revenue overview</h2>
                <p>
                  <b>₹3,66,558</b> Monthly recurring revenue
                </p>
                <div className="bars">
                  {[2.42, 2.68, 2.89, 3.12, 3.38, 3.67].map((v, i) => (
                    <div key={v}>
                      <small>₹{v}L</small>
                      <i style={{ height: v * 36 }} />
                      <small>
                        {new Date(Date.now() - (5 - i) * 30 * 86400000).toLocaleString('en', {
                          month: 'short',
                        })}
                      </small>
                    </div>
                  ))}
                </div>
              </section>
              <Usage />
            </div>
          )}
        </>
      )}
      {page === 'subscriptions' && <Growth {...{ users, page }} />}
      {page === 'credits' && demo && (
        <div className="grid">
          <Growth {...{ users, page }} />
          <Usage />
        </div>
      )}
    </>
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
      <progress max={u.total || 1} value={u.remaining} />
    </div>
  );
}
export function Events({ events, open }) {
  return (
    <div className="scroll">
      <table>
        <thead>
          <tr>
            {['Time', 'Account', 'Change', 'Before → After', 'Reason', 'Status'].map((n) => (
              <th key={n}>{n}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {events.map((e) => (
            <tr key={e.id} onClick={() => open({ kind: 'event', event: e })}>
              <td>
                <button>{new Date(e.at).toLocaleString()}</button>
              </td>
              <td>{e.email}</td>
              <td>
                {e.kind} {e.delta > 0 ? ' +' : ''}
                {e.delta}
              </td>
              <td>
                {e.before} → {e.after}
              </td>
              <td>{e.reason}</td>
              <td>{e.status}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {!events.length && <p>No matching admin changes.</p>}
    </div>
  );
}
function Profile({ u, state, open }) {
  const [tab, pick] = useState('Overview');
  const learning = demo ? { plans: 3, projects: 8, resources: 42, cards: 86 } : (u.learning ?? {});
  return (
    <main>
      <a href={href('users')}>← Users</a>
      <div className="spread wrap">
        <div>
          <h1>{u.name}</h1>
          <p>
            {u.email} · {u.status}
          </p>
        </div>
        <div className="row wrap">
          <button onClick={() => open({ kind: 'access', u })}>Manage subscription</button>
          {u.plan === 'Pro' && (
            <button className="primary" onClick={() => open({ kind: 'credits', u })}>
              Add credits
            </button>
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
              <button onClick={() => open({ kind: 'status', u })}>
                {u.status === 'Suspended' ? 'Reactivate' : 'Suspend'} account
              </button>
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
export function Workspace({ state, page, sub, open, batch }) {
  const { users, events } = state;
  const [q, search] = useState(''),
    [filter, pick] = useState('All'),
    [offset, move] = useState(0);
  const credits = page === 'credits',
    subs = page === 'subscriptions',
    overview = page === 'overview',
    audit = page === 'audit',
    history = audit || (credits && sub === 'history');
  const selected = users.find((u) => u.id === sub);
  if (page === 'users' && sub)
    return selected ? (
      <Profile u={selected} {...{ state, open }} />
    ) : (
      <main>
        Account unavailable in this batch. <a href={href('users')}>Back to users</a>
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
          <button disabled={!rows.length} onClick={() => download(rows)}>
            <Download />
            Export CSV
          </button>
          {!history && (
            <button
              className="primary"
              disabled={!users.length}
              onClick={() => open({ kind: credits ? 'credits' : 'access' })}
            >
              <Plus />
              {credits ? 'Grant credits' : 'Grant Pro access'}
            </button>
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
            Batch {batch} · Metrics, search and export cover these {users.length} accounts only.
          </small>
          <div className="row">
            {batch > 1 && <a href={'?batch=' + (batch - 1)}>Previous batch</a>}
            {state.next && <a href={'?batch=' + (batch + 1)}>Next batch</a>}
          </div>
        </div>
      )}
      {credits && (
        <div className="tabs">
          <a className={!history ? 'selected' : ''} href={href('credits')}>
            User balances
          </a>
          <a className={history ? 'selected' : ''} href={href('credits/history')}>
            Adjustment history
          </a>
        </div>
      )}
      {!history && <Summary {...{ users, page }} />}
      <section className="directory">
        {overview ? (
          <div className="spread">
            <h2>{demo ? 'Recent users' : 'Accounts'}</h2>
            <a href={href('users')}>View all users</a>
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
              <label className="row">
                <Search />
                <input
                  placeholder={history ? 'Search changes…' : 'Search name, email or user ID'}
                  value={q}
                  onChange={(e) => {
                    search(e.target.value);
                    move(0);
                  }}
                />
              </label>
              {audit && demo && <a href={href('audit/example')}>Preview admin permissions</a>}
              <span>{rows.length} results</span>
            </div>
          </>
        )}
        {history ? (
          <Events events={rows} open={open} />
        ) : (
          <div className="scroll">
            <table>
              <thead>
                <tr>
                  {[
                    'User',
                    'Plan',
                    'Account status',
                    'AI credits',
                    subs ? 'Expiry' : credits ? 'Reset (UTC)' : 'Joined',
                    'Last sign-in',
                    'Actions',
                  ].map((n) => (
                    <th key={n}>{n}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.slice(offset, offset + per).map((u) => (
                  <tr key={u.id} onClick={() => open({ kind: 'quick', u })}>
                    <td>
                      <button>
                        <Person u={u} />
                      </button>
                    </td>
                    <td>
                      <em className={u.plan}>{u.plan}</em>
                    </td>
                    <td>
                      <span className={u.status}>● {u.status}</span>
                    </td>
                    <td>
                      <Balance u={u} />
                    </td>
                    <td>{date(subs ? u.expires : credits ? state.resetAt : u.joined)}</td>
                    <td>{date(u.last)}</td>
                    <td>
                      <button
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
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {!rows.length && <p>No accounts match these filters.</p>}
          </div>
        )}
        {!overview && !history && rows.length > per && (
          <div className="spread">
            <span>
              {offset + 1}–{Math.min(offset + per, rows.length)} of {rows.length}
            </span>
            <div className="row">
              <button disabled={!offset} onClick={() => move(offset - per)}>
                Previous
              </button>
              <button disabled={offset + per >= rows.length} onClick={() => move(offset + per)}>
                Next
              </button>
            </div>
          </div>
        )}
      </section>
    </main>
  );
}
