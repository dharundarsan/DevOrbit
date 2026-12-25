import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { engineeringPaths, pathActivities, pathSchedule, combinePathSchedule } from '../shared/engineering-paths.js';
import { addDays, localDay, planSchedule, assertPathPreviewDay } from '../shared/model.js';
import { Button, Panel, Tabs, useApp } from './ui.jsx';
import './engineering-paths.css';

export default function EngineeringPaths() {
  const { state, act, pending }=useApp();
  const navigate=useNavigate();
  const [group,setGroup]=useState('All paths');
  const [path,setPath]=useState(null);
  const [adding,setAdding]=useState(false);
  const [target,setTarget]=useState('');
  const [pace,setPace]=useState(30);
  const [split,setSplit]=useState(false);
  const [reviewed,setReviewed]=useState(false);
  const [selected,setSelected]=useState([]);
  const [error,setError]=useState('');
  const open=path=>{setPath(path);setAdding(false);};
  const add=path=>{setPath(path);setPreviewNow(new Date());setPlacement('after');setAdding(true);setSelected(pathActivities(path).map(({id,title,minutes})=>({id,title,minutes})));setTarget(state.activePlan||'');setReviewed(false);setError('');setSplit(false);};
 const [placement,setPlacement]=useState('after');
 const [previewNow,setPreviewNow]=useState(()=>new Date());
  const entry=state.enrollments.find(item=>item.id===target);
  const source=path&&pathActivities(path);
  let days=[],issue='',offset=entry?.plan.days.length??0;
  if(path&&adding)try{days=pathSchedule(path,selected,pace,split);if(entry&&placement==='together'){const combined=combinePathSchedule(entry.plan.days,days,Number(pace),split,planSchedule(entry,state.preferences.timezone,previewNow).currentDay);offset=combined.offset;days=combined.days.slice(offset);}}catch(e){issue=e.message;}
  if(entry&&!issue){
    if(planSchedule(entry,state.preferences.timezone,previewNow).currentDay>entry.plan.days.length)issue='This plan ended before today. Choose a new personal plan.';
    else if(offset+days.length>90)issue='The combined plan exceeds 90 days. Select fewer activities, increase the pace, or create a new plan.';
    else if(entry.plan.sources.some(item=>item.name==='Engineering path: '+path.id))issue='This path is already included. Edit its activities in Plans.';
  }
  const start=entry?addDays(planSchedule(entry,state.preferences.timezone,previewNow).start,offset):localDay(previewNow,state.preferences.timezone);
 const previewDay=localDay(previewNow,entry?.timezone??state.preferences.timezone);
  const update=(id,values)=>{setReviewed(false);setSelected(items=>items.map(item=>item.id===id?{...item,...values}:item));};
  return <div className="engineering-paths">
    {!path?<><Tabs items={['All paths','Core Systems','Product & AI','Infra & Quality']} value={group} onChange={setGroup}/><div className="grid two">{engineeringPaths.filter(p=>group==='All paths'||p.group===group).map(p=><Panel key={p.id}><small>{p.modules.length} modules · {pathActivities(p).reduce((n,t)=>n+t.minutes,0)} min estimated</small><h2>{p.title}</h2><p>{p.description}</p><p>{p.level} · {p.group}</p><div className="row"><Button onClick={()=>open(p)}>View syllabus</Button><Button kind="primary" onClick={()=>add(p)}>+ Add to plan</Button></div></Panel>)}</div></>:<>
      <Button onClick={()=>{setPath(null);setAdding(false);}}>← Engineering paths</Button>
      <Panel><h2>{path.title}</h2><p>{path.description}</p><p>Prerequisites: {path.prerequisites.join(' · ')}</p><p>Guided external resources, hands-on activities, and reflection. Completion is self-reported.</p>{!adding&&<Button kind="primary" onClick={()=>add(path)}>Add to plan</Button>}</Panel>
      {!adding?<div className="stack">{path.modules.map(module=><details className="panel" key={module.id}><summary><strong>{module.title}</strong> · {module.activities.reduce((n,t)=>n+t.minutes,0)} min</summary>{module.activities.map(task=><div className="list-row" key={task.id}><span>{task.title}<small>{task.optional?'Optional reflection':'Core activity'} · {task.minutes} min</small></span>{task.url&&<a href={task.url} target="_blank" rel="noopener noreferrer">Resource ↗</a>}</div>)}</details>)}</div>:<form onSubmit={async e=>{e.preventDefault();setError('');try{assertPathPreviewDay(previewDay,entry?.timezone??state.preferences.timezone);const result=await act({type:'path-plan',pathId:path.id,pathVersion:path.version,target,previewDay,placement:entry?placement:'after',revision:entry?.editVersion??0,pace,activities:selected,split,reviewed});navigate('/app/plans?run='+result.id);}catch(e){setPreviewNow(new Date());setReviewed(false);setError(e.message);}}}>
        <Panel><h2>Add {path.title} to your plan</h2><label>Target plan<select value={target} onChange={e=>{setTarget(e.target.value);setReviewed(false);}}><option value="">Create a new personal plan</option>{state.enrollments.map(item=><option key={item.id} value={item.id}>{item.plan.title}{item.id===state.activePlan?' · Currently enrolled':''}</option>)}</select></label><p>Only your enrolled copy changes. Shared templates and your reusable custom drafts stay unchanged.</p>{entry&&<p>Existing activities and completed history are kept. New modules follow your selected schedule. This personal copy becomes editable (Flexible).</p>}
        {entry&&<section><label>When to study this path<select value={placement} onChange={e=>{setPlacement(e.target.value);setReviewed(false);}}><option value="after">After the existing plan</option><option value="together">Study both together</option></select></label><p>Together mode fills spare time from today within your combined daily pace. Days at capacity are skipped; remaining work extends the plan.</p></section>}{entry&&<p>Current plan pace: approximately {Math.round(entry.plan.days.flatMap(d=>d.tasks).reduce((n,t)=>n+t.minutes,0)/entry.plan.days.length)} min/day across {entry.plan.days.length} scheduled days.</p>}<label>Daily study pace (minutes)<input type="number" min="10" max="240" value={pace} onChange={e=>{setPace(Number(e.target.value));setReviewed(false);}} required/></label><p>In together mode, this pace includes existing activities. In after mode, it applies to the added syllabus.</p></Panel>
        <Panel><h2>Review syllabus and workload</h2><p>If an activity exceeds your pace, choose to split it across days, shorten it yourself, or remove it. Nothing is excluded automatically.</p><label><input type="checkbox" checked={split} onChange={e=>{setSplit(e.target.checked);setReviewed(false);}}/> Split long activities into continued sessions</label><Button type="button" onClick={()=>{setSelected(items=>items.filter(item=>!source.find(t=>t.id===item.id)?.optional));setReviewed(false);}}>Exclude optional reflections</Button>
          {path.modules.map(module=><fieldset key={module.id}><legend>{module.title}</legend>{module.activities.map(task=>{const item=selected.find(t=>t.id===task.id);return <div className="ep-activity" key={task.id}><label><input type="checkbox" checked={!!item} onChange={e=>{setSelected(items=>e.target.checked?[...items,{id:task.id,title:task.title,minutes:task.minutes}]:items.filter(t=>t.id!==task.id));setReviewed(false);}}/>{task.optional?'Optional':'Core'}</label>{item?<><input aria-label={'Title '+task.id} value={item.title} maxLength={240} onChange={e=>update(task.id,{title:e.target.value})}/><input aria-label={'Minutes '+task.id} type="number" min="1" max="240" value={item.minutes} onChange={e=>update(task.id,{minutes:Number(e.target.value)})}/>{item.minutes>pace&&!split&&<small>Exceeds {pace} min/day</small>}</>:<span>{task.title} · Excluded</span>}</div>;})}</fieldset>)}
        </Panel><Panel><h2>Schedule preview</h2>{issue?<p role="alert">{issue}</p>:<><p>{selected.length} activities · {days.length} daily sessions · Starts {start} · Estimated finish {addDays(start,Math.max(0,days.length-1))}</p><p>Calendar-day schedule. Check other active plans against your available time before confirming.</p><details><summary>Review every scheduled day</summary>{days.map((day,i)=><div key={i}><strong>{addDays(start,i)} · {day.topic}</strong>{day.tasks.map((task,j)=><p key={j}>{task.title} · {task.minutes} min</p>)}</div>)}</details></>}
        <label><input type="checkbox" checked={reviewed} onChange={e=>setReviewed(e.target.checked)}/> I reviewed the included and excluded activities and this personal schedule.</label>{error&&<p role="alert">{error}</p>}<Button kind="primary" disabled={pending||!!issue||!selected.length||!reviewed}>Confirm personal plan</Button></Panel>
      </form>}
    </>}
  </div>;
}
