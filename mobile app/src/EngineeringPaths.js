import React, { useState } from 'react';
import { View } from 'react-native';
import { engineeringPaths, pathActivities, pathSchedule, combinePathSchedule } from '../../shared/engineering-paths.js';
import { addDays, localDay, planSchedule, assertPathPreviewDay } from '../../shared/model.js';
import { useWorkspace } from './state';
import { openLink } from './api';
import { Body, Button, Card, Field, Muted, Notice, Row, Section, Select, Sheet, useAction } from './ui';

export default function EngineeringPaths({ navigation }) {
  const { state, act }=useWorkspace();
  const action=useAction();
  const [path,setPath]=useState(null);
  const [adding,setAdding]=useState(false);
  const [target,setTarget]=useState('');
  const [pace,setPace]=useState('30');
  const [split,setSplit]=useState(false);
  const [selected,setSelected]=useState([]);
  const [reviewed,setReviewed]=useState(false);
  const [expanded,setExpanded]=useState(false);
 const [placement,setPlacement]=useState('after');
 const [previewNow,setPreviewNow]=useState(()=>new Date());
  const entry=state.enrollments.find(item=>item.id===target);
  let days=[],issue='',offset=entry?.plan.days.length??0;
  if(path&&adding)try{days=pathSchedule(path,selected,Number(pace),split);if(entry&&placement==='together'){const combined=combinePathSchedule(entry.plan.days,days,Number(pace),split,planSchedule(entry,state.preferences.timezone,previewNow).currentDay);offset=combined.offset;days=combined.days.slice(offset);}}catch(e){issue=e.message;}
  if(entry&&!issue){
    if(planSchedule(entry,state.preferences.timezone,previewNow).currentDay>entry.plan.days.length)issue='This plan ended before today. Create a new plan.';
    else if(offset+days.length>90)issue='The combined plan exceeds 90 days. Select fewer activities, increase the pace, or create a new plan.';
    else if(entry.plan.sources.some(item=>item.name==='Engineering path: '+path.id))issue='This path is already included. Edit its activities in Plans.';
  }
  const start=entry?addDays(planSchedule(entry,state.preferences.timezone,previewNow).start,offset):localDay(previewNow,state.preferences.timezone);
 const previewDay=localDay(previewNow,entry?.timezone??state.preferences.timezone);
  const add=p=>{setPath(p);setPreviewNow(new Date());setPlacement('after');setAdding(true);setTarget(state.activePlan||'');setSelected(pathActivities(p).map(({id,title,minutes})=>({id,title,minutes})));setSplit(false);setReviewed(false);};
  const update=(id,values)=>{setSelected(items=>items.map(item=>item.id===id?{...item,...values}:item));setReviewed(false);};
  return <>
    {engineeringPaths.map(p=><Card key={p.id}><Section title={p.title}/><Muted>{p.modules.length} modules · {pathActivities(p).reduce((n,t)=>n+t.minutes,0)} min estimated · {p.level}</Muted><Body>{p.description}</Body><Button variant="secondary" onPress={()=>{setPath(p);setAdding(false);}}>View syllabus</Button><Button onPress={()=>add(p)}>Add to plan</Button></Card>)}
    {path&&<Sheet title={adding?'Add path to personal plan':path.title} onClose={()=>setPath(null)}>
      <Body>{path.description}</Body>
      {!adding?<><Muted>Prerequisites: {path.prerequisites.join(' · ')}</Muted>{path.modules.map(m=><Card key={m.id}><Section title={m.title}/>{m.activities.map(t=><Row key={t.id} title={t.title} description={t.minutes+' min · '+(t.optional?'Optional reflection':'Core activity')} onPress={t.url?()=>action.run(()=>openLink(t.url)):undefined}/>)}</Card>)}<Button onPress={()=>add(path)}>Add to plan</Button></>:<>
        <Select label="Target plan" items={['',...state.enrollments.map(e=>e.id)]} value={target} onChange={value=>{setTarget(value);setReviewed(false);}} format={id=>id?(state.enrollments.find(e=>e.id===id)?.plan.title+(id===state.activePlan?' · Current':'')):'Create new personal plan'}/>
        <Muted>Only your enrolled copy changes, including custom plans. Shared templates and reusable drafts stay unchanged. Existing work is preserved; this path follows your selected schedule and the personal plan becomes Flexible.</Muted>
        {entry&&<Body>Current plan: approximately {Math.round(entry.plan.days.flatMap(d=>d.tasks).reduce((n,t)=>n+t.minutes,0)/entry.plan.days.length)} min/day.</Body>}
        {entry&&<Select label="When to study this path" items={['after','together']} value={placement} onChange={value=>{setPlacement(value);setReviewed(false);}} format={value=>value==='after'?'After the existing plan':'Study both together'}/>}<Muted>Together mode fills spare time from today within your combined daily pace. Days at capacity are skipped; remaining work extends the plan.</Muted><Field label="Daily study pace (minutes)" keyboardType="number-pad" value={pace} onChangeText={value=>{setPace(value);setReviewed(false);}}/>
        <Body>If an activity is longer than your pace, split it into sessions, edit its duration, or exclude it. Existing plan days keep their workload.</Body>
        <Button variant="secondary" onPress={()=>{setSplit(!split);setReviewed(false);}}>{split?'✓ Split long activities':'Split long activities'}</Button>
        <Button variant="quiet" onPress={()=>{setSelected(items=>items.filter(item=>!pathActivities(path).find(t=>t.id===item.id)?.optional));setReviewed(false);}}>Exclude optional reflections</Button>
        {path.modules.map(m=><Card key={m.id}><Section title={m.title}/>{m.activities.map(t=>{const item=selected.find(a=>a.id===t.id);return <View key={t.id} style={{gap:8}}><Button variant="secondary" onPress={()=>{setSelected(items=>item?items.filter(a=>a.id!==t.id):[...items,{id:t.id,title:t.title,minutes:t.minutes}]);setReviewed(false);}}>{item?'✓ Included':'Excluded'} · {t.optional?'Optional':'Core'} · {t.title}</Button>{item&&<><Field label={'Activity '+t.id} value={item.title} onChangeText={title=>update(t.id,{title})} maxLength={240}/><Field label={'Minutes '+t.id} keyboardType="number-pad" value={String(item.minutes)} onChangeText={value=>update(t.id,{minutes:Number(value)})}/></>}</View>;})}</Card>)}
        {!!issue&&<Notice error>{issue}</Notice>}
        <Body>{selected.length} activities · {days.length} daily sessions · Starts {start} · Estimated finish {addDays(start,Math.max(0,days.length-1))}</Body><Muted>Calendar-day schedule. Check other active plans against your available time.</Muted>
        <Button variant="quiet" onPress={()=>setExpanded(!expanded)}>Review scheduled days</Button>{expanded&&days.map((d,i)=><Card key={i}><Body>{addDays(start,i)} · {d.topic}</Body>{d.tasks.map((t,j)=><Muted key={j}>{t.title} · {t.minutes} min</Muted>)}</Card>)}
        <Button variant="secondary" onPress={()=>setReviewed(!reviewed)}>{reviewed?'✓ Reviewed':'Review and accept included / excluded activities'}</Button>
        {!!action.error&&<Notice error>{action.error}</Notice>}
        <Button busy={action.busy} disabled={!!issue||!reviewed||!selected.length} onPress={()=>action.run(async()=>{try{assertPathPreviewDay(previewDay,entry?.timezone??state.preferences.timezone);const result=await act({type:'path-plan',pathId:path.id,pathVersion:path.version,target,previewDay,placement:entry?placement:'after',revision:entry?.editVersion??0,pace:Number(pace),activities:selected,split,reviewed});setPath(null);navigation.navigate('Plans');}catch(e){setPreviewNow(new Date());setReviewed(false);throw e;}})}>Confirm personal plan</Button>
      </>}
    </Sheet>}
  </>;
}
