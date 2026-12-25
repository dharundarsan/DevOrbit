import test from 'node:test';
import assert from 'node:assert/strict';
import { engineeringPaths,pathActivities,pathSchedule,combinePathSchedule } from '../shared/engineering-paths.js';
import { newWorkspace,applyAction,planSchema,guestProgressSchema } from '../shared/model.js';
import { curatedPlans } from '../shared/catalog.js';
import { homeJourney } from '../shared/home.js';
const now=new Date('2026-12-25T10:00:00Z');
const path=engineeringPaths[0];
const activities=pathActivities(path).map(({id,title,minutes})=>({id,title,minutes}));
const request={type:'path-plan',pathId:path.id,pathVersion:1,target:'',revision:0,previewDay:'2026-12-25',pace:30,activities,split:true,reviewed:true};
test('path pace requires explicit splitting or removal; split sessions respect budget and preserve effort',()=>{
 assert.throws(()=>pathSchedule(path,activities,30,false),/exceeds/);
 assert.throws(()=>pathSchedule(path,activities,0,true),/pace/);
 const days=pathSchedule(path,activities,30,true);
 assert(days.every(d=>d.tasks.reduce((n,t)=>n+t.minutes,0)<=30));
 assert.equal(days.flatMap(d=>d.tasks).reduce((n,t)=>n+t.minutes,0),activities.reduce((n,t)=>n+t.minutes,0));
 assert.throws(()=>pathSchedule(path,[{...activities[0],id:'invented'}],30,true),/available/);
});
test('new path plans are private valid enrolled copies, including guest transfer',()=>{
 const global=structuredClone(curatedPlans);
 const state=applyAction(newWorkspace('UTC'),request,{now}).state;
 assert.equal(state.enrollments.length,1);
 assert.equal(state.enrollments[0].plan.origin,'custom');
 planSchema.parse(state.enrollments[0].plan);
 guestProgressSchema.parse({...state,timezone:'UTC'});
 assert.deepEqual(curatedPlans,global);
 assert.equal(newWorkspace().enrollments.length,0);
});
test('adding to curated or custom enrollment preserves prior tasks, completions and draft; rejects stale edits and duplicates',()=>{
 for(const custom of [false,true]){
 let state=newWorkspace('UTC');
 state=applyAction(state,{type:'adopt',id:curatedPlans[0].id},{now}).state;
 const entry=state.enrollments[0];
 if(custom){entry.plan.origin='custom';state.drafts.push(structuredClone(entry.plan));}
 entry.done['0:0']=now.toISOString();
 const before=structuredClone(entry.plan.days),done=structuredClone(entry.done),drafts=structuredClone(state.drafts);
 const next=applyAction(state,{...request,target:entry.id},{now}).state;
 assert.deepEqual(next.enrollments[0].plan.days.slice(0,before.length),before);
 assert.deepEqual(next.enrollments[0].done,done);
 assert.deepEqual(next.drafts,drafts);
 assert.equal(next.enrollments[0].plan.mode,'flexible');
 assert.equal(next.enrollments[0].editVersion,1);
 assert.throws(()=>applyAction(next,{...request,target:entry.id},{now}),/changed/);
 assert.throws(()=>applyAction(next,{...request,target:entry.id,revision:1},{now}),/already/);
 }
});
test('backend rejects missing review, foreign targets, outdated syllabus, and unapproved over-pace activities',()=>{
 const state=newWorkspace('UTC');
 assert.throws(()=>applyAction(state,{...request,reviewed:false},{now}));
 assert.throws(()=>applyAction(state,{...request,target:'foreign'},{now}));
 assert.throws(()=>applyAction(state,{...request,pathVersion:2},{now}),/syllabus/);
 assert.throws(()=>applyAction(state,{...request,split:false},{now}),/exceeds/);
});
test('existing plan edits reject active sessions, expired schedules, and schedules exceeding 90 days',()=>{
 let state=applyAction(newWorkspace('UTC'),{type:'adopt',id:curatedPlans[0].id},{now}).state;
 const id=state.enrollments[0].id;
 state.planSessions=[{enrollmentId:id,status:'paused'}];
 assert.throws(()=>applyAction(state,{...request,target:id},{now}),/End your current/);
 state.planSessions=[];
 state.enrollments[0].startDay='2025-01-01';
 assert.throws(()=>applyAction(state,{...request,target:id},{now}),/ended before today/);
 state.enrollments[0].startDay='2026-12-25';
 state.enrollments[0].plan.days=Array.from({length:89},()=>structuredClone(state.enrollments[0].plan.days[0]));
 assert.throws(()=>applyAction(state,{...request,target:id},{now}),/90 days/);
});
test('adding a new path pins it on Today even with another active plan',()=>{
 let state=applyAction(newWorkspace('UTC'),{type:'adopt',id:curatedPlans[0].id},{now}).state;
 const previous=state.activePlan;
 const result=applyAction(state,request,{now});
 assert.notEqual(result.state.activePlan,previous);
 assert.equal(result.state.activePlan,result.id);
 const home=homeJourney(result.state,null,now);
 assert.equal(home.entry.plan.title,path.title);
 assert.equal(home.tasks[0].source,path.title);
 assert.deepEqual(home.upcomingPaths,[]);
});
test('an appended path remains scheduled later and appears on Today with its actual start date',()=>{
 let state=applyAction(newWorkspace('UTC'),{type:'adopt',id:curatedPlans[0].id},{now}).state;
 const entry=state.enrollments[0], length=entry.plan.days.length;
 state=applyAction(state,{...request,target:entry.id},{now}).state;
 const home=homeJourney(state,null,now);
 assert.equal(home.entry.id,entry.id);
 assert.equal(home.upcomingPaths.length,1);
 assert.equal(home.upcomingPaths[0].name,path.title);
 assert.equal(home.upcomingPaths[0].day,length);
 assert.equal(home.tasks[0].title,entry.plan.days[0].tasks[0].title);
 assert.equal(home.upcomingPaths[0].date,new Date(Date.parse('2026-12-25')+length*86400000).toISOString().slice(0,10));
});

test('together mode preserves history and past days while filling the combined daily budget',()=>{
 let state=applyAction(newWorkspace('UTC'),{type:'adopt',id:curatedPlans[0].id},{now}).state;
 const entry=state.enrollments[0];
 entry.startDay='2026-12-24';
 entry.done['0:0']=now.toISOString();
 const before=structuredClone(entry);
 const result=applyAction(state,{...request,target:entry.id,placement:'together',pace:90},{now}).state;
 const updated=result.enrollments[0];
 assert.deepEqual(updated.plan.days[0],before.plan.days[0]);
 assert.deepEqual(updated.done,before.done);
 before.plan.days.forEach((day,i)=>assert.deepEqual(updated.plan.days[i].tasks.slice(0,day.tasks.length),day.tasks));
 const added=updated.plan.days.flatMap(d=>d.tasks).filter(t=>t.source===path.title);
 assert.equal(added.reduce((n,t)=>n+t.minutes,0),activities.reduce((n,t)=>n+t.minutes,0));
 assert.equal(new Set(added.map(t=>t.id)).size,added.length);
 updated.plan.days.forEach(d=>{if(d.tasks.some(t=>t.source===path.title))assert(d.tasks.reduce((n,t)=>n+t.minutes,0)<=90);});
 assert(updated.plan.days[1].tasks.some(t=>t.source===path.title));
 planSchema.parse(updated.plan);
 assert(homeJourney(result,null,now).tasks.some(t=>t.source===path.title));
});

test('confirmation across midnight rejects the stale preview without changing progress; a fresh review succeeds',()=>{
 const beforeMidnight=new Date('2026-12-25T23:59:00Z');
 const afterMidnight=new Date('2026-12-26T00:01:00Z');
 const state=applyAction(newWorkspace('UTC'),{type:'adopt',id:curatedPlans[0].id},{now:beforeMidnight}).state;
 const before=structuredClone(state);
 const action={...request,target:state.activePlan,placement:'together',pace:90};
 const expired=error=>error.status===409&&error.code==='path_preview_expired';
 assert.throws(()=>applyAction(state,action,{now:afterMidnight}),expired);
 assert.deepEqual(state,before);
 const result=applyAction(state,{...action,previewDay:'2026-12-26'},{now:afterMidnight}).state;
 assert(!result.enrollments[0].plan.days[0].tasks.some(t=>t.source===path.title));
 assert(result.enrollments[0].plan.days[1].tasks.some(t=>t.source===path.title));
 assert.throws(()=>applyAction(newWorkspace('UTC'),request,{now:afterMidnight}),expired);
});

test('preview date validation follows the enrollment timezone, including local midnight before UTC midnight',()=>{
 const state=applyAction(newWorkspace('UTC'),{type:'adopt',id:curatedPlans[0].id},{now}).state;
 state.enrollments[0].timezone='Asia/Kolkata';
 const action={...request,target:state.activePlan,placement:'together',pace:90};
 const at=new Date('2026-12-25T18:31:00Z'); // December 26 in the enrollment's timezone.
 assert.throws(()=>applyAction(state,action,{now:at}),error=>error.code==='path_preview_expired');
 assert.doesNotThrow(()=>applyAction(state,{...action,previewDay:'2026-12-26'},{now:at}));
});

test('together mode requires a preview date; older append clients remain compatible',()=>{
 const state=applyAction(newWorkspace('UTC'),{type:'adopt',id:curatedPlans[0].id},{now}).state;
 const {previewDay,...legacy}=request;
 assert.throws(()=>applyAction(state,{...legacy,target:state.activePlan,placement:'together'},{now}),error=>error.code==='path_preview_expired');
 assert.doesNotThrow(()=>applyAction(state,{...legacy,target:state.activePlan},{now}));
});

test('both placements preserve valid activity titles up to 240 characters when no split is needed',()=>{
 for(const placement of ['after','together']) for(const split of [false,true]) for(const length of [215,216,240]){
  const state=applyAction(newWorkspace('UTC'),{type:'adopt',id:curatedPlans[0].id},{now}).state;
  const title='A'.repeat(length-4)+'TAIL';
  const result=applyAction(state,{...request,target:state.activePlan,placement,pace:90,split,activities:[{...activities[0],title,minutes:20}]},{now}).state;
  const added=result.enrollments[0].plan.days.flatMap(d=>d.tasks).filter(t=>t.source===path.title);
  assert.equal(added.length,1);
  assert.equal(added[0].title,title);
 }
});

test('long split titles reserve space for part and continuation labels within the schema limit',()=>{
 const title='A'.repeat(240);
 const days=pathSchedule(path,[{...activities[0],title,minutes:120}],60,true);
 assert(days[0].tasks[0].title.endsWith(' · Part 1/2'));
 assert(days[1].tasks[0].title.endsWith(' · Part 2/2'));
 assert(days.every(d=>d.tasks[0].title.length===240));
 const added=pathSchedule(path,[{...activities[0],title,minutes:35}],90,true);
 const combined=combinePathSchedule([{topic:'Existing',tasks:[{title:'Existing',minutes:60}]}],added,90,true);
 const tasks=[combined.days[0].tasks[1],combined.days[1].tasks[0]];
 assert.deepEqual(tasks.map(t=>t.minutes),[30,5]);
 assert(tasks.every(t=>t.title.length===240&&t.title.endsWith(' · Continued session')));
});
