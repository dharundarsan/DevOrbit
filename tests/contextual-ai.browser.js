import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
import {createServer} from 'vite';
import express from 'express';
import {chromium} from 'playwright';
import {newWorkspace} from '../shared/model.js';
const article={id:'a'.repeat(28),title:'Queues and retries',url:'https://example.com/article',source:'DEV Community',sources:['DEV Community'],author:'Test author',timestamp:'2026-12-25T10:00:00Z',topics:['systems'],minutes:4,description:'A practical guide to queues.'};
const paragraph='Queues absorb short bursts while workers process jobs.';
const second='Retries need idempotent handlers to avoid duplicate effects.';
const code='await queue.push(job);';
const html='<p>'+paragraph+'</p><p>'+second+'</p><pre><code>'+code+'</code></pre>';
const answer='A queue buffers short bursts until workers can process them.';
const vite=await createServer({server:{port:5187,host:'127.0.0.1'}});await vite.listen();
const native=express().use(express.static('mobile app/dist')).listen(0,'127.0.0.1');await new Promise(r=>native.once('listening',r));
const browser=await chromium.launch();await mkdir('tmp/contextual-ai',{recursive:true});
try{
 for(const surface of (process.env.WEB_ONLY ? ['desktop','mobile-web'] : ['desktop','mobile-web','native']))for(const pro of [false,true]){
  const mobile=surface==='native',page=await browser.newPage({viewport:{width:surface==='desktop'?1440:390,height:900}});
  page.setDefaultTimeout(10000);const errors=[],calls=[];let release;let used=0;
  page.on('pageerror',e=>errors.push(e.message));
  const key=mobile?'devorbit-mobile.workspace.v1':'devgrowth-guest-v1';
  await page.addInitScript(({key,state})=>{localStorage.setItem(key,JSON.stringify(state));localStorage.setItem('devorbit-mobile.intro.v1','1');},{key,state:newWorkspace('UTC')});
  if(mobile)await page.route('https://mobile.devorbit.test/**',async route=>{const u=new URL(route.request().url());const response=await route.fetch({url:'http://127.0.0.1:'+native.address().port+u.pathname+u.search});await route.fulfill({response});});
  await page.route('**/api/v1/**',async route=>{
   const u=new URL(route.request().url());
   if(u.pathname.endsWith('/article-ai/access'))return route.fulfill({json:{pro,plan:pro?'pro':'free',configured:true,storageReady:true,credits:{total:pro?100:0,used,remaining:pro?100-used:0,resetAt:'2027-01-01T00:00:00Z'}}});
   if(u.pathname.endsWith('/article-ai')){
    const payload=route.request().postDataJSON();calls.push(payload);
    if(payload.question==='slow question')await new Promise(resolve=>release=resolve);
    if(payload.question!=='slow question')used++;
    return route.fulfill({json:{answer,grounding:{block:payload.selection===code?3:1},provider:'cloudflare'}}).catch(()=>{});
   }
   if(u.pathname.endsWith('/preview'))return route.fulfill({json:{html,article}});
   if(u.pathname.endsWith('/articles'))return route.fulfill({json:{items:[article],sources:[],cursor:null}});
   return route.fulfill({json:u.pathname.endsWith('/session')?{user:null}:{}});
  });
  try{
   await page.goto(mobile?'https://mobile.devorbit.test/':'http://127.0.0.1:'+vite.httpServer.address().port+'/app/feed/'+article.id);
   if(mobile){await page.getByText('Read the Tech Feed',{exact:true}).first().click();await page.getByText(article.title,{exact:true}).first().click();}
   await page.getByText(paragraph,{exact:true}).waitFor();
   await page.getByText(paragraph,{exact:true}).click();
   await page.screenshot({path:'tmp/contextual-ai/'+surface+'-'+(pro?'pro':'free')+'-selected.png',fullPage:true});
   await page.getByRole('button',{name:mobile?'Explain with AI':pro?'Ask DevOrbit AI':'Ask AI · PRO',exact:true}).click();
   if(!mobile){
    await page.waitForFunction(()=>Boolean(document.activeElement?.closest('.ca-panel')));
    const panel=page.getByRole('region',{name:'Ask AI on selection',exact:true});
    await panel.getByRole('tab',{name:'✧ Ask AI',exact:true}).focus();
    await page.keyboard.press('ArrowRight');
    const takeaways=panel.getByRole('tab',{name:'Takeaways',selected:true,exact:true});
    await takeaways.waitFor();
    const target=await takeaways.getAttribute('aria-controls');
    assert.equal(await page.locator('#'+target).getAttribute('role'),'tabpanel');
    await page.keyboard.press('ArrowLeft');
    await panel.getByRole('tab',{name:'✧ Ask AI',selected:true,exact:true}).waitFor();
   }
   assert.equal(await page.getByText(/Upgrade|Subscribe|Start 7-day|₹100/).count(),0);
   if(!pro){
    await page.getByText(mobile?'Explain with AI (Pro)':'Unlock Contextual AI',{exact:true}).waitFor();
    assert.equal(calls.length,0);assert.equal(await page.getByLabel('Ask about the selected passage',{exact:true}).count(),0);
    await page.screenshot({path:'tmp/contextual-ai/'+surface+'-free-locked.png',fullPage:true});
    await page.getByRole('button',{name:mobile?'Close':'Close AI panel',exact:true}).click();
    if(!mobile)assert.equal(await page.getByRole('button',{name:'Ask AI',exact:true}).evaluate(node=>node===document.activeElement),true);
    if(mobile){await page.getByRole('button',{name:'Actions',exact:true}).click();await page.getByRole('button',{name:'Save highlight',exact:true}).click();}
    else{
     await page.getByText(paragraph,{exact:true}).click();
     await page.getByRole('button',{name:'Save highlight',exact:true}).click();
    }
    await page.waitForFunction(key=>JSON.parse(localStorage.getItem(key)).notes.length===1,key);
    assert.equal(calls.length,0);
   }else{
    const input=page.getByLabel('Ask about the selected passage',{exact:true});
    await input.fill('Explain the trade-off.');
    await page.getByRole('button',{name:'Send question',exact:true}).click();
    await page.getByText(answer,{exact:true}).waitFor();
    assert.equal(calls.at(-1).selection,paragraph);
    await page.getByText('99 credits remaining',{exact:true}).waitFor();
    await page.getByRole('button',{name:'Save to Vault',exact:true}).last().click();
    await page.getByRole('button',{name:'Turn into drill',exact:true}).click();
    await page.waitForFunction(key=>JSON.parse(localStorage.getItem(key)).cards.length===1,key);
    const stored=await page.evaluate(key=>JSON.parse(localStorage.getItem(key)),key);
    assert.equal(stored.notes.length,1);assert(stored.notes[0].body.includes('AI-generated'));
    await page.screenshot({path:'tmp/contextual-ai/'+surface+'-pro-answer.png',fullPage:true});
    await input.fill('Give an example.');
    await page.getByRole('button',{name:'Send question',exact:true}).click();
    await page.waitForFunction(()=>document.body.innerText.includes('Give an example.'));
    assert(calls.at(-1).previous.answer.includes('buffers'));
    await page.getByRole('button',{name:mobile?'Close':'Close AI panel',exact:true}).click();
    await page.getByText(second,{exact:true}).click();
    await page.getByRole('button',{name:mobile?'Explain with AI':'Ask DevOrbit AI',exact:true}).click();
    assert.equal(await page.getByText(answer,{exact:true}).count(),0,'Changing passage clears old answers');
    await page.getByRole('button',{name:'Explain simply',exact:true}).click();
    await page.getByText(answer,{exact:true}).waitFor();
    assert.equal(calls.at(-1).mode,'explain');
    assert.equal(calls.at(-1).selection,second);
    assert(!calls.at(-1).previous,'A new passage must not receive the previous conversation.');
    await page.getByRole('button',{name:mobile?'Close':'Close AI panel',exact:true}).click();
    await page.getByText(code,{exact:true}).click();
    if(mobile)await page.getByRole('button',{name:'Explain with AI',exact:true}).click();
    await page.getByRole('button',{name:'Quiz me',exact:true}).click();
    await page.getByText(answer,{exact:true}).waitFor();
    assert.equal(calls.at(-1).mode,'quiz');
    assert.equal(calls.at(-1).selection,code);
    await input.fill('slow question');
    await page.getByRole('button',{name:'Send question',exact:true}).click();
    await page.getByText(/Generating response/).waitFor();
    await page.screenshot({path:'tmp/contextual-ai/'+surface+'-pro-generating.png',fullPage:true});
    await page.getByRole('button',{name:mobile?'Stop':'Stop generating',exact:true}).click();release?.();
    assert.equal(await page.getByText(answer,{exact:true}).count(),1,'Stopping a follow-up preserves the earlier answer without appending a new one.');
    await page.getByRole('button',{name:'Clear',exact:true}).click();
    if(mobile)await page.getByRole('button',{name:'Ask AI',exact:true}).click();
    assert(await page.getByRole('button',{name:'Send question',exact:true}).isDisabled());
   }
   assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
   assert.deepEqual(errors,[]);
   console.log(surface+': '+(pro?'Pro Q&A, follow-ups, Vault, revision, context isolation and Stop':'free AI lock and highlight saving')+' passed.');
  }catch(e){console.error(surface,pro,(await page.locator('body').innerText()).slice(-5000));throw e;}
  finally{release?.();await page.close();}
 }
}finally{await browser.close();await vite.close();await new Promise(r=>native.close(r));}
