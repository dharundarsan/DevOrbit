const path = require('node:path');
const { getDefaultConfig } = require('expo/metro-config');
const target = require('./api-target.json');

const config = getDefaultConfig(__dirname);
const root = path.resolve(__dirname, '..');
config.watchFolders = [...new Set([...(config.watchFolders ?? []), path.join(root, 'shared')])];
config.resolver.nodeModulesPaths = [path.join(__dirname, 'node_modules')];

// The web preview uses a same-origin, read-only proxy for the public mobile screens.
const publicRoute = /^\/api\/v1\/(?:health|config|articles(?:\/[a-f0-9]{28}\/preview)?|github|publications(?:\/[a-f0-9-]+)?|leaderboard)$/i;
const enhanceMiddleware = config.server.enhanceMiddleware;
config.server.enhanceMiddleware = (middleware, server) => {
  const nextMiddleware = enhanceMiddleware ? enhanceMiddleware(middleware, server) : middleware;
  const backend = new URL(process.env.EXPO_PUBLIC_API_URL?.trim() || target.origin);
  return async (req, res, next) => {
    const parsed = new URL(req.url || '/', 'http://metro.local');
    if (!parsed.pathname.startsWith('/api/v1/')) return nextMiddleware(req, res, next);
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader('Cache-Control', 'no-store');
    if (req.method !== 'GET' || !publicRoute.test(parsed.pathname)) {
      res.statusCode = 404;
      return res.end(JSON.stringify({ message: 'This service is available in the native app.' }));
    }
    try {
      const response = await fetch(new URL(parsed.pathname + parsed.search, backend), {
        headers: { Accept: 'application/json' }, signal: AbortSignal.timeout(30_000), redirect: 'error',
      });
      const result = await response.json();
      res.statusCode = response.status;
      res.end(JSON.stringify(result));
    } catch {
      res.statusCode = 502;
      res.end(JSON.stringify({ message: 'The DevOrbit API could not be reached.' }));
    }
  };
};
module.exports = config;
