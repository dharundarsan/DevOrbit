import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { createServer } from 'vite';
import express from 'express';
import { mkdir } from 'node:fs/promises';
const vite=await createServer({server:{port:0,host:'127.0.0.1'}});await vite.listen();
const app=express();app.use(express.static('mobile app/dist'));const native=app.listen(0,'127.0.0.1');await new Promise(r=>native.once('listening',r));
const browser=await chromium.launch();await mkdir('output/engineering-paths',{recursive:true});
try{
 for(const mobile of (process.env.WEB_ONLY ? [false] : [false,true])){
  const page=await browser.newPage({viewport:{width:mobile?390:1280,height:mobile?884:1055}});page.setDefaultTimeout(15000);const errors=[];page.on('pageerror',e=>errors.push(e.message));
  if(!mobile)await page.route('**/api/v1/**',route=>route.fulfill({json:route.request().url().endsWith('/session')?{user:null}:{}}));
  if(mobile){await page.goto('http://127.0.0.1:'+native.address().port);await page.getByRole('button',{name:'Continue as guest',exact:true}).click();await page.getByRole('tab',{name:'Learn',exact:true}).click();await page.getByRole('button',{name:/Learning Roadmaps/}).first().click();}
  else{await page.goto('http://127.0.0.1:'+vite.httpServer.address().port+'/app/roadmaps');}
  await page.getByRole(mobile?'button':'tab',{name:'DSA patterns',exact:true}).waitFor();
  await page.evaluate(()=>document.fonts.ready);
  await page.screenshot({path:'output/engineering-paths/'+(mobile?'mobile':'web')+'-dsa.png'});
  await page.getByRole('button',{name:'Stack',exact:true}).click();
  await page.getByRole(mobile?'button':'tab',{name:'Engineering paths',exact:true}).click();
  await page.screenshot({path:'output/engineering-paths/'+(mobile?'mobile':'web')+'-catalog.png'});
  await page.getByRole('button',{name:mobile?'Syllabus':'View syllabus',exact:true}).first().click();
  await page.getByText('Syllabus modules',{exact:true}).first().waitFor();
  await page.screenshot({path:'output/engineering-paths/'+(mobile?'mobile':'web')+'-syllabus.png'});
  await page.getByRole('button',{name:/Add to plan/i}).first().click();
  await page.getByRole('button',{name:mobile?'30m / day':'30 mins / day',exact:true}).click();
  await page.getByRole('button',{name:/Create new plan/}).first().click();
  await page.getByText(/An activity exceeds/).first().waitFor();
  const confirm=page.getByRole('button',{name:/Add \d+ modules to plan/});
  assert(await confirm.isDisabled());
  if(mobile){await page.getByRole('button',{name:'Split long activities',exact:true}).click();await page.getByRole('button',{name:'Review and accept schedule / exclusions',exact:true}).click();}
  else{await page.getByLabel('Split activities that exceed the daily pace').check();await page.getByLabel('I reviewed the schedule and included / excluded activities.').check();}
  await page.screenshot({path:'output/engineering-paths/'+(mobile?'mobile':'web')+'-preview.png'});
  await confirm.click();
  if(mobile)await page.getByRole('heading',{name:'Plans',exact:true}).waitFor();
  else await page.waitForURL(/plans\?run=/);
  const data=await page.evaluate(mobile=>JSON.parse(localStorage.getItem(mobile?'devorbit-mobile.workspace.v1':'devgrowth-guest-v1')),mobile);
  assert.equal(data.enrollments.length,1);assert.equal(data.enrollments[0].plan.title,'Backend engineering');
  assert(data.enrollments[0].plan.days.every(d=>d.tasks.reduce((n,t)=>n+t.minutes,0)<=30));
  assert.equal(data.activePlan,data.enrollments[0].id);
  if(!mobile){
    const before=structuredClone(data.enrollments[0]);
    await page.goto('http://127.0.0.1:'+vite.httpServer.address().port+'/app/roadmaps');
    await page.getByRole('tab',{name:'Engineering paths',exact:true}).click();
    await page.getByRole('button',{name:/Add to plan/}).nth(1).click();
    await page.getByRole('dialog').getByRole('button',{name:/Backend engineering/}).click();
    await page.getByRole('button',{name:'30 mins / day',exact:true}).click();
    await page.getByLabel('Split activities that exceed the daily pace').check();
    await page.getByLabel('I reviewed the schedule and included / excluded activities.').check();
    await page.getByRole('button',{name:/Add \d+ modules to plan/}).click();
    await page.waitForURL(/plans\?run=/);
    const saved=await page.evaluate(()=>JSON.parse(localStorage.getItem('devgrowth-guest-v1')));
    assert.equal(saved.enrollments.length,1);
    assert(saved.enrollments[0].plan.days.length>before.plan.days.length);
    assert.deepEqual(saved.enrollments[0].plan.days.slice(0,before.plan.days.length),before.plan.days);
    await page.goto('http://127.0.0.1:'+vite.httpServer.address().port+'/app/today');
    await page.getByRole('link',{name:/System design Starts/}).waitFor();
    await page.getByRole('link',{name:/System design Starts/}).click();
    await page.waitForURL(/view=Schedule/);
  }
  assert.deepEqual(errors,[]);await page.close();
 }
 console.log('Web and mobile path selection, pace warning, explicit split/review, and new personal enrollment passed.');
}finally{await browser.close();await vite.close();await new Promise(r=>native.close(r));}
