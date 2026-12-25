import test from 'node:test';
import assert from 'node:assert/strict';
import { engineeringPaths,pathActivities,pathSchedule } from '../shared/engineering-paths.js';
import { newWorkspace,applyAction,planSchema,guestProgressSchema } from '../shared/model.js';
import { curatedPlans } from '../shared/catalog.js';
import { homeJourney } from '../shared/home.js';
const now=new Date('2026-12-25T10:00:00Z');
const path=engineeringPaths[0];
const activities=pathActivities(path).map(({id,title,minutes})=>({id,title,minutes}));
const request={type:'path-plan',pathId:path.id,pathVersion:1,target:'',revision:0,pace:30,activities,split:true,reviewed:true};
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
