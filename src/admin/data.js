export const date = (t) =>
  t
    ? new Date(t).toLocaleDateString('en-GB', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
        timeZone: 'UTC',
      })
    : '—';
export const initials = (name) =>
  name
    .split(' ')
    .map((n) => n[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();
export const fmt = (n) => n.toLocaleString('en-US');
export const demo = import.meta.env.DEV && location.pathname.split('/')[2] === 'demo';
export const root = '/admin' + (demo ? '/demo' : '');
export const href = (page) => root + '/' + page;
export async function request(path, body) {
  const response = await fetch(
    '/api/v1/' + path,
    body
      ? {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'X-DevGrowth-Request': '1' },
          body: JSON.stringify(body),
        }
      : { cache: 'no-store' },
  );
  const data = await response.json().catch(() => null);
  if (!response.ok || !data) throw Error(data?.message || 'The admin API is unavailable.');
  return data;
}
const key = 'devorbit-admin-demo-v1';
export function samples() {
  const now = new Date(),
    period = now.toISOString().slice(0, 7);
  const saved = JSON.parse(sessionStorage.getItem(key) || 'null');
  if (saved?.period === period) return saved;
  const users = [
    'Ananya Sharma',
    'Rahul Kumar',
    'Priya Nair',
    'Arjun Patel',
    'Karthik Raj',
    'Meera Iyer',
    'Vikram Menon',
    'Sneha Verma',
    'Aditya Rao',
    'Neha Shah',
    'Aman Kapoor',
    'Riya Das',
  ].map((name, i) => {
    const remaining = [65, 0, 92, 0, 12, 0, 0, 84, 32, 0, 48, 76][i],
      pro = ![1, 3, 6, 9].includes(i);
    return {
      id: 'usr_' + (8200 + i),
      name,
      email: name.split(' ')[0].toLowerCase() + '@example.com',
      status: i === 3 ? 'Suspended' : i === 6 ? 'Pending' : 'Active',
      provider: 'email',
      joined: new Date(+now - (i + 10) * 86400000),
      last: new Date(+now - (i + 1) ** 3 * 120000),
      plan: pro ? 'Pro' : 'Free',
      allowance: 100,
      total: pro ? 100 : 0,
      remaining,
      expires: pro ? new Date(+now + (i + 2) * 86400000) : null,
    };
  });
  return {
    actor: 'Dharun Darsan',
    users,
    period,
    resetAt: new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 1)),
    events: [
      {
        kind: 'credits',
        before: 55,
        after: 65,
        delta: 10,
        status: 'Applied',
        at: now,
        id: 'CR_2048291',
        actor: 'Dharun Darsan',
        email: users[0].email,
        target: users[0].id,
        reason: 'Service compensation',
      },
    ],
  };
}
export function simulate(state, cmd) {
  const next = structuredClone(state),
    u = next.users.find((u) => u.id === cmd.id);
  const field = { credits: 'remaining', access: 'plan', status: 'status' }[cmd.kind],
    before = u[field];
  if (cmd.kind === 'credits') {
    u.total += cmd.delta;
    u.remaining += cmd.delta;
  }
  if (cmd.kind === 'status') u.status = cmd.suspend ? 'Suspended' : 'Active';
  if (cmd.kind === 'access') {
    if (u.plan === 'Free' && cmd.plan === 'Pro') {
      u.total = u.remaining = cmd.allowance;
    }
    if (cmd.plan === 'Free') u.remaining = u.total = 0;
    Object.assign(u, { expires: cmd.expires, plan: cmd.plan, allowance: cmd.allowance });
  }
  next.events.unshift({
    ...cmd,
    id: cmd.requestId,
    actor: state.actor,
    target: u.id,
    email: u.email,
    at: new Date(),
    before,
    after: u[field],
    status: 'Applied',
  });
  sessionStorage.setItem(key, JSON.stringify(next));
  return next;
}
export function download(rows) {
  const fields = Object.keys(rows[0] || {});
  const quote = (v) => {
    const s = String(v ?? '');
    return '"' + (/^[\s=+@-]/.test(s) ? "'" : '') + s.replaceAll('"', '""') + '"';
  };
  const url = URL.createObjectURL(
    new Blob(
      [
        [fields, ...rows.map((r) => fields.map((f) => r[f]))]
          .map((row) => row.map(quote).join(','))
          .join('\r\n'),
      ],
      { type: 'text/csv' },
    ),
  );
  const a = document.createElement('a');
  a.href = url;
  a.download = 'devorbit-admin.csv';
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
