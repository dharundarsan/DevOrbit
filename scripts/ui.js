import { mkdir } from 'node:fs/promises';
import { parseArgs } from 'node:util';
import { chromium } from 'playwright';
import { createServer } from 'vite';

const { values, positionals: [route, ...steps] } = parseArgs({
  allowPositionals: true,
  options: Object.fromEntries(['mobile', 'controls', 'shot', 'help'].map(key => [key, { type: 'boolean' }])),
});
if (!route || values.help) {
  console.log('npm run -s ui -- <section> [--mobile] [--controls] [--shot] [click:role:name | fill:label=value | see:role:name | text:exact | reload] ...');
  process.exit(values.help ? 0 : 1);
}

async function act(page, step) {
  if (step === 'reload') return page.reload({ waitUntil: 'domcontentloaded' });
  if (step.startsWith('text:') && step.length > 5)
    return page.getByText(step.slice(5), { exact: true }).waitFor({ state: 'visible' });
  const fill = /^fill:([^=]+)=(.*)$/.exec(step);
  if (fill) return page.getByLabel(fill[1], { exact: true }).fill(fill[2]);
  const match = /^(click|see):([^:]+):(.+)$/.exec(step);
  if (!match) throw Error('Invalid step. Run npm run -s ui -- --help');
  const target = page.getByRole(match[2], { name: match[3], exact: true });
  return match[1] === 'click' ? target.click() : target.waitFor({ state: 'visible' });
}

let server, browser, page;
let phase = 'startup';
const errors = new Set();
const result = { mode: process.env.DEVGROWTH_TEST_ORIGIN ? 'connected' : 'guest fixture', steps: 0 };
try {
  let base = process.env.DEVGROWTH_TEST_ORIGIN;
  if (!base) {
    server = await createServer({ logLevel: 'silent', server: { host: '127.0.0.1', port: 0, hmr: false, ws: false, open: false } });
    await server.listen();
    base = server.resolvedUrls.local[0];
  }
  const url = new URL(route.startsWith('/') ? route : '/app/' + route, base);
  if (url.origin !== new URL(base).origin) throw Error('Expected a local route');
  browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROME_PATH });
  page = await browser.newPage({
    viewport: values.mobile ? { width: 390, height: 844 } : { width: 1440, height: 960 },
    serviceWorkers: 'block',
  });
  page.setDefaultTimeout(5000);
  page.on('pageerror', e => errors.add(e.message));
  page.on('response', response => {
    const request = new URL(response.url());
    if (request.origin === url.origin && response.status() >= 400)
      errors.add(response.status() + ' ' + request.pathname);
  });
  if (server) {
    await page.route('**/*', r => {
      const request = new URL(r.request().url());
      if (request.origin !== url.origin) return r.abort();
      if (!request.pathname.startsWith('/api/')) return r.continue();
      if (request.pathname === '/api/v1/session') return r.fulfill({ json: { user: null } });
      if (request.pathname === '/api/v1/config') return r.fulfill({ json: {} });
      errors.add('Missing fixture for ' + request.pathname);
      return r.fulfill({ status: 501, json: { error: 'Missing fixture' } });
    });
  }
  phase = 'visit';
  await page.goto(url.href, { waitUntil: 'domcontentloaded', timeout: 20000 });
  const main = page.locator('#main-content');
  async function ready() {
    await main.waitFor({ state: 'visible', timeout: 15000 });
    await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))));
    await main.locator('[aria-label="Loading page"]').waitFor({ state: 'hidden', timeout: 15000 });
  }
  await ready();
  if (url.pathname.startsWith('/app/') && new URL(page.url()).pathname !== url.pathname)
    throw Error('Unexpected redirect');
  for (const step of steps) {
    phase = 'step ' + (result.steps + 1) + ' ' + step.split(':')[0];
    await act(page, step);
    result.steps++;
  }
  phase = 'summary';
  await ready();
  result.headings = await main.locator('h1:visible,h2:visible,h3:visible').evaluateAll(nodes =>
    nodes.slice(0, 5).map(node => node.innerText.slice(0, 80)));
  result.overflowPx = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  if (values.controls) {
    const controls = (await page.locator('[role=dialog]:visible').or(main).last().ariaSnapshot()).split('\n')
      .map(line => line.trim().replace(/^- /, ''))
      .filter(line => /^(button|link|checkbox|textbox|combobox|tab|radio|switch|spinbutton|searchbox)\b/.test(line));
    result.controls = controls.slice(0, 30).map(line => line.slice(0, 90));
    if (controls.length > 30) result.omitted = controls.length - 30;
  }
} catch (error) {
  errors.add(phase + ': ' + error.message.split('\n')[0]);
} finally {
  if (page && !page.isClosed()) {
    const current = new URL(page.url());
    result.path = current.pathname;
    if (values.shot || errors.size) {
      try {
        await mkdir('tmp/ui', { recursive: true });
        const path = 'tmp/ui/' + process.pid + '.png';
        await page.screenshot({ path, timeout: 3000 });
        result.screenshot = path;
      } catch { result.screenshot = 'unavailable'; }
    }
  }
  await browser?.close();
  await server?.close();
  if (errors.size) {
    result.errors = [...errors].slice(0, 3).map(message => message.slice(0, 180));
    process.exitCode = 1;
  }
  console.log(JSON.stringify({ ok: !errors.size, ...result }));
}
