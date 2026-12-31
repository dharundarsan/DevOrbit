import { createContext, createElement, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { AppState, Linking } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { applyAction, countGuestProgress, guestProgressSchema, guestProgressToImport, newWorkspace } from '../../shared/model.js';
import { auth, connectAPI, fromAuth, redirects, request } from './api';

export const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
const guestKey = 'devorbit-mobile.workspace.v1';
const introKey = 'devorbit-mobile.intro.v1';
export const WorkspaceContext = createContext(null);
export const useWorkspace = () => useContext(WorkspaceContext);

export function WorkspaceProvider({ children }) {
  const [guest, setGuest] = useState(() => newWorkspace(timezone));
  const [intro, setIntro] = useState(false);
  const [ready, setReady] = useState(false);
  const [bootError, setBootError] = useState('');
  const [account, setAccount] = useState(null);
  const [accountId, setAccountId] = useState(null);
  const [connectionError, setConnectionError] = useState(null);
  const [expired, setExpired] = useState(false);
  const [restart, setRestart] = useState(0);
  const [feedback, setFeedback] = useState(null);
  const [accountStatus, setAccountStatus] = useState(null);
  const signingOut = useRef(false);
  const [accountError, setAccountError] = useState('');
  const [linkFailure, setLinkFailure] = useState(null);
  const [recovery, setRecovery] = useState(false);
  const [config, setConfig] = useState({});
  const guestRef = useRef(guest);
  const accountRef = useRef(null);
  const owner = useRef(null);
  const generation = useRef(0);
  const accountLoad = useRef(null);
  const callbacks = useRef(new Map());
  const queue = useRef(Promise.resolve());

  const saveAccount = useCallback(next => {
    accountRef.current = next;
    setAccount(next);
  }, []);

  const loadAccount = useCallback((session, force = false) => {
    const id = session?.user?.id ?? null;
    if (owner.current !== id) {
      setFeedback(null);
      owner.current = id;
      generation.current++;
      accountLoad.current = null;
      setAccountId(id);
      setAccountError('');
      saveAccount(null);
    }
    if (!id) return Promise.resolve(null);
    if (accountLoad.current) return accountLoad.current;
    if (accountRef.current && !force) return Promise.resolve(accountRef.current.user);
    setAccountError('');
    const turn = generation.current;
    const options = { accessToken: session.access_token };
    const loading = (async () => {
      const { user } = await request('/session', options);
      if (user?.id !== id) throw new Error('Sign in with a verified account.');
      const state = await request('/workspace', { ...options, method: 'PUT', data: { timezone } });
      if (turn !== generation.current) return null;
      setExpired(false);
      setConnectionError(null);
      const current = accountRef.current?.state;
      saveAccount({ user, state: (current?.version ?? -1) > state.version ? current : state });
      return user;
    })().catch(error => {
      if (turn === generation.current) {
        if (error.status === 401) setExpired(true);
        setAccountStatus(error.status);
        setAccountError(error.message);
      }
      throw error;
    }).finally(() => {
      if (accountLoad.current === loading) accountLoad.current = null;
    });
    accountLoad.current = loading;
    return loading;
  }, [saveAccount]);

  const signOutLocal = useCallback(async () => {
    signingOut.current = true;
    try {
      fromAuth(await auth.signOut({ scope: 'local' }));
      await loadAccount(null);
    } finally { signingOut.current = false; }
  }, [loadAccount]);

  const restartSignIn = async () => {
    if (owner.current) await signOutLocal();
    setRestart(value => value + 1);
    setExpired(false);
  };

  const refreshAccount = useCallback(async () => {
    if (!auth) return null;
    const { session } = fromAuth(await auth.getSession());
    return loadAccount(session, true);
  }, [loadAccount]);

  const finishAuth = useCallback(url => {
    const redirect = url?.split(/[?#]/)[0];
    if (!auth || !Object.values(redirects).includes(redirect)) return Promise.resolve(false);
    const callback = new URL(url);
    const code = callback.searchParams.get('code');
    if (!code) return Promise.reject(new Error('This sign-in link is missing or expired. Request a new link.'));
    if (callbacks.current.has(code)) return callbacks.current.get(code);
    const task = (async () => {
      const { session } = fromAuth(await auth.exchangeCodeForSession(code));
      if (!session) throw new Error('This link could not be verified.');
      setLinkFailure(null);
      if (redirect === redirects.recovery) setRecovery(true);
      await loadAccount(session).catch(() => null);
      return Boolean(session);
    })();
    callbacks.current.set(code, task);
    return task;
  }, [loadAccount]);

  const reconnect = useCallback(async () => {
    let failure;
    const features = await connectAPI(error => { failure = error; });
    setConnectionError(failure ?? null);
    if (failure) return;
    setConfig(features);
    if (auth) await refreshAccount();
  }, [refreshAccount]);

  const bootstrap = useCallback(async () => {
    setBootError('');
    try {
      const [workspace, visited, features] = await Promise.all([AsyncStorage.getItem(guestKey), AsyncStorage.getItem(introKey), connectAPI(error => { if (error.status === 0) setConnectionError(error); })]);
      if (workspace) {
        const persisted = JSON.parse(workspace);
        if (typeof persisted?.version !== 'number') throw new Error('Device workspace data could not be opened.');
        const defaults = newWorkspace(timezone);
        guestRef.current = { ...defaults, ...persisted, preferences: { ...defaults.preferences, ...persisted.preferences } };
        setGuest(guestRef.current);
      }
      setIntro(visited === '1');
      setConfig(features);
      if (auth) {
        const { session } = fromAuth(await auth.getSession());
        await loadAccount(session).catch(() => null);
      }
      setReady(true);
    } catch (error) { setBootError(error.message); }
  }, [loadAccount]);

  useEffect(() => { void bootstrap(); }, [bootstrap]);
  useEffect(() => {
    if (!auth || !ready) return;
    const { data: { subscription } } = auth.onAuthStateChange((event, session) => {
      if (event === 'PASSWORD_RECOVERY') setRecovery(true);
      if (event === 'SIGNED_OUT' && !signingOut.current && owner.current) {
        setRecovery(false);
        setExpired(true);
      }
      setTimeout(() => { void loadAccount(session).catch(() => null); }, 0);
    });
    const updateRefresh = status => { if (status === 'active') auth.startAutoRefresh(); else auth.stopAutoRefresh(); };
    const activity = AppState.addEventListener('change', updateRefresh);
    updateRefresh(AppState.currentState);
    const complete = url => { if (url) finishAuth(url).catch(() => setLinkFailure({ reset: url.split(/[?#]/)[0] === redirects.recovery })); };
    const links = Linking.addEventListener('url', ({ url }) => complete(url));
    Linking.getInitialURL().then(complete).catch(() => {});
    return () => { subscription.unsubscribe(); activity.remove(); links.remove(); auth.stopAutoRefresh(); };
  }, [finishAuth, loadAccount, ready, Boolean(auth)]);

  const api = useCallback(async (path, options = {}) => {
    const id = owner.current;
    let accessToken;
    if (id && auth) {
      const { session } = fromAuth(await auth.getSession());
      if (session?.user?.id !== id || owner.current !== id) {
        if (!session && owner.current === id && !signingOut.current) setExpired(true);
        throw new Error('Your account changed. Try again.');
      }
      accessToken = session.access_token;
    }
    const turn = generation.current;
    try {
      const response = await request(path, { ...options, accessToken });
      setConnectionError(null);
      return response;
    } catch (error) {
      if (error.status === 0) setConnectionError(error);
      if (accessToken && error.status === 401 && turn === generation.current && !signingOut.current) setExpired(true);
      throw error;
    }
  }, []);

  const act = useCallback((action, options) => {
    const expected = owner.current;
    const run = async () => {
      if (owner.current !== expected) throw new Error('Your workspace changed. Review this action and try again.');
      if (expected) {
        const result = await api('/workspace/actions', { method: 'POST', data: action });
        const current = accountRef.current;
        if (owner.current === expected && current && result.state.version >= current.state.version) saveAccount({ ...current, state: result.state });
        return result;
      }
      const result = applyAction(guestRef.current, action, options);
      if (action.type === 'article' && ['saved', 'read'].includes(action.value)) {
        const item = result.state.articles[action.id];
        if (item.saved || item.read) {
          if (options?.story) item.story = options.story;
        } else delete item.story;
      }
      await AsyncStorage.setItem(guestKey, JSON.stringify(result.state));
      guestRef.current = result.state;
      setGuest(result.state);
      return result;
    };
    const next = queue.current.catch(() => null).then(run);
    queue.current = next;
    return next;
  }, [api, saveAccount]);

  const continueIntro = useCallback(async () => {
    await AsyncStorage.setItem(introKey, '1');
    setIntro(true);
  }, []);

  const transfer = useMemo(() => {
    if (!account) return null;
    const check = guestProgressSchema.safeParse({ ...guest, timezone: guest.preferences.timezone, learningRoutine: guest.preferences.learningRoutine });
    if (!check.success) return null;
    const progress = guestProgressToImport(check.data, account.state);
    const counts = countGuestProgress(progress);
    return Object.values(counts).some(Boolean) ? { progress, counts } : null;
  }, [account, guest]);

  return createElement(WorkspaceContext.Provider, { value: {
    state: account?.state ?? guest, guest, user: account?.user ?? null, accountId, accountError, config, ready, bootError, intro,
    connectionError, reconnect, expired, restart, restartSignIn, signOutLocal, accountStatus, feedback, setFeedback,
    auth, linkFailure, setLinkFailure, recovery, setRecovery, bootstrap, refreshAccount, loadAccount, finishAuth, continueIntro, api, act, transfer,
  } }, children);
}

export function useRemote(path, { interval = 0, enabled = true } = {}) {
  const { api, accountId } = useWorkspace();
  const [load, setLoad] = useState({ path: null, owner: null, data: null, error: '', loading: false });
  const [version, setVersion] = useState(0);
  const refresh = useCallback(() => setVersion(current => current + 1), []);
  useEffect(() => {
    if (!path || !enabled) return;
    const controller = new AbortController();
    const same = previous => previous.path === path && previous.owner === accountId;
    setLoad(previous => ({ path, owner: accountId, data: same(previous) ? previous.data : null, error: '', loading: true }));
    let running = false;
    const run = async () => {
      if (running) return;
      running = true;
      try {
        const data = await api(path, { signal: controller.signal });
        if (!controller.signal.aborted) setLoad({ path, owner: accountId, data, error: '', loading: false });
      } catch (error) {
        if (!controller.signal.aborted) setLoad(previous => ({ path, owner: accountId, data: same(previous) ? previous.data : null, error: error.message, status: error.status, loading: false }));
      } finally { running = false; }
    };
    void run();
    const timer = interval ? setInterval(run, interval) : null;
    return () => { controller.abort(); if (timer) clearInterval(timer); };
  }, [accountId, api, enabled, interval, path, version]);
  if (!path) return { data: null, loading: false, error: '', refresh };
  if (load.path !== path || load.owner !== accountId) return { data: null, loading: enabled, error: '', refresh };
  return { ...load, refresh };
}
