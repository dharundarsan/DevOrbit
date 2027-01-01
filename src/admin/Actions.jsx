import { Dialog, TextField, MenuItem } from '@mui/material';
import { Button } from './Controls';
import { Link } from 'react-router-dom';
import React, { useEffect, useState } from 'react';
import { X, ShieldCheck } from 'lucide-react';
import { date, href, demo } from './data';
import { Person, Balance } from './Workspace';
const day = (t) => new Date(t).toISOString().slice(0, 10);
export function Actions({ modal, state, save, open, batch }) {
  const { kind, event } = modal,
    credit = kind === 'credits',
    access = kind === 'access';
  const choices = state.users.filter((u) => !credit || u.plan === 'Pro');
  const [u, select] = useState(modal.u || choices[0]),
    [plan, setPlan] = useState('Pro'),
    [until, setUntil] = useState(day(Date.now() + 30 * 86400000)),
    [allow, setAllow] = useState(u?.allowance ?? 100),
    [amount, setAmount] = useState(50),
    [sign, change] = useState(1),
    [reason, note] = useState(''),
    [review, check] = useState(null),
    [busy, wait] = useState(false),
    [error, fail] = useState('');
  function choose(user) {
    select(user);
    setPlan('Pro');
    setAllow(user.allowance);
    setUntil(user.plan === 'Pro' ? (user.expires ? day(user.expires) : '') : day(Date.now() + 30 * 86400000));
  }
  useEffect(() => {
    if (u) choose(u);
  }, [modal]);
  const close = () => {
    if (!busy) open(null);
  };
  const title = event
    ? 'Audit event'
    : kind === 'quick'
      ? 'Quick view'
      : credit
        ? 'Adjust AI credits'
        : access
          ? 'Manage subscription'
          : u?.status === 'Suspended'
            ? 'Reactivate account'
            : 'Suspend account';
  const after = u?.remaining + amount * sign;
  const invalid = credit && (amount < 1 || after < 0 || u.total + amount * sign > 1000000);
  async function submit(e) {
    e.preventDefault();
    if (busy) return;
    if (!review) {
      const cmd = { id: u.id, requestId: crypto.randomUUID(), kind, reason: reason.trim() };
      if (credit) Object.assign(cmd, { before: u.remaining, period: state.period, delta: amount * sign });
      else if (access)
        Object.assign(cmd, {
          updated: u.updated,
          plan,
          allowance: allow,
          expires: plan === 'Pro' && until ? new Date(until + 'T23:59:59Z').toISOString() : null,
        });
      else Object.assign(cmd, { updated: u.updated, suspend: u.status !== 'Suspended' });
      check(cmd);
      return;
    }
    wait(true);
    try {
      await save(review);
    } catch (e) {
      fail(e.message);
    } finally {
      wait(false);
    }
  }
  const summary = credit
    ? (sign > 0 ? 'Grant ' : 'Deduct ') + amount + ' credits'
    : access
      ? u?.plan + ' → ' + plan
      : title;
  return (
    <Dialog
      open
      onClose={close}
      aria-label={title}
      maxWidth={false}
      slotProps={{ paper: { className: review ? 'admin-modal confirm' : 'admin-modal' } }}
    >
      <div className="spread">
        <h2>{review ? 'Confirm change' : access && !modal.u ? 'Grant Pro access' : title}</h2>
        <Button aria-label="Close" disabled={busy} onClick={close}>
          <X />
        </Button>
      </div>
      {event ? (
        <div className="stack">
          {Object.entries(event)
            .filter(([k]) => !['_id', 'requestId'].includes(k))
            .map(([k, v]) => (
              <div key={k}>
                <small>{k}</small>
                {String(v ?? '—')}
              </div>
            ))}
        </div>
      ) : !u ? (
        <p>Grant Pro access before adding monthly credits.</p>
      ) : kind === 'quick' ? (
        <div className="stack">
          <Person u={u} />
          <p>
            {u.status} · {u.plan} · Joined {date(u.joined)}
          </p>
          <section>
            <h2>Monthly credits</h2>
            <Balance u={u} />
            <small>Reset {date(state.resetAt)} UTC</small>
          </section>
          {u.plan === 'Pro' && (
            <Button className="primary" onClick={() => open({ kind: 'credits', u })}>
              Add credits
            </Button>
          )}
          <Button onClick={() => open({ kind: 'access', u })}>Manage subscription</Button>
          <Link className="btn" to={href('users/' + u.id + '?batch=' + batch)}>
            View full profile
          </Link>
          {(demo || u.canSuspend) && (
            <Button onClick={() => open({ kind: 'status', u })}>
              {u.status === 'Suspended' ? 'Reactivate' : 'Suspend'} account
            </Button>
          )}
        </div>
      ) : (
        <form onSubmit={submit} className="stack">
          {!modal.u && !review && (
            <TextField
              select
              size="small"
              label="User"
              value={u.id}
              onChange={(e) => choose(choices.find((x) => x.id === e.target.value))}
            >
              {choices.map((x) => (
                <MenuItem value={x.id} key={x.id}>
                  {x.email}
                </MenuItem>
              ))}
            </TextField>
          )}
          <Person u={u} />
          {review ? (
            <section>
              <h2>{summary}</h2>
              {credit && (
                <p>
                  {u.remaining} → {after} remaining · resets {date(state.resetAt)}
                </p>
              )}
              {access && plan === 'Pro' && (
                <p>
                  {allow} credits per month · {until ? 'Through ' + until + ' UTC' : 'No expiry'}
                </p>
              )}
              <p>{reason}</p>
            </section>
          ) : (
            <>
              {credit && (
                <>
                  <section>
                    <h2>Current monthly balance</h2>
                    <Balance u={u} />
                  </section>
                  <TabsChoice
                    values={['Grant', 'Deduct']}
                    active={sign > 0 ? 'Grant' : 'Deduct'}
                    pick={(v) => change(v === 'Grant' ? 1 : -1)}
                  />
                  <TextField
                    label="Credit amount"
                    required
                    type="number"
                    slotProps={{ htmlInput: { min: 1, max: 1000000 } }}
                    value={amount}
                    onChange={(e) => setAmount(Number(e.target.value))}
                  />
                  <TabsChoice values={[10, 25, 50, 100, 250]} active={amount} pick={setAmount} />
                  <section className="highlight">
                    <div className="spread">
                      New balance <strong>{after} credits</strong>
                    </div>
                    <p>
                      {invalid
                        ? 'Check amount and available balance.'
                        : 'Resets ' + date(state.resetAt) + ' UTC. This adjustment only applies this month.'}
                    </p>
                  </section>
                </>
              )}
              {access && (
                <>
                  <p>
                    Current access · {u.plan} {u.expires && 'through ' + date(u.expires)}
                  </p>
                  <TabsChoice values={['Free', 'Pro']} active={plan} pick={setPlan} />
                  {plan === 'Pro' && (
                    <>
                      <TabsChoice
                        values={[7, 30, 90, 365]}
                        active={null}
                        suffix="d"
                        pick={(n) =>
                          setUntil(day(Math.max(Date.now(), Date.parse(u.expires) || 0) + n * 86400000))
                        }
                      />
                      <TextField
                        label="Valid through (UTC)"
                        type="date"
                        slotProps={{ inputLabel: { shrink: true }, htmlInput: { min: day(Date.now()) } }}
                        value={until}
                        onChange={(e) => setUntil(e.target.value)}
                      />
                      <Button type="button" onClick={() => setUntil('')}>
                        No expiry
                      </Button>
                      <TextField
                        label="Monthly AI credits"
                        required
                        type="number"
                        slotProps={{ htmlInput: { min: 0, max: 1000000 } }}
                        value={allow}
                        onChange={(e) => setAllow(Number(e.target.value))}
                      />
                    </>
                  )}
                  <small>
                    Manual access only. No payment or automatic renewal. Existing monthly balances stay
                    unchanged. New allocations apply when a cycle opens.
                  </small>
                </>
              )}
              {kind === 'status' && <p>This changes account access in Supabase.</p>}
              <TextField
                multiline
                minRows={3}
                label="Reason for change"
                required
                slotProps={{ htmlInput: { minLength: 3, maxLength: 300 } }}
                value={reason}
                onChange={(e) => note(e.target.value)}
                placeholder="Explain this adjustment for the audit log"
              />
            </>
          )}
          <small>
            <ShieldCheck />{' '}
            {demo
              ? 'Demo only. Changes stay in this tab.'
              : 'This action is recorded in the admin audit log.'}
          </small>
          {error && <p role="alert">{error}</p>}
          <footer className="row">
            <Button type="button" disabled={busy} onClick={() => (review ? check(null) : close())}>
              {review ? 'Back' : 'Cancel'}
            </Button>
            <Button type="submit" className="primary" disabled={busy || invalid || reason.trim().length < 3}>
              {busy ? 'Saving…' : review ? 'Confirm change' : 'Review changes'}
            </Button>
          </footer>
        </form>
      )}
    </Dialog>
  );
}
function TabsChoice({ values, active, pick, suffix }) {
  return (
    <div className="choices row">
      {values.map((v) => (
        <Button type="button" aria-pressed={v === active} key={v} onClick={() => pick(v)}>
          {v}
          {suffix}
        </Button>
      ))}
    </div>
  );
}
