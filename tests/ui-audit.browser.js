import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { chromium } from 'playwright';
import { createServer } from 'vite';
import { curatedPlans } from '../shared/catalog.js';
const server = await createServer({ logLevel: 'error', cacheDir: 'node_modules/.vite-ui-audit', server: { host: '127.0.0.1', port: 0, hmr: false, ws: false } });
await server.listen();
const origin = server.resolvedUrls.local[0];
const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROME_PATH });
await mkdir('tmp/batch8', { recursive: true });
const story = { id: 'a'.repeat(28), title: 'Accessible engineering article', description: 'A focused reader fixture.', url: 'https://example.com/story', source: 'DEV Community', author: 'Fixture author', topics: ['testing'], timestamp: '2026-12-01T00:00:00Z' };
const plan = { ...curatedPlans[0], id: 'public-audit', author: 'Fixture author', origin: 'community', reflection: 'Practice and review each day.' };
const sections = ['today','plans','coding','revision','roadmaps','library','projects','vault','mentor','feed','reels','github','friends','battles','leaderboard','analytics','profile','intelligence','settings'];
const routes = [...sections.map(s => '/app/' + s), '/login','/register','/forgot-password','/reset-password','/verify-email','/developers/audit','/plans/public-audit', '/app/feed/' + story.id, '/app/library?new=1','/app/projects?new=1','/app/plans?new=1','/app/plans?availability=1','/app/settings?tab=Preferences','/app/settings?tab=Account','/app/settings?tab=Connectors','/app/settings?tab=About','/app/settings?view=checkout'];
const findings = [], visits = [];
try {
  for (const width of (process.env.UI_AUDIT_WIDTHS || '1440,820,390,320').split(',').map(Number)) {
    const page = await browser.newPage({ viewport: { width, height: 1000 } });
    if (process.env.UI_AUDIT_THEME === 'light') {
      await page.addInitScript(() => localStorage.setItem('devgrowth-theme', 'light'));
    }
    page.setDefaultTimeout(10000);
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    page.on('console', m => { if (m.type() === 'error' && /MUI:|does not recognize|cannot be a child|cannot be a descendant|kebab-case/.test(m.text())) errors.push(m.text()); });
    await page.route('**/api/v1/**', route => {
      const path = new URL(route.request().url()).pathname.replace('/api/v1','');
      if (path === '/session') return route.fulfill({ json: { user: null } });
      if (path === '/config') return route.fulfill({ json: { auth: true, mentor: true } });
      if (path === '/articles') return route.fulfill({ json: { items: [story], sources: [], cursor: null } });
      if (path.endsWith('/preview')) return route.fulfill({ json: { article: story, html: '<h2>Keep the invariant</h2><p>Use a stable key to preserve the selected item.</p><pre><code>const value = 1;</code></pre>' } });
      if (path === '/article-ai/access') return route.fulfill({ json: { pro: false, credits: { total: 0, used: 0, remaining: 0 } } });
      if (path === '/profiles/audit') return route.fulfill({ json: { displayName: 'Audit Developer', handle: 'audit', role: 'Engineer', bio: 'Learning through practice.', visibility: 'public', plans: [{ id: plan.id, title: plan.title }] } });
      if (path === '/publications/public-audit') return route.fulfill({ json: plan });
      return route.fulfill({ json: { items: [], plans: [], cursor: null } });
    });
    for (const path of (process.argv.length > 2 ? process.argv.slice(2) : routes)) {
      const start = errors.length;
      await page.goto(new URL(path, origin).href);
      await page.getByLabel('Loading page', { exact: true }).waitFor({ state: 'hidden' });
      await page.locator(path.startsWith('/app/') ? '#main-content h1:not(.sr-only)' : 'h1').first().waitFor({ state: 'attached' }).catch(async error => {
        console.error({ path, width, errors, body: (await page.locator('body').innerText()).slice(-2500) });
        await page.screenshot({ path: `tmp/batch8/audit-failure-${width}.png` });
        throw error;
      });
      if (path === '/app/library?new=1') {
        await page.getByRole('button', { name: width <= 800 ? '+ Add' : 'Add resource', exact: true }).click();
        await page.getByRole('heading', { name: /^Add resource/ }).waitFor();
      }
      await page.evaluate(() => document.fonts.ready);
      const issues = [];
      const clipped = await page.locator('main button, main .MuiChip-label, main h1, main h2, header button')
        .evaluateAll(nodes => nodes.filter(n => n.clientWidth && n.scrollWidth > n.clientWidth + 3)
          .map(n => ({ text: n.innerText.slice(0, 70), excess: n.scrollWidth - n.clientWidth })));
      if (clipped.length) issues.push({ type: 'clipped-content', elements: clipped });
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
      if (overflow > 0) issues.push({ type: 'overflow', pixels: overflow, elements: await page.locator('body *').evaluateAll(nodes => nodes.filter(n => { const r = n.getBoundingClientRect(); return r.width && r.right > innerWidth + 0.5 && getComputedStyle(n).position !== 'fixed' && !n.closest('.solution-editor'); }).slice(0, 12).map(n => ({ html: n.outerHTML.slice(0,180), right: n.getBoundingClientRect().right }))) });
      for (const role of ['button','link','textbox','combobox','checkbox','radio','slider']) {
        const unnamed = await page.getByRole(role, { name: '', exact: true }).evaluateAll(nodes => nodes.filter(n => !n.closest('.solution-editor') && n.getBoundingClientRect().width && n.getBoundingClientRect().height).map(n => n.outerHTML.slice(0,180)));
        if (unnamed.length) issues.push({ type: 'unnamed-' + role, elements: unnamed });
      }
      const dom = await page.evaluate(() => {
        const visible = n => n.checkVisibility({ checkVisibilityCSS: true }) && n.getBoundingClientRect().width > 0 && n.getBoundingClientRect().height > 0;
        const ids = new Map(), duplicates = [];
        for (const n of document.querySelectorAll('[id]')) { if (ids.has(n.id)) duplicates.push(n.id); ids.set(n.id,n); }
        const raw = [...document.querySelectorAll('button,input,select,textarea')].filter(n => visible(n) && !n.closest('.MuiButtonBase-root,.MuiInputBase-root,.MuiSlider-root,.solution-editor')).map(n => n.outerHTML.slice(0,160));
        const small = [...document.querySelectorAll('button,input:not([type=hidden]):not([type=file]),select,textarea:not([aria-hidden=true])')].filter(n => visible(n) && !n.closest('.solution-editor')).map(n => n.closest('.MuiButtonBase-root,.MuiInputBase-root,.MuiSlider-root') || n).filter(n => { const r=n.getBoundingClientRect();return r.height < 24 || r.width < 24; }).map(n => ({html:n.outerHTML.slice(0,180),text:n.innerText,name:n.getAttribute('aria-label'),width:n.getBoundingClientRect().width,height:n.getBoundingClientRect().height}));
        const tabLinks = [...document.querySelectorAll('[role=tab][aria-selected=true]')].filter(visible).filter(n => !n.getAttribute('aria-controls') || !document.getElementById(n.getAttribute('aria-controls'))).map(n => n.outerHTML.slice(0,180));
        return { duplicates, raw, small, tabLinks, mains: [...document.querySelectorAll('main,[role=main]')].filter(visible).length, headings: [...document.querySelectorAll('h1,[role=heading][aria-level="1"]')].filter(visible).length };
      });
      if (dom.duplicates.length) issues.push({ type: 'duplicate-ids', ids: dom.duplicates });
      if (dom.raw.length) issues.push({ type: 'raw-controls', elements: dom.raw });
      if (dom.small.length) issues.push({ type: 'small-controls', elements: dom.small });
      if (dom.tabLinks.length) issues.push({ type: 'tab-panel-links', elements: dom.tabLinks });
      if (dom.mains !== 1) issues.push({ type: 'main-landmarks', count: dom.mains });
      if (dom.headings === 0) issues.push({ type: 'page-heading' });
      if (errors.length !== start) issues.push({ type: 'runtime', messages: errors.slice(start) });
      visits.push({ path, width, overflowPx: overflow });
      if (issues.length) { findings.push({ path, width, issues }); console.log(path, width, issues.map(i => i.type).join(', ')); }
      await writeFile('tmp/batch8/audit-results.json', JSON.stringify({ visits, findings }, null, 2));
    }
    await page.close();
  }
  await writeFile('tmp/batch8/audit-results.json', JSON.stringify({ visits, findings }, null, 2));
  assert.deepEqual(findings, [], 'See tmp/batch8/audit-results.json for audit findings.');
  console.log(`MUI audit: ${visits.length} route/width visits passed names, landmarks, selected-tab panels, control sizes, duplicate IDs, MUI ownership and overflow checks.`);
} finally { await browser.close(); await server.close(); }
