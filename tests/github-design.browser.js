import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
import {createServer} from 'vite';
import express from 'express';
import {chromium} from 'playwright';
import {newWorkspace} from '../shared/model.js';
const vite=await createServer({server:{port:0,host:'127.0.0.1'}});await vite.listen();
const native=express().use(express.static('mobile app/dist')).listen(0,'127.0.0.1');await new Promise(r=>native.once('listening',r));
const browser=await chromium.launch();await mkdir('artifacts/github-ui',{recursive:true});
try{
 for(const mobile of (process.env.WEB_ONLY ? [false] : [false,true])){
  const page=await browser.newPage({viewport:{width:mobile?390:1280,height:900}});page.setDefaultTimeout(12000);
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  const key=mobile?'devorbit-mobile.workspace.v1':'devgrowth-guest-v1';
  await page.addInitScript(({key,state})=>{localStorage.setItem(key,JSON.stringify(state));localStorage.setItem('devorbit-mobile.intro.v1','1');},{key,state:newWorkspace('UTC')});
  if(mobile)await page.route('https://mobile.devorbit.test/**',async route=>{
    const url=new URL(route.request().url());
    const response=await route.fetch({url:'http://127.0.0.1:'+native.address().port+url.pathname+url.search});
    await route.fulfill({response});
  });
  const requests=[];
  await page.route('**/api/v1/**',route=>{
    const url=new URL(route.request().url());
    if(url.pathname.endsWith('/github')){
      requests.push(url.searchParams);
      return route.fulfill({json:{items:[{name:'example/live-repo',description:'A live search result.',stars:99,language:'Go'}]}});
    }
    return route.fulfill({json:url.pathname.endsWith('/session')?{user:null}:{}});
  });
  await page.goto(mobile?'https://mobile.devorbit.test/':'http://127.0.0.1:'+vite.httpServer.address().port+'/app/github');
  if(mobile){await page.getByRole('tab',{name:'Learn',exact:true}).click();await page.getByRole('button',{name:/GitHub Explore/}).first().click();}
  await page.getByText('TiDB Distributed SQL',{exact:true}).waitFor();
  await page.screenshot({path:'artifacts/github-ui/'+(mobile?'mobile':'web')+'-discover.png',fullPage:true});
  await page.getByRole('button',{name:mobile?'Save':'Save pingcap/tidb',exact:true}).first().click();
  await page.getByLabel('Study note',{exact:true}).fill('Review Raft leader election.');
  await page.getByLabel('New collection name',{exact:true}).fill('Databases');
  await page.getByRole('button',{name:'Save repository',exact:true}).click();
  await page.getByRole('button',{name:/^Saved(?: & Collections)? \(1\)$/}).click();
  await page.getByText('Review Raft leader election.',{exact:true}).waitFor();
  const stored=await page.evaluate(key=>JSON.parse(localStorage.getItem(key)),key);
  assert.deepEqual(stored.repos,['pingcap/tidb']);
  assert.equal(stored.repoCollections[0].name,'Databases');
  assert.equal(stored.repoStudyNotes[0].note,'Review Raft leader election.');
  if(!mobile)await page.getByRole('button',{name:'Pin pingcap/tidb',exact:true}).click();
  await page.getByRole('button',{name:mobile?'+ Collection':'New collection',exact:true}).click();
  await page.getByLabel('Collection name',{exact:true}).fill('Next studies');
  await page.getByRole('button',{name:'Create collection',exact:true}).click();
  await page.getByRole('button',{name:'Next studies'+(mobile?'':' (0)'),exact:true}).waitFor();
  await page.screenshot({path:'artifacts/github-ui/'+(mobile?'mobile':'web')+'-saved.png',fullPage:true});
  await page.getByRole('button',{name:'Discover',exact:true}).click();
  await page.getByLabel('Search GitHub repositories',{exact:true}).fill('database');
  if(mobile){
    await page.getByRole('button',{name:'Filters',exact:true}).click();
    await page.getByRole('button',{name:'Search GitHub',exact:true}).click();
  }else await page.getByLabel('Search GitHub repositories',{exact:true}).press('Enter');
  await page.getByText('live-repo',{exact:true}).waitFor();
  assert.equal(requests.at(-1).get('q'),'database');
  if(!mobile){
    await Promise.all([page.waitForResponse(r=>r.url().includes('sort=updated')),page.getByLabel('Sort repositories',{exact:true}).selectOption('updated')]);
    await page.getByText('live-repo',{exact:true}).waitFor();
    assert.equal(requests.at(-1).get('sort'),'updated');
  }
  await page.setViewportSize({width:390,height:844});
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  assert.deepEqual(errors,[]);
  console.log((mobile?'Mobile':'Web')+' Discover, saved notes, collections and narrow layout passed.');
  await page.close();
 }
}finally{await browser.close();await vite.close();await new Promise(r=>native.close(r));}
