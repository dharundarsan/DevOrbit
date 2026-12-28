import assert from 'node:assert/strict';
import { createServer } from 'vite';
import express from 'express';
import { chromium } from 'playwright';
import { applyAction, newWorkspace } from '../shared/model.js';
import { engineeringPaths } from '../shared/engineering-paths.js';

const now = new Date('2026-12-25T23:59:00Z');
const draft = applyAction(newWorkspace('UTC'), {type:'draft', plan:{title:'Existing plan',category:'Custom',level:'Beginner',days:
  Array.from({length:3},(_,i)=>({topic:'Original day '+i,tasks:[{title:'Original task '+i,kind:'Study',minutes:60}]}))}}, {now});
const fixture = applyAction(draft.state, {type:'adopt',id:draft.id}, {now}).state;
fixture.enrollments[0].done['0:0'] = now.toISOString();
const title = 'A'.repeat(236) + 'TAIL';
const vite = await createServer({server:{port:0,host:'127.0.0.1'}});
await vite.listen();
const native = express().use(express.static('mobile app/dist')).listen(0,'127.0.0.1');
await new Promise(resolve=>native.once('listening',resolve));
const browser = await chromium.launch({headless:true});
try {
  for (const surface of (process.env.WEB_ONLY ? ['desktop','mobile-web'] : ['desktop','mobile-web','native'])) for (const placement of ['after','together']) {
    const mobile = surface === 'native';
    const page = await browser.newPage({viewport:{width:surface==='desktop'?1280:390,height:884},timezoneId:'UTC'});
    page.setDefaultTimeout(10000);
    const errors=[];
    page.on('pageerror',error=>errors.push(error.message));
    await page.clock.install({time:now});
    const storageKey=mobile?'devorbit-mobile.workspace.v1':'devgrowth-guest-v1';
    await page.addInitScript(({fixture,storageKey})=>{
      localStorage.setItem(storageKey,JSON.stringify(fixture));
      localStorage.setItem('devorbit-mobile.intro.v1','1');
    },{fixture,storageKey});
    await page.route('**/api/v1/**',route=>route.fulfill({json:route.request().url().endsWith('/session')?{user:null}:{}}));
    const base='http://127.0.0.1:'+(mobile?native.address().port:vite.httpServer.address().port);
    try {
      await page.goto(base+(mobile?'':'/app/roadmaps'));
      if(mobile){
        await page.getByRole('tab',{name:'Learn',exact:true}).click();
        await page.getByRole('button',{name:/Learning Roadmaps/}).first().click();
      }
      await page.getByRole(mobile?'button':'tab',{name:'Engineering paths',exact:true}).click();
      await page.getByRole('button',{name:'Add to plan',exact:true}).first().click();
      if(mobile) await page.getByRole('button',{name:placement==='after'?'After the existing plan':'Study both together',exact:true}).click();
      else await page.getByLabel('When to study this path').selectOption(placement);
      await page.getByRole('button',{name:mobile?'1.5h / day':'1.5 hrs / day',exact:true}).click();
      for(const module of engineeringPaths[0].modules.slice(1)) {
        if(mobile) await page.getByRole('checkbox',{name:module.title,exact:true}).click();
        else await page.getByRole('checkbox',{name:new RegExp('^M'+(engineeringPaths[0].modules.indexOf(module)+1)+':')}).uncheck();
      }
      await page.getByRole('button',{name:mobile?'Edit activities / exclusions':'Edit activities or exclude optional items',exact:true}).click();
      for(const activity of engineeringPaths[0].modules[0].activities.slice(1)) {
        if(mobile) await page.getByRole('button',{name:new RegExp('Included.*'+activity.title.replace(/[.*+?^${}()|[\]\\]/g,'\\$&'))}).click();
        else await page.getByLabel('Include '+activity.title,{exact:true}).uncheck();
      }
      await page.getByLabel('Title backend-m1-study',{exact:true}).fill(title);
      await page.getByLabel('Minutes backend-m1-study',{exact:true}).fill('20');
      const accept=async()=>mobile
        ?page.getByRole('button',{name:'Review and accept schedule / exclusions',exact:true}).click()
        :page.getByLabel('I reviewed the schedule and included / excluded activities.',{exact:true}).check();
      const confirm=page.getByRole('button',{name:/Add 1 modules to plan/});
      await accept();
      if(placement==='together'){
        await page.clock.setSystemTime(new Date('2026-12-26T00:01:00Z'));
        await confirm.click();
        await page.getByText('The scheduling date changed. Review the updated schedule and confirm again.',{exact:true}).waitFor();
        assert(await confirm.isDisabled(),surface+': expired preview must require a new review');
        const unchanged=await page.evaluate(key=>JSON.parse(localStorage.getItem(key)),storageKey);
        assert.deepEqual(unchanged.enrollments,fixture.enrollments);
        await accept();
      }
      await confirm.click();
      if(mobile) await page.getByRole('heading',{name:'Plans',exact:true}).waitFor();
      else await page.waitForURL(/plans\?run=/);
      const saved=await page.evaluate(key=>JSON.parse(localStorage.getItem(key)),storageKey);
      const entry=saved.enrollments[0];
      const index=entry.plan.days.findIndex(day=>day.tasks.some(task=>task.source==='Backend engineering'));
      assert.equal(index,placement==='after'?3:1,surface+': chosen placement must be saved');
      const added=entry.plan.days.flatMap(day=>day.tasks).filter(task=>task.source==='Backend engineering');
      assert.equal(added.length,1);
      assert.equal(added[0].title,title,surface+': full edited title must survive');
      assert.equal(added[0].minutes,20);
      assert.deepEqual(entry.done,fixture.enrollments[0].done);
      fixture.enrollments[0].plan.days.forEach((day,i)=>assert.deepEqual(entry.plan.days[i].tasks.slice(0,day.tasks.length),day.tasks));
      assert(entry.plan.days[index].tasks.reduce((sum,task)=>sum+task.minutes,0)<=90);
      assert.deepEqual(errors,[]);
      console.log(surface+': '+placement+' placement, edited title and progress passed'+(placement==='together'?' with midnight re-review.':'.'));
    } catch(error) {
      console.error(surface,placement,(await page.locator('body').innerText()).slice(-4500));
      throw error;
    } finally {await page.close();}
  }
} finally {
  await browser.close();
  await vite.close();
  await new Promise(resolve=>native.close(resolve));
}
