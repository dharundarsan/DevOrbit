import { BottomNavigation, BottomNavigationAction, ListItemButton, DialogActions, DialogTitle, Avatar, Badge, Dialog, Popover, Snackbar, StyledEngineProvider, ThemeProvider, Alert, Box, ButtonBase, IconButton, InputBase, Button as MuiButton, Icon as MuiIcon, Link as MuiLink, Skeleton, Typography } from '@mui/material';
import { StrictMode, Suspense, lazy, useCallback, useEffect, useEffectEvent, useMemo, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Link as RouterLink, Navigate, NavLink, Outlet, Route, Routes, useLocation, useNavigate } from 'react-router-dom';

import { applyAction, articleReactionSchema, countGuestProgress, guestProgressSchema, guestProgressToImport, maxArticleReactions, newWorkspace } from '../shared/model.js';
import { AppContext, api, brandTagline, cls, useRemote } from './ui.jsx';
import { workspaceThemes } from './theme.js';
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
  ['Daily preparation', [['today', 'Today', "home", Today], ['plans', 'Plans', "calendar_month", Plans], ['coding', 'Practice', "code", Coding], ['revision', 'Daily Revision', "monitor_heart", Revision]]],
  ['Learn & build', [['roadmaps', 'Learning Roadmaps', "layers", Roadmaps], ['library', 'Learning Library', "menu_book", Library], ['projects', 'Build Projects', "construction", Projects], ['vault', 'Knowledge Vault', "edit_note", Vault], ['mentor', 'AI Mentor', "auto_awesome", Mentor]]],
  ['Discover', [['feed', 'Tech Feed', "newspaper", Feed], ['reels', 'Tech Reels', "movie", Reels], ['github', 'GitHub Explore', "account_tree", GithubExplore]]],
  ['Community', [['friends', 'Friends & Developers', "group", Friends], ['battles', 'Battle Arena', "swords", Battles], ['leaderboard', 'Leaderboard', "emoji_events", Leaderboard]]],
  ['Progress & settings', [['analytics', 'Growth Analytics', "show_chart", Analytics], ['profile', 'Your Profile', "person", MyProfile], ['intelligence', 'Orbit Intelligence', "auto_awesome", Intelligence], ['settings', 'Settings', "settings", Settings]]],
];
const sections = groups.flatMap(([, items]) => items);
const mobileTabs = [['today', 'Today', "home"], ['plans', 'Plans', "calendar_month"], ['coding', 'Practice', "code"], ['reels', 'Reels', "movie"]];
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
  const [confirmation, setConfirmation] = useState(null);
  const pendingConfirmation = useRef(null);
  const finishConfirmation = accepted => {
    pendingConfirmation.current?.(accepted);
    pendingConfirmation.current = null;
    setConfirmation(null);
  };
  const confirm = message => new Promise(resolve => {
    pendingConfirmation.current?.(false);
    pendingConfirmation.current = resolve;
    setConfirmation(message);
  });
  useEffect(() => () => {
    pendingConfirmation.current?.(false);
    pendingConfirmation.current = null;
  }, [location.key]);
  const [showSearch, setShowSearch] = useState(false);
  const [search, setSearch] = useState('');
  const [mobileDirectoryOpen, setMobileDirectoryOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [notificationAnchor, setNotificationAnchor] = useState(null);
  const showNotifications = Boolean(notificationAnchor);
  const [accountAnchor, setAccountAnchor] = useState(null);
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
    const closeOnDesktop = event => { if (!event.matches) setMobileDirectoryOpen(false); };
    mobile.addEventListener('change', closeOnDesktop);
    return () => mobile.removeEventListener('change', closeOnDesktop);
  }, []);
  useEffect(() => {
    setMobileDirectoryOpen(false);
    setConfirmation(null);
    setShowSearch(false);
    setAccountAnchor(null);
    setNotificationAnchor(null);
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
  const feedTabs = [...mobileTabs.slice(0, 3), ['vault', 'Vault', "archive"], ['feed', 'Feed', "newspaper"]];
  const roadmapTabs = [...mobileTabs.slice(0, 3), ['roadmaps', 'Roadmaps', "layers"], ['feed', 'Feed', "newspaper"]];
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
  const context = { state: displayState, user, accountName, theme, changeTheme, act, simple, pending, notify, confirm, refreshSession,
    guestTransfer, queueReelReaction, flushReelReactions, reelSavedRevision, config: config.data ?? {}, configRemote: config };
  const inApp = location.pathname.startsWith('/app');
  return <ThemeProvider theme={workspaceThemes[theme]}><AppContext.Provider value={context}>
    <Suspense fallback={<Box className="app-loader"><MuiLink component={RouterLink} to="/app/today" underline="none" aria-label="DevOrbit home" className="brand"> <Box component="img" className="brand-mark" src="/devorbit.svg" alt="" width={39} height={39} /><Box component="span"><Typography component="b" variant="inherit">DevOrbit</Typography>{<Typography component="small" variant="inherit">{brandTagline}</Typography>}</Box></MuiLink><Skeleton variant="rounded" animation="wave" height={70} role="status" aria-label="Loading" /></Box>}>
    {!ready ? <Box className="app-loader"><MuiLink component={RouterLink} to="/app/today" underline="none" aria-label="DevOrbit home" className="brand"> <Box component="img" className="brand-mark" src="/devorbit.svg" alt="" width={39} height={39} /><Box component="span"><Typography component="b" variant="inherit">DevOrbit</Typography>{<Typography component="small" variant="inherit">{brandTagline}</Typography>}</Box></MuiLink><Skeleton variant="rounded" animation="wave" height={70} role="status" aria-label="Loading" /><Box component="span">Opening your workspace…</Box></Box> :
      problem ? <Box className="app-loader"><MuiLink component={RouterLink} to="/app/today" underline="none" aria-label="DevOrbit home" className="brand"> <Box component="img" className="brand-mark" src="/devorbit.svg" alt="" width={39} height={39} /><Box component="span"><Typography component="b" variant="inherit">DevOrbit</Typography>{<Typography component="small" variant="inherit">{brandTagline}</Typography>}</Box></MuiLink>{problem ? <Alert severity="error" className="error" action={initialize ? <MuiButton color="inherit" onClick={initialize}>Retry</MuiButton> : null}>{problem}</Alert> : null}</Box> :
      inApp ? <Box className={cls('layout', vaultPage && 'vault-page', mentorPage && 'mentor-page', feedPage && 'feed-page', articleReaderPage && 'article-reader-page', collapsed && 'rail-collapsed', current?.[0] === 'reels' && 'reels-page')}>
        <MuiLink underline="none" href="#main-content" className="skip">Skip to content</MuiLink>
        <Box component="aside" className="sidebar" aria-label="Primary navigation">
          <MuiLink component={RouterLink} to="/app/today" underline="none" aria-label="DevOrbit home" className="brand"> <Box component="img" className="brand-mark" src="/devorbit.svg" alt="" width={39} height={39} /><Box component="span"><Typography component="b" variant="inherit">DevOrbit</Typography>{<Typography component="small" variant="inherit">{brandTagline}</Typography>}</Box></MuiLink>
          <Box component="nav">{groups.map(([title, items]) => <Box className="nav-group" key={title}><Box className="nav-label">{title}</Box>{items.map(([id, name, Icon]) =>
            <ListItemButton component={NavLink} key={id} to={'/app/' + id} title={name} selected={current?.[0] === id} className={cls('nav-item', current?.[0] === id && 'active')}><MuiIcon aria-hidden="true" sx={{ fontSize: 17 }}>{Icon}</MuiIcon><Box component="span">{name}</Box></ListItemButton>)}</Box>)}</Box>
          <Box className="sidebar-bottom"><Box component="span" className="online-dot" /><Box component="span">{user ? 'Account workspace' : 'Guest workspace'}</Box></Box>
        </Box>
        <Box className="main-area">
          <Box className="topbar">{projectsPage && (projectEditor || projectParams.has('project')) ? <Box className="brand mobile-brand pj-mobile-heading"><MuiLink component={RouterLink} underline="none" to="/app/projects" className="icon-button" aria-label="Back to projects">{projectEditor ? <MuiIcon aria-hidden="true" sx={{ fontSize: 20 }}>{'close'}</MuiIcon> : <MuiIcon aria-hidden="true" sx={{ fontSize: 20 }} style={{transform:'rotate(180deg)'}}>{'chevron_right'}</MuiIcon>}</MuiLink><Typography component="b" variant="inherit">{projectHeading}</Typography></Box> : <MuiLink component={RouterLink} to="/app/today" underline="none" aria-label="DevOrbit home" className="brand mobile-brand">{(feedPage ? <MuiIcon baseClassName="material-symbols-outlined" className="feed-brand-mark" aria-hidden="true">{'orbit'}</MuiIcon> : undefined) ?? <Box component="img" className="brand-mark" src="/devorbit.svg" alt="" width={39} height={39} />}<Box component="span"><Typography component="b" variant="inherit">{vaultPage ? 'Knowledge vault' : mentorPage ? 'AI mentor' : projectsPage ? projectHeading : feedPage ? 'Tech Feed' : current?.[0] === 'plans' ? 'Plans' : current?.[0] === 'coding' ? 'Practice' : 'DevOrbit'}</Typography></Box></MuiLink>}<Box className="breadcrumb">
            <IconButton type="submit" className="icon-button menu-desktop" aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'} onClick={() => setCollapsed(value => !value)}><MuiIcon aria-hidden="true" sx={{ fontSize: 18 }}>{'menu'}</MuiIcon></IconButton>
            <Box component="span" className="breadcrumb-root">Workspace</Box><MuiIcon aria-hidden="true" sx={{ fontSize: 14 }} className="breadcrumb-root">{'chevron_right'}</MuiIcon><Typography component="strong" variant="inherit">{current?.[1] || 'Today'}</Typography>
          </Box><Box className="top-actions">
            <Box className="stitch-mobile-tools">{vaultPage ? <><IconButton type="submit" className="kv-mobile-export" aria-label="Export notes" onClick={() => window.dispatchEvent(new Event('vault-export'))}><MuiIcon baseClassName="material-symbols-outlined" className="kv-icon" aria-hidden="true">{'download'}</MuiIcon></IconButton><MuiButton variant="contained" className="button primary" type="submit" onClick={() => window.dispatchEvent(new Event('vault-new'))}>+ New</MuiButton></> : mentorPage ? <><MuiButton type="submit" className="am-header-history" aria-label="Recent mentor sessions" onClick={() => window.dispatchEvent(new Event('mentor-history'))}><MuiIcon baseClassName="material-symbols-outlined" className="am-icon" aria-hidden="true">{'history'}</MuiIcon>{user ? state.mentorSessions?.length || 0 : 0}</MuiButton><MuiButton variant="contained" className="button primary" type="submit" onClick={() => window.dispatchEvent(new Event('mentor-new-session'))}>+ New</MuiButton></> : projectsPage ? projectEditor ? <MuiButton variant="contained" className="button primary" type="submit" disabled={pending} onClick={() => window.dispatchEvent(new Event('projects-submit'))}>{projectParams.has('edit') ? 'Save' : 'Create'}</MuiButton> : headerProject ? headerProject.status !== 'Completed' && <MuiButton variant="contained" className="button primary" type="submit" disabled={pending} onClick={() => simple({type:'project',id:headerProject.id,item:{...headerProject,status:headerProject.status === 'Backlog' ? 'In progress' : 'Completed'}})}>{headerProject.status === 'Backlog' ? 'Start building' : 'Complete'}</MuiButton> : <MuiButton variant="contained" className="button primary" component={RouterLink} to="/app/projects?new=1">+ New</MuiButton> : feedPage ? <><IconButton type="submit" className="icon-button" aria-label="Filter feed" onClick={() => window.dispatchEvent(new Event('toggle-feed-search'))}><MuiIcon aria-hidden="true" sx={{ fontSize: 17 }}>{'search'}</MuiIcon></IconButton><MuiButton variant="outlined" className="button" component={RouterLink} to="/app/reels"><MuiIcon aria-hidden="true" sx={{ fontSize: 16 }}>{'movie'}</MuiIcon>Reels</MuiButton></> : current?.[0] === 'plans' ? <><MuiButton variant="outlined" className="button" component={RouterLink} to="/app/plans?availability=1" aria-label="Learning availability"><MuiIcon aria-hidden="true" sx={{ fontSize: 17 }}>{'calendar_month'}</MuiIcon></MuiButton><MuiButton variant="contained" className="button primary" component={RouterLink} to="/app/plans?new=1" aria-label="Create plan"><Box component="span">+</Box> New</MuiButton></> : current?.[0] === 'coding' ? <MuiButton variant="contained" className="button primary" component={RouterLink} to="/app/coding#practice-quick-log">+ Quick log</MuiButton> : null}</Box>
            <MuiButton type="submit" className="search-button" onClick={() => { setSearch(''); setShowSearch(true); }} aria-label="Search workspace"><MuiIcon aria-hidden="true" sx={{ fontSize: 17 }}>{'search'}</MuiIcon><Box component="span">Search workspace</Box><Box component="kbd">Ctrl K</Box></MuiButton>
            <Box className="top-theme"><IconButton type="button" className="icon-button" aria-label={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"} title={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"} onClick={() => changeTheme(theme === "dark" ? "light" : "dark")}><MuiIcon aria-hidden="true" sx={{ fontSize: 18 }}>{theme === "dark" ? "light_mode" : "dark_mode"}</MuiIcon></IconButton></Box>
            <Box className="menu-anchor"><IconButton type="submit" className="icon-button bell" aria-label={'Notifications' + (unread ? ', ' + unread + ' unread' : '')} aria-expanded={showNotifications} aria-haspopup="dialog" onClick={event => { setNotificationAnchor(event.currentTarget); setAccountAnchor(null); }}><Badge color="primary" variant="dot" invisible={!unread}><MuiIcon aria-hidden="true" sx={{ fontSize: 18 }}>{'notifications'}</MuiIcon></Badge></IconButton>
              <Popover open={Boolean(notificationAnchor)} anchorEl={notificationAnchor} onClose={() => setNotificationAnchor(null)} anchorOrigin={{ vertical: "bottom", horizontal: "right" }} transformOrigin={{ vertical: "top", horizontal: "right" }} slotProps={{ paper: { className: "popover", role: "dialog", "aria-label": "Notifications" } }}><Box className="popover-title">Notifications {user?.profile && <MuiButton variant="text" className="button text" type="submit" disabled={notificationList.loading} onClick={notificationList.refresh}>Refresh</MuiButton>}{unread > 0 && <MuiButton variant="text" className="button text" type="submit" onClick={() => Promise.all([
                ...(user ? [api('/notifications/read', { method: 'PUT' })] : []),
                ...(planReminder ? [act({ type: 'plan-reminder', windowKey: planReminder.id, action: 'dismiss' })] : []),
              ]).then(notificationList.refresh).catch(error => notify(error.message))}>Mark all read</MuiButton>}</Box>
                {planReminder && <PlanReminderCard />}
                {notificationList.error ? <Alert severity="error" className="error" action={notificationList.refresh ? <MuiButton color="inherit" onClick={notificationList.refresh}>Retry</MuiButton> : null}>{notificationList.error}</Alert> : null}
                {notificationList.loading && <Typography component="p" variant="inherit" role="status">Loading notifications…</Typography>}
                {notificationList.data?.length ? notificationList.data.map(item => <MuiLink component={RouterLink} underline="none" to={item.path} key={item.id} onClick={() => setNotificationAnchor(null)}>{item.text}{item.unread && <Box component="span" className="online-dot" />}</MuiLink>) : !notificationList.loading && !notificationList.error && <Typography component="p" variant="inherit">{user ? 'You’re caught up.' : 'Sign in for friend and battle updates.'}</Typography>}</Popover>
            </Box>
            <Box className="menu-anchor"><MuiButton type="submit" className="account-button" aria-label="Account menu" aria-expanded={Boolean(accountAnchor)} aria-haspopup="dialog" onClick={event => { setAccountAnchor(event.currentTarget); setNotificationAnchor(null); }}><Avatar className="avatar">{accountName.slice(0, 1).toUpperCase()}</Avatar><Box component="span">{accountName}</Box></MuiButton>
              <Popover open={Boolean(accountAnchor)} anchorEl={accountAnchor} onClose={() => setAccountAnchor(null)} anchorOrigin={{ vertical: "bottom", horizontal: "right" }} transformOrigin={{ vertical: "top", horizontal: "right" }} slotProps={{ paper: { className: "popover", role: "dialog", "aria-label": "Account menu" } }}><Box className="popover-title">{accountName}</Box>{!user && <Typography component="p" variant="inherit">Progress stays in this browser.</Typography>}<MuiLink component={RouterLink} underline="none" to="/app/settings" onClick={() => setAccountAnchor(null)}><MuiIcon aria-hidden="true" sx={{ fontSize: 15 }}>{'settings'}</MuiIcon> Settings</MuiLink>
                <Box className="account-theme"><Box component="span">Appearance</Box><IconButton type="button" className="icon-button" aria-label={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"} title={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"} onClick={() => changeTheme(theme === "dark" ? "light" : "dark")}><MuiIcon aria-hidden="true" sx={{ fontSize: 18 }}>{theme === "dark" ? "light_mode" : "dark_mode"}</MuiIcon></IconButton></Box>
                {user ? <MuiButton type="submit" onClick={signOut}><MuiIcon aria-hidden="true" sx={{ fontSize: 15 }}>{'logout'}</MuiIcon> Sign out</MuiButton> : <MuiLink component={RouterLink} underline="none" to="/login"><MuiIcon aria-hidden="true" sx={{ fontSize: 15 }}>{'arrow_forward'}</MuiIcon> Sign in</MuiLink>}</Popover></Box>
          </Box></Box>
          <Box component="main" id="main-content" className="content">
            {!user && <Box className="guest-banner guest-mode"><MuiIcon aria-hidden="true" sx={{ fontSize: 15 }}>{'help_outline'}</MuiIcon><Box component="span">Guest workspace <Box component="span" className="guest-detail">· Progress stays in this browser.</Box></Box><MuiLink component={RouterLink} underline="none" to="/login">Sign in <MuiIcon aria-hidden="true" sx={{ fontSize: 13 }}>{'arrow_forward'}</MuiIcon></MuiLink></Box>}
            {user && guestTransfer && current?.[0] === 'today' && <Box className="guest-banner"><MuiIcon aria-hidden="true" sx={{ fontSize: 15 }}>{'help_outline'}</MuiIcon><Box component="span">Guest progress is available in this browser.</Box><MuiLink component={RouterLink} underline="none" to="/app/settings?tab=Account">Review guest progress <MuiIcon aria-hidden="true" sx={{ fontSize: 13 }}>{'arrow_forward'}</MuiIcon></MuiLink></Box>}
            {user && !user.profile && current?.[0] === 'today' && <Box className="guest-banner"><MuiIcon aria-hidden="true" sx={{ fontSize: 15 }}>{'person'}</MuiIcon><Box component="span">Set up your profile to publish plans or join the community.</Box><MuiLink component={RouterLink} underline="none" to="/app/profile">Set up profile <MuiIcon aria-hidden="true" sx={{ fontSize: 13 }}>{'arrow_forward'}</MuiIcon></MuiLink></Box>}
            {!showNotifications && !articleReaderPage && !mentorPage && <PlanReminderCard />}
            <Suspense fallback={<Skeleton variant="rounded" animation="wave" height={70} role="status" aria-label="Loading" />}><Routes>
              <Route path="/app" element={<Navigate to="/app/today" replace />} />
              {sections.map(([id, , , View]) => <Route path={'/app/' + id + '/*'} key={id} element={<View key={id} />} />)}
              <Route path="*" element={<Navigate to="/app/today" replace />} />
            </Routes></Suspense>
          </Box>
          <BottomNavigation component="nav" className="bottom-nav" aria-label="Mobile workspace" showLabels
            value={current?.[0] === 'reels' ? 'feed' : secondaryPage && !feedPage && current?.[0] !== 'roadmaps' ? 'more' : current?.[0]}>
            {(current?.[0] === 'roadmaps' ? roadmapTabs : feedPage || current?.[0] === 'reels' ? feedTabs : mobileTabs).map(([id, label, icon]) =>
              <BottomNavigationAction component={NavLink} key={id} value={id} label={label} to={'/app/' + id}
                icon={<Box component="span" className="tab-icon"><MuiIcon aria-hidden="true" sx={{ fontSize: 21 }}>{icon}</MuiIcon></Box>} />
            )}
            {!feedPage && !['reels', 'roadmaps'].includes(current?.[0]) &&
              <BottomNavigationAction value="more" label="More" aria-haspopup="dialog" aria-controls="mobile-directory"
                onClick={() => { setAccountAnchor(null); setNotificationAnchor(null); setMobileDirectoryOpen(true); }}
                icon={<Box component="span" className="tab-icon"><MuiIcon aria-hidden="true" sx={{ fontSize: 23 }}>{'more_horiz'}</MuiIcon></Box>} />}
          </BottomNavigation>
          <Dialog open={mobileDirectoryOpen} onClose={() => setMobileDirectoryOpen(false)} aria-labelledby="mobile-directory-title" slotProps={{ container: { sx: { alignItems: "flex-end" } }, paper: { id: "mobile-directory", className: "mobile-directory", sx: { m: 0, width: "min(100%, 540px)", maxWidth: "none", background: "transparent" } } }}>
            <Box className="directory-sheet">
              <Box component="header" className="directory-heading"><Typography component="h2" variant="inherit" id="mobile-directory-title">More</Typography><IconButton type="button" className="icon-button" aria-label="Close navigation" onClick={() => setMobileDirectoryOpen(false)}><MuiIcon aria-hidden="true" sx={{ fontSize: 20 }}>{'close'}</MuiIcon></IconButton></Box>
              <Box className="directory-groups">{mobileGroups.map(([title, items]) => <Box component="section" className="directory-group" key={title}>
                <Typography component="h3" variant="inherit">{title}</Typography><Box>{items.map(([id, label, Icon]) => <ButtonBase component={NavLink} key={id} to={'/app/' + id} onClick={() => setMobileDirectoryOpen(false)}><Box component="span" className="mini-icon"><MuiIcon aria-hidden="true" sx={{ fontSize: 18 }}>{Icon}</MuiIcon></Box><Box component="span">{label}</Box></ButtonBase>)}</Box>
              </Box>)}</Box>
            </Box>
          </Dialog>
        </Box>
      </Box> :
      <Routes>
        <Route path="/" element={<Navigate to="/app/today" replace />} />
        {['login', 'register', 'forgot-password', 'reset-password', 'verify-email'].map(mode => <Route key={mode} path={'/' + mode} element={<AccountScreen mode={mode} />} />)}
        <Route element={<Box className="public-shell"><Box className="brand-row"><MuiLink component={RouterLink} to="/app/today" underline="none" aria-label="DevOrbit home" className="brand"> <Box component="img" className="brand-mark" src="/devorbit.svg" alt="" width={39} height={39} /><Box component="span"><Typography component="b" variant="inherit">DevOrbit</Typography>{<Typography component="small" variant="inherit">{brandTagline}</Typography>}</Box></MuiLink><IconButton type="button" className="icon-button" aria-label={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"} title={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"} onClick={() => changeTheme(theme === "dark" ? "light" : "dark")}><MuiIcon aria-hidden="true" sx={{ fontSize: 18 }}>{theme === "dark" ? "light_mode" : "dark_mode"}</MuiIcon></IconButton></Box><Outlet /></Box>}>
          <Route path="/plans/:id" element={<PublicPlan />} />
          <Route path="/developers/:handle" element={<PublicProfile />} />
        </Route>
        <Route path="*" element={<Navigate to="/app/today" replace />} />
      </Routes>}
    </Suspense>
    <Dialog open={showSearch} onClose={() => setShowSearch(false)} slotProps={{ paper: { "aria-label": "Search workspace", className: "dialog search-dialog" }, container: { sx: { alignItems: "flex-start", pt: "min(12vh, 100px)" } } }}>
      <Box className="search-field"><MuiIcon aria-hidden="true" sx={{ fontSize: 19 }}>{'search'}</MuiIcon><InputBase autoFocus placeholder="Search workspace pages…" value={search} onChange={event => setSearch(event.target.value)} slotProps={{ input: { "aria-label": "Search workspace" } }} /><IconButton type="submit" className="icon-button" aria-label="Close search" onClick={() => setShowSearch(false)}><MuiIcon aria-hidden="true" sx={{ fontSize: 18 }}>{'close'}</MuiIcon></IconButton></Box>
      {searchResults.map(([id, title, Icon]) => <MuiLink component={RouterLink} underline="none" key={id} to={'/app/' + id} onClick={() => setShowSearch(false)}><MuiIcon aria-hidden="true" sx={{ fontSize: 17 }}>{Icon}</MuiIcon>{title}<MuiIcon aria-hidden="true" sx={{ fontSize: 15 }}>{'chevron_right'}</MuiIcon></MuiLink>)}
      {!searchResults.length && <Typography component="p" variant="inherit" className="search-empty">No pages match your search.</Typography>}
      <MuiLink component={RouterLink} underline="none" to="/app/intelligence" onClick={() => setShowSearch(false)}><MuiIcon aria-hidden="true" sx={{ fontSize: 17 }}>{'auto_awesome'}</MuiIcon>Describe what you want to do with Orbit<MuiIcon aria-hidden="true" sx={{ fontSize: 15 }}>{'chevron_right'}</MuiIcon></MuiLink>
    </Dialog>
    <Dialog open={confirmation !== null} onClose={() => finishConfirmation(false)} aria-labelledby="confirmation-title">
      <DialogTitle id="confirmation-title">{confirmation}</DialogTitle>
      <DialogActions>
        <MuiButton autoFocus type="button" onClick={() => finishConfirmation(false)}>Cancel</MuiButton>
        <MuiButton variant="contained" color="error" type="button" onClick={() => finishConfirmation(true)}>Confirm</MuiButton>
      </DialogActions>
    </Dialog>
    <Snackbar
      open={Boolean(toast)}
      message={toast}
      onClose={(_, reason) => { if (reason !== 'clickaway') notify(''); }}
      slotProps={{ content: { role: 'status' } }}
      action={<IconButton aria-label="Dismiss message" onClick={() => notify('')}><MuiIcon aria-hidden="true">{'close'}</MuiIcon></IconButton>}
    />
  </AppContext.Provider></ThemeProvider>;
}

createRoot(document.getElementById('root')).render(<StrictMode><BrowserRouter><StyledEngineProvider injectFirst><App /></StyledEngineProvider></BrowserRouter></StrictMode>);
