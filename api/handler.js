import app from '../server/app.js';

export default function handler(req, res) {
  const parsed = new URL(req.url || '/', 'http://internal');
  if (!parsed.pathname.startsWith('/api/v1/')) {
    const route = parsed.searchParams.get('__route') ?? req.query?.__route;
    if (typeof route === 'string' && /^[a-zA-Z0-9_/-]+$/.test(route)) {
      parsed.pathname = '/api/v1/' + route;
    }
  }
  parsed.searchParams.delete('__route');
  req.url = parsed.pathname + parsed.search;
  return app(req, res);
}
