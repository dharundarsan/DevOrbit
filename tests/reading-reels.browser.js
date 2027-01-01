import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { createServer } from 'vite';
import express from 'express';
import { mkdir } from 'node:fs/promises';
const vite=await createServer({server:{port:5395,host:'127.0.0.1',hmr:false,ws:false}}); await vite.listen();
const site=express();site.use(express.static('mobile app/dist'));const native=site.listen(0,'127.0.0.1');await new Promise(r=>native.once('listening',r));
const browser=await chromium.launch();
const stories=['ROI-Cropped AI Erasing + Alpha-Safe 4K Upscaling in One Canvas','Running an AI agent team by exception'].map((title,i)=>({id:String(i+1).repeat(28),title,source:'DEV Community',author:'Example author',topics:['ai','canvas'],url:'https://example.com/story-'+i,minutes:4,description:'Crop to the affected region to preserve typography and reduce memory use.',timestamp:'2026-12-25T00:00:00Z'}));
await mkdir('tmp/reels-redesign',{recursive:true});
try{
 for(const isNative of process.env.WEB_ONLY ? [false] : [false,true]){
  const page=await browser.newPage({viewport:{width:isNative?390:1440,height:1000}});const errors=[];page.on('pageerror',e=>errors.push(e.message));
  if (isNative) {
    // The production Expo bundle requires HTTPS. Map only the test origin to local static files.
    await page.context().route('**/*', async route => {
      const url = new URL(route.request().url());
      if (url.origin !== 'https://reels.test' || url.pathname.startsWith('/api/')) return route.abort();
      const response = await route.fetch({ url: 'http://127.0.0.1:' + native.address().port + url.pathname + url.search, maxRedirects: 0 });
      return route.fulfill({ response });
    });
  }
  await page.route('**/api/v1/session',route=>route.fulfill({json:{user:null}}));
  await page.route('**/api/v1/config',route=>route.fulfill({json:{}}));
  await page.route('**/api/v1/articles?*',r=>r.fulfill({json:{items:stories,sources:[],cursor:null}}));
  await page.addInitScript(() => Object.defineProperty(navigator,'share',{value: async data => { window.shared = data; }}));
  let previews = 0;
  page.on('request', request => { if (request.url().endsWith('/preview')) previews++; });
  await page.route('**/api/v1/articles/*/preview',r=>r.fulfill({json:{html:'<p>Full-frame diffusion models can blur small product labels during denoise passes.</p><h2>How the pipeline works</h2><p>Compute the tightest region around the mask, run inference on the crop alone, and draw back onto the untouched base layer.</p><pre><code class="language-ts">const roi = expandBounds(mask.bounds, 32);\nctx.drawImage(result, roi.x, roi.y);</code></pre><p>This approach reduces memory use while preserving the rest of the image.</p>'}}));
  if(isNative){await page.goto('https://reels.test');await page.getByRole('button',{name:'Continue as guest',exact:true}).click();await page.getByText('Read the Tech Feed',{exact:true}).first().click();await page.getByRole('button',{name:'Reels',exact:true}).click();}
  else await page.goto('http://127.0.0.1:5395/app/reels');
  await page.getByRole('heading',{name:stories[0].title,exact:true}).waitFor().catch(async error => {
    console.error(isNative ? 'Expo' : 'Web', errors, (await page.locator('body').innerText()).slice(-700));
    throw error;
  });
  if (!isNative) {
    const reel = page.getByRole('article', { name: 'Reel reader' });
    await reel.dispatchEvent('touchstart', { touches: [{identifier: 1, clientX: 80, clientY: 410}] });
    await reel.dispatchEvent('touchend', { changedTouches: [{identifier: 1, clientX: 80, clientY: 210}] });
    await page.getByRole('heading',{name:stories[1].title,exact:true}).waitFor();
    await page.getByRole('button',{name:'Skip',exact:true}).click();
    await page.getByRole('heading',{name:stories[0].title,exact:true}).waitFor();
  }
  assert.equal(previews, 0);
  await page.getByRole('button', { name: 'Load excerpt', exact: true }).click();
  await page.getByText('This approach reduces memory use while preserving the rest of the image.',{exact:true}).waitFor();
  assert.equal(await page.evaluate(()=>document.body.scrollWidth>innerWidth),false);
  await page.screenshot({path:'tmp/reels-redesign/'+(isNative?'mobile-app':'desktop')+'.png'});
  if(!isNative){await page.getByRole('button',{name:'Increase text size'}).click();await page.getByRole('button',{name:'⛶ Focus',exact:true}).click();await page.getByRole('button',{name:'⛶ Focus',exact:true}).click();await page.getByRole('button',{name:'Save quote',exact:true}).click();}
  await page.getByRole('button',{name:/Practice/}).first().click();
  await page.getByLabel(isNative?'How would you apply this idea?':'How would you apply this idea in a project?').fill('Use a cropped region for inference.');
  await page.getByLabel(isNative?'What trade-off would you test?':'What trade-off or edge case would you test?').fill('Check boundaries at the edge of the image.');
  if(isNative) await page.getByRole('button',{name:'Save to Vault',exact:true}).click();
  else await page.getByRole('dialog', { name: 'Practice this · 2 min' }).getByRole('button',{name:'Save to Vault',exact:true}).click();
  await page.getByText('Practice this · 2 min',{exact:true}).waitFor({state:'hidden'});
  await page.getByRole('button',{name:isNative?'Mark read & Next':'Mark read & Next →',exact:true}).click();
  await page.getByRole('heading',{name:stories[1].title,exact:true}).waitFor();
  assert.equal(previews, 1);
  if(!isNative){await page.setViewportSize({width:390,height:884});await page.locator('.rr-meta small').waitFor();await page.screenshot({path:'tmp/reels-redesign/mobile-web.png'});}
  else{await page.getByRole('button',{name:/^Tech Reels .*Session /}).click();await page.getByRole('button',{name:'Large',exact:true}).click();await page.getByRole('button',{name:'Close',exact:true}).click();}
  const button = name => page.getByRole('button',{name,exact:true}).first();
  await button('Like').click();
  await button('Liked').waitFor();
  await button('Add to Smart Revision').click();
  await button('In Smart Revision').waitFor();
  if (!isNative) {
    await button('Share').click();
    assert.equal(await page.evaluate(()=>window.shared.url),stories[1].url);
  }
  await button('Mute ai').click();
  await page.getByText(/No stories in this view/).first().waitFor();
  assert.equal(previews,1);
  assert.deepEqual(errors,[]);await page.close();
 }
 console.log('Reels rendering, code blocks, text controls, queue advancement and responsive bounds passed.');
}finally{await browser.close();await vite.close();await new Promise(r=>native.close(r));}
