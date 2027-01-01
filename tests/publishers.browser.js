import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import express from 'express';
import { activeSources } from '../server/feed-sources.js';
import { parseFeed } from '../server/feed/rss.js';
import { normalize } from '../server/content.js';
import { classify, feedFacets } from '../shared/feed-taxonomy.js';

delete process.env.RADAR_SOURCE_IDS;
const publishers = activeSources();
assert.deepEqual(publishers.map(s => s.id), ['hn','dev','heap','react','pib']);
const sources = publishers.map(({ name, id }) => ({ name, key:id, status:'live' }));
const fixtures = [
  ['react','New React compiler','https://react.dev/blog/compiler','<author>Example React author</author>'],
  ['pib','IndiaAI announces semiconductor programme','https://www.pib.gov.in/PressReleasePage.aspx?PRID=12345','']
];
const items = fixtures.map(([id,title,url,extra]) => {
  const source = publishers.find(s => s.id === id);
  const { items } = parseFeed('<rss><channel><item><title>'+title+'</title><link>'+url+'</link>'+extra+'</item></channel></rss>',source);
  return classify({...normalize(items[0]),fetchedAt:'2026-12-31T00:00:00Z'},source);
});

const browser = await chromium.launch();
try {
  for (const native of [false,true]) {
    const folder = native ? 'mobile app/dist' : 'dist';
    const app = express();
    app.use(express.static(folder));
    app.use((_,res) => res.sendFile('index.html',{root:folder}));
    const server = app.listen(0,'127.0.0.1');
    await new Promise(r => server.once('listening',r));
    try {
      for (const mode of ['light','dark']) {
        const origin = 'https://publishers.test';
        const page = await browser.newPage({ colorScheme:mode, serviceWorkers:'block',
          viewport:{width:native || mode === 'dark' ? 390 : 1280,height:870} });
        page.setDefaultTimeout(7000);
        const errors = [];
        page.on('pageerror', e => errors.push(e.message));
        await page.addInitScript(mode => localStorage.setItem('devorbit-mobile.appearance.v1',mode),mode);

        await page.route('**/*',async route => {
          const url = new URL(route.request().url());
          if (url.pathname.startsWith('/api/')) {
            if (url.pathname.endsWith('/session')) return route.fulfill({json:{user:null}});
            if (url.pathname.endsWith('/articles')) {
              const publisher = url.searchParams.get('source');
              return route.fulfill({json:{sources,facets:feedFacets(items),items:items.filter(row=>!publisher||row.source===publisher)}});
            }
            if (url.pathname.endsWith('/preview')) return route.fulfill({json:{article:items.find(row=>url.pathname.includes(row.id)),html:''}});
            return route.fulfill({json:{}});
          }
          if (url.origin !== origin) return route.abort();
          const response = await route.fetch({url:'http://127.0.0.1:'+server.address().port+url.pathname});
          await route.fulfill({response});
        });
        const button = name => page.getByRole('button',{name,exact:typeof name==='string'}).filter({visible:true}).last();
        const see = name => page.getByText(name,{exact:typeof name==='string'}).filter({visible:true}).last().waitFor();
        try {
          await page.goto(origin+(native?'':'/app/feed'));
          if(native) {
            await button('Continue as guest').click();
            await page.getByText('Read the Tech Feed',{exact:true}).first().click();
          }
          for (const item of items) {
            await see(item.title);
            if (native) {
              await button('Filters').click();
              await page.getByText('All sources',{exact:true}).first().click();
              await page.getByText(item.source,{exact:true}).last().click();
              await button('Apply filters').click();
            } else {
              await button('Feed filters').click();
              await page.getByRole('dialog').getByRole('combobox',{name:'Publisher'}).selectOption(item.source);
              await button('Done').click();
            }
            await see(item.title);
            await page.getByText(items.find(other=>other!==item).title,{exact:true}).first().waitFor({state:'hidden'});
            const credit = item.source==='React' ? /CC BY 4.0/ : /Press Information Bureau/;
            await see(credit);
            if (item.source==='React') await see(/Example React author/);
            else await see(/First seen/);
            assert.equal(await page.evaluate(()=>document.body.scrollWidth>innerWidth),false);
            await button('Save article').click();
            await button('Remove bookmark').waitFor();
            if (native) await button('Read article: '+item.title).click();
            else await page.getByRole('link',{name:item.title,exact:true}).click();
            await page.getByRole('heading',{name:item.title,exact:true}).last().waitFor();
            await see(credit);
            if (native) await button('Back to Tech Feed').click();
            else await page.goBack();
            if (native) await button('Clear filters').click();
            else await page.goto(origin+'/app/feed');
          }
          await button('Saved').click();
          await see(/CC BY 4.0/);
          await see(/Press Information Bureau/);
          if (native) await button('Reels').click();
          else await page.goto(origin+'/app/reels');
          await see(/CC BY 4.0/);
          await button('Skip').click();
          await see(/Press Information Bureau/);
          assert.equal(await page.evaluate(()=>document.body.scrollWidth>innerWidth),false);
          assert.deepEqual(errors,[]);
          console.log(native?'Expo':'Web',mode,'publisher filters, credits, reader, saved copies and Reels passed.');
        } catch(error) {
          console.error(native,mode,errors,(await page.locator('body').innerText()).slice(-700));
          throw error;
        } finally {await page.close();}
      }
    } finally {server.close();}
  }
} finally {await browser.close();}
