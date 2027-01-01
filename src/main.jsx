import { useMediaQuery, AppBar, Breadcrumbs, Container, CssBaseline, DialogContent, Divider, InputAdornment, List, ListItem, ListItemIcon, ListItemText, ListSubheader, Menu, MenuItem, Stack, TextField, BottomNavigation, BottomNavigationAction, ListItemButton, DialogActions, DialogTitle, Avatar, Badge, Dialog, Popover, Snackbar, StyledEngineProvider, ThemeProvider, Alert, Box, IconButton, Button as MuiButton, Icon as MuiIcon, Link as MuiLink, Skeleton, Typography } from '@mui/material';
import { animateMomentum } from './momentum.js';
import { layers, momentum, logoPath } from '../shared/momentum.js';
import { useLayoutEffect, StrictMode, Suspense, lazy, useCallback, useEffect, useEffectEvent, useMemo, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { flushSync } from 'react-dom';
import { BrowserRouter, Link as RouterLink, Navigate, NavLink, Outlet, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import { applyAction, articleReactionSchema, countGuestProgress, guestProgressSchema, guestProgressToImport, maxArticleReactions, newWorkspace } from '../shared/model.js';
import { AppContext, api, brandTagline, cls, useRemote } from './ui.jsx';
import { workspaceThemes } from './theme.js';
import './style.css';
import './mobile.css';
import './design-fonts.css';
import { usePlanningClock } from './planning-clock.js';
import { learningReminder } from '../shared/planning.js';
const pageLoaders = new Map();
function selectPage(load, name = 'default') {
  let pending;
  const preload = () => pending ??= load().then(module => ({ default: module[name] })).catch(error => {
    pending = undefined;
    throw error;
  });
  const page = lazy(preload);
  pageLoaders.set(page, preload);
  return page;
}
const planPages = () => import('./plans.jsx');
const settings = () => import('./settings.jsx');
const community = () => import('./community.jsx');
// Fetch the known landing screen while session discovery is in flight, rather
// than waiting for it to finish before React encounters the lazy route.
const landingPath = window.location.pathname;
if (/^\/app\/(today|plans|analytics)(?:\/|$)/.test(landingPath) || /^\/plans\//.test(landingPath)) {
  planPages().catch(() => {});
}
const Intelligence = selectPage(() => import('./intelligence.jsx'), 'Intelligence');
const [Today, Plans, PublicPlan, Analytics] = ['Today', 'Plans', 'PublicPlan', 'Analytics'].map(name => selectPage(planPages, name));
const [AccountScreen, Settings, PublicProfile, MyProfile] = ['AccountScreen', 'Settings', 'PublicProfile', 'MyProfile'].map(name => selectPage(settings, name));
const Coding = selectPage(() => import('./practice-hub.jsx'), 'PracticeHub');
const GithubExplore = selectPage(() => import('./github-design.jsx'));
const Library = selectPage(() => import('./library-design.jsx'));
const Mentor = selectPage(() => import('./mentor-design.jsx'));
const Projects = selectPage(() => import('./projects-design.jsx'));
const Revision = selectPage(() => import('./daily-revision.jsx'), 'Revision');
const Roadmaps = selectPage(() => import('./roadmap-design.jsx'));
const Vault = selectPage(() => import('./vault-design.jsx'));
const Feed = selectPage(() => import('./feed.jsx'), 'Feed');
const [Battles, Friends, Leaderboard] = ['Battles', 'Friends', 'Leaderboard'].map(name => selectPage(community, name));
export const groups = [['Daily preparation', [['today', 'Today', "home", Today], ['plans', 'Plans', "calendar_month", Plans], ['coding', 'Practice', "code", Coding], ['revision', 'Daily Revision', "monitor_heart", Revision]]], ['Learn & build', [['roadmaps', 'Learning Roadmaps', "layers", Roadmaps], ['library', 'Learning Library', "menu_book", Library], ['projects', 'Build Projects', "construction", Projects], ['vault', 'Knowledge Vault', "edit_note", Vault], ['mentor', 'AI Mentor', "auto_awesome", Mentor]]], ['Discover', [['feed', 'Tech Feed', "newspaper", Feed], ['reels', 'Tech Reels', "movie", Feed], ['github', 'GitHub Explore', "account_tree", GithubExplore]]], ['Community', [['friends', 'Friends & Developers', "group", Friends], ['battles', 'Battle Arena', "swords", Battles], ['leaderboard', 'Leaderboard', "emoji_events", Leaderboard]]], ['Progress & settings', [['analytics', 'Growth Analytics', "show_chart", Analytics], ['profile', 'Your Profile', "person", MyProfile], ['intelligence', 'Orbit Intelligence', "auto_awesome", Intelligence], ['settings', 'Settings', "settings", Settings]]]];
const sections = groups.flatMap(([, items]) => items);
// Start fetching on navigation intent, including keyboard and touch input.
function navigationEvents(id) {
  const load = pageLoaders.get(sections.find(section => section[0] === id)?.[3]);
  const prepare = () => {
    if (!navigator.connection?.saveData) load?.().catch(() => {});
  };
  return { onPointerEnter: prepare, onFocus: prepare, onPointerDown: prepare };
}
const mobileTabs = [['today', 'Today', "home"], ['plans', 'Plans', "calendar_month"], ['coding', 'Practice', "code"], ['reels', 'Reels', "movie"]];
const quickAccess = ['feed', 'revision', 'friends', 'settings'];
const mobileGroups = [['Quick access', quickAccess.map(id => sections.find(section => section[0] === id))], ...groups.map(([title, items]) => [title, items.filter(([id]) => !quickAccess.includes(id) && !mobileTabs.some(tab => tab[0] === id))])].filter(([, items]) => items.length);
const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
const guestKey = 'devgrowth-guest-v1';
const themeKey = 'devgrowth-theme';
const reelStorageKey = owner => 'devgrowth-reel-reactions:' + owner;
const reelReactionKey = ({
  id,
  value
}) => id + ':' + value;
function storedReelReactions(owner) {
  if (!owner) return new Map();
  try {
    const stored = JSON.parse(sessionStorage.getItem(reelStorageKey(owner))) ?? [];
    return new Map(stored.flatMap(change => {
      const result = articleReactionSchema.safeParse(change);
      return result.success ? [[reelReactionKey(result.data), result.data]] : [];
    }));
  } catch {
    return new Map();
  }
}
function guestWorkspace() {
  try {
    return JSON.parse(localStorage.getItem(guestKey)) ?? newWorkspace(timezone);
  } catch {
    return newWorkspace(timezone);
  }
}
function savedTheme() {
  try {
    return localStorage.getItem(themeKey) === 'light' ? 'light' : 'dark';
  } catch {
    return 'dark';
  }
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
  const launchRef = useRef(null);
  const [launching, setLaunching] = useState(true);
  const reduceMotion = useMediaQuery('(prefers-reduced-motion: reduce)', { noSsr: true });
  useLayoutEffect(() => {
    if (!launching) return;
    if (reduceMotion || !launchRef.current?.animate) {
      setLaunching(false);
      return;
    }
    return animateMomentum(launchRef.current, () => setLaunching(false));
  }, [launching, reduceMotion]);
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
  const compactViewport = useMediaQuery('(min-width: 801px) and (max-width: 1050px)');
  const [desktopCollapsed, setDesktopCollapsed] = useState(false);
  const [compactCollapsed, setCompactCollapsed] = useState(true);
  const collapsed = compactViewport ? compactCollapsed : desktopCollapsed;
  const setCollapsed = compactViewport ? setCompactCollapsed : setDesktopCollapsed;
  const [notificationAnchor, setNotificationAnchor] = useState(null);
  const showNotifications = Boolean(notificationAnchor);
  const [accountAnchor, setAccountAnchor] = useState(null);
  const queue = useRef(Promise.resolve());
  const reelOutbox = useRef({
    owner: null,
    changes: new Map()
  });
  const [reelChanges, setReelChanges] = useState(() => new Map());
  const [reelSavedRevision, setReelSavedRevision] = useState(0);
  const config = useRemote('/config');
  // The social inbox loads on opening; study reminders use the independent planning clock.
  const notificationList = useRemote(showNotifications && user?.profile ? '/notifications' : null, {
    revision: user?.id
  });
  const applyState = useCallback(next => {
    stateRef.current = next;
    setState(next);
  }, []);
  const enqueue = useCallback(run => {
    const next = queue.current.catch(() => {}).then(run);
    queue.current = next;
    return next;
  }, []);
  const updateReelOutbox = useCallback((owner, changes) => {
    reelOutbox.current = {
      owner,
      changes
    };
    setReelChanges(changes);
    if (!owner) return;
    try {
      if (changes.size) sessionStorage.setItem(reelStorageKey(owner), JSON.stringify([...changes.values()]));else sessionStorage.removeItem(reelStorageKey(owner));
    } catch {/* Queued changes are still kept in memory. */}
  }, []);
  const refreshSession = useCallback(() => enqueue(async () => {
    const result = await api('/session');
    const guest = guestWorkspace();
    const workspace = result.user ? await api('/workspace', {
      method: 'PUT',
      data: {
        timezone
      }
    }) : guest;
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
    try {
      await refreshSession();
    } catch (error) {
      setProblem(error.message);
    } finally {
      setReady(true);
    }
  }, [refreshSession]);
  useEffect(() => {
    initialize();
  }, [initialize]);
  useEffect(() => {
    if (!user?.id) return;
    const update = event => {
      if (event.key === guestKey || event.key === null) setGuestSnapshot(guestWorkspace());
    };
    window.addEventListener('storage', update);
    return () => window.removeEventListener('storage', update);
  }, [user?.id]);
  useEffect(() => {
    const mobile = window.matchMedia('(max-width: 800px)');
    const closeOnDesktop = event => {
      if (!event.matches) setMobileDirectoryOpen(false);
    };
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
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        setShowSearch(value => !value);
      }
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
        if (user) result = await api('/workspace/actions', {
          method: 'POST',
          data: action
        });else {
          result = applyAction(stateRef.current, action, options);
          if (action.type === 'article' && ['saved', 'read'].includes(action.value)) {
            const article = result.state.articles[action.id];
            if (article.saved || article.read) {
              if (options.story) article.story = options.story;
            } else delete article.story;
          }
          try {
            localStorage.setItem(guestKey, JSON.stringify(result.state));
          } catch {
            throw new Error('Guest storage is full or unavailable. Export your data or sign in.');
          }
        }
        if (superseded && reelOutbox.current.owner === user?.id && reelOutbox.current.changes.get(key) === superseded) {
          const remaining = new Map(reelOutbox.current.changes);
          remaining.delete(key);
          updateReelOutbox(user.id, remaining);
        }
        applyState(result.state);
        if (options.message) notify(options.message);
        return result;
      } finally {
        setPending(false);
      }
    };
    return enqueue(run);
  };
  const simple = (action, options) => act(action, options).catch(error => notify(error.message));
  const queueReelReaction = ({
    id,
    value,
    enabled
  }) => {
    const {
      owner,
      changes
    } = reelOutbox.current;
    if (!owner) return simple({
      type: 'article',
      id,
      value,
      enabled
    });
    const change = {
      id,
      value,
      enabled
    };
    updateReelOutbox(owner, new Map(changes).set(reelReactionKey(change), change));
  };
  const flushReelReactions = () => {
    const {
      owner,
      changes
    } = reelOutbox.current;
    if (!owner || !changes.size) return;
    const snapshot = [...changes];
    return enqueue(async () => {
      for (let start = 0; start < snapshot.length; start += maxArticleReactions) {
        if (reelOutbox.current.owner !== owner) return;
        const batch = snapshot.slice(start, start + maxArticleReactions).filter(([key, change]) => reelOutbox.current.changes.get(key) === change);
        if (!batch.length) continue;
        const updates = batch.map(([, change]) => change);
        const result = await api('/workspace/actions', {
          method: 'POST',
          data: {
            type: 'article-reactions',
            owner,
            changes: updates
          },
          keepalive: true
        });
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
  useEffect(() => {
    flushOnBoundary();
  }, [location.key, user?.id]);
  useEffect(() => {
    const flush = () => {
      flushOnBoundary();
    };
    const flushWhenHidden = () => {
      if (document.hidden) flush();
    };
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
      await api('/auth/logout', {
        method: 'POST'
      });
      await initialize();
      navigate('/login', {
        replace: true
      });
    } catch (error) {
      notify(error.message);
    }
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
  const themeTransition = useRef(null);
  const changeTheme = event => {
    themeTransition.current?.skipTransition();
    const next = theme === 'dark' ? 'light' : 'dark';
    const commit = () => {
      applyTheme(next);
      setTheme(next);
      try {
        localStorage.setItem(themeKey, next);
      } catch {/* The theme still works when browser storage is unavailable. */}
    };
    if (!document.startViewTransition || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      commit();
      return;
    }

    // Use the control center for pointer, touch and keyboard activation alike.
    const rect = event.currentTarget.getBoundingClientRect();
    const x = rect.left + rect.width / 2;
    const y = rect.top + rect.height / 2;
    const radius = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
    const root = document.documentElement;
    root.style.setProperty('--theme-origin', x + 'px ' + y + 'px');
    root.style.setProperty('--theme-radius', Math.ceil(radius) + 'px');
    // Capture the new MUI palette and the document colors in the same frame.
    const transition = document.startViewTransition(() => {
      root.dataset.themeReveal = '';
      flushSync(commit);
    });
    themeTransition.current = transition;
    transition.finished.finally(() => {
      if (themeTransition.current !== transition) return;
      themeTransition.current = null;
      delete root.dataset.themeReveal;
      root.style.removeProperty('--theme-origin');
      root.style.removeProperty('--theme-radius');
    });
  };
  const displayState = useMemo(() => {
    if (!reelChanges.size) return state;
    const articles = {
      ...state.articles
    };
    for (const {
      id,
      value,
      enabled
    } of reelChanges.values()) articles[id] = {
      ...articles[id],
      [value]: enabled
    };
    return {
      ...state,
      articles
    };
  }, [state, reelChanges]);
  const guestTransfer = useMemo(() => {
    const guest = user ? guestSnapshot : state;
    const parsed = guestProgressSchema.safeParse({
      ...guest,
      timezone: guest?.preferences?.timezone,
      learningRoutine: guest?.preferences?.learningRoutine
    });
    if (!parsed.success) return null;
    const progress = guestProgressToImport(parsed.data, user ? state : newWorkspace());
    const counts = countGuestProgress(progress);
    return Object.values(counts).some(Boolean) ? {
      progress,
      counts
    } : null;
  }, [state, guestSnapshot, user]);
  const context = {
    state: displayState,
    user,
    accountName,
    theme,
    changeTheme,
    act,
    simple,
    pending,
    notify,
    confirm,
    refreshSession,
    guestTransfer,
    queueReelReaction,
    flushReelReactions,
    reelSavedRevision,
    config: config.data ?? {},
    configRemote: config
  };
  const inApp = location.pathname.startsWith('/app');
  return <ThemeProvider theme={workspaceThemes[theme]}><AppContext.Provider value={context}><CssBaseline enableColorScheme />
    {(!ready || (launching && !problem)) && <Stack ref={launchRef} role="status"
      aria-label="Opening your workspace" data-testid="startup-splash" sx={{
        position: 'fixed', inset: 0, zIndex: 'tooltip', overflow: 'hidden',
        bgcolor: momentum[theme].background, color: momentum[theme].ink,
        alignItems: 'center', justifyContent: 'center',
        flexDirection: { xs: 'column', sm: 'row' },
        gap: { xs: 'min(4.7vw, 24px)', sm: 'min(2.6vw, 44px)' },
      }}>
      <Box component="svg" viewBox="0 0 100 72" aria-hidden="true"
        sx={{ overflow: 'visible', width: { xs: 'min(25vw, 130px)', sm: 'min(12vw, 200px)' } }}>
        {!launching ? <path d={logoPath} fill={momentum[theme].mark} /> : layers.map(({ name, path }) => <path key={name} d={path} style={{ transformOrigin: '50% 50%' }}
          fill={name === 'arrow' ? momentum[theme].background : momentum[theme].mark} />)}
      </Box>
      <Typography component="span" data-wordmark="" sx={{
        fontFamily: '"Space Grotesk", sans-serif', fontWeight: 700, lineHeight: 1,
        fontSize: { xs: 'min(9.4vw, 49px)', sm: 'min(8.25vw, 137px)' },
        letterSpacing: '-.047em', WebkitTextStroke: '.021em currentColor',
      }}>DevOrbit</Typography>
    </Stack>}
    <Box sx={{ display: 'contents' }} inert={launching && !problem}>
    <Suspense fallback={<Stack spacing={2} sx={{
        minHeight: '100dvh',
        justifyContent: 'center',
        width: 'min(100%, 480px)',
        mx: 'auto',
        p: 3
      }}><MuiLink component={RouterLink} to="/app/today" underline="none" aria-label="DevOrbit home" sx={{
          display: 'flex',
          alignItems: 'center',
          gap: 1.5,
          color: 'text.primary',
          pb: 2.5
        }}> <Box component="svg" className="brand-mark" viewBox="0 0 100 72" aria-hidden="true" width={39} height={39}><path d={logoPath} fill={momentum[theme].mark} /></Box><Box component="span"><Typography component="span" sx={{
              display: 'block',
              fontSize: 19,
              fontWeight: 750,
              letterSpacing: '-.04em',
              lineHeight: 1.2
            }}>DevOrbit</Typography>{<Typography component="span" sx={{
              display: 'block',
              fontSize: 10,
              color: 'text.secondary',
              mt: 0.5
            }}>{brandTagline}</Typography>}</Box></MuiLink><Skeleton variant="rounded" animation="wave" height={70} role="status" aria-label="Loading" /></Stack>}>
    {!ready ? null : problem ? <Stack spacing={2} sx={{
          minHeight: '100dvh',
          justifyContent: 'center',
          width: 'min(100%, 480px)',
          mx: 'auto',
          p: 3
        }}><MuiLink component={RouterLink} to="/app/today" underline="none" aria-label="DevOrbit home" sx={{
            display: 'flex',
            alignItems: 'center',
            gap: 1.5,
            color: 'text.primary',
            pb: 2.5
          }}> <Box component="svg" className="brand-mark" viewBox="0 0 100 72" aria-hidden="true" width={39} height={39}><path d={logoPath} fill={momentum[theme].mark} /></Box><Box component="span"><Typography component="span" sx={{
                display: 'block',
                fontSize: 19,
                fontWeight: 750,
                letterSpacing: '-.04em',
                lineHeight: 1.2
              }}>DevOrbit</Typography>{<Typography component="span" sx={{
                display: 'block',
                fontSize: 10,
                color: 'text.secondary',
                mt: 0.5
              }}>{brandTagline}</Typography>}</Box></MuiLink>{problem ? <Alert severity="error" className="error" action={initialize ? <MuiButton color="inherit" onClick={initialize}>Retry</MuiButton> : null}>{problem}</Alert> : null}</Stack> : inApp ? <Box className={cls('layout', vaultPage && 'vault-page', mentorPage && 'mentor-page', feedPage && 'feed-page', articleReaderPage && 'article-reader-page', collapsed && 'rail-collapsed', current?.[0] === 'reels' && 'reels-page')} sx={{
          display: 'grid',
          gridTemplateColumns: 'var(--nav-width) minmax(0, 1fr)',
          minHeight: '100dvh',
          ...(collapsed && {
            '--nav-width': '72px'
          }),
          '@media (max-width: 800px)': {
            display: 'block'
          }
        }}>
        <MuiLink underline="none" href="#main-content" sx={{
            position: 'absolute',
            width: 1,
            height: 1,
            overflow: 'hidden',
            clipPath: 'inset(50%)',
            '&:focus': {
              position: 'fixed',
              top: 10,
              left: 12,
              width: 'auto',
              height: 'auto',
              clipPath: 'none',
              zIndex: 'tooltip',
              p: 2,
              bgcolor: 'background.paper'
            }
          }}>Skip to content</MuiLink>
        <Box component="aside" className="sidebar" aria-label="Primary navigation" sx={{
            position: 'sticky',
            top: 0,
            height: '100dvh',
            display: 'flex',
            flexDirection: 'column',
            px: collapsed ? 1 : 1.75,
            pt: 2.75,
            pb: 1.5,
            bgcolor: 'workspace.sidebar',
            borderRight: 1,
            borderColor: 'divider',
            overflow: 'auto',
            scrollbarWidth: 'thin',
            '@media (max-width: 800px)': {
              display: 'none'
            }
          }}>
          <MuiLink component={RouterLink} to="/app/today" underline="none" aria-label="DevOrbit home" sx={{
              display: 'flex',
              alignItems: 'center',
              gap: 1.5,
              px: 1,
              pb: 2.5,
              justifyContent: collapsed ? 'center' : 'flex-start',
              color: 'text.primary',
              flexShrink: 0
            }}>
            <Box component="svg" viewBox="0 0 100 72" aria-hidden="true" width={39} height={39}><path d={logoPath} fill={momentum[theme].mark} /></Box>
            {!collapsed && <Box><Typography sx={{
                  fontWeight: 750,
                  fontSize: 19
                }}>DevOrbit</Typography><Typography sx={{
                  fontSize: 10
                }} color="text.secondary">{brandTagline}</Typography></Box>}
          </MuiLink>
          <Box component="nav" aria-label="Workspace pages">{groups.map(([title, items]) => <List key={title} disablePadding sx={{
                mb: 1.5
              }} subheader={!collapsed && <ListSubheader disableSticky sx={{
                bgcolor: 'transparent',
                color: 'text.secondary',
                px: 1,
                py: 0.5,
                fontSize: 10,
                fontWeight: 680,
                lineHeight: 1.5,
                letterSpacing: '.1em',
                textTransform: 'uppercase'
              }}>{title}</ListSubheader>}>
            {items.map(([id, name, icon]) => <ListItem key={id} disablePadding>
              <ListItemButton component={NavLink} {...navigationEvents(id)} to={'/app/' + id} aria-label={name} title={name} selected={current?.[0] === id} sx={{
                    minHeight: collapsed ? 44 : 38,
                    px: 1,
                    py: 0.75,
                    gap: 1.25,
                    justifyContent: collapsed ? 'center' : 'flex-start',
                    color: 'text.secondary'
                  }}>
                <MuiIcon aria-hidden="true" sx={{
                      fontSize: collapsed ? 21 : 18
                    }}>{icon}</MuiIcon>{!collapsed && <ListItemText primary={name} slotProps={{
                      primary: {
                        sx: {
                          fontSize: 13
                        },
                        noWrap: true
                      }
                    }} sx={{
                      m: 0
                    }} />}
              </ListItemButton>
            </ListItem>)}</List>)}</Box>
          <Stack direction="row" spacing={1} sx={{
              alignItems: 'center',
              mt: 'auto',
              borderTop: 1,
              borderColor: 'divider',
              pt: 1.25,
              px: 1,
              color: 'text.secondary'
            }}>
            <Badge variant="dot" color="primary" sx={{
                width: 7,
                mx: 0.5
              }} />{!collapsed && <Typography variant="caption">{user ? 'Account workspace' : 'Guest workspace'}</Typography>}
          </Stack>
        </Box>
        <Box className="main-area" sx={{
            minWidth: 0
          }}>
          <AppBar component="header" position="static" color="transparent" elevation={0} className="topbar" sx={{
              height: 65,
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 2,
              px: 'clamp(19px, 3.2vw, 48px)',
              borderBottom: 1,
              borderColor: 'divider',
              bgcolor: 'background.default',
              '& .mobile-brand': {
                display: 'none'
              },
              '@media (max-width: 800px)': {
                position: 'sticky',
                top: 0,
                zIndex: 'appBar',
                height: 'calc(62px + env(safe-area-inset-top))',
                px: 1.5,
                pt: 'env(safe-area-inset-top)',
                gap: 1,
                bgcolor: 'workspace.sidebar',
                '& .mobile-brand': {
                  display: 'flex',
                  p: 0,
                  minHeight: 44
                },
                '& .breadcrumb, & .top-theme': {
                  display: 'none'
                }
              }
            }}>{projectsPage && (projectEditor || projectParams.has('project')) ? <Box className="mobile-brand pj-mobile-heading" sx={{
                display: 'flex',
                alignItems: 'center',
                gap: 1
              }}><MuiLink component={RouterLink} underline="none" to="/app/projects" sx={{
                  minWidth: 44,
                  minHeight: 44,
                  color: 'text.secondary'
                }} aria-label="Back to projects">{projectEditor ? <MuiIcon aria-hidden="true" sx={{
                    fontSize: 20
                  }}>{'close'}</MuiIcon> : <MuiIcon aria-hidden="true" sx={{
                    fontSize: 20
                  }}>{'arrow_back'}</MuiIcon>}</MuiLink><Typography component="span" sx={{
                  display: 'block',
                  fontSize: 19,
                  fontWeight: 750,
                  letterSpacing: '-.04em',
                  lineHeight: 1.2
                }}>{projectHeading}</Typography></Box> : <MuiLink component={RouterLink} to="/app/today" underline="none" aria-label="DevOrbit home" className="mobile-brand" sx={{
                display: 'flex',
                alignItems: 'center',
                gap: 1.25,
                color: 'text.primary',
                whiteSpace: 'nowrap'
              }}><Box component="svg" className="brand-mark" viewBox="0 0 100 72" aria-hidden="true" width={39} height={39}><path d={logoPath} fill={momentum[theme].mark} /></Box><Box component="span"><Typography component="span" sx={{
                    display: 'block',
                    fontSize: 19,
                    fontWeight: 750,
                    letterSpacing: '-.04em',
                    lineHeight: 1.2
                  }}>{vaultPage ? 'Knowledge vault' : mentorPage ? 'AI mentor' : projectsPage ? projectHeading : feedPage ? 'Tech Feed' : current?.[0] === 'plans' ? 'Plans' : current?.[0] === 'coding' ? 'Practice' : 'DevOrbit'}</Typography></Box></MuiLink>}<Box className="breadcrumb" sx={{
                display: 'flex',
                alignItems: 'center',
                gap: 1.5,
                minWidth: 0
              }}>
            <IconButton type="button" className="menu-desktop" sx={{
                  minWidth: 44,
                  minHeight: 44,
                  color: 'text.secondary'
                }} aria-expanded={!collapsed} aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'} onClick={() => setCollapsed(value => !value)}><MuiIcon aria-hidden="true" sx={{
                    fontSize: 18
                  }}>{'menu'}</MuiIcon></IconButton>
            <Breadcrumbs aria-label="Workspace location" separator={<MuiIcon aria-hidden="true" sx={{
                  fontSize: 14
                }}>chevron_right</MuiIcon>} sx={{
                  fontSize: 13,
                  minWidth: 0,
                  '& ol': { flexWrap: 'nowrap' },
                  '& li': { minWidth: 0 },
                  '@media (max-width: 1050px)': {
                    '& li:first-of-type, & .MuiBreadcrumbs-separator': { display: 'none' }
                  }
                }}>
              <Typography className="breadcrumb-root" variant="inherit" color="text.secondary">Workspace</Typography><Typography noWrap variant="inherit" color="text.primary" sx={{
                    fontWeight: 650
                  }}>{current?.[1] || 'Today'}</Typography>
            </Breadcrumbs>
          </Box><Box className="top-actions" sx={{
                display: 'flex',
                alignItems: 'center',
                gap: {
                  xs: 0,
                  sm: 1
                },
                '@media (min-width: 801px)': {
                  gap: 1.75
                }
              }}>
            <Box className="stitch-mobile-tools" sx={{ display: "none" }}>{vaultPage ? <><IconButton type="button" className="kv-mobile-export" aria-label="Export notes" onClick={() => window.dispatchEvent(new Event('vault-export'))}><MuiIcon baseClassName="material-symbols-outlined" className="kv-icon" aria-hidden="true">{'download'}</MuiIcon></IconButton><MuiButton variant="contained" type="button" onClick={() => window.dispatchEvent(new Event('vault-new'))}>+ New</MuiButton></> : mentorPage ? <><MuiButton type="button" className="am-header-history" aria-label="Recent mentor sessions" onClick={() => window.dispatchEvent(new Event('mentor-history'))}><MuiIcon baseClassName="material-symbols-outlined" className="am-icon" aria-hidden="true">{'history'}</MuiIcon>{user ? state.mentorSessions?.length || 0 : 0}</MuiButton><MuiButton variant="contained" type="button" onClick={() => window.dispatchEvent(new Event('mentor-new-session'))}>+ New</MuiButton></> : projectsPage ? projectEditor ? <MuiButton variant="contained" type="button" disabled={pending} onClick={() => window.dispatchEvent(new Event('projects-submit'))}>{projectParams.has('edit') ? 'Save' : 'Create'}</MuiButton> : headerProject ? headerProject.status !== 'Completed' && <MuiButton variant="contained" type="button" disabled={pending} onClick={() => simple({
                    type: 'project',
                    id: headerProject.id,
                    item: {
                      ...headerProject,
                      status: headerProject.status === 'Backlog' ? 'In progress' : 'Completed'
                    }
                  })}>{headerProject.status === 'Backlog' ? 'Start building' : 'Complete'}</MuiButton> : <MuiButton variant="contained" component={RouterLink} to="/app/projects?new=1">+ New</MuiButton> : feedPage ? <><IconButton type="button" sx={{
                      minWidth: 44,
                      minHeight: 44,
                      color: 'text.secondary'
                    }} aria-label="Filter feed" onClick={() => window.dispatchEvent(new Event('toggle-feed-search'))}><MuiIcon aria-hidden="true" sx={{
                        fontSize: 17
                      }}>{'search'}</MuiIcon></IconButton><MuiButton variant="outlined" component={RouterLink} to="/app/reels"><MuiIcon aria-hidden="true" sx={{
                        fontSize: 16
                      }}>{'movie'}</MuiIcon>Reels</MuiButton></> : current?.[0] === 'plans' ? <><MuiButton variant="outlined" component={RouterLink} to="/app/plans?availability=1" aria-label="Learning availability"><MuiIcon aria-hidden="true" sx={{
                        fontSize: 17
                      }}>{'calendar_month'}</MuiIcon></MuiButton><MuiButton variant="contained" component={RouterLink} to="/app/plans?new=1" aria-label="Create plan"><Box component="span">+</Box> New</MuiButton></> : current?.[0] === 'coding' ? <MuiButton variant="contained" component={RouterLink} to="/app/coding#practice-quick-log">+ Quick log</MuiButton> : null}</Box>
            <MuiButton type="button" className="search-button" sx={{
                  gap: 1,
                  minWidth: 234,
                  minHeight: 35,
                  px: 1,
                  bgcolor: 'background.paper',
                  border: 1,
                  borderColor: 'divider',
                  color: 'text.secondary',
                  fontSize: 12,
                  '@media (max-width: 1050px)': {
                    minWidth: 44,
                    minHeight: 44,
                    border: 0,
                    bgcolor: 'transparent',
                    '& span:not(.MuiIcon-root), & kbd': {
                      display: 'none'
                    }
                  }
                }} onClick={() => {
                  setSearch('');
                  setShowSearch(true);
                }} aria-label="Search workspace"><MuiIcon aria-hidden="true" sx={{
                    fontSize: 17
                  }}>{'search'}</MuiIcon><Box component="span">Search workspace</Box><Box component="kbd" sx={{
                    ml: 'auto',
                    px: 0.5,
                    border: 1,
                    borderColor: 'divider',
                    borderRadius: 0.5,
                    fontSize: 10
                  }}>Ctrl K</Box></MuiButton>
            <Box className="top-theme"><IconButton type="button" sx={{
                    minWidth: 44,
                    minHeight: 44,
                    color: 'text.secondary'
                  }} aria-label={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"} title={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"} onClick={changeTheme}><MuiIcon aria-hidden="true" sx={{
                      fontSize: 18
                    }}>{theme === "dark" ? "light_mode" : "dark_mode"}</MuiIcon></IconButton></Box>
            <IconButton type="button" className="bell" aria-label={'Notifications' + (unread ? ', ' + unread + ' unread' : '')} aria-expanded={showNotifications} aria-haspopup="dialog" aria-controls={showNotifications ? 'notification-panel' : undefined} onClick={event => {
                  setNotificationAnchor(event.currentTarget);
                  setAccountAnchor(null);
                }} sx={{
                  minWidth: 44,
                  minHeight: 44
                }}>
              <Badge color="primary" variant="dot" invisible={!unread}><MuiIcon aria-hidden="true" sx={{
                      fontSize: 20
                    }}>notifications</MuiIcon></Badge>
            </IconButton>
            <Popover open={showNotifications} anchorEl={notificationAnchor} onClose={() => setNotificationAnchor(null)} anchorOrigin={{
                  vertical: 'bottom',
                  horizontal: 'right'
                }} transformOrigin={{
                  vertical: 'top',
                  horizontal: 'right'
                }} slotProps={{
                  paper: {
                    id: 'notification-panel',
                    role: 'dialog',
                    'aria-label': 'Notifications',
                    sx: {
                      width: 'min(360px, calc(100vw - 32px))',
                      p: 2
                    }
                  }
                }}>
              <Stack direction="row" sx={{
                    alignItems: 'center',
                    flexWrap: 'wrap',
                    gap: 1,
                    mb: 1
                  }}>
                <Typography sx={{
                      fontWeight: 650,
                      mr: 'auto'
                    }}>Notifications</Typography>
                {user?.profile && <MuiButton type="button" disabled={notificationList.loading} onClick={notificationList.refresh}>Refresh</MuiButton>}
                {unread > 0 && <MuiButton type="button" onClick={() => Promise.all([...(user ? [api('/notifications/read', {
                      method: 'PUT'
                    })] : []), ...(planReminder ? [act({
                      type: 'plan-reminder',
                      windowKey: planReminder.id,
                      action: 'dismiss'
                    })] : [])]).then(notificationList.refresh).catch(error => notify(error.message))}>Mark all read</MuiButton>}
              </Stack>
              {planReminder && <Alert component="section" role="region" aria-label="Plan reminder" severity="info" sx={{
                    mb: 2
                  }}>
                <Typography sx={{
                      fontWeight: 650
                    }}>{planReminder.title}</Typography><Typography variant="body2">{planReminder.body}</Typography>
                <Stack direction="row" sx={{
                      flexWrap: 'wrap',
                      gap: 1,
                      mt: 1
                    }}>
                  <MuiButton variant="contained" onClick={() => {
                        setNotificationAnchor(null);
                        navigate(planReminder.path + '&view=Today');
                      }}>Open plan session</MuiButton>
                  <MuiButton disabled={pending} onClick={() => simple({
                        type: 'plan-reminder',
                        windowKey: planReminder.id,
                        action: 'snooze'
                      })}>In 15 min</MuiButton>
                  <MuiButton disabled={pending} onClick={() => simple({
                        type: 'plan-reminder',
                        windowKey: planReminder.id,
                        action: 'skip'
                      })}>Skip today</MuiButton>
                </Stack>
              </Alert>}
              {notificationList.error && <Alert severity="error" action={<MuiButton color="inherit" onClick={notificationList.refresh}>Retry</MuiButton>}>{notificationList.error}</Alert>}
              {notificationList.loading && <Skeleton height={48} aria-label="Loading notifications" role="status" />}
              {notificationList.data?.length ? <List disablePadding>{notificationList.data.map(item => <ListItem key={item.id} disablePadding>
                <ListItemButton component={RouterLink} to={item.path} onClick={() => setNotificationAnchor(null)}>
                  <ListItemText primary={item.text} />{item.unread && <Badge variant="dot" color="primary" sx={{
                          mx: 1
                        }} />}
                </ListItemButton>
              </ListItem>)}</List> : !notificationList.loading && !notificationList.error && <Typography color="text.secondary" variant="body2">{user ? 'You’re caught up.' : 'Sign in for friend and battle updates.'}</Typography>}
            </Popover>
            <MuiButton type="button" id="account-trigger" className="account-button" aria-label="Account menu" aria-expanded={Boolean(accountAnchor)} aria-haspopup="menu" aria-controls={accountAnchor ? 'account-menu' : undefined} onClick={event => {
                  setAccountAnchor(event.currentTarget);
                  setNotificationAnchor(null);
                }} sx={{
                  gap: 1,
                  minWidth: 44,
                  minHeight: 44,
                  color: 'text.primary'
                }}>
              <Avatar sx={{
                    width: 30,
                    height: 30,
                    fontSize: 13,
                    bgcolor: 'workspace.accentBackground',
                    color: 'primary.main'
                  }}>{accountName.slice(0, 1).toUpperCase()}</Avatar>
              <Box component="span" sx={{
                    '@media (max-width: 1050px)': {
                      display: 'none'
                    }
                  }}>{accountName}</Box>
            </MuiButton>
            <Menu open={Boolean(accountAnchor)} anchorEl={accountAnchor} onClose={() => setAccountAnchor(null)} anchorOrigin={{
                  vertical: 'bottom',
                  horizontal: 'right'
                }} transformOrigin={{
                  vertical: 'top',
                  horizontal: 'right'
                }} slotProps={{
                  list: {
                    id: 'account-menu',
                    'aria-label': 'Account menu'
                  },
                  paper: {
                    sx: {
                      width: 'min(280px, calc(100vw - 32px))'
                    }
                  }
                }}>
              <Typography component="li" role="presentation" sx={{
                    fontWeight: 650,
                    px: 2,
                    py: 1
                  }}>{accountName}</Typography>
              {!user && <Typography component="li" role="presentation" variant="body2" color="text.secondary" sx={{
                    px: 2,
                    pb: 1
                  }}>Progress stays in this browser.</Typography>}
              <Divider />
              <MenuItem component={RouterLink} to="/app/settings" onClick={() => setAccountAnchor(null)}><ListItemIcon><MuiIcon aria-hidden="true">settings</MuiIcon></ListItemIcon>Settings</MenuItem>
              {user?.admin && <MenuItem component="a" href="/admin"><ListItemIcon><MuiIcon aria-hidden="true">dashboard</MuiIcon></ListItemIcon>Admin Console</MenuItem>}
              <MenuItem aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'} onClick={changeTheme}>
                <ListItemIcon><MuiIcon aria-hidden="true">{theme === 'dark' ? 'light_mode' : 'dark_mode'}</MuiIcon></ListItemIcon>{theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
              </MenuItem>
              {user ? <MenuItem onClick={() => {
                    setAccountAnchor(null);
                    signOut();
                  }}><ListItemIcon><MuiIcon aria-hidden="true">logout</MuiIcon></ListItemIcon>Sign out</MenuItem> : <MenuItem component={RouterLink} to="/login" onClick={() => setAccountAnchor(null)}><ListItemIcon><MuiIcon aria-hidden="true">login</MuiIcon></ListItemIcon>Sign in</MenuItem>}
            </Menu>
          </Box></AppBar>
          <Box component="main" id="main-content" tabIndex={-1} className="content" sx={{
              maxWidth: 1440,
              mx: 'auto',
              px: 'clamp(20px, 3.25vw, 49px)',
              pt: 3,
              pb: 5.5,
              '@media (max-width: 800px)': {
                px: 2,
                pb: 'calc(90px + env(safe-area-inset-bottom))'
              }
            }}>
            {(['coding', 'vault', 'mentor'].includes(current?.[0]) || projectsPage && !projectParams.has('project') || feedPage && location.pathname.replace(/\/$/, '') === '/app/feed' || current?.[0] === 'plans' && !['run', 'new', 'availability', 'clone', 'edit', 'preview'].some(key => projectParams.has(key))) && <Typography component="div" role="heading" aria-level={1} className="sr-only" sx={{ '@media (min-width: 801px)': { display: 'none' } }}>{projectsPage ? projectHeading : current?.[1]}</Typography>}
            {!user && <Alert severity="info" className="guest-banner guest-mode" sx={{
                mb: 3,
                alignItems: 'center',
                '@media (max-width: 800px)': {
                  display: 'none'
                }
              }} action={<MuiButton component={RouterLink} to="/login" color="inherit">Sign in</MuiButton>}><Box component="span">Guest workspace <Box component="span" className="guest-detail">· Progress stays in this browser.</Box></Box></Alert>}
            {user && guestTransfer && current?.[0] === 'today' && <Alert severity="info" className="guest-banner" sx={{
                mb: 3
              }}><Box component="span">Guest progress is available in this browser.</Box><MuiLink component={RouterLink} underline="none" to="/app/settings?tab=Account">Review guest progress <MuiIcon aria-hidden="true" sx={{
                    fontSize: 13
                  }}>{'arrow_forward'}</MuiIcon></MuiLink></Alert>}
            {user && !user.profile && current?.[0] === 'today' && <Alert severity="info" className="guest-banner" sx={{
                mb: 3
              }}><Box component="span">Set up your profile to publish plans or join the community.</Box><MuiLink component={RouterLink} underline="none" to="/app/profile">Set up profile <MuiIcon aria-hidden="true" sx={{
                    fontSize: 13
                  }}>{'arrow_forward'}</MuiIcon></MuiLink></Alert>}
            {!showNotifications && !articleReaderPage && !mentorPage && planReminder && <Alert component="section" role="region" aria-label="Plan reminder" severity="info" sx={{
                mb: 2
              }}>
              <Typography sx={{
                  fontWeight: 650
                }}>{planReminder.title}</Typography><Typography variant="body2">{planReminder.body}</Typography>
              <Stack direction="row" sx={{
                  flexWrap: 'wrap',
                  gap: 1,
                  mt: 1
                }}>
                <MuiButton variant="contained" onClick={() => navigate(planReminder.path + '&view=Today')}>Open plan session</MuiButton>
                <MuiButton disabled={pending} onClick={() => simple({
                    type: 'plan-reminder',
                    windowKey: planReminder.id,
                    action: 'snooze'
                  })}>In 15 min</MuiButton>
                <MuiButton disabled={pending} onClick={() => simple({
                    type: 'plan-reminder',
                    windowKey: planReminder.id,
                    action: 'skip'
                  })}>Skip today</MuiButton>
              </Stack>
            </Alert>}
            <Suspense fallback={<Skeleton variant="rounded" animation="wave" height={70} role="status" aria-label="Loading" />}><Routes>
              <Route path="/app" element={<Navigate to="/app/today" replace />} />
              {sections.map(([id,,, View]) => <Route path={'/app/' + id + '/*'} key={id} element={<View key={id} />} />)}
              <Route path="*" element={<Navigate to="/app/today" replace />} />
            </Routes></Suspense>
          </Box>
          <BottomNavigation component="nav" className="bottom-nav" aria-label="Mobile workspace" showLabels sx={{
              display: 'none',
              '@media (max-width: 800px)': {
                display: 'flex',
                position: 'fixed',
                inset: 'auto 0 0',
                zIndex: 'appBar',
                height: 'calc(68px + env(safe-area-inset-bottom))',
                pb: 'env(safe-area-inset-bottom)',
                bgcolor: 'workspace.sidebar',
                borderTop: 1,
                borderColor: 'divider',
                '& .MuiBottomNavigationAction-root': {
                  minWidth: 0,
                  maxWidth: 'none',
                  flex: 1,
                  px: 0.5,
                  color: 'text.secondary',
                  '&.Mui-selected': {
                    color: 'primary.main'
                  }
                },
                '& .MuiBottomNavigationAction-label, & .MuiBottomNavigationAction-label.Mui-selected': {
                  fontSize: 'clamp(11px, 3vw, 12px)',
                  lineHeight: 1.4
                }
              }
            }} value={current?.[0] === 'reels' ? 'feed' : secondaryPage && !feedPage && current?.[0] !== 'roadmaps' ? 'more' : current?.[0]}>
            {(current?.[0] === 'roadmaps' ? roadmapTabs : feedPage || current?.[0] === 'reels' ? feedTabs : mobileTabs).map(([id, label, icon]) => <BottomNavigationAction component={NavLink} {...navigationEvents(id)} key={id} value={id} label={label} to={'/app/' + id} icon={<Box component="span" className="tab-icon"><MuiIcon aria-hidden="true" sx={{
                  fontSize: 21
                }}>{icon}</MuiIcon></Box>} />)}
            {!feedPage && !['reels', 'roadmaps'].includes(current?.[0]) && <BottomNavigationAction value="more" label="More" aria-haspopup="dialog" aria-controls="mobile-directory" onClick={() => {
                setAccountAnchor(null);
                setNotificationAnchor(null);
                setMobileDirectoryOpen(true);
              }} icon={<Box component="span" className="tab-icon"><MuiIcon aria-hidden="true" sx={{
                  fontSize: 23
                }}>{'more_horiz'}</MuiIcon></Box>} />}
          </BottomNavigation>
          <Dialog open={mobileDirectoryOpen} onClose={() => setMobileDirectoryOpen(false)} aria-labelledby="mobile-directory-title" slotProps={{
              container: {
                sx: {
                  alignItems: 'flex-end'
                }
              },
              paper: {
                id: 'mobile-directory',
                sx: {
                  m: 0,
                  width: 'min(100%, 540px)',
                  maxWidth: 'none',
                  maxHeight: '88dvh',
                  borderRadius: '24px 24px 0 0',
                  pb: 'env(safe-area-inset-bottom)'
                }
              }
            }}>
            <DialogTitle id="mobile-directory-heading" sx={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center'
              }}><Box component="span" id="mobile-directory-title">More</Box><IconButton aria-label="Close navigation" onClick={() => setMobileDirectoryOpen(false)}><MuiIcon aria-hidden="true">close</MuiIcon></IconButton></DialogTitle>
            <DialogContent dividers>{mobileGroups.map(([title, items]) => <List key={title} disablePadding sx={{
                  mb: 2
                }} subheader={<ListSubheader disableSticky sx={{
                  bgcolor: 'background.paper',
                  px: 0
                }}>{title}</ListSubheader>}>
              {items.map(([id, label, icon]) => <ListItem key={id} disablePadding><ListItemButton component={NavLink} {...navigationEvents(id)} to={'/app/' + id} selected={current?.[0] === id} onClick={() => setMobileDirectoryOpen(false)} sx={{
                      minHeight: 48
                    }}>
                <ListItemIcon sx={{
                        minWidth: 36
                      }}><MuiIcon aria-hidden="true" sx={{
                          fontSize: 20
                        }}>{icon}</MuiIcon></ListItemIcon><ListItemText primary={label} />
              </ListItemButton></ListItem>)}
            </List>)}</DialogContent>
          </Dialog>
        </Box>
      </Box> : <Routes>
        <Route path="/" element={<Navigate to="/app/today" replace />} />
        {['login', 'register', 'forgot-password', 'reset-password', 'verify-email'].map(mode => <Route key={mode} path={'/' + mode} element={<AccountScreen mode={mode} />} />)}
        <Route element={<Container component="main" maxWidth="lg" sx={{
            py: 3,
            maxWidth: 1160,
            minHeight: '100dvh'
          }}><Stack direction="row" sx={{
              justifyContent: 'space-between',
              alignItems: 'center'
            }}><MuiLink component={RouterLink} to="/app/today" underline="none" aria-label="DevOrbit home" sx={{
                display: 'flex',
                alignItems: 'center',
                gap: 1.5,
                color: 'text.primary',
                pb: 2.5
              }}> <Box component="svg" className="brand-mark" viewBox="0 0 100 72" aria-hidden="true" width={39} height={39}><path d={logoPath} fill={momentum[theme].mark} /></Box><Box component="span"><Typography component="span" sx={{
                    display: 'block',
                    fontSize: 19,
                    fontWeight: 750,
                    letterSpacing: '-.04em',
                    lineHeight: 1.2
                  }}>DevOrbit</Typography>{<Typography component="span" sx={{
                    display: 'block',
                    fontSize: 10,
                    color: 'text.secondary',
                    mt: 0.5
                  }}>{brandTagline}</Typography>}</Box></MuiLink><IconButton type="button" sx={{
                minWidth: 44,
                minHeight: 44,
                color: 'text.secondary'
              }} aria-label={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"} title={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"} onClick={changeTheme}><MuiIcon aria-hidden="true" sx={{
                  fontSize: 18
                }}>{theme === "dark" ? "light_mode" : "dark_mode"}</MuiIcon></IconButton></Stack><Outlet /></Container>}>
          <Route path="/plans/:id" element={<PublicPlan />} />
          <Route path="/developers/:handle" element={<PublicProfile />} />
        </Route>
        <Route path="*" element={<Navigate to="/app/today" replace />} />
      </Routes>}
    </Suspense>
    </Box>
    <Dialog open={showSearch} onClose={() => setShowSearch(false)} fullWidth maxWidth="sm" aria-labelledby="workspace-search-title" slotProps={{
        paper: {
          'aria-label': 'Search workspace'
        },
        container: {
          sx: {
            alignItems: 'flex-start',
            pt: 'min(12vh, 100px)'
          }
        }
      }}>
      <DialogTitle id="workspace-search-heading" sx={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between'
        }}><Box component="span" id="workspace-search-title">Search workspace</Box><IconButton aria-label="Close search" onClick={() => setShowSearch(false)}><MuiIcon aria-hidden="true">close</MuiIcon></IconButton></DialogTitle>
      <DialogContent>
        <TextField autoFocus fullWidth label="Search workspace" placeholder="Search workspace pages…" value={search} onChange={event => setSearch(event.target.value)} slotProps={{
            input: {
              startAdornment: <InputAdornment position="start"><MuiIcon aria-hidden="true">search</MuiIcon></InputAdornment>
            }
          }} sx={[{
            mt: 1
          }, {
            minWidth: 0
          }]} />
        <List aria-label="Workspace search results">
          {searchResults.map(([id, title, icon]) => <ListItem key={id} disablePadding><ListItemButton component={RouterLink} to={'/app/' + id} onClick={() => setShowSearch(false)} sx={{
                minHeight: 44
              }}>
            <ListItemIcon sx={{
                  minWidth: 36
                }}><MuiIcon aria-hidden="true" sx={{
                    fontSize: 20
                  }}>{icon}</MuiIcon></ListItemIcon><ListItemText primary={title} /><MuiIcon aria-hidden="true" sx={{
                  fontSize: 18
                }}>chevron_right</MuiIcon>
          </ListItemButton></ListItem>)}
        </List>
        {!searchResults.length && <Typography role="status" sx={{
            p: 2
          }} color="text.secondary">No pages match your search.</Typography>}
        <Divider />
        <List><ListItem disablePadding><ListItemButton component={RouterLink} to="/app/intelligence" onClick={() => setShowSearch(false)} sx={{
                minHeight: 48
              }}><ListItemIcon sx={{
                  minWidth: 36
                }}><MuiIcon aria-hidden="true">auto_awesome</MuiIcon></ListItemIcon><ListItemText primary="Describe what you want to do with Orbit" /></ListItemButton></ListItem></List>
      </DialogContent>
    </Dialog>
    <Dialog open={confirmation !== null} onClose={() => finishConfirmation(false)} aria-labelledby="confirmation-title">
      <DialogTitle id="confirmation-title">{confirmation}</DialogTitle>
      <DialogActions>
        <MuiButton autoFocus type="button" onClick={() => finishConfirmation(false)}>Cancel</MuiButton>
        <MuiButton variant="contained" color="error" type="button" onClick={() => finishConfirmation(true)}>Confirm</MuiButton>
      </DialogActions>
    </Dialog>
    <Snackbar sx={{
        bottom: {
          xs: 'calc(80px + env(safe-area-inset-bottom))',
          sm: 24
        }
      }} open={Boolean(toast)} message={toast} onClose={(_, reason) => {
        if (reason !== 'clickaway') notify('');
      }} slotProps={{
        content: {
          role: 'status'
        }
      }} action={<IconButton color="inherit" aria-label="Dismiss message" onClick={() => notify('')}><MuiIcon aria-hidden="true">{'close'}</MuiIcon></IconButton>} />
  </AppContext.Provider></ThemeProvider>;
}
createRoot(document.getElementById('root')).render(<StrictMode><BrowserRouter><StyledEngineProvider injectFirst><App /></StyledEngineProvider></BrowserRouter></StrictMode>);
