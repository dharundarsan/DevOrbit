// Build both the web app and the Expo web preview before running this test.
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import express from 'express';
import { chromium } from 'playwright';
import { momentum } from '../shared/momentum.js';

const output = 'tmp/momentum-check';
await mkdir(output, { recursive: true });
// Headless Windows can suspend the display clock when no monitor is active.
const browser = await chromium.launch({ args: ['--disable-frame-rate-limit', '--disable-gpu-vsync'] });
try {
  for (const mobile of [false, true]) {
    const site = express();
    site.use(express.static(mobile ? 'mobile app/dist' : 'dist'));
    if (!mobile) site.get('/app/today', (_, res) => res.sendFile('dist/index.html', { root: process.cwd() }));
    const server = site.listen(0, '127.0.0.1');
    await new Promise(resolve => server.once('listening', resolve));
    try {
      for (const mode of ['light', 'dark']) {
        for (const reduced of [false, true]) {
          const narrow = mobile || reduced;
          const viewport = narrow ? { width: 390, height: 844 } : { width: 1280, height: 800 };
          const page = await browser.newPage({ viewport, reducedMotion: reduced ? 'reduce' : 'no-preference',
            colorScheme: mode === 'dark' ? 'light' : 'dark', serviceWorkers: 'block' });
          const errors = [];
          page.on('pageerror', error => errors.push(error.message));
          page.setDefaultTimeout(8000);
          let release;
          const blocked = new Promise(resolve => { release = resolve; });
          try {
            await page.addInitScript(({ mobile, mode }) => {
              localStorage.setItem(mobile ? 'devorbit-mobile.appearance.v1' : 'devgrowth-theme', mode);
            }, { mobile, mode });
            await page.route('**/*', async route => {
              const url = new URL(route.request().url());
              if (url.hostname !== 'momentum.test') return route.abort();
              if (url.pathname.startsWith('/api/')) {
                if (url.pathname.endsWith(mobile ? '/config' : '/session')) await blocked;
                return route.fulfill({ json: url.pathname.endsWith('/session') ? { user: null } : {} });
              }
              return route.fulfill({ response: await route.fetch({
                url: 'http://127.0.0.1:' + server.address().port + url.pathname + url.search, maxRedirects: 0,
              }) });
            });
            await page.goto('https://momentum.test' + (mobile ? '/' : '/app/today'), { waitUntil: 'domcontentloaded' });
            const splash = page.getByTestId('startup-splash');
            await splash.waitFor();
            const title = splash.getByText('DevOrbit', { exact: true });
            await title.waitFor();
            const size = await splash.boundingBox();
            assert.equal(size.width, viewport.width);
            assert.equal(size.height, viewport.height);
            const expected = momentum[mode];
            const rgb = hex => 'rgb(' + hex.slice(1).match(/../g).map(n => parseInt(n, 16)).join(', ') + ')';
            assert.equal(await splash.evaluate(el => getComputedStyle(el).backgroundColor), rgb(expected.background));
            assert.equal(await title.evaluate(el => getComputedStyle(el).color), rgb(expected.ink));
            assert.equal(await splash.locator('path').first().evaluate(el => getComputedStyle(el).fill), rgb(expected.mark));
            const opacity = () => title.evaluate(el => {
              let alpha = 1;
              for (; el; el = el.parentElement) alpha *= Number(getComputedStyle(el).opacity);
              return alpha;
            });
            if (reduced) assert.equal(await opacity(), 1);
            else {
              assert(await opacity() < 1);
              await page.screenshot();
              await page.waitForTimeout(560);
              await page.screenshot({ path: output + (mobile ? '/mobile-' : '/web-') + mode + '-mid.png' });
              await page.waitForTimeout(630);
              assert.equal(await opacity(), 1);
            }
            await page.evaluate(() => document.fonts.ready);
            const icon = await splash.locator('svg').first().boundingBox();
            const word = await title.boundingBox();
            assert(narrow ? icon.y + icon.height < word.y : icon.x + icon.width < word.x);
            const name = [mobile ? 'mobile' : 'web', mode, reduced ? 'reduced' : 'animated'].join('-');
            await page.screenshot({ path: output + '/' + name + '.png' });
            release();
            await splash.waitFor({ state: 'hidden' });
            if (mobile) await page.getByRole('button', { name: 'Continue as guest' }).click();
            else await page.locator('main').first().waitFor();
            assert.deepEqual(errors, []);
            console.log(name, 'passed');
          } finally { release(); await page.close(); }
        }
      }
    } finally { server.close(); }
  }
} finally { await browser.close(); }
