import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
import {createServer} from 'vite';
import express from 'express';
import {chromium} from 'playwright';
import {newWorkspace} from '../shared/model.js';
const vite=await createServer({server:{port:0,host:'127.0.0.1'}});await vite.listen();
const native=express().use(express.static('mobile app/dist')).listen(0,'127.0.0.1');await new Promise(r=>native.once('listening',r));
const browser=await chromium.launch();await mkdir('artifacts/library-ui',{recursive:true});
try{
 for(const surface of (process.env.WEB_ONLY ? ['desktop','mobile-web'] : ['desktop','mobile-web','native'])){
  const mobile=surface==='native',page=await browser.newPage({viewport:{width:surface==='desktop'?1280:390,height:884}});
  page.setDefaultTimeout(12000);const errors=[];page.on('pageerror',e=>errors.push(e.message));
  const key=mobile?'devorbit-mobile.workspace.v1':'devgrowth-guest-v1';
  await page.addInitScript(({key,state})=>{localStorage.setItem(key,JSON.stringify(state));localStorage.setItem('devorbit-mobile.intro.v1','1');},{key,state:newWorkspace('UTC')});
  await page.route('**/api/v1/**',route=>route.fulfill({json:route.request().url().endsWith('/session')?{user:null}:{}}));
  await page.goto('http://127.0.0.1:'+(mobile?native.address().port:vite.httpServer.address().port)+(mobile?'':'/app/library'));
  if(mobile){await page.getByRole('tab',{name:'Learn',exact:true}).click();await page.getByRole('button',{name:/Learning Library/}).first().click();}
  await page.getByText('Designing Data-Intensive Applications',{exact:true}).waitFor();
  if(!mobile)assert.equal(await page.getByRole('link',{name:'Open resource',exact:true}).first().getAttribute('href'),'https://dataintensive.net/');
  await page.evaluate(()=>document.fonts.ready);
  await page.screenshot({path:'artifacts/library-ui/'+surface+'-library.png',fullPage:true});
  await page.getByRole('button',{name:/^(?:Notes(?: \(0\))?|Start)$/}).first().click();
  const field=mobile?page.getByLabel('Note text',{exact:true}):surface==='desktop'?page.getByLabel('Quote or key takeaway',{exact:true}):page.getByLabel('Note text',{exact:true});
  await field.waitFor();
  if(!mobile)assert.equal(await page.getByRole('article').count(),0,'Design sample notes must not appear as personal data.');
  await field.fill('My own note about storage trade-offs.');
  if(surface==='desktop')await page.locator('#smart-revision-toggle').check();
  await page.getByRole('button',{name:'Save note',exact:true}).click();
  await page.getByText('My own note about storage trade-offs.',{exact:true}).waitFor();
  let stored=await page.evaluate(key=>JSON.parse(localStorage.getItem(key)),key);
  assert.equal(stored.libraryEntries.length,1);
  assert.equal(stored.notes.length,1);
  assert.equal(stored.cards.length,surface==='desktop'?1:0);
  if(surface==='desktop'){
    await page.getByRole('button',{name:'Edit note',exact:true}).click();
    await field.fill('Updated storage insight.');
    await page.getByRole('button',{name:'Save note',exact:true}).click();
    await page.getByText('Updated storage insight.',{exact:true}).waitFor();
    stored=await page.evaluate(key=>JSON.parse(localStorage.getItem(key)),key);
    assert.equal(stored.notes.length,1);assert.equal(stored.cards.length,1);
    assert.equal(stored.notes[0].body,'Updated storage insight.');
  }
  await page.screenshot({path:'artifacts/library-ui/'+surface+'-notes.png',fullPage:true});
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  assert.deepEqual(errors,[]);
  console.log(surface+': supplied library and notes layouts, capture and Vault sync passed.');
  await page.close();
 }
}finally{await browser.close();await vite.close();await new Promise(r=>native.close(r));}
