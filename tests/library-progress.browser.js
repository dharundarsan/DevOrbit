import assert from 'node:assert/strict';
import {createServer} from 'vite';
import express from 'express';
import {chromium} from 'playwright';
import {newWorkspace} from '../shared/model.js';
const vite=await createServer({server:{port:5187,host:'127.0.0.1'}});await vite.listen();
const native=express().use(express.static('mobile app/dist')).listen(0,'127.0.0.1');await new Promise(r=>native.once('listening',r));
const browser=await chromium.launch();
try{
 for(const surface of (process.env.WEB_ONLY ? ['desktop','mobile-web'] : ['desktop','mobile-web','native'])){
  const mobile=surface==='native',page=await browser.newPage({viewport:{width:surface==='desktop'?1280:390,height:884}});
  page.setDefaultTimeout(10000);const errors=[];page.on('pageerror',e=>errors.push(e.message));
  const key=mobile?'devorbit-mobile.workspace.v1':'devgrowth-guest-v1';
  await page.addInitScript(({key,state})=>{if(!localStorage.getItem('library-progress-test')){localStorage.setItem(key,JSON.stringify(state));localStorage.setItem('devorbit-mobile.intro.v1','1');localStorage.setItem('library-progress-test','1');}},{key,state:newWorkspace('UTC')});
  await page.route('**/api/v1/**',route=>route.fulfill({json:route.request().url().endsWith('/session')?{user:null}:{}}));
  const base='http://127.0.0.1:'+(mobile?native.address().port:vite.httpServer.address().port);
  const visit=async()=>{await page.goto(base+(mobile?'':'/app/library'));if(mobile){await page.getByRole('tab',{name:'Learn',exact:true}).click();await page.getByRole('button',{name:/Learning Library/}).first().click();}};
  await visit();
  const readState=()=>page.evaluate(key=>JSON.parse(localStorage.getItem(key)),key);
  const card=page.getByTestId('library-resource-curated-0');
  const noRecall=async()=>{assert.equal(await page.getByText('Daily recall',{exact:false}).count(),0);assert.equal(await page.getByText('Your captured highlights will appear here.',{exact:true}).count(),0);assert.equal(await page.getByRole('button',{name:'Review in Smart Revision',exact:true}).count(),0);};
  await card.waitFor();await noRecall();
  assert.equal(await page.getByText('0 highlights synced to Vault',{exact:true}).count(),0);
  await card.getByRole('button',{name:'Mark as completed',exact:true}).click();
  await card.getByText('Completed',{exact:true}).waitFor();
  assert.equal((await readState()).resources.find(r=>r.id==='curated-0').status,'Completed');
  assert.equal(await card.getByText(/highlights? saved to Vault|Reviewed/).count(),0);
  await visit();
  await card.getByText('Completed',{exact:true}).waitFor();await noRecall();
  await card.getByRole('button',{name:'Notes (0)',exact:true}).click();
  const context=page.getByTestId('library-resource-context');
  await context.getByRole('button',{name:'Mark as reading',exact:true}).click();
  assert.equal((await readState()).resources.find(r=>r.id==='curated-0').status,'In progress');
  await context.getByRole('button',{name:'Mark as completed',exact:true}).click();
  await context.getByRole('button',{name:'Mark as reading',exact:true}).waitFor();
  assert.equal((await readState()).resources.find(r=>r.id==='curated-0').status,'Completed');
  await context.getByRole('button',{name:'Edit progress',exact:true}).click();
  await page.getByLabel('bookmark',{exact:true}).fill('Chapter 3');
  await page.getByRole('button',{name:'Save resource',exact:true}).click();
  await context.getByText(/Bookmark: Chapter 3/).waitFor();
  const field=page.getByLabel(surface==='desktop'?'Quote or key takeaway':'Note text',{exact:true});
  await field.fill('A real highlight for daily recall.');
  await page.getByRole('button',{name:'Save note',exact:true}).click();
  await page.getByText('A real highlight for daily recall.',{exact:true}).waitFor();
  if(mobile)await page.getByRole('button',{name:'Back',exact:true}).click();
  else if(surface==='mobile-web')await page.getByRole('link',{name:'Back to Learning Library',exact:true}).click();
  else await page.getByText('Back to Learning library',{exact:true}).click();
  await card.waitFor();
  await page.getByText(/Daily recall/).waitFor();
  if(!mobile)await card.getByText('1 highlight saved to Vault',{exact:true}).waitFor();
  if(surface==='desktop'){
   // A takeaway note is not a highlight and must not keep recall visible.
   await card.getByRole('button',{name:'Notes (1)',exact:true}).click();
   await page.getByRole('button',{name:'Edit note',exact:true}).click();
   await page.getByRole('button',{name:/Takeaway note/}).click();
   await page.getByRole('button',{name:'Save note',exact:true}).click();
   await page.getByText('Back to Learning library',{exact:true}).click();
   await card.waitFor();await noRecall();
   assert.equal(await card.getByText(/highlights? saved to Vault/).count(),0);
  }
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  assert.deepEqual(errors,[]);
  console.log(surface+': visible status actions, saved completion, bookmark editing and conditional highlights passed.');
  await page.close();
 }
}finally{await browser.close();await vite.close();await new Promise(r=>native.close(r));}
