import { z } from 'zod';
import backendSyllabus from './backend-syllabus-meta.json' with { type: 'json' };

const definitions = [
  ['backend','Backend engineering','Backend','Core Systems','https://roadmap.sh/backend',['API contracts & idempotency','Authentication & access control','Caching & rate limiting','Worker queues & retries','Concurrency & backpressure','Capstone: resilient service']],
  ['systems','System design','System design','Core Systems','https://github.com/donnemartin/system-design-primer',['Requirements & estimates','Load balancing','Storage & partitioning','Queues & event processing','Replication & consistency','Sharding & routing','Reliability & operations','Capstone: service design']],
  ['databases','Databases','Databases','Core Systems','https://www.postgresql.org/docs/current/tutorial.html',['Relational modeling','SQL & query plans','Indexes','Transactions & isolation','Capstone: database tuning']],
  ['frontend','Frontend engineering','Custom','Product & AI','https://react.dev/learn',['Components & state','Rendering & effects','Data loading & errors','Accessibility & performance','Capstone: accessible application']],
  ['ai','AI engineering','AI','Product & AI','https://huggingface.co/learn',['Model fundamentals','Retrieval & context','Structured outputs','Tool workflows','Evaluation & failure cases','Capstone: evaluated assistant']],
  ['cloud','Cloud & DevOps','Custom','Infra & Quality','https://roadmap.sh/devops',['Containers','CI/CD pipelines','Deployment & rollback','Observability','Capstone: deploy a service']],
  ['fundamentals','CS fundamentals','Custom','Core Systems','https://teachyourselfcs.com/',['Memory & processes','Networking','Concurrency','Storage fundamentals','Capstone: explain a system']],
  ['quality','Quality & security','Custom','Infra & Quality','https://owasp.org/www-project-top-ten/',['Threat modeling','Input validation','Access control testing','Testing & debugging','Capstone: application review']],
];
export const engineeringPaths = definitions.map(([id,title,category,group,url,topics]) => ({ id, version:1,title,category,group,url,level:'Intermediate',
  description:'Study '+topics.slice(0,3).join(', ').toLowerCase()+', then apply the concepts in a practical capstone.',
  prerequisites:['Basic programming experience','Ability to run and test a small application'],
  modules:topics.map((title,index) => ({ id:id+'-m'+(index+1),title, activities:[
    {id:id+'-m'+(index+1)+'-study',title:'Study: '+title,kind:'Study',minutes:35,optional:false,url},
    {id:id+'-m'+(index+1)+'-lab',title:'Build and test an example: '+title,kind:'Build',minutes:({backend:[120,150,150,150,120,150],systems:Array(8).fill(135),databases:Array(5).fill(120),frontend:Array(5).fill(132),ai:Array(6).fill(120),cloud:Array(5).fill(120)}[id]?.[index]??90)-45,optional:false,url},
    {id:id+'-m'+(index+1)+'-review',title:'Write a takeaway and one trade-off: '+title,kind:'Review',minutes:10,optional:true,url:''},
  ]})),
}));
engineeringPaths[0].modules.forEach((module,index)=>{module.title=backendSyllabus[index].title;module.description=backendSyllabus[index].description;});
engineeringPaths[0].modules[0].activities=[
 {id:'backend-m1-study',title:'Designing backward-compatible OpenAPI & Protobuf schemas',kind:'Study',minutes:35,optional:false,url:'https://roadmap.sh/backend'},
 {id:'backend-m1-lab',title:'Cursor pagination vs offset and idempotent POST retries',kind:'Study',minutes:40,optional:false,url:'https://roadmap.sh/backend'},
 {id:'backend-m1-review',title:'Lab: Build an idempotent payment webhook endpoint',kind:'Build',minutes:45,optional:false,url:'https://roadmap.sh/backend'},
];
export const pathActivities = path => path.modules.flatMap(module => module.activities.map(activity => ({...activity,module:module.title,moduleId:module.id})));
export const pathPlanAction = {
  pathId:z.string(), pathVersion:z.number().int().positive(),
  target:z.string().max(100).default(''), revision:z.number().int().nonnegative().default(0),
  placement:z.enum(['after','together']).default('after'),
  previewDay:z.iso.date().optional(),
  pace:z.number().int().min(10).max(240),
  activities:z.array(z.object({ id:z.string(), title:z.string().trim().min(1).max(240), minutes:z.number().int().min(1).max(240) })).min(1).max(100),
  split:z.boolean(), reviewed:z.literal(true),
};

const scheduledTitle = (title, suffix = '') => title.slice(0, 240 - suffix.length) + suffix;

export function pathSchedule(path, selected, pace, split) {
  if (!Number.isInteger(pace) || pace < 10 || pace > 240) throw new Error('Choose a daily pace between 10 and 240 minutes.');
  if (!selected.length) throw new Error('Include at least one activity.');
  if (selected.some(item => !item.title.trim() || item.title.length > 240 || !Number.isInteger(item.minutes) || item.minutes < 1 || item.minutes > 240)) throw new Error('Each activity needs a title and 1–240 whole minutes.');
  const available=new Map(pathActivities(path).map(activity=>[activity.id,activity]));
  if(new Set(selected.map(item=>item.id)).size!==selected.length) throw new Error('Choose each activity only once.');
  const tasks=selected.map(item=>{
    const source=available.get(item.id);
    if(!source) throw new Error('An activity is no longer available. Reopen the syllabus.');
    if(item.minutes>pace && !split) throw new Error('An activity exceeds your daily pace. Split it, edit it, or remove it before saving.');
    return {...source,title:item.title,minutes:item.minutes};
  }).sort((a,b)=>[...available.keys()].indexOf(a.id)-[...available.keys()].indexOf(b.id));
  const days=[];
  for(const task of tasks){
    let left=task.minutes,part=0;
    const parts=Math.ceil(left/pace);
    while(left>0){
      const minutes=Math.min(left,pace);
      const activity={kind:task.kind,title:scheduledTitle(task.title,parts>1?' · Part '+(++part)+'/'+parts:''),minutes,source:path.title,url:task.url,page:task.kind==='Review'?'vault':'roadmaps'};
      let day=days.at(-1);
      if(!day || day.topic!==task.module || day.tasks.length>=12 || day.tasks.reduce((n,t)=>n+t.minutes,0)+minutes>pace){day={topic:task.module,tasks:[]};days.push(day);}
      day.tasks.push(activity);left-=minutes;
    }
  }
  if(days.length>90) throw new Error('This schedule exceeds 90 days. Increase your pace or select fewer activities.');
  return days;
}

// Keep original task positions stable so indexed completion history remains valid.
export function combinePathSchedule(existing, added, pace, split, currentDay = 0) {
  const days = structuredClone(existing);
  let index = Math.max(0, currentDay), first = -1;
  for (const sourceDay of added) for (const sourceTask of sourceDay.tasks) {
    let remaining = sourceTask.minutes;
    while (remaining > 0) {
      if (index >= 90) throw new Error('The combined schedule exceeds 90 days. Increase your pace or select fewer activities.');
      const day = days[index] ?? (days[index] = {topic: sourceDay.topic, tasks: []});
      const free = pace - day.tasks.reduce((sum, task) => sum + task.minutes, 0);
      if (day.tasks.length >= 12 || free <= 0 || (!split && free < remaining)) { index++; continue; }
      const minutes = Math.min(remaining, free);
      day.tasks.push({...sourceTask, ...(sourceTask.id ? {id: sourceTask.id + '-' + index + '-' + day.tasks.length} : {}), minutes, title: scheduledTitle(sourceTask.title, minutes < sourceTask.minutes ? ' · Continued session' : '')});
      if (first < 0) first = index;
      remaining -= minutes;
      if (remaining) index++;
    }
  }
  return {days, offset: first};
}
