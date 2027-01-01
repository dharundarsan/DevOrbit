import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import express from 'express';
import { openMore } from '../mobile app/tests/open-more.mjs';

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
        const origin = 'https://briefing.test';
        const page = await browser.newPage({ colorScheme:mode, serviceWorkers:'block',
          viewport:{width:native || mode === 'dark' ? 390 : 1280,height:870} });
        page.setDefaultTimeout(7000);
        const errors = [];
        page.on('pageerror', e => errors.push(e.message));
        await page.addInitScript(mode => localStorage.setItem('devorbit-mobile.appearance.v1',mode),mode);
        const item = {id:'a'.repeat(28), title:'React component updates', source:'DEV Community',
          topics:['React'], timestamp:new Date(Date.now()-60000).toISOString(), url:'https://example.org/react'};
        let offline = false;
        await page.route('**/*',async route => {
          const url = new URL(route.request().url());
          if (url.pathname.startsWith('/api/')) {
            if (url.pathname.endsWith('/feed/briefing')) return offline ? route.abort() : route.fulfill({json:{items:[item]}});
            if (url.pathname.endsWith('/session')) return route.fulfill({json:{user:null}});
            if (url.pathname.endsWith('/preview')) return route.fulfill({json:{html:'<p>Sample component details</p>'}});
            return route.fulfill({json:{items:[],sources:[]}});
          }
          if (url.origin !== origin) return route.abort();
          const response = await route.fetch({url:'http://127.0.0.1:'+server.address().port+url.pathname});
          await route.fulfill({response});
        });
        const button = name => page.getByRole('button',{name,exact:typeof name==='string'}).filter({visible:true}).last();
        const see = name => page.getByText(name,{exact:typeof name==='string'}).filter({visible:true}).last().waitFor();
        const open = async () => {
          await page.goto(origin+(native?'':'/app/today'));
          if(native) await button('Continue as guest').click();
          await page.getByText('Daily Tech Briefing',{exact:true}).first().click();
        };
        try {
          await open();
          await see(item.title);
          await see('Learning focus');
          assert.equal(await page.evaluate(()=>document.body.scrollWidth>innerWidth),false);
          await button('Save').click();
          await button('Saved').waitFor();
          const copy = await page.evaluate(()=>JSON.parse(localStorage.getItem('devorbit.briefing.public.v1')));
          assert.equal(copy.items.length,1);
          assert.equal(copy.items[0].saved,undefined);
          await button('Read story').or(page.getByRole('link',{name:'Read story'})).first().click();
          await see('Sample component details');
          offline=true;
          if(native) await button('Back to Tech Feed').click();
          else await page.goBack();
          if(native) {
            await button('Back').click();
            await page.getByText('Daily Tech Briefing',{exact:true}).first().click();
          }
          await see(/Showing saved headlines/);
          await see(item.title);
          offline=false;
          if(native) {
            await openMore(page,'Your Profile');
            await button('Settings').click();
            await button(/^Preferences /).click();
          } else await page.goto(origin+'/app/settings?tab=Preferences');
          await page.getByLabel('Briefing topics',{exact:true}).first().fill('Rust');
          await button('Save briefing preferences').click();
          await see(/Briefing preferences saved/);
          if(native) {
            await page.getByRole('tab',{name:'Today',exact:true}).click();
          } else await page.goto(origin+'/app/feed?view=briefing');
          await see(/No recent stories match/);
          assert.deepEqual(errors,[]);
          console.log(native?'Expo':'Web',mode,'briefing, reader, offline reopen and preferences passed.');
        } catch(error) {
          console.error(native,mode,errors,(await page.locator('body').innerText()).slice(-700));
          throw error;
        } finally {await page.close();}
      }
    } finally {server.close();}
  }
} finally {await browser.close();}
