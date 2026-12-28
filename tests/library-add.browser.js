import assert from 'node:assert/strict';
import {createServer} from 'vite';
import express from 'express';
import {chromium} from 'playwright';
import {mkdir} from 'node:fs/promises';
import {newWorkspace} from '../shared/model.js';
const vite=await createServer({server:{port:0,host:'127.0.0.1'}});await vite.listen();
const native=express().use(express.static('mobile app/dist')).listen(0,'127.0.0.1');await new Promise(r=>native.once('listening',r));
const browser=await chromium.launch();await mkdir('artifacts/library-add',{recursive:true});
try{
 for(const surface of (process.env.WEB_ONLY ? ['desktop','mobile-web'] : ['desktop','mobile-web','native'])){
  const mobile=surface==='native',page=await browser.newPage({viewport:{width:surface==='desktop'?1280:390,height:884}}),errors=[];page.on('pageerror',e=>errors.push(e.message));page.setDefaultTimeout(10000);
  const key=mobile?'devorbit-mobile.workspace.v1':'devgrowth-guest-v1',state=newWorkspace('UTC');state.repos=['acme/engineering-guide'];
  await page.addInitScript(({key,state})=>{if(!localStorage.getItem('library-add-test')){localStorage.setItem(key,JSON.stringify(state));localStorage.setItem('devorbit-mobile.intro.v1','1');localStorage.setItem('library-add-test','1');}},{key,state});
  let metadataError=false;
  await page.route('**/api/v1/**',async route=>{const url=route.request().url();if(url.includes('/library/metadata?'))return route.fulfill({status:metadataError?422:200,json:metadataError?{message:'Enter the details manually.'}:{title:'Fetched paper',author:'Researcher',type:'Engineering Paper'}});return route.fulfill({json:url.endsWith('/session')?{user:null}:{}});});
  const base='http://127.0.0.1:'+(mobile?native.address().port:vite.httpServer.address().port);
  const visit=async()=>{await page.goto(base+(mobile?'':'/app/library'));if(mobile){await page.getByRole('tab',{name:'Learn',exact:true}).click();await page.getByRole('button',{name:/Learning Library/}).first().click();}};
  await visit();await page.getByTestId('library-resource-curated-0').waitFor();
  const add=()=>page.getByRole('button',{name:mobile||surface==='mobile-web'?'+ Add':/Add resource/,exact:mobile||surface==='mobile-web'}).first().click();
  await add();await page.getByLabel('Title',{exact:true}).fill('My printed book');await page.getByLabel('Author or source',{exact:true}).fill('My author');
  await page.getByLabel(mobile?'Length':'Length (chapters or est. time)',{exact:true}).fill('14 chapters');await page.getByLabel('Topic tags',{exact:true}).fill('storage, systems');
  if(surface==='desktop'){await page.locator('.la-preview h3').filter({hasText:'My printed book'}).waitFor();assert.equal(await page.locator('.sidebar').count(),1);}
  await page.screenshot({path:'artifacts/library-add/'+surface+'.png',fullPage:true});
  await page.getByRole('button',{name:mobile?'+ Add to Learning Library':surface==='desktop'?'Add to library':'Add to Learning Library',exact:true}).click();
  await page.getByText('My printed book',{exact:true}).waitFor();const stored=await page.evaluate(key=>JSON.parse(localStorage.getItem(key)),key),book=stored.resources.find(r=>r.title==='My printed book');
  assert.equal(book.url,'');assert.equal(book.length,'14 chapters');assert.deepEqual(book.tags,['storage','systems']);
  await add();await page.getByRole('button',{name:mobile?'Import engineering-guide':/engineering-guide/}).click();await page.getByLabel('Title',{exact:true}).filter({visible:true}).waitFor();assert.equal(await page.getByLabel('Title',{exact:true}).inputValue(),'engineering-guide');
  if(!mobile){await page.getByRole('button',{name:'Fetch',exact:true}).click();await page.getByLabel('Title',{exact:true}).filter({visible:true}).waitFor();await page.waitForFunction(()=>document.querySelector('[name=title]').value==='Fetched paper');assert.equal(await page.getByLabel('Author or source',{exact:true}).inputValue(),'Researcher');metadataError=true;await page.getByRole('button',{name:'Fetch',exact:true}).click();await page.getByRole('alert').filter({hasText:'Enter the details manually.'}).waitFor();assert.equal(await page.getByLabel('Title',{exact:true}).inputValue(),'Fetched paper');}
  if(mobile)await page.getByRole('button',{name:'Back',exact:true}).click();else await page.getByRole('button',{name:surface==='desktop'?'Cancel':'Back to library',exact:true}).click();
  assert.equal((await page.evaluate(key=>JSON.parse(localStorage.getItem(key)),key)).resources.length,1);assert.deepEqual(errors,[]);console.log(surface+': add form, persistence, imports and cancellation passed');await page.close();
 }
}finally{await browser.close();await vite.close();native.close();}
