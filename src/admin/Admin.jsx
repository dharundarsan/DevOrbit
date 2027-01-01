import { BrowserRouter, useLocation, useNavigate } from 'react-router-dom';
import { CssBaseline, ThemeProvider, Skeleton, LinearProgress, StyledEngineProvider } from '@mui/material';
import { workspaceThemes } from '../theme';
import { Analytics } from './Analytics';
import { Button } from './Controls';
import { Link } from 'react-router-dom';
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
    ['analytics', 'Analytics', ChartNoAxesCombined],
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
    ['ai', 'AI Operations', Cpu],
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
        <Button disabled={!checks} onClick={run}>
          Run checks
        </Button>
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
function App() {
  const [light, theme] = useState(localStorage.adminTheme === 'light');
  return (
    <ThemeProvider theme={workspaceThemes[light ? 'light' : 'dark']}>
      <CssBaseline />
      <Admin light={light} theme={theme} />
    </ThemeProvider>
  );
}
function Admin({ light, theme }) {
  const location = useLocation(),
    navigate = useNavigate();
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
  useEffect(() => {
    document.title = title + ' · DevOrbit Admin';
  }, [title]);

  const [state, set] = useState(null),
    [error, fail] = useState(''),
    [modal, open] = useState(null),
    [fold, toggle] = useState(false),
    [q, search] = useState(''),
    [message, notify] = useState('');
  const input = useRef();
  const [revision, refresh] = useState(0);
  const profile = page === 'users' ? sub : undefined;
  const load = () => refresh((n) => n + 1);
  React.useLayoutEffect(() => {
    open(null);
    search('');
    window.scrollTo(0, 0);
    if (matchMedia('(max-width:960px)').matches) toggle(false);
  }, [location.key]);
  useEffect(() => {
    let current = true;
    async function read() {
      try {
        const [snapshot, person] = await Promise.all([
          demo ? samples() : request('admin?page=' + batch),
          !demo && profile ? request('admin/users/' + encodeURIComponent(profile)) : null,
        ]);
        if (current) {
          set({ ...snapshot, batch, person });
          fail('');
        }
      } catch (e) {
        if (current) fail(e.message);
      }
    }
    read();
    return () => {
      current = false;
    };
  }, [batch, profile, revision]);
  useEffect(() => {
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
  React.useLayoutEffect(() => {
    document.documentElement.style.backgroundColor = light ? '#f7f6fb' : '#101016';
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
      load();
    }
    open(null);
    notify(demo ? 'Demo updated in this tab' : 'Account updated');
  }
  if (error || !state)
    return (
      <div className="gate" id="main-content">
        <section>
          <img src="/devorbit.svg" width="44" />
          <h1>DevOrbit Admin</h1>
          <p>{error || 'Loading accounts…'}</p>
          {error && (
            <div className="row">
              <a className="btn primary" href="/login">
                Sign in
              </a>
              <Button onClick={load}>Retry</Button>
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
      window.location.assign(demo ? '/admin' : '/login');
    } catch (e) {
      notify(e.message);
    }
  };
  return (
    <div className={'shell ' + (fold ? 'fold' : '')}>
      {fold && <Button className="veil" aria-label="Close navigation" onClick={() => toggle(false)} />}
      <aside className="rail">
        <Link className="brand row" to={href('overview')}>
          <b className="logo">
            <img width="21" src="/devorbit.svg" />
          </b>
          <div>
            DevOrbit<small>Admin Console</small>
          </div>
        </Link>
        <div className="env">
          <i />
          {demo ? 'Demo · Sample data' : 'Live accounts'}
        </div>
        <nav>
          {navigation.map(([g, items]) => (
            <div key={g}>
              <small>{g}</small>
              {items.map(([k, n, I, p]) => (
                <Link
                  key={k}
                  title={demo && p ? n + ' · Design preview' : n}
                  aria-current={page === k ? 'page' : undefined}
                  to={href(k)}
                >
                  <I />
                  {n}
                  {demo && k === 'support' && <em>12</em>}
                </Link>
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
          <Button title={demo ? 'Exit demo' : 'Sign out'} onClick={logout}>
            <LogOut />
          </Button>
        </div>
      </aside>
      <div id="main-content" className="surface">
        <header className="top spread">
          <div className="row">
            <Button title="Toggle navigation" onClick={() => toggle(!fold)}>
              <PanelLeft />
            </Button>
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
                if (e.key === 'Enter' && results[0]) navigate(href(results[0][0]));
              }}
            />
            <kbd>Ctrl K</kbd>
            {q && (
              <section>
                {results.slice(0, 8).map(([key, n]) => (
                  <Link key={key} to={href(key)}>
                    {n}
                  </Link>
                ))}
                {!results.length && 'No matches in this batch'}
                <Button onClick={() => search('')}>
                  <X /> Close
                </Button>
              </section>
            )}
          </div>
          <div className="row">
            <Button title="Switch theme" onClick={() => theme(!light)}>
              {light ? <Moon /> : <Sun />}
            </Button>
            <Button title="Refresh" onClick={load}>
              <RefreshCw />
            </Button>
            <Link className="btn" title="Recent changes" to={href('audit')}>
              <Bell />
            </Link>
            <b className="avatar">{initials(state.actor)}</b>
          </div>
        </header>
        {state.batch !== batch || (!demo && profile && state.person?.id !== profile && !error) ? (
          <main>
            <LinearProgress />
            <Skeleton height={160} />
          </main>
        ) : page === 'analytics' || (page === 'ai' && !sub) ? (
          <Analytics key={page} page={page} revision={revision} />
        ) : !demo && (!links.some(([key]) => key === page) || detail) ? (
          <main>
            <h1>Page unavailable</h1>
            <Link to="/admin/users">Manage live accounts</Link>
          </main>
        ) : page === 'system' && !demo ? (
          <Health />
        ) : demo && (preview || detail) ? (
          <Suspense fallback="Loading design…">
            <Preview key={location.pathname} number={detail || preview} page={page} notify={notify} />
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
                <Button onClick={() => theme(!light)}>Use {light ? 'dark' : 'light'} theme</Button>
                {demo && (
                  <Button
                    onClick={() => {
                      sessionStorage.removeItem('devorbit-admin-demo-v1');
                      load();
                    }}
                  >
                    Reset demo
                  </Button>
                )}
                <a href="/app/today">
                  Open DevOrbit <ChevronRight />
                </a>
                <Button onClick={logout}>{demo ? 'Exit demo' : 'Sign out'}</Button>
              </div>
            </section>
          </main>
        ) : (
          <Workspace key={location.pathname + batch} {...{ page, sub, state, open, batch, revision }} />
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
createRoot(document.getElementById('root')).render(
  <StyledEngineProvider injectFirst>
    <BrowserRouter>
      <App />
    </BrowserRouter>
  </StyledEngineProvider>,
);
