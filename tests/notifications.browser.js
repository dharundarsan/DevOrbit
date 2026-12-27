import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { newWorkspace, applyAction } from '../shared/model.js';
import { curatedPlans } from '../shared/catalog.js';
import { defaultRoutine } from '../shared/planning.js';
const browser = await chromium.launch({headless:true});
try {
 const page = await browser.newPage({timezoneId:'UTC'});
 page.setDefaultTimeout(8000);
 await page.clock.install({time:new Date('2026-12-15T18:59:00Z')});
 let state = applyAction(newWorkspace('UTC'),{type:'adopt',id:curatedPlans[0].id},{now:new Date('2026-12-15T18:59:00Z')}).state;
 state.preferences.learningRoutine={...defaultRoutine(),windows:[{id:'evening',days:[1,2,3,4,5],start:'19:00',minutes:120,remind:true}]};
 const user = {id:'notification-test',profile:{name:'Test learner'}};
 let gets=0, writes=0;
 await page.route('**/api/v1/**',async route=>{
  const path=new URL(route.request().url()).pathname;
  if(path.endsWith('/workspace/actions')){const result=applyAction(state,route.request().postDataJSON(),{now:new Date('2026-12-15T19:01:00Z')});state=result.state;return route.fulfill({json:result});}
  if(path.endsWith('/notifications/read')){writes++;return route.fulfill({json:[]});}
  if(path.endsWith('/notifications')){gets++;return route.fulfill({json:[{id:'friend',text:'New friend request',unread:writes===0,path:'/app/friends'}]});}
  return route.fulfill({json:path.endsWith('/session')?{user}:path.endsWith('/workspace')?state:{}});
 });
 await page.goto((process.env.DEVGROWTH_TEST_ORIGIN||'http://127.0.0.1:5173')+'/app/today');
 const bell=page.getByRole('button',{name:/^Notifications/});
 await bell.waitFor();
 await page.clock.fastForward(65000);
 assert.equal(gets,0,'Closed inbox must not request notifications');
 await page.getByRole('region',{name:'Plan reminder'}).or(page.locator('section[aria-label="Plan reminder"]')).waitFor();
 await bell.click();
 await page.getByText('New friend request',{exact:true}).waitFor();
 assert.equal(gets,1);
 await page.clock.fastForward(65000);
 assert.equal(gets,1,'Open inbox must not poll');
 await Promise.all([page.waitForResponse(r=>r.url().endsWith('/notifications')),page.getByRole('button',{name:'Refresh',exact:true}).click()]);
 assert.equal(gets,2);
 await Promise.all([page.waitForResponse(r=>r.url().endsWith('/notifications')),page.getByRole('button',{name:'Mark all read',exact:true}).click()]);
 assert.equal(writes,1);
 assert.equal(gets,3);
 await page.keyboard.press('Escape');
 await page.getByRole('dialog', { name: 'Notifications' }).waitFor({ state: 'hidden' });
 await page.clock.fastForward(65000);
 assert.equal(gets,3);
 await Promise.all([page.waitForResponse(r=>r.url().endsWith('/notifications')),bell.click()]);
 assert.equal(gets,4,'Reopening fetches fresh notifications');
 console.log('Notification requests: closed=0, open=1, no polling, refresh/read/reopen verified.');
} finally {await browser.close();}
