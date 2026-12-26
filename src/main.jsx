import { StrictMode, Suspense, lazy, useCallback, useEffect, useEffectEvent, useMemo, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Link, Navigate, NavLink, Outlet, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import {
  Activity, Archive, Orbit, ArrowRight, Bell, BookOpen, CalendarDays, ChartNoAxesCombined, ChevronRight, CircleHelp, CodeXml, Ellipsis,
  Film, GitBranch, Hammer, House, Layers3, LogOut, Menu, Newspaper, NotebookPen, Search, Settings2, Sparkles, Swords, Trophy, UserRound, Users, X,
} from 'lucide-react';
import { applyAction, articleReactionSchema, countGuestProgress, guestProgressSchema, guestProgressToImport, maxArticleReactions, newWorkspace } from '../shared/model.js';
import { AppContext, Brand, Button, ErrorBox, ThemeToggle, api, cls, useRemote } from './ui.jsx';
import './style.css';
import './mobile.css';
import './design-fonts.css';
import { PlanReminderCard, usePlanningClock } from './planning.jsx';
import { learningReminder } from '../shared/planning.js';

const selectPage = (load, name) => lazy(() => load().then(module => ({ default: module[name] })));
const planPages = () => import('./plans.jsx');
const settings = () => import('./settings.jsx');
const learning = () => import('./learning.jsx');
const community = () => import('./community.jsx');
const Intelligence = selectPage(() => import('./intelligence.jsx'), 'Intelligence');
const [Today, Plans, PublicPlan, Analytics] = ['Today', 'Plans', 'PublicPlan', 'Analytics'].map(name => selectPage(planPages, name));
const [AccountScreen, Settings, PublicProfile, MyProfile] = ['AccountScreen', 'Settings', 'PublicProfile', 'MyProfile'].map(name => selectPage(settings, name));
const [Coding, GithubExplore, Library, Mentor, Projects, Revision, Roadmaps, Vault] = ['Coding', 'GithubExplore', 'Library', 'Mentor', 'Projects', 'Revision', 'Roadmaps', 'Vault'].map(name => selectPage(learning, name));
const [Feed, Reels] = ['Feed', 'Reels'].map(name => selectPage(() => import('./feed.jsx'), name));
const [Battles, Friends, Leaderboard] = ['Battles', 'Friends', 'Leaderboard'].map(name => selectPage(community, name));

export const groups = [
  ['Daily preparation', [['today', 'Today', House, Today], ['plans', 'Plans', CalendarDays, Plans], ['coding', 'Practice', CodeXml, Coding], ['revision', 'Daily Revision', Activity, Revision]]],
  ['Learn & build', [['roadmaps', 'Learning Roadmaps', Layers3, Roadmaps], ['library', 'Learning Library', BookOpen, Library], ['projects', 'Build Projects', Hammer, Projects], ['vault', 'Knowledge Vault', NotebookPen, Vault], ['mentor', 'AI Mentor', Sparkles, Mentor]]],
  ['Discover', [['feed', 'Tech Feed', Newspaper, Feed], ['reels', 'Tech Reels', Film, Reels], ['github', 'GitHub Explore', GitBranch, GithubExplore]]],
  ['Community', [['friends', 'Friends & Developers', Users, Friends], ['battles', 'Battle Arena', Swords, Battles], ['leaderboard', 'Leaderboard', Trophy, Leaderboard]]],
  ['Progress & settings', [['analytics', 'Growth Analytics', ChartNoAxesCombined, Analytics], ['profile', 'Your Profile', UserRound, MyProfile], ['intelligence', 'Orbit Intelligence', Sparkles, Intelligence], ['settings', 'Settings', Settings2, Settings]]],
];
const sections = groups.flatMap(([, items]) => items);
const mobileTabs = [['today', 'Today', House], ['plans', 'Plans', CalendarDays], ['coding', 'Practice', CodeXml], ['reels', 'Reels', Film]];
const quickAccess = ['feed', 'revision', 'friends', 'settings'];
const mobileGroups = [
  ['Quick access', quickAccess.map(id => sections.find(section => section[0] === id))],
  ...groups.map(([title, items]) => [title, items
    .filter(([id]) => !quickAccess.includes(id) && !mobileTabs.some(tab => tab[0] === id))]),
].filter(([, items]) => items.length);
const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
const guestKey = 'devgrowth-guest-v1';
const themeKey = 'devgrowth-theme';
const reelStorageKey = owner => 'devgrowth-reel-reactions:' + owner;
const reelReactionKey = ({ id, value }) => id + ':' + value;

function storedReelReactions(owner) {
  if (!owner) return new Map();
  try {
    const stored = JSON.parse(sessionStorage.getItem(reelStorageKey(owner))) ?? [];
    return new Map(stored.flatMap(change => {
      const result = articleReactionSchema.safeParse(change);
      return result.success ? [[reelReactionKey(result.data), result.data]] : [];
    }));
  } catch { return new Map(); }
}

function guestWorkspace() {
  try { return JSON.parse(localStorage.getItem(guestKey)) ?? newWorkspace(timezone); }
  catch { return newWorkspace(timezone); }
}

function savedTheme() {
  try { return localStorage.getItem(themeKey) === 'light' ? 'light' : 'dark'; }
  catch { return 'dark'; }
}

function applyTheme(theme) {
  document.documentElement.dataset.theme = theme;
  document.querySelector('meta[name="theme-color"]').content = theme === 'light' ? '#f7f6fb' : '#101016';
}

const initialTheme = savedTheme();
applyTheme(initialTheme);

function App() {
  const planningNow = usePlanningClock();
  const navigate = useNavigate();
  const location = useLocation();
  const [state, setState] = useState(guestWorkspace);
  const [guestSnapshot, setGuestSnapshot] = useState(null);
  const [theme, setTheme] = useState(initialTheme);
  const stateRef = useRef(state);
  const [user, setUser] = useState(null);
  const [ready, setReady] = useState(false);
  const [problem, setProblem] = useState('');
  const [pending, setPending] = useState(false);
  const [toast, notify] = useState('');
  const [showSearch, setShowSearch] = useState(false);
  const [search, setSearch] = useState('');
  const mobileDirectory = useRef(null);
  const [collapsed, setCollapsed] = useState(false);
  const [showNotifications, setShowNotifications] = useState(false);
  const [showAccount, setShowAccount] = useState(false);
  const queue = useRef(Promise.resolve());
  const reelOutbox = useRef({ owner: null, changes: new Map() });
  const [reelChanges, setReelChanges] = useState(() => new Map());
  const [reelSavedRevision, setReelSavedRevision] = useState(0);
  const config = useRemote('/config');
  // The social inbox loads on opening; study reminders use the independent planning clock.
  const notificationList = useRemote(showNotifications && user?.profile ? '/notifications' : null, { revision: user?.id });
  const applyState = useCallback(next => { stateRef.current = next; setState(next); }, []);
  const enqueue = useCallback(run => {
    const next = queue.current.catch(() => {}).then(run);
    queue.current = next;
    return next;
  }, []);
  const updateReelOutbox = useCallback((owner, changes) => {
    reelOutbox.current = { owner, changes };
    setReelChanges(changes);
    if (!owner) return;
    try {
      if (changes.size) sessionStorage.setItem(reelStorageKey(owner), JSON.stringify([...changes.values()]));
      else sessionStorage.removeItem(reelStorageKey(owner));
    } catch { /* Queued changes are still kept in memory. */ }
  }, []);
  const refreshSession = useCallback(() => enqueue(async () => {
    const result = await api('/session');
    const guest = guestWorkspace();
    const workspace = result.user ? await api('/workspace', { method: 'PUT', data: { timezone } }) : guest;
    const owner = result.user?.id ?? null;
    if (owner !== reelOutbox.current.owner) updateReelOutbox(owner, storedReelReactions(owner));
    setUser(result.user);
    setGuestSnapshot(result.user ? guest : null);
    applyState(workspace);
    return result.user;
  }), [applyState, enqueue, updateReelOutbox]);
  const initialize = useCallback(async () => {
    setProblem('');
    setReady(false);
    try { await refreshSession(); }
    catch (error) { setProblem(error.message); }
    finally { setReady(true); }
  }, [refreshSession]);
  useEffect(() => { initialize(); }, [initialize]);
  useEffect(() => {
    if (!user?.id) return;
    const update = event => { if (event.key === guestKey || event.key === null) setGuestSnapshot(guestWorkspace()); };
    window.addEventListener('storage', update);
    return () => window.removeEventListener('storage', update);
  }, [user?.id]);
  useEffect(() => {
    const mobile = window.matchMedia('(max-width: 800px)');
    const closeOnDesktop = event => { if (!event.matches) mobileDirectory.current?.close(); };
    mobile.addEventListener('change', closeOnDesktop);
    return () => mobile.removeEventListener('change', closeOnDesktop);
  }, []);
  useEffect(() => {
    mobileDirectory.current?.close();
    setShowSearch(false);
    setShowAccount(false);
    setShowNotifications(false);
    window.scrollTo(0, 0);
  }, [location.pathname]);
  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => notify(''), 3800);
    return () => clearTimeout(timer);
  }, [toast]);
  useEffect(() => {
    const handle = event => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') { event.preventDefault(); setShowSearch(value => !value); }
      if (event.key === 'Escape') { setShowSearch(false); setShowNotifications(false); setShowAccount(false); }
    };
    window.addEventListener('keydown', handle);
    return () => window.removeEventListener('keydown', handle);
  }, []);

  const act = (action, options = {}) => {
    const key = reelReactionKey(action);
    const superseded = action.type === 'article' && reelOutbox.current.changes.get(key);
    const run = async () => {
      setPending(true);
      try {
        let result;
        if (user) result = await api('/workspace/actions', { method: 'POST', data: action });
        else {
          result = applyAction(stateRef.current, action, options);
          if (action.type === 'article' && ['saved', 'read'].includes(action.value)) {
            const article = result.state.articles[action.id];
            if (article.saved || article.read) {
              if (options.story) article.story = options.story;
            } else delete article.story;
          }
          try { localStorage.setItem(guestKey, JSON.stringify(result.state)); }
          catch { throw new Error('Guest storage is full or unavailable. Export your data or sign in.'); }
        }
        if (superseded && reelOutbox.current.owner === user?.id && reelOutbox.current.changes.get(key) === superseded) {
          const remaining = new Map(reelOutbox.current.changes);
          remaining.delete(key);
          updateReelOutbox(user.id, remaining);
        }
        applyState(result.state);
        if (options.message) notify(options.message);
        return result;
      } finally { setPending(false); }
    };
    return enqueue(run);
  };
  const simple = (action, options) => act(action, options).catch(error => notify(error.message));
  const queueReelReaction = ({ id, value, enabled }) => {
    const { owner, changes } = reelOutbox.current;
    if (!owner) return simple({ type: 'article', id, value, enabled });
    const change = { id, value, enabled };
    updateReelOutbox(owner, new Map(changes).set(reelReactionKey(change), change));
  };
  const flushReelReactions = () => {
    const { owner, changes } = reelOutbox.current;
    if (!owner || !changes.size) return;
    const snapshot = [...changes];
    return enqueue(async () => {
      for (let start = 0; start < snapshot.length; start += maxArticleReactions) {
        if (reelOutbox.current.owner !== owner) return;
        const batch = snapshot.slice(start, start + maxArticleReactions).filter(([key, change]) => reelOutbox.current.changes.get(key) === change);
        if (!batch.length) continue;
        const updates = batch.map(([, change]) => change);
        const result = await api('/workspace/actions', { method: 'POST', data: { type: 'article-reactions', owner, changes: updates }, keepalive: true });
        const remaining = new Map(reelOutbox.current.changes);
        // A tap made while this request was in flight belongs to the next batch.
        for (const [key, change] of batch) if (remaining.get(key) === change) remaining.delete(key);
        updateReelOutbox(owner, remaining);
        applyState(result.state);
        if (updates.some(change => change.value === 'saved')) setReelSavedRevision(value => value + 1);
      }
    }).catch(error => notify('Reel changes are queued for retry. ' + error.message));
  };
  const flushOnBoundary = useEffectEvent(flushReelReactions);
  useEffect(() => { flushOnBoundary(); }, [location.key, user?.id]);
  useEffect(() => {
    const flush = () => { flushOnBoundary(); };
    const flushWhenHidden = () => { if (document.hidden) flush(); };
    window.addEventListener('online', flush);
    window.addEventListener('pagehide', flush);
    document.addEventListener('visibilitychange', flushWhenHidden);
    return () => {
      window.removeEventListener('online', flush);
      window.removeEventListener('pagehide', flush);
      document.removeEventListener('visibilitychange', flushWhenHidden);
    };
  }, []);
  const signOut = async () => {
    try {
      await flushReelReactions();
      await api('/auth/logout', { method: 'POST' });
      await initialize();
      navigate('/login', { replace: true });
    } catch (error) { notify(error.message); }
  };
  const current = sections.find(([id]) => location.pathname.split('/')[2] === id);
  const feedPage = current?.[0] === 'feed';
  const projectsPage = current?.[0] === 'projects';
  const mentorPage = current?.[0] === 'mentor';
  const vaultPage = current?.[0] === 'vault';
  const projectParams = new URLSearchParams(location.search);
  const projectEditor = projectParams.has('new') || projectParams.has('edit');
  const headerProject = state.projects.find(item => item.id === projectParams.get('project'));
  const projectHeading = projectEditor ? projectParams.has('edit') ? 'Edit project' : 'New project' : projectParams.has('project') ? 'Project detail' : 'Build projects';
  const articleReaderPage = feedPage && /^\/app\/feed\/[^/]+\/?$/.test(location.pathname);
  const feedTabs = [...mobileTabs.slice(0, 3), ['vault', 'Vault', Archive], ['feed', 'Feed', Newspaper]];
  const roadmapTabs = [...mobileTabs.slice(0, 3), ['roadmaps', 'Roadmaps', Layers3], ['feed', 'Feed', Newspaper]];
  const secondaryPage = current && !mobileTabs.some(([id]) => id === current[0]);
  const searchResults = sections.filter(([, title]) => title.toLowerCase().includes(search.trim().toLowerCase())).slice(0, 10);
  const planReminder = learningReminder(state, planningNow);
  const unread = (notificationList.data?.filter(item => item.unread).length || 0) + Number(Boolean(planReminder));
  const accountName = user?.profile?.displayName || user?.suggestion?.displayName || 'Guest learner';
  const changeTheme = next => {
    applyTheme(next);
    setTheme(next);
    try { localStorage.setItem(themeKey, next); }
    catch { /* The theme still works when browser storage is unavailable. */ }
  };
  const displayState = useMemo(() => {
    if (!reelChanges.size) return state;
    const articles = { ...state.articles };
    for (const { id, value, enabled } of reelChanges.values()) articles[id] = { ...articles[id], [value]: enabled };
    return { ...state, articles };
  }, [state, reelChanges]);
  const guestTransfer = useMemo(() => {
    const guest = user ? guestSnapshot : state;
    const parsed = guestProgressSchema.safeParse({ ...guest, timezone: guest?.preferences?.timezone, learningRoutine: guest?.preferences?.learningRoutine });
    if (!parsed.success) return null;
    const progress = guestProgressToImport(parsed.data, user ? state : newWorkspace());
    const counts = countGuestProgress(progress);
    return Object.values(counts).some(Boolean) ? { progress, counts } : null;
  }, [state, guestSnapshot, user]);
  const context = { state: displayState, user, accountName, theme, changeTheme, act, simple, pending, notify, refreshSession,
    guestTransfer, queueReelReaction, flushReelReactions, reelSavedRevision, config: config.data ?? {}, configRemote: config };
  const inApp = location.pathname.startsWith('/app');
  return <AppContext.Provider value={context}>
    <Suspense fallback={<div className="app-loader"><Brand /><div className="skeleton" role="status" aria-label="Loading"><i /><i /><i /></div></div>}>
    {!ready ? <div className="app-loader"><Brand /><div className="skeleton"><i /><i /><i /></div><span>Opening your workspace…</span></div> :
      problem ? <div className="app-loader"><Brand /><ErrorBox error={problem} retry={initialize} /></div> :
      inApp ? <div className={cls('layout', vaultPage && 'vault-page', mentorPage && 'mentor-page', feedPage && 'feed-page', articleReaderPage && 'article-reader-page', collapsed && 'rail-collapsed', current?.[0] === 'reels' && 'reels-page')}>
        <a href="#main-content" className="skip">Skip to content</a>
        <aside className="sidebar" aria-label="Primary navigation">
          <Brand />
          <nav>{groups.map(([title, items]) => <div className="nav-group" key={title}><div className="nav-label">{title}</div>{items.map(([id, name, Icon]) =>
            <NavLink key={id} to={'/app/' + id} title={name} className={({ isActive }) => cls('nav-item', isActive && 'active')}><Icon size={17} /><span>{name}</span></NavLink>)}</div>)}</nav>
          <div className="sidebar-bottom"><span className="online-dot" /><span>{user ? 'Account workspace' : 'Guest workspace'}</span></div>
        </aside>
        <div className="main-area">
          <div className="topbar">{projectsPage && (projectEditor || projectParams.has('project')) ? <div className="brand mobile-brand pj-mobile-heading"><Link to="/app/projects" className="icon-button" aria-label="Back to projects">{projectEditor ? <X size={20}/> : <ChevronRight size={20} style={{transform:'rotate(180deg)'}}/>}</Link><b>{projectHeading}</b></div> : <Brand compact mark={feedPage ? <Orbit className="feed-brand-mark" aria-hidden="true" /> : undefined} label={vaultPage ? 'Knowledge vault' : mentorPage ? 'AI mentor' : projectsPage ? projectHeading : feedPage ? 'Tech Feed' : current?.[0] === 'plans' ? 'Plans' : current?.[0] === 'coding' ? 'Practice' : 'DevOrbit'} />}<div className="breadcrumb">
            <button className="icon-button menu-desktop" aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'} onClick={() => setCollapsed(value => !value)}><Menu size={18} /></button>
            <span className="breadcrumb-root">Workspace</span><ChevronRight size={14} className="breadcrumb-root" /><strong>{current?.[1] || 'Today'}</strong>
          </div><div className="top-actions">
            <div className="stitch-mobile-tools">{vaultPage ? <><button className="kv-mobile-export" aria-label="Export notes" onClick={() => window.dispatchEvent(new Event('vault-export'))}><span className="kv-icon" aria-hidden="true">download</span></button><Button kind="primary" onClick={() => window.dispatchEvent(new Event('vault-new'))}>+ New</Button></> : mentorPage ? <><button className="am-header-history" aria-label="Recent mentor sessions" onClick={() => window.dispatchEvent(new Event('mentor-history'))}><span className="am-icon" aria-hidden="true">history</span>{user ? state.mentorSessions?.length || 0 : 0}</button><Button kind="primary" onClick={() => window.dispatchEvent(new Event('mentor-new-session'))}>+ New</Button></> : projectsPage ? projectEditor ? <Button kind="primary" disabled={pending} onClick={() => window.dispatchEvent(new Event('projects-submit'))}>{projectParams.has('edit') ? 'Save' : 'Create'}</Button> : headerProject ? headerProject.status !== 'Completed' && <Button kind="primary" disabled={pending} onClick={() => simple({type:'project',id:headerProject.id,item:{...headerProject,status:headerProject.status === 'Backlog' ? 'In progress' : 'Completed'}})}>{headerProject.status === 'Backlog' ? 'Start building' : 'Complete'}</Button> : <Button kind="primary" to="/app/projects?new=1">+ New</Button> : feedPage ? <><button className="icon-button" aria-label="Filter feed" onClick={() => window.dispatchEvent(new Event('toggle-feed-search'))}><Search size={17}/></button><Button to="/app/reels"><Film size={16}/>Reels</Button></> : current?.[0] === 'plans' ? <><Button to="/app/plans?availability=1" aria-label="Learning availability"><CalendarDays size={17} /></Button><Button kind="primary" aria-label="Create plan" to="/app/plans?new=1"><span>+</span> New</Button></> : current?.[0] === 'coding' ? <Button kind="primary" to="/app/coding#practice-quick-log">+ Quick log</Button> : null}</div>
            <button className="search-button" onClick={() => { setSearch(''); setShowSearch(true); }} aria-label="Search workspace"><Search size={17} /><span>Search workspace</span><kbd>Ctrl K</kbd></button>
            <div className="top-theme"><ThemeToggle /></div>
            <div className="menu-anchor"><button className="icon-button bell" aria-label={'Notifications' + (unread ? ', ' + unread + ' unread' : '')} aria-expanded={showNotifications} onClick={() => { setShowNotifications(value => !value); setShowAccount(false); }}><Bell size={18} />{unread > 0 && <i />}</button>
              {showNotifications && <div className="popover"><div className="popover-title">Notifications {user?.profile && <Button kind="text" disabled={notificationList.loading} onClick={notificationList.refresh}>Refresh</Button>}{unread > 0 && <Button kind="text" onClick={() => Promise.all([
                ...(user ? [api('/notifications/read', { method: 'PUT' })] : []),
                ...(planReminder ? [act({ type: 'plan-reminder', windowKey: planReminder.id, action: 'dismiss' })] : []),
              ]).then(notificationList.refresh).catch(error => notify(error.message))}>Mark all read</Button>}</div>
                {planReminder && <PlanReminderCard />}
                <ErrorBox error={notificationList.error} retry={notificationList.refresh} />
                {notificationList.loading && <p role="status">Loading notifications…</p>}
                {notificationList.data?.length ? notificationList.data.map(item => <Link to={item.path} key={item.id} onClick={() => setShowNotifications(false)}>{item.text}{item.unread && <span className="online-dot" />}</Link>) : !notificationList.loading && !notificationList.error && <p>{user ? 'You’re caught up.' : 'Sign in for friend and battle updates.'}</p>}</div>}
            </div>
            <div className="menu-anchor"><button className="account-button" aria-label="Account menu" aria-expanded={showAccount} onClick={() => { setShowAccount(value => !value); setShowNotifications(false); }}><span className="avatar">{accountName.slice(0, 1).toUpperCase()}</span><span>{accountName}</span></button>
              {showAccount && <div className="popover"><div className="popover-title">{accountName}</div>{!user && <p>Progress stays in this browser.</p>}<Link to="/app/settings" onClick={() => setShowAccount(false)}><Settings2 size={15} /> Settings</Link>
                <div className="account-theme"><span>Appearance</span><ThemeToggle /></div>
                {user ? <button onClick={signOut}><LogOut size={15} /> Sign out</button> : <Link to="/login"><ArrowRight size={15} /> Sign in</Link>}</div>}</div>
          </div></div>
          <main id="main-content" className="content">
            {!user && <div className="guest-banner guest-mode"><CircleHelp size={15} /><span>Guest workspace <span className="guest-detail">· Progress stays in this browser.</span></span><Link to="/login">Sign in <ArrowRight size={13} /></Link></div>}
            {user && guestTransfer && current?.[0] === 'today' && <div className="guest-banner"><CircleHelp size={15} /><span>Guest progress is available in this browser.</span><Link to="/app/settings?tab=Account">Review guest progress <ArrowRight size={13} /></Link></div>}
            {user && !user.profile && current?.[0] === 'today' && <div className="guest-banner"><UserRound size={15} /><span>Set up your profile to publish plans or join the community.</span><Link to="/app/profile">Set up profile <ArrowRight size={13} /></Link></div>}
            {!showNotifications && !articleReaderPage && !mentorPage && <PlanReminderCard />}
            <Suspense fallback={<div className="skeleton" role="status" aria-label="Loading page"><i /><i /><i /></div>}><Routes>
              <Route path="/app" element={<Navigate to="/app/today" replace />} />
              {sections.map(([id, , , View]) => <Route path={'/app/' + id + '/*'} key={id} element={<View key={id} />} />)}
              <Route path="*" element={<Navigate to="/app/today" replace />} />
            </Routes></Suspense>
          </main>
          <nav className="bottom-nav" aria-label="Mobile workspace">
            {(current?.[0] === 'roadmaps' ? roadmapTabs : feedPage || current?.[0] === 'reels' ? feedTabs : mobileTabs).map(([id, label, Icon]) => <NavLink key={id} to={'/app/' + id} className={({ isActive }) => cls((isActive || id === 'feed' && current?.[0] === 'reels') && 'active')}><span className="tab-icon"><Icon size={21} /></span><span>{label}</span></NavLink>)}
            {!feedPage && !['reels','roadmaps'].includes(current?.[0]) && <button type="button" className={cls(secondaryPage && 'active')} aria-haspopup="dialog" aria-controls="mobile-directory" onClick={() => { setShowAccount(false); setShowNotifications(false); mobileDirectory.current?.showModal(); }}><span className="tab-icon"><Ellipsis size={23} /></span><span>More</span></button>}
          </nav>
          <dialog ref={mobileDirectory} id="mobile-directory" className="mobile-directory" aria-labelledby="mobile-directory-title" onClick={event => { if (event.target === event.currentTarget) mobileDirectory.current.close(); }}>
            <div className="directory-sheet">
              <header className="directory-heading"><h2 id="mobile-directory-title">More</h2><button type="button" className="icon-button" aria-label="Close navigation" onClick={() => mobileDirectory.current.close()}><X size={20} /></button></header>
              <div className="directory-groups">{mobileGroups.map(([title, items]) => <section className="directory-group" key={title}>
                <h3>{title}</h3><div>{items.map(([id, label, Icon]) => <NavLink key={id} to={'/app/' + id} onClick={() => mobileDirectory.current.close()}><span className="mini-icon"><Icon size={18} /></span><span>{label}</span></NavLink>)}</div>
              </section>)}</div>
            </div>
          </dialog>
        </div>
      </div> :
      <Routes>
        <Route path="/" element={<Navigate to="/app/today" replace />} />
        {['login', 'register', 'forgot-password', 'reset-password', 'verify-email'].map(mode => <Route key={mode} path={'/' + mode} element={<AccountScreen mode={mode} />} />)}
        <Route element={<div className="public-shell"><div className="brand-row"><Brand /><ThemeToggle /></div><Outlet /></div>}>
          <Route path="/plans/:id" element={<PublicPlan />} />
          <Route path="/developers/:handle" element={<PublicProfile />} />
        </Route>
        <Route path="*" element={<Navigate to="/app/today" replace />} />
      </Routes>}
    </Suspense>
    {showSearch && <div className="dialog-overlay" onClick={() => setShowSearch(false)}><div className="dialog search-dialog" role="dialog" aria-modal="true" aria-label="Search workspace" onClick={event => event.stopPropagation()}>
      <div className="search-field"><Search size={19} /><input autoFocus aria-label="Search workspace" placeholder="Search workspace pages…" value={search} onChange={event => setSearch(event.target.value)} /><button className="icon-button" aria-label="Close search" onClick={() => setShowSearch(false)}><X size={18} /></button></div>
      {searchResults.map(([id, title, Icon]) => <Link key={id} to={'/app/' + id} onClick={() => setShowSearch(false)}><Icon size={17} />{title}<ChevronRight size={15} /></Link>)}
      {!searchResults.length && <p className="search-empty">No pages match your search.</p>}
      <Link to="/app/intelligence" onClick={() => setShowSearch(false)}><Sparkles size={17} />Describe what you want to do with Orbit<ChevronRight size={15} /></Link>
    </div></div>}
    {toast && <div className="toast" role="status">{toast}<button className="icon-button" aria-label="Dismiss message" onClick={() => notify('')}><X size={16} /></button></div>}
  </AppContext.Provider>;
}

createRoot(document.getElementById('root')).render(<StrictMode><BrowserRouter><App /></BrowserRouter></StrictMode>);
