import { createServerClient, parseCookieHeader, serializeCookieHeader } from '@supabase/ssr';
import { createClient } from '@supabase/supabase-js';
import { Router } from 'express';
import { z } from 'zod';
import { AppError, handleSchema, required, safeURL, validate } from '../shared/model.js';

export const authConfigured = () => Boolean(process.env.SUPABASE_URL && process.env.SUPABASE_PUBLISHABLE_KEY && process.env.APP_ORIGIN);
export const origin = () => new URL(process.env.APP_ORIGIN || 'http://127.0.0.1:5173').origin;
export const oauthProviders = () => (process.env.AUTH_OAUTH_PROVIDERS ?? 'google,github').split(',').map(value => value.trim()).filter(value => ['google', 'github'].includes(value));
const callback = () => `${origin()}/api/v1/auth/callback`;

export function nativeAuthConfig() {
  if (!authConfigured()) return null;
  const url = safeURL(process.env.SUPABASE_URL);
  const publishableKey = process.env.SUPABASE_PUBLISHABLE_KEY.trim();
  if (!url?.startsWith('https://') || publishableKey === process.env.SUPABASE_SERVICE_ROLE_KEY?.trim()) return null;
  if (!/^sb_publishable_[\w-]+$/.test(publishableKey)) {
    if (!/^[\w-]+\.[\w-]+\.[\w-]+$/.test(publishableKey)) return null;
    try {
      const { role } = JSON.parse(Buffer.from(publishableKey.split('.')[1], 'base64url').toString('utf8'));
      if (role !== 'anon') return null;
    } catch { return null; }
  }
  const site = origin();
  return { url, publishableKey, ...(site.startsWith('https://') && { redirectOrigin: site }) };
}

function client(req, res, recovery = false) {
  if (!authConfigured()) throw new AppError(503, 'Supabase Auth is not configured.');
  const secure = origin().startsWith('https:');
  const name = `${secure ? '__Host-' : ''}devgrowth-${recovery ? 'recovery' : 'auth'}`;
  let cookies = parseCookieHeader(req.headers.cookie || '');
  return createServerClient(process.env.SUPABASE_URL, process.env.SUPABASE_PUBLISHABLE_KEY, {
    cookieOptions: { name, httpOnly: true, secure, sameSite: 'lax', path: '/', maxAge: recovery ? 600 : 604800 },
    cookies: {
      encode: 'tokens-only',
      getAll: () => cookies,
      setAll(changes) {
        changes.forEach(({ name, value, options }) => {
          cookies = [...cookies.filter(cookie => cookie.name !== name), { name, value }];
          res.append('Set-Cookie', serializeCookieHeader(name, value, { ...options, httpOnly: true, maxAge: options.maxAge === 0 ? 0 : recovery ? 600 : 604800 }));
        });
      },
    },
  });
}

export async function identity(req, res, requiredUser = true) {
  if (res.locals.bearerUser) return res.locals.bearerUser;
  const authorization = req.get('Authorization');
  if (!authConfigured()) {
    if (!requiredUser && !authorization) return null;
    throw new AppError(503, 'Supabase Auth is not configured.');
  }
  let auth;
  if (authorization) {
    const token = authorization.length <= 8192 && /^Bearer ([A-Za-z0-9_.-]+)$/i.exec(authorization)?.[1];
    if (!token) throw new AppError(401, 'Sign in with a verified account.');
    const verifier = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_PUBLISHABLE_KEY, {
      auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    });
    auth = await verifier.auth.getUser(token);
  } else auth = await client(req, res).auth.getUser();
  const { data, error } = auth;
  if (error && (error.status >= 500 || error.name === 'AuthRetryableFetchError')) throw new AppError(503, 'Authentication is temporarily unavailable.');
  if (data?.user?.email_confirmed_at) {
    if (authorization) res.locals.bearerUser = data.user;
    return data.user;
  }
  if (requiredUser || authorization) throw new AppError(401, 'Sign in with a verified account.');
  return null;
}

export async function deleteIdentity(userId) {
  if (!process.env.SUPABASE_SERVICE_ROLE_KEY) throw new AppError(503, 'Account deletion is unavailable until the Supabase admin key is configured.');
  const admin = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false, autoRefreshToken: false } });
  const { error } = await admin.auth.admin.deleteUser(userId);
  if (error) throw new AppError(503, 'Could not delete the identity. Try again.');
}

const email = z.email().trim().max(254).toLowerCase();
const password = z.string().min(10, 'Use at least 10 characters.').max(100);
const credentials = z.object({ email, password: z.string().min(1).max(100) });
const registration = z.object({ email, password, displayName: required(80, 2), handle: handleSchema, terms: z.literal(true) });
const authCheck = error => {
  if (!error) return;
  if (error.status === 429) throw new AppError(429, 'Too many attempts. Try again later.');
  if (error.status >= 500) throw new AppError(503, 'Authentication is temporarily unavailable.');
  throw new AppError(400, error.message);
};

export const authRouter = Router();
for (const flow of ['callback', 'recovery']) {
  authRouter.get(`/mobile/${flow}`, (req, res) => {
    const destination = new URL(`devorbit://auth/${flow}`);
    const code = req.query.code;
    if (typeof code === 'string' && /^[A-Za-z0-9_-]{1,1000}$/.test(code)) destination.searchParams.set('code', code);
    res.set('Referrer-Policy', 'no-referrer');
    res.redirect(303, destination.toString());
  });
}

authRouter.get('/oauth/:provider', async (req, res) => {
  if (!authConfigured() || !oauthProviders().includes(req.params.provider)) return res.redirect(303, '/login?auth=unavailable');
  const { data, error } = await client(req, res).auth.signInWithOAuth({ provider: req.params.provider, options: { redirectTo: callback(), skipBrowserRedirect: true } });
  return res.redirect(303, error || !data?.url ? '/login?auth=unavailable' : data.url);
});

authRouter.get('/callback', async (req, res) => {
  const recovery = req.query.flow === 'recovery';
  if (!authConfigured() || typeof req.query.code !== 'string' || req.query.code.length > 1000) return res.redirect(303, '/login?auth=interrupted');
  const { error } = await client(req, res, recovery).auth.exchangeCodeForSession(req.query.code);
  return res.redirect(303, error ? '/login?auth=interrupted' : recovery ? '/reset-password' : '/app/today');
});

authRouter.post('/login', async (req, res) => {
  const inputs = validate(credentials, req.body);
  const { error } = await client(req, res).auth.signInWithPassword(inputs);
  if (error && error.status < 429) throw new AppError(401, 'Check your email and password, and confirm your email before signing in.');
  authCheck(error);
  res.json({ ok: true });
});

authRouter.post('/register', async (req, res) => {
  const inputs = validate(registration, req.body);
  const { data, error } = await client(req, res).auth.signUp({ email: inputs.email, password: inputs.password, options: {
    emailRedirectTo: callback(), data: { display_name: inputs.displayName, handle: inputs.handle },
  } });
  if (error?.code !== 'user_already_exists') authCheck(error);
  res.json({ confirmationRequired: !data?.session });
});

authRouter.post('/forgot-password', async (req, res) => {
  const inputs = validate(z.object({ email }), req.body);
  const { error } = await client(req, res, true).auth.resetPasswordForEmail(inputs.email, { redirectTo: `${callback()}?flow=recovery` });
  if (error?.status === 429 || error?.status >= 500) authCheck(error);
  res.json({ ok: true });
});

authRouter.post('/reset-password', async (req, res) => {
  const inputs = validate(z.object({ password }), req.body);
  const recovery = client(req, res, true);
  const { data } = await recovery.auth.getUser();
  if (!data?.user) throw new AppError(401, 'Open a valid password reset link first.');
  const { error } = await recovery.auth.updateUser({ password: inputs.password });
  authCheck(error);
  authCheck((await recovery.auth.signOut({ scope: 'global' })).error);
  res.json({ ok: true });
});

authRouter.post('/logout', async (req, res) => {
  const { error } = await client(req, res).auth.signOut({ scope: 'local' });
  if (error?.name !== 'AuthSessionMissingError') authCheck(error);
  res.json({ ok: true });
});
