import { createContext, useContext, useEffect, useRef, useState } from 'react';
export const AppContext = createContext(null);
export const useApp = () => useContext(AppContext);
export const cls = (...names) => names.filter(Boolean).join(' ');
export const brandTagline = 'Your entire developer universe.';
export async function api(path, {
  method = 'GET',
  data,
  signal,
  keepalive = false
} = {}) {
  const response = await fetch('/api/v1' + path, {
    method,
    credentials: 'same-origin',
    signal,
    keepalive,
    ...(method !== 'GET' ? {
      headers: {
        'Content-Type': 'application/json',
        'X-DevGrowth-Request': '1'
      },
      body: JSON.stringify(data ?? {})
    } : {})
  });
  const body = await response.json().catch(() => null);
  if (!response.ok || body === null) throw new Error(body?.message || 'The API is unavailable. Try again.');
  return body;
}
export function useRemote(path, {
  poll = 0,
  revision
} = {}) {
  const [state, setState] = useState({
    data: null,
    error: '',
    loading: Boolean(path)
  });
  const [version, changeVersion] = useState(0);
  useEffect(() => {
    if (!path) {
      setState({
        data: null,
        error: '',
        loading: false
      });
      return;
    }
    const controller = new AbortController();
    setState(previous => ({
      data: previous.path === path ? previous.data : null,
      error: '',
      loading: true,
      path
    }));
    const update = () => api(path, {
      signal: controller.signal
    }).then(data => {
      if (!controller.signal.aborted) setState({
        data,
        error: '',
        loading: false,
        path
      });
    }).catch(error => {
      if (!controller.signal.aborted) setState(previous => ({
        ...previous,
        error: error.message,
        loading: false,
        path
      }));
    });
    update();
    const timer = poll ? setInterval(update, poll) : undefined;
    return () => {
      controller.abort();
      clearInterval(timer);
    };
  }, [path, version, poll, revision]);
  return {
    ...(state.path === path || !path ? state : {
      data: null,
      error: '',
      loading: true
    }),
    refresh: () => changeVersion(value => value + 1)
  };
}
export function useSubmit(callback) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const running = useRef(false);
  const submit = async event => {
    event?.preventDefault?.();
    if (running.current) return;
    running.current = true;
    setPending(true);
    setError('');
    try {
      return await callback(event);
    } catch (failure) {
      setError(failure.message);
    } finally {
      running.current = false;
      setPending(false);
    }
  };
  return {
    pending,
    error,
    submit,
    setError
  };
}
export function downloadJSON(name, data) {
  const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], {
    type: 'application/json'
  }));
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = name;
  anchor.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
export async function readJSON(file) {
  if (!file || file.size > 2_000_000) throw new Error('Choose a JSON file under 2 MB.');
  try {
    return JSON.parse(await file.text());
  } catch {
    throw new Error('This file does not contain valid JSON.');
  }
}
export const dateText = value => value ? new Date(value.length === 10 ? value + 'T00:00:00' : value).toLocaleDateString(undefined, {
  month: 'short',
  day: 'numeric',
  year: 'numeric'
}) : '';
