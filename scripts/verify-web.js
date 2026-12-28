import { mkdir } from 'node:fs/promises';
import { createWriteStream } from 'node:fs';
import { spawn } from 'node:child_process';
import { createServer } from 'vite';
import app from '../server/app.js';

const suites = process.argv.length > 2 ? process.argv.slice(2) : [
  'browser.smoke', 'material-ui.browser', 'accounts-material.browser',
  'workspace-material.browser', 'learning-material.browser', 'planning.browser',
  'practice.browser', 'interview-prep.browser', 'notifications.browser',
  'intelligence.browser', 'library-design.browser', 'library-progress.browser',
  'library-add.browser', 'engineering-paths.browser', 'path-placement.browser',
  'github-design.browser', 'contextual-ai.browser', 'credits.browser',
  'article-reader.browser', 'reading-reels.browser', 'ui-audit.browser',
];
if (suites.some(name => !/^[a-z][a-z0-9.-]*$/.test(name))) {
  throw new Error('Use test names such as material-ui.browser or browser.smoke.');
}

await mkdir('tmp/web-verification', { recursive: true });
const api = app.listen(0, '127.0.0.1');
await new Promise((resolve, reject) => api.once('listening', resolve).once('error', reject));
let server;
try {
  server = await createServer({
    logLevel: 'error', cacheDir: 'node_modules/.vite-web-verification',
    server: {
      host: '127.0.0.1', port: 0, hmr: false, ws: false,
      proxy: { '/api': { target: 'http://127.0.0.1:' + api.address().port, changeOrigin: true } },
    },
  });
  await server.listen();
  const origin = server.resolvedUrls.local[0].replace(/\/$/, '');
  for (const suite of suites) {
    const logPath = `tmp/web-verification/${suite}.log`;
    const log = createWriteStream(logPath);
    const code = await new Promise((resolve, reject) => {
      const child = spawn(process.execPath, [`tests/${suite}.js`], {
        env: { ...process.env, WEB_ONLY: '1', DEVGROWTH_TEST_ORIGIN: origin },
        stdio: ['ignore', 'pipe', 'pipe'],
      });
      child.stdout.pipe(log, { end: false });
      child.stderr.pipe(log, { end: false });
      child.once('error', reject);
      child.once('close', resolve);
    }).finally(() => new Promise(resolve => log.end(resolve)));
    console.log(`${code === 0 ? 'PASS' : 'FAIL'} ${suite} (${logPath})`);
    if (code !== 0) {
      process.exitCode = code || 1;
      break;
    }
  }
} finally {
  await server?.close();
  await new Promise(resolve => api.close(resolve));
}
