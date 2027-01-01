import React, { useEffect, useState, useRef, lazy, Suspense } from 'react';
import { createRoot } from 'react-dom/client';
import {
  LayoutGrid,
  ChartNoAxesCombined,
  Users,
  Wallet,
  Layers,
  Sparkles,
  ArrowLeftRight,
  Tag,
  Cpu,
  Files,
  MessagesSquare,
  Trophy,
  Bell,
  Headphones,
  Flag,
  Activity,
  ScrollText,
  Settings,
  PanelLeft,
  Search,
  Sun,
  Moon,
  ChevronRight,
  LogOut,
  RefreshCw,
  X,
} from 'lucide-react';
import '../design-fonts.css';
import './admin.css';
import { demo, root, href, initials, request, samples, simulate } from './data';
import { Workspace, Actions } from './Workspace';
const Preview = import.meta.env.DEV ? lazy(() => import('./Preview')) : null;
const groups = {
  Workspace: [
    ['overview', 'Overview', LayoutGrid],
    ['analytics', 'Analytics', ChartNoAxesCombined, 13],
    ['users', 'Users', Users],
  ],
  Monetization: [
    ['subscriptions', 'Subscriptions', Wallet],
    ['plans', 'Plans & Pricing', Layers, 12],
    ['credits', 'AI Credits', Sparkles],
    ['transactions', 'Transactions', ArrowLeftRight, 14],
    ['promotions', 'Promotions', Tag, 15],
  ],
  Platform: [
    ['ai', 'AI Operations', Cpu, 16],
    ['content', 'Content', Files, 19],
    ['community', 'Community', MessagesSquare, 23],
    ['competitions', 'Competitions', Trophy, 23],
  ],
  Engagement: [
    ['notifications', 'Notifications', Bell, 24],
    ['support', 'Support', Headphones, 25],
  ],
  System: [
    ['features', 'Feature Flags', Flag, 26],
    ['system', 'System Health', Activity, 27],
    ['audit', 'Audit Logs', ScrollText],
    ['settings', 'Settings', Settings],
  ],
};
const navigation = Object.entries(groups)
  .map(([name, items]) => [name, items.filter(([key, , , design]) => demo || !design || key === 'system')])
  .filter(([, items]) => items.length);
const links = navigation.flatMap(([, items]) => items);
const [page = 'overview', sub] = location.pathname
  .slice(root.length + 1)
  .split('/')
  .filter(Boolean);
const [, title, , preview] = links.find((l) => l[0] === page) || links[0];
const batch = Math.max(1, parseInt(new URLSearchParams(location.search).get('batch')) || 1);
const detail = {
  'ai/requests': 17,
  'ai/configuration': 18,
  'content/editor': 20,
  'content/problems': 21,
  'content/feed': 22,
  'audit/example': 28,
}[page + '/' + sub];
document.title = title + ' · DevOrbit Admin';
function Health() {
  const [checks, show] = useState(null);
  async function run() {
    show(null);
    const start = performance.now();
    try {
      const [health, config] = await Promise.all([request('health'), request('config')]);
      show({
        'API response': Math.round(performance.now() - start) + ' ms',
        MongoDB: health.storageConfigured ? 'Ping succeeded' : 'Not configured',
        'Supabase Auth': config.auth ? 'Configured' : 'Not configured',
        'Cloudflare AI': config.mentor ? 'Configured' : 'Not configured',
        'Revision notifications': config.revisionPush ? 'Configured' : 'Not configured',
        'Feed notifications': config.briefingPush ? 'Configured' : 'Not configured',
      });
    } catch (e) {
      show({ 'Health check': e.message });
    }
  }
  useEffect(() => {
    run();
  }, []);
  return (
    <main>
      <div className="spread wrap">
        <h1>System Health</h1>
        <button disabled={!checks} onClick={run}>
          Run checks
        </button>
      </div>
      <section>
        <h2>Service configuration</h2>
        <p>Only the API and database are probed. Other services report configuration status.</p>
        {Object.entries(checks || { API: 'Checking…' }).map(([k, v]) => (
          <p className="spread wrap" key={k}>
            {k}
            <strong>{v}</strong>
          </p>
        ))}
      </section>
    </main>
  );
}
function Admin() {
  const [state, set] = useState(null),
    [error, fail] = useState(''),
    [modal, open] = useState(null),
    [light, theme] = useState(localStorage.adminTheme === 'light'),
    [fold, toggle] = useState(false),
    [q, search] = useState(''),
    [message, notify] = useState('');
  const input = useRef();
  async function load() {
    try {
      const snapshot = demo ? samples() : await request('admin?page=' + batch);
      if (!demo && page === 'users' && sub) {
        const detail = await request('admin/users/' + encodeURIComponent(sub));
        snapshot.users = [detail, ...snapshot.users.filter((u) => u.id !== detail.id)];
      }
      set(snapshot);
      fail('');
    } catch (e) {
      fail(e.message);
    }
  }
  useEffect(() => {
    load();
    function key(e) {
      if ((e.ctrlKey || e.metaKey) && e.key === 'k') {
        e.preventDefault();
        input.current?.focus();
      }
      if (e.key === 'Escape') {
        search('');
        toggle(false);
      }
    }
    document.addEventListener('keydown', key);
    return () => document.removeEventListener('keydown', key);
  }, []);
  useEffect(() => {
    document.body.classList.toggle('light', light);
    localStorage.adminTheme = light ? 'light' : 'dark';
  }, [light]);
  useEffect(() => {
    const t = setTimeout(() => notify(''), 4000);
    return () => clearTimeout(t);
  }, [message]);
  async function save(cmd) {
    if (demo) set(simulate(state, cmd));
    else {
      await request('admin', cmd);
      await load();
    }
    open(null);
    notify(demo ? 'Demo updated in this tab' : 'Account updated');
  }
  if (error || !state)
    return (
      <div className="gate">
        <section>
          <img src="/devorbit.svg" width="44" />
          <h1>DevOrbit Admin</h1>
          <p>{error || 'Loading accounts…'}</p>
          {error && (
            <div className="row">
              <a className="btn primary" href="/login">
                Sign in
              </a>
              <button onClick={load}>Retry</button>
            </div>
          )}
        </section>
      </div>
    );
  const match = (s) => s.toLowerCase().includes(q.toLowerCase());
  const results = links
    .filter((l) => match(l[1]))
    .map(([k, n]) => [k, n])
    .concat(
      state.users
        .filter((u) => match([u.name, u.email, u.id].join(' ')))
        .map((u) => ['users/' + u.id + '?batch=' + batch, u.email]),
    );
  if (!demo && /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(q) && !results.length)
    results.push(['users/' + q, 'Look up account by ID']);
  const logout = async () => {
    try {
      if (!demo) await request('auth/logout', {});
      location.assign(demo ? '/admin' : '/login');
    } catch (e) {
      notify(e.message);
    }
  };
  return (
    <div className={'shell ' + (fold ? 'fold' : '')}>
      {fold && <button className="veil" aria-label="Close navigation" onClick={() => toggle(false)} />}
      <aside className="rail">
        <a className="brand row" href={href('overview')}>
          <b className="logo">
            <img width="21" src="/devorbit.svg" />
          </b>
          <div>
            DevOrbit<small>Admin Console</small>
          </div>
        </a>
        <div className="env">
          <i />
          {demo ? 'Demo · Sample data' : 'Live accounts'}
        </div>
        <nav>
          {navigation.map(([g, items]) => (
            <div key={g}>
              <small>{g}</small>
              {items.map(([k, n, I, p]) => (
                <a
                  key={k}
                  title={demo && p ? n + ' · Design preview' : n}
                  aria-current={page === k ? 'page' : undefined}
                  href={href(k)}
                >
                  <I />
                  {n}
                  {demo && k === 'support' && <em>12</em>}
                </a>
              ))}
            </div>
          ))}
        </nav>
        <div className="profile row">
          <b className="avatar">{initials(state.actor)}</b>
          <div>
            {state.actor}
            <small>Administrator</small>
          </div>
          <button title={demo ? 'Exit demo' : 'Sign out'} onClick={logout}>
            <LogOut />
          </button>
        </div>
      </aside>
      <div id="main-content" className="surface">
        <header className="top spread">
          <div className="row">
            <button title="Toggle navigation" onClick={() => toggle(!fold)}>
              <PanelLeft />
            </button>
            <span>Admin</span> / <strong>{title}</strong>
          </div>
          <div className="finder">
            <Search />
            <input
              ref={input}
              placeholder="Search users and pages…"
              value={q}
              onChange={(e) => search(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && results[0]) location.href = href(results[0][0]);
              }}
            />
            <kbd>Ctrl K</kbd>
            {q && (
              <section>
                {results.slice(0, 8).map(([key, n]) => (
                  <a key={key} href={href(key)}>
                    {n}
                  </a>
                ))}
                {!results.length && 'No matches in this batch'}
                <button onClick={() => search('')}>
                  <X /> Close
                </button>
              </section>
            )}
          </div>
          <div className="row">
            <button title="Switch theme" onClick={() => theme(!light)}>
              {light ? <Moon /> : <Sun />}
            </button>
            <button title="Refresh" onClick={load}>
              <RefreshCw />
            </button>
            <a className="btn" title="Recent changes" href={href('audit')}>
              <Bell />
            </a>
            <b className="avatar">{initials(state.actor)}</b>
          </div>
        </header>
        {!demo && (!links.some(([key]) => key === page) || detail) ? (
          <main>
            <h1>Page unavailable</h1>
            <a href="/admin/users">Manage live accounts</a>
          </main>
        ) : page === 'system' && !demo ? (
          <Health />
        ) : demo && (preview || detail) ? (
          <Suspense fallback="Loading design…">
            <Preview number={detail || preview} page={page} notify={notify} />
          </Suspense>
        ) : page === 'settings' ? (
          <main>
            <h1>Settings</h1>
            <section>
              <h2>{state.actor}</h2>
              <p>
                {demo
                  ? 'Demo changes stay in this browser tab.'
                  : 'Only the verified owner account can manage users.'}
              </p>
              <div className="row wrap">
                <button onClick={() => theme(!light)}>Use {light ? 'dark' : 'light'} theme</button>
                {demo && (
                  <button
                    onClick={() => {
                      sessionStorage.removeItem('devorbit-admin-demo-v1');
                      load();
                    }}
                  >
                    Reset demo
                  </button>
                )}
                <a href="/app/today">
                  Open DevOrbit <ChevronRight />
                </a>
                <button onClick={logout}>{demo ? 'Exit demo' : 'Sign out'}</button>
              </div>
            </section>
          </main>
        ) : (
          <Workspace {...{ page, sub, state, open, batch }} />
        )}
      </div>
      {modal && <Actions {...{ modal, state, open, save, batch }} />}
      {message && (
        <div className="notice" role="status">
          {message}
        </div>
      )}
    </div>
  );
}
createRoot(document.getElementById('root')).render(<Admin />);
