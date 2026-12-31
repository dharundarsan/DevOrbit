import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { createServer } from 'vite';
import { newWorkspace } from '../shared/model.js';
import { classify, feedFacets } from '../shared/feed-taxonomy.js';

const vite = await createServer({ server: { host: '127.0.0.1', port: 5399, strictPort: true } });
await vite.listen();
const browser = await chromium.launch();
try {
  const items = Array.from({ length: 25 }, (_, i) => classify({
    title: i === 24 ? 'React Native release' : 'Infrastructure ' + i,
    source: i === 24 ? 'React' : 'Cloudflare', topics: [], id: String(i).padStart(28, '0'),
    url: 'https://example.test/' + i, timestamp: '2026-12-20T00:00:00Z', minutes: null, popularity: null,
  }));
  const lead = items.at(-1);
  const related = { ...lead, title: 'Community review of the release', id: 'e'.repeat(28), source: 'Hacker News', timestampKind: 'discussion' };
  lead.related = [related];
  lead.brief = { sourceArticleIds: [lead.id], publisher: 'React', category: 'Mobile Development', tags: ['React Native'],
    summary: 'This release may change rendering behavior.', developerImpact: 'Check integrations.',
    learningSuggestion: 'Review a component.', provider: 'Cloudflare Workers AI' };
  for (const width of [1280, 390]) {
    const page = await browser.newPage({ viewport: { width, height: 880 } });
    page.setDefaultTimeout(7000);
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.addInitScript(({ state, width }) => {
      localStorage.setItem('devgrowth-theme', width === 390 ? 'dark' : 'light');
      localStorage.setItem('devgrowth-guest-v1', JSON.stringify(state));
      localStorage.setItem('feed-topics:guest', JSON.stringify(['React Native']));
    }, { state: newWorkspace('UTC'), width });
    await page.route('**/api/v1/session', route => route.fulfill({ json: { user: null } }));
    await page.route('**/api/v1/config', route => route.fulfill({ json: {} }));
    await page.route('**/api/v1/articles?*', route => route.fulfill({ json: {
      items, sources: [{ name: 'React', status: 'cached' }, { name: 'Cloudflare', status: 'live' }],
      facets: feedFacets(items), cursor: null, asOf: Date.parse('2026-12-21'),
    } }));
    await page.route('**/api/v1/article-ai/access', route => route.fulfill({ json: { pro: false } }));
    await page.route('**/api/v1/articles/*/preview', route => route.fulfill({ json: {
      article: route.request().url().includes(lead.id) ? lead : related, html: ''
    } }));
    await page.goto('http://127.0.0.1:5399/app/feed');
    const button = name => page.getByRole('button', { name, exact: true });
    await button('For you').click();
    await page.locator('.article-toggle').first().waitFor();
    await page.waitForFunction(() => document.querySelector('.article-toggle')?.textContent === 'React Native release');
    await button('More articles').click();
    assert.equal(await page.locator('.article-card').count(), 5);
    await button('Back to first page').click();
    await button('Feed filters').click();
    const dialog = page.getByRole('dialog');
    for (const [label, value] of [['Publisher','React'],['Category','Mobile Development'],['Technology','React Native'],['Region','global'],['Content type','article']]) {
      await dialog.getByRole('combobox', { name: label, exact: true }).selectOption(value);
    }
    await button('Done').click();
    await page.getByRole('link', { name: 'React Native release', exact: true }).waitFor();
    assert.equal(await page.locator('.article-card').count(), 1);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), 0);
    await button('Clear filters').click();
    await button('More articles').waitFor();
    await button('Related coverage (1)').click();
    await page.getByRole('link', { name: related.title }).waitFor();
    await page.getByRole('link', { name: lead.title, exact: true }).click();
    await page.getByText('Why it matters', { exact: true }).waitFor();
    await page.getByText(lead.brief.learningSuggestion).waitFor();
    await page.getByRole('link', { name: related.title }).click();
    await page.getByRole('heading', { name: related.title }).waitFor();
    assert.equal(await page.getByText('Why it matters', { exact: true }).count(), 0);
    assert.deepEqual(errors, []);
    await page.close();
  }
  console.log('Radar ranking, pagination, dynamic filters and reset passed at 1280 and 390px.');
} finally {
  await browser.close();
  await vite.close();
}
