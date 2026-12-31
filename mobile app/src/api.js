import { Platform, Linking } from 'react-native';
import * as SecureStore from 'expo-secure-store';
import * as WebBrowser from 'expo-web-browser';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { randomUUID } from 'expo-crypto';
import { createClient } from '@supabase/supabase-js';
import { safeURL } from '../../shared/model.js';
import target from '../api-target.json';

const override = process.env.EXPO_PUBLIC_API_URL?.trim();
const configuredTarget = override || target.origin;
const rawOrigin = Platform.OS === 'web' ? ((!__DEV__ && override) || globalThis.location?.origin) : configuredTarget;
const apiUrl = rawOrigin ? safeURL(rawOrigin) : '';
const origin = apiUrl ? new URL(apiUrl).origin : '';
export const apiConfigured = Boolean(origin && (origin.startsWith('https:') || __DEV__));

// A versioned manifest keeps the previous encrypted session readable until every new chunk has been written.
const secureSession = {
  async getItem(key) {
    const manifest = JSON.parse(await SecureStore.getItemAsync(key) || 'null');
    if (!manifest) return null;
    const parts = await Promise.all(Array.from({ length: manifest.count }, (_, index) => SecureStore.getItemAsync(`${key}.${manifest.id}.${index}`)));
    return parts.includes(null) ? null : parts.join('');
  },
  async setItem(key, value) {
    const previous = JSON.parse(await SecureStore.getItemAsync(key) || 'null');
    const id = randomUUID();
    const parts = value.match(/[\s\S]{1,400}/gu) ?? [];
    try {
      for (const [index, part] of parts.entries()) await SecureStore.setItemAsync(`${key}.${id}.${index}`, part);
      await SecureStore.setItemAsync(key, JSON.stringify({ id, count: parts.length }));
    } catch (error) {
      await eraseChunks(key, { id, count: parts.length });
      throw error;
    }
    await eraseChunks(key, previous);
  },
  async removeItem(key) {
    const previous = JSON.parse(await SecureStore.getItemAsync(key) || 'null');
    await SecureStore.deleteItemAsync(key);
    await eraseChunks(key, previous);
  },
};

async function eraseChunks(key, previous) {
  if (!previous) return;
  await Promise.allSettled(Array.from({ length: previous.count }, (_, index) => SecureStore.deleteItemAsync(`${key}.${previous.id}.${index}`)));
}

export let auth = null;
let redirectOrigin = '';

export async function connectAPI(onFailure) {
  if (!apiConfigured) return {};
  const native = Platform.OS !== 'web' && origin.startsWith('https://');
  const configKey = `devorbit-mobile.api-config.v1:${origin}`;
  let config;
  try {
    config = await request('/config', { timeoutMs: 5500 });
    if (native) await AsyncStorage.setItem(configKey, JSON.stringify(config)).catch(() => {});
  } catch (error) {
    onFailure?.(error);
    if (native) config = await AsyncStorage.getItem(configKey).then(value => JSON.parse(value || '{}')).catch(() => null);
  }
  const { url, publishableKey, redirectOrigin: configuredRedirect } = config?.nativeAuth ?? {};
  const redirectURL = safeURL(configuredRedirect);
  if (redirectURL?.startsWith('https://')) redirectOrigin = new URL(redirectURL).origin;
  if (native && !auth && safeURL(url)?.startsWith('https://') && typeof publishableKey === 'string' && publishableKey) {
    auth = createClient(url, publishableKey, {
      auth: { storage: secureSession, flowType: 'pkce', persistSession: true, autoRefreshToken: true, detectSessionInUrl: false },
    }).auth;
  }
  return config ?? {};
}

export const redirects = { callback: 'devorbit://auth/callback', recovery: 'devorbit://auth/recovery' };
export const authRedirect = flow => redirectOrigin ? `${redirectOrigin}/api/v1/auth/mobile/${flow}` : redirects[flow];

export function fromAuth(result) {
  if (result.error) throw result.error;
  return result.data;
}

export class RequestError extends Error {
  constructor(message, status) {
    super(message);
    this.status = status;
  }
}

export async function request(path, { method = 'GET', data, accessToken, signal, timeoutMs = 38_000 } = {}) {
  if (!apiConfigured) throw new RequestError('Set the DevOrbit API URL to use this service. Your guest workspace is available on this device.', 503);
  if (accessToken && !origin.startsWith('https://')) throw new RequestError('Account requests require an HTTPS DevOrbit API.', 503);
  if (!path.startsWith('/') || path.startsWith('//')) throw new Error('Invalid API path.');
  const timeout = new AbortController();
  const stop = () => timeout.abort();
  const timer = setTimeout(stop, timeoutMs);
  if (signal?.aborted) stop();
  signal?.addEventListener('abort', stop, { once: true });
  try {
    const response = await fetch(`${origin}/api/v1${path}`, {
      method, credentials: 'omit', signal: timeout.signal,
      headers: {
        Accept: 'application/json',
        ...(accessToken && { Authorization: `Bearer ${accessToken}` }),
        ...(method !== 'GET' && { 'Content-Type': 'application/json' }),
      },
      ...(method !== 'GET' && { body: JSON.stringify(data ?? {}) }),
    });
    const body = await response.json().catch(() => null);
    if (!response.ok || !body) throw new RequestError(body?.message ?? 'DevOrbit could not complete this request.', response.status);
    return body;
  } catch (error) {
    if (error instanceof RequestError || signal?.aborted) throw error;
    if (timeout.signal.aborted) throw new RequestError('DevOrbit took too long to respond. Try again.', 408);
    throw new RequestError('Could not reach DevOrbit. Check your connection and try again.', 0);
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener('abort', stop);
  }
}

export function query(path, values) {
  const params = Object.entries(values).filter(([, value]) => value != null && value !== '')
    .map(([key, value]) => `${encodeURIComponent(key)}=${encodeURIComponent(value)}`).join('&');
  return params ? `${path}?${params}` : path;
}

export async function openLink(input) {
  const url = safeURL(input);
  if (!url) throw new Error('This link is unavailable.');
  await Linking.openURL(url);
}

export async function authBrowser(provider) {
  if (!auth) throw new Error('Set up native account access first.');
  const { url } = fromAuth(await auth.signInWithOAuth({ provider, options: { redirectTo: authRedirect('callback'), skipBrowserRedirect: true } }));
  if (!url) throw new Error('The sign-in provider did not return a link.');
  const result = await WebBrowser.openAuthSessionAsync(url, redirects.callback);
  return result.type === 'success' ? result.url : null;
}
