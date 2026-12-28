import { List, ListItem, ListItemButton, ListItemText, ToggleButtonGroup, Tabs, Tab, Alert, Accordion, AccordionSummary, AccordionDetails, Dialog as MuiDialog, Box, Checkbox, FormLabel, IconButton, InputBase, Button as MuiButton, Icon as MuiIcon, Link as MuiLink, NativeSelect, Paper, SvgIcon, ToggleButton, Typography } from '@mui/material';
import React, { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import templates from '../shared/roadmap-templates.json';
import metadata from '../shared/roadmap-design-meta.json';
import { engineeringPaths, pathActivities, pathSchedule, combinePathSchedule } from '../shared/engineering-paths.js';
import { roadmap, problems } from '../shared/catalog.js';
import { addDays, localDay, planSchedule, assertPathPreviewDay } from '../shared/model.js';
import { useApp } from './ui.jsx';
import './roadmap-utilities.css';
import './roadmap-design.css';

const text=n=>typeof n==='string'?n:(n.children||[]).map(text).join('');
const find=(n,test)=>typeof n==='object'&&(test(n)?n:n.children?.map(c=>find(c,test)).find(Boolean));
const hours=minutes=>Number((minutes/60).toFixed(1))+' '+(minutes===60?'hr':'hrs');
const icons={backend:'dns',systems:'hub',databases:'database',ai:'psychology',frontend:'web',cloud:'cloud',fundamentals:'memory',quality:'verified_user'};
const pathMeta=p=>metadata.find(m=>m.title===p.title)||{description:p.description,skills:p.modules.slice(0,3).map(m=>m.title)};
const alias={'Two Pointers':'Two Pointers','Arrays & Hashing':'Arrays & Hashing','Sliding Win.':'Sliding Window','Heap / Priority Q':'Heap / Priority Queue','1-D DP':'Dynamic Programming','2-D DP':'Dynamic Programming','Bitwise':'Bit Manipulation','Adv. Graphs':'Graphs'};

export default function RoadmapDesign(){
 const {state,act,pending}=useApp();const navigate=useNavigate();const [params]=useSearchParams();
 const [mobile,setMobile]=useState(()=>window.innerWidth<=800);
 const [patternDesign,setPatternDesign]=useState('graph');
 useEffect(()=>{const change=()=>setMobile(innerWidth<=800);window.addEventListener('resize',change);document.querySelector('.layout')?.classList.add('roadmap-design-page');return()=>{window.removeEventListener('resize',change);document.querySelector('.layout')?.classList.remove('roadmap-design-page');};},[]);
 const [tab,setTab]=useState(params.has('path')?'Engineering paths':'DSA patterns'),[group,setGroup]=useState('All paths'),[path,setPath]=useState(()=>engineeringPaths.find(item=>item.id===params.get('path'))??null),[module,setModule]=useState(0),[pattern,setPattern]=useState('Two Pointers');
 const [adding,setAdding]=useState(false),[target,setTarget]=useState(''),[pace,setPace]=useState(60),[selected,setSelected]=useState([]),[split,setSplit]=useState(false),[reviewed,setReviewed]=useState(false),[editing,setEditing]=useState(false),[error,setError]=useState('');
 const [placement,setPlacement]=useState('after');
 const [previewNow,setPreviewNow]=useState(()=>new Date());
 const entry=state.enrollments.find(e=>e.id===target);
 const openAdd=p=>{setPath(p);setPreviewNow(new Date());setPlacement('after');setTarget(state.activePlan||'');setSelected(pathActivities(p).map(({id,title,minutes})=>({id,title,minutes})));setPace(60);setSplit(false);setReviewed(false);setEditing(false);setError('');setAdding(true);};

 const update=(id,values)=>{setSelected(items=>items.map(t=>t.id===id?{...t,...values}:t));setReviewed(false);};
 let days=[],issue='',offset=entry?.plan.days.length??0;if(path&&adding)try{days=pathSchedule(path,selected,pace,split);if(entry&&placement==='together'){const combined=combinePathSchedule(entry.plan.days,days,Number(pace),split,planSchedule(entry,state.preferences.timezone,previewNow).currentDay);offset=combined.offset;days=combined.days.slice(offset);}}catch(e){issue=e.message;}
 if(entry&&!issue&&adding){if(planSchedule(entry,state.preferences.timezone,previewNow).currentDay>entry.plan.days.length)issue='This plan ended before today. Create a new personal plan.';else if(days.length+offset>90)issue='The combined schedule exceeds 90 days. Reduce the syllabus or create a new plan.';else if(entry.plan.sources.some(s=>s.name==='Engineering path: '+path.id))issue='This path is already included. Edit it in Plans.';}
 const start=entry?addDays(planSchedule(entry,state.preferences.timezone,previewNow).start,offset):localDay(previewNow,state.preferences.timezone);
 const previewDay=localDay(previewNow,entry?.timezone??state.preferences.timezone);
 const confirm=async()=>{try{assertPathPreviewDay(previewDay,entry?.timezone??state.preferences.timezone);const result=await act({type:'path-plan',pathId:path.id,pathVersion:path.version,target,previewDay,placement:entry?placement:'after',revision:entry?.editVersion??0,pace,activities:selected,split,reviewed});navigate('/app/plans?run='+result.id);}catch(e){setPreviewNow(new Date());setReviewed(false);setError(e.message);}};
 const ordered=[...metadata.map(m=>engineeringPaths.find(p=>p.title===m.title)),...engineeringPaths.filter(p=>!metadata.some(m=>m.title===p.title))].filter(Boolean);
 const catalog=templates[mobile?'mobile_learning_roadmaps_engineering_paths':'learning_roadmaps_engineering_paths'];
 const cardTemplate=find(catalog,n=>n.tag==='article');
 const render=(node,key='root',env={})=>{
  if(typeof node==='string'){
   let value=node;
   if(env.card){const p=env.card;const base=metadata[0];value=value.replace('Backend engineering',p.title).replace(base.description,pathMeta(p).description).replace('6 modules • 14 hrs',p.modules.length+' modules • '+hours(pathActivities(p).reduce((n,t)=>n+t.minutes,0)));if(value.trim()==='dns')value=icons[p.id];}
   if(env.module!==undefined&&path){if(value.trim()==='M1')value='M'+(env.module+1);}
   return value;
  }
  if(!node)return null;
  const {tag,attrs={},children=[]}=node;const content=text(node).trim();let props={key},body;
  if (!env.graphContent && tag === 'div' && children.some(child => child?.tag === 'svg')) {
   const desktopGraph = find(templates.learning_roadmaps_dsa_patterns, item => item.tag === 'div' && item.children?.some(child => child?.tag === 'svg'));
   const patterns = desktopGraph.children.filter(child => child?.tag === 'button');
   return <Box key={key}>
    <ToggleButtonGroup exclusive value={patternDesign} aria-label="Pattern design" size="small"
     onChange={(_, value) => { if (value !== null) setPatternDesign(value); }}
     sx={{ mb: 2, p: 0.5, gap: 0.5, border: 1, borderColor: 'divider', bgcolor: 'background.paper',
      '#roadmap-design & .MuiToggleButton-root': { px: 2, py: 1, border: 0, borderRadius: 1,
       '&.Mui-selected': { bgcolor: 'action.selected', color: 'primary.main' } } }}>
     <ToggleButton value="graph">Graph</ToggleButton><ToggleButton value="list">MUI list</ToggleButton>
    </ToggleButtonGroup>
    {patternDesign === 'graph' ? render(node, key + '-graph', { ...env, graphContent: true }) :
     <List aria-label="DSA patterns list" disablePadding>{patterns.map(item => {
      const label = text(item).trim(), name = alias[label] || label;
      return <ListItem key={label} disablePadding><ListItemButton selected={pattern === name} aria-pressed={pattern === name} onClick={() => setPattern(name)}>
       <ListItemText primary={label} secondary={roadmap.find(row => row[0] === name)?.[1]} />
      </ListItemButton></ListItem>;
     })}</List>}
   </Box>;
  }
  for(const [name,value]of Object.entries(attrs)){
   if(name.startsWith('on')||name==='style'||name==='checked')continue;
   const map={class:'className',for:'htmlFor',tabindex:'tabIndex',viewbox:'viewBox','stroke-width':'strokeWidth','stroke-linecap':'strokeLinecap','stroke-dasharray':'strokeDasharray','fill-rule':'fillRule','clip-rule':'clipRule'};
   props[map[name]||name]=value===null?true:value;
  }
  if (patternDesign === 'list' && /DSA pattern.*tree/.test(attrs['aria-label'] || '')) props.className = props.className?.replace('dot-grid-stage', '');
  if(attrs.style)props.style=Object.fromEntries(attrs.style.split(';').filter(v=>v.includes(':')).map(v=>{const [k,...parts]=v.split(':');return[k.trim().replace(/-([a-z])/g,(_,c)=>c.toUpperCase()),parts.join(':').trim()];}));
  if(tag==='main')props.className+=' rd-main';
  if(attrs['aria-label']==='Engineering learning paths')body=ordered.filter(p=>group==='All paths'||p.group===group).map(p=>render(cardTemplate,p.id,{card:p}));
  if(mobile&&tab==='Engineering paths'&&!path&&tag==='article'&&!env.card){if(node!==cardTemplate)return null;return <React.Fragment key={key}>{ordered.filter(p=>group==='All paths'||p.group===group).map(p=>render(cardTemplate,p.id,{card:p}))}</React.Fragment>;}
  if(env.card){
   if(tag==='h2')body=env.card.title;
   if(tag==='p')body=pathMeta(env.card).description;
   if(tag==='span'&&attrs.class?.includes('text-label-sm')&&['Intermediate','Advanced','Popular'].includes(content))body=env.card.id==='systems'?'Advanced':env.card.id==='ai'?'Popular':'Intermediate';
   if(tag==='div'&&attrs.class?.includes('flex-wrap')&&attrs.class.includes('gap-1.5'))body=pathMeta(env.card).skills.map(skill=><Box component="span" key={skill} className="px-2 py-0.5 rounded bg-dark-surface-container font-label text-label-sm text-dark-on-surface-variant">{skill}</Box>);
  }
  if (attrs.role === 'tablist') {
    const tabs = children.filter(child => child.attrs?.role === 'tab');
    return <Tabs key={key} className={props.className} aria-label={attrs['aria-label']}
      value={tab} selectionFollowsFocus onChange={(_, value) => { setTab(value); setPath(null); }}
      slotProps={{ indicator: { sx: { display: 'none' } } }}
      sx={{ minHeight: 36, '& .MuiTabs-list': { gap: 0.5 } }}>
      {tabs.map(child => {
        const title = text(child).trim();
        return <Tab key={title} value={title} label={title} className={child.attrs.class}
          sx={{ minHeight: 36, minWidth: 0, flex: 1, px: 1.5, py: 0.75, textTransform: 'none', whiteSpace: 'nowrap' }} />;
      })}
    </Tabs>;
  }
  if(tag==='button'&&['All paths (8)','All (8)','Core Systems','Product & AI','Infra & Quality','Infra'].includes(content)){const g=content.startsWith('All')?'All paths':content==='Infra'?'Infra & Quality':content;props.onClick=()=>setGroup(g);props['aria-pressed']=group===g;props.className=props.className.replace(/bg-dark-secondary-container|bg-dark-surface-container-low/g,group===g?'bg-dark-secondary-container':'bg-dark-surface-container-low');}
  if(tag==='button'&&env.card){if(/syllabus/i.test(content))props.onClick=()=>{setPath(env.card);setModule(0);};if(/add to plan/i.test(content))props.onClick=()=>openAdd(env.card);}
  if(tag==='button'&&!env.card&&/Add.*(plan|Plan)/.test(content))props.onClick=()=>path?openAdd(path):navigate('/app/plans');
  if(tag==='button'&&attrs.style?.includes('left:')){const name=alias[content]||content;props.onClick=()=>setPattern(name);props['aria-pressed']=pattern===name;if(pattern===name)props.className+=' rd-node-selected';else props.className=props.className?.replace('bg-dark-secondary-container','bg-dark-surface-container');}
  if(attrs['aria-label']==='Selected pattern details'&&pattern!=='Two Pointers'){
   const row=roadmap.find(r=>r[0]===pattern);const related=problems.filter(p=>p.topic===pattern);
   body=<Paper component="section" elevation={0} className="p-5 rounded-md bg-dark-surface-container-low border border-dark-outline-variant flex flex-col gap-4"><Box component="span" className="text-label-sm text-dark-primary">Selected pattern · {related.length} problems</Box><Typography component="h2" variant="inherit" className="font-headline text-headline-md">{pattern}</Typography><Typography component="p" variant="inherit" className="text-body-sm text-dark-on-surface-variant">{row?.[1]||'Explore this pattern through practice.'}</Typography>{related.map(p=><MuiButton type="submit" key={p.id} className="p-3 rounded bg-dark-surface-container text-label-md text-left" onClick={()=>navigate('/app/coding?problem='+p.id)}>{p.title} · {p.difficulty}</MuiButton>)}<MuiButton type="submit" className="h-10 rounded bg-dark-primary text-dark-on-primary" onClick={()=>navigate('/app/coding?topic='+encodeURIComponent(pattern))}>Practice {pattern}</MuiButton><MuiButton type="submit" onClick={()=>navigate('/app/plans')}>Add to Learning Plan</MuiButton></Paper>;
  }
  if(tag==='button'&&/^Practice/.test(content))props.onClick=()=>navigate('/app/coding?topic='+encodeURIComponent(pattern));
  if(mobile&&!path&&tab==='DSA patterns'){
   if(tag==='h2'&&content==='Two Pointers')body=pattern;
   if(tag==='p'&&content.startsWith('Converge')&&pattern!=='Two Pointers')body=roadmap.find(row=>row[0]===pattern)?.[1]||'Explore this pattern through practice.';
  }
  if(path&&!adding){
   if(env.sourceModule!==undefined){
    if(tag==='button'&&'aria-expanded'in attrs){props['aria-expanded']=module===env.sourceModule;props.onClick=()=>setModule(module===env.sourceModule?-1:env.sourceModule);}
    if(attrs.class?.includes('module-body'))props.hidden=module!==env.sourceModule;
   }
   if(content==='Backend engineering'&&(tag==='h1'||tag==='span'))body=path.title;
   if(tag==='span'&&/^6 modules/.test(content))body=path.modules.length+' modules • '+hours(pathActivities(path).reduce((n,t)=>n+t.minutes,0));
   if(tag==='p'&&content.startsWith('Design resilient')&&path.id!=='backend')body=pathMeta(path).description;
   if(path.id!=='backend'&&tag==='div'&&children.some(child=>typeof child==='object'&&text(child).trim()==='Core skills:'))body=<><Box component="span" className="text-label-sm text-dark-on-surface-variant">Core skills:</Box>{pathMeta(path).skills.map(skill=><Box component="span" key={skill} className="px-2.5 py-0.5 rounded bg-dark-surface-container text-label-sm">{skill}</Box>)}</>;
   if(['Curriculum modules','Syllabus modules'].includes(attrs['aria-label'])){
    if(path.id==='backend'&&!mobile){let index=0;body=children.map((child,i)=>render(child,key+'-source-'+i,typeof child==='object'&&child.tag==='article'?{sourceModule:index++}:env));}
    else {
    body=<><Box className="flex justify-between items-center"><Typography component="h2" variant="inherit" className="font-headline text-headline-md">Syllabus modules</Typography><Box component="span" className="font-mono text-mono-sm">{path.modules.length} modules</Box></Box>{path.modules.map((m,i)=><Paper component="article" elevation={0} key={m.id} className="rounded-md bg-dark-surface-container-low border border-dark-outline-variant overflow-hidden"><MuiButton type="submit" className="w-full p-4 flex items-center justify-between gap-3 text-left" aria-expanded={module===i} onClick={()=>setModule(module===i?-1:i)}><Box component="span" className="flex items-center gap-3"><Box component="span" className="w-7 h-7 rounded bg-dark-secondary-container text-dark-on-secondary-container text-mono-sm flex items-center justify-center">M{i+1}</Box><Box component="span"><Typography component="strong" variant="inherit" className="font-title text-title-md">{m.title}</Typography><Box component="span" className="block text-body-sm text-dark-on-surface-variant">{pathMeta(path).skills[i%pathMeta(path).skills.length]}</Box></Box></Box><Box component="span" className="text-mono-sm font-mono text-dark-primary">{hours(m.activities.reduce((n,t)=>n+t.minutes,0))}⌄</Box></MuiButton>{module===i&&<Box className="px-4 pb-4 pt-2 border-t border-dark-outline-variant flex flex-col gap-2">{m.activities.map(t=><MuiLink underline="none" href={t.url||undefined} key={t.id} onClick={e=>{if(!t.url){e.preventDefault();navigate('/app/vault');}}} target={t.url?'_blank':undefined} rel="noopener noreferrer" className="flex justify-between gap-3 p-2 rounded bg-dark-surface-container"><Box component="span" className="text-body-sm">{t.title}</Box><Box component="span" className="text-mono-sm font-mono shrink-0">{t.minutes}m</Box></MuiLink>)}</Box>}</Paper>)}</>;
    }
   }
  }
  if(tag==='a'&&attrs.href?.startsWith('#')){props.href='#';props.onClick=e=>{e.preventDefault();if(/engineering/i.test(attrs.href)){setPath(null);setTab('Engineering paths');}else if(attrs.href==='#today')navigate('/app/today');else if(attrs.href==='#plans')navigate('/app/plans');else if(attrs.href==='#practice')navigate('/app/coding');else if(attrs.href==='#feed')navigate('/app/feed');};}
  if(tag==='nav'&&mobile)return null;
  if(tag==='input'&&attrs.type==='checkbox')props.defaultChecked='checked'in attrs;
  if(tag==='button')props.type='button';
  const contentNodes = body ?? children.map((child, index) => render(child, key + '-' + index, env));
  const { key: elementKey, ...elementProps } = props;
  if (tag === 'button') {
    const { 'aria-pressed': pressed, ...buttonProps } = elementProps;
    return pressed == null
      ? <MuiButton key={elementKey} {...buttonProps}>{contentNodes}</MuiButton>
      : <ToggleButton key={elementKey} value="filter" selected={pressed} {...buttonProps}>{contentNodes}</ToggleButton>;
  }
  if (tag === 'input' && elementProps.type === 'checkbox') {
    const { type, ...checkboxProps } = elementProps;
    return <Checkbox key={elementKey} size="small" {...checkboxProps} />;
  }
  if (tag === 'input') return <InputBase key={elementKey} {...elementProps} />;
  if (tag === 'a') return <MuiLink key={elementKey} underline="none" {...elementProps}>{contentNodes}</MuiLink>;
  if (tag === 'label') return <FormLabel key={elementKey} component="label" {...elementProps}>{contentNodes}</FormLabel>;
  if (tag === 'article') return <Paper key={elementKey} component="article" elevation={0} {...elementProps}>{contentNodes}</Paper>;
  if (tag === 'svg') return <SvgIcon key={elementKey} {...elementProps} sx={{ fill: elementProps.fill || 'currentColor' }}>{contentNodes}</SvgIcon>;
  if (tag === 'path') return <path key={elementKey} {...elementProps} />;
  if (elementProps.className?.includes('material-symbols-outlined')) return <MuiIcon aria-hidden="true" key={elementKey} {...elementProps}>{contentNodes}</MuiIcon>;
  if (/^h[1-6]$|^p$|^strong$/.test(tag)) return <Typography key={elementKey} component={tag} variant="inherit" {...elementProps}>{contentNodes}</Typography>;
  return <Box key={elementKey} component={tag} {...elementProps}>{contentNodes}</Box>;
 };
 const template=path?templates[mobile?'mobile_engineering_path_syllabus':'engineering_path_view_syllabus']:templates[mobile?(tab==='DSA patterns'?'mobile_learning_roadmaps_dsa_patterns':'mobile_learning_roadmaps_engineering_paths'):(tab==='DSA patterns'?'learning_roadmaps_dsa_patterns':'learning_roadmaps_engineering_paths')];
 return <Box id="roadmap-design" className="bg-dark-surface text-dark-on-surface font-body antialiased">
   {mobile&&!path&&<Box component="header" className="rd-context"><MuiIcon aria-hidden="true" className="material-symbols-outlined" style={{background:'#a078ff',color:'#14003b',padding:8,borderRadius:8}}>{'orbit'}</MuiIcon><Typography component="strong" variant="inherit" className="font-headline text-headline-md">Roadmaps</Typography><IconButton type="submit" style={{marginLeft:'auto',borderRadius:24}} aria-label="Search paths" onClick={()=>{setTab('Engineering paths');setGroup('All paths');}}><MuiIcon aria-hidden="true" className="material-symbols-outlined">{'search'}</MuiIcon></IconButton></Box>}
   {path&&<Box component="header" className="rd-context"><MuiButton type="submit" onClick={()=>setPath(null)}><MuiIcon aria-hidden="true" className="material-symbols-outlined">{'arrow_back'}</MuiIcon>Engineering paths</MuiButton><Box component="span">{path.title}</Box><MuiButton type="submit" className="rd-primary" onClick={()=>openAdd(path)}>＋ Add to plan</MuiButton></Box>}
   {render(template)}
   {adding&&<MuiDialog open disablePortal onClose={() => setAdding(false)} slotProps={{ paper: { "aria-label": "Add " + path.title + " to plan", className: "rd-dialog" } }}>
    <Box component="header" className="flex justify-between items-start gap-4 pb-4 border-b border-dark-outline-variant"><Box className="flex gap-3 items-center"><MuiIcon aria-hidden="true" className="w-10 h-10 rounded bg-dark-secondary-container text-dark-on-secondary-container flex items-center justify-center material-symbols-outlined">{icons[path.id]}</MuiIcon><Box><Typography component="h1" variant="inherit" className="font-headline text-headline-md">Add {path.title} to plan</Typography><Box component="span" className="font-mono text-mono-sm text-dark-on-surface-variant">{path.modules.length} modules • {hours(pathActivities(path).reduce((n,t)=>n+t.minutes,0))} total • {path.level}</Box></Box></Box><IconButton type="submit" aria-label="Close modal" onClick={()=>setAdding(false)}><MuiIcon aria-hidden="true" className="material-symbols-outlined">{'close'}</MuiIcon></IconButton></Box>
    <Box component="section"><FormLabel component="label" className="block font-label text-label-md mb-2.5">1. Choose target learning plan</FormLabel><Box className="grid grid-cols-1 sm:grid-cols-2 gap-3">{[...state.enrollments.map(e=>({id:e.id,title:e.plan.title,subtitle:(e.id===state.activePlan?'Active plan':'Enrolled plan')+' • '+Math.round(e.plan.days.flatMap(d=>d.tasks).reduce((n,t)=>n+t.minutes,0)/e.plan.days.length)+' mins/day'})),{id:'',title:'Create new plan',subtitle:'Dedicated track: “'+path.title+'”'}].map(e=><MuiButton type="submit" key={e.id} className={'rd-target p-3.5 rounded border text-left flex flex-col gap-1 '+(target===e.id?'bg-dark-secondary-container/40 border-dark-primary':'bg-dark-surface-container border-dark-outline-variant')} onClick={()=>{setTarget(e.id);setReviewed(false);}}><Box component="span" className="flex justify-between gap-2 font-label text-label-lg">{e.title}<MuiIcon aria-hidden="true" className="material-symbols-outlined text-body-md text-dark-primary">{target===e.id?'radio_button_checked':'radio_button_unchecked'}</MuiIcon></Box><Box component="span" className="text-body-sm text-dark-on-surface-variant">{e.subtitle}</Box></MuiButton>)}</Box></Box>
    {entry&&<Box component="section"><FormLabel component="label">When to study this path<NativeSelect disableUnderline value={placement} onChange={e=>{setPlacement(e.target.value);setReviewed(false);}}><option value="after">After the existing plan</option><option value="together">Study both together</option></NativeSelect></FormLabel><Typography component="p" variant="inherit">Together mode fills spare time from today within your combined daily pace. Days at capacity are skipped; remaining work extends the plan.</Typography></Box>}<Box component="section"><Box className="flex justify-between mb-2.5 gap-3"><FormLabel component="label" className="text-label-md">2. Daily study pace</FormLabel><Box component="span" className="text-mono-sm font-mono text-dark-primary">{days.length} sessions • Finishes {addDays(start,Math.max(0,days.length-1))}</Box></Box><Box className="grid grid-cols-3 gap-2.5">{[30,60,90].map(n=><MuiButton type="submit" key={n} className={'py-2.5 px-3 rounded border font-label text-label-md '+(pace===n?'bg-dark-secondary-container border-dark-primary text-dark-on-secondary-container':'bg-dark-surface-container border-dark-outline-variant text-dark-on-surface-variant')} onClick={()=>{setPace(n);setReviewed(false);}}>{n===60?'1 hr / day':n===90?'1.5 hrs / day':'30 mins / day'}</MuiButton>)}</Box></Box>
    <Box component="section"><Box className="flex justify-between mb-2.5"><Box component="span" className="text-label-md">3. Modules to include</Box><Box component="span" className="font-mono text-mono-sm text-dark-on-surface-variant">{path.modules.filter(m=>m.activities.some(t=>selected.some(a=>a.id===t.id))).length} of {path.modules.length} selected</Box></Box><Box className="grid grid-cols-1 sm:grid-cols-2 gap-2">{path.modules.map((m,i)=>{const checked=m.activities.every(t=>selected.some(a=>a.id===t.id));return <FormLabel component="label" key={m.id} className="flex items-center justify-between gap-2 p-2.5 rounded bg-dark-surface-container border border-dark-outline-variant cursor-pointer"><Box component="span" className="flex gap-2 items-center"><Checkbox size="small" checked={checked} onChange={e=>{setSelected(items=>e.target.checked?[...items.filter(t=>!m.activities.some(a=>a.id===t.id)),...m.activities.map(({id,title,minutes})=>({id,title,minutes}))]:items.filter(t=>!m.activities.some(a=>a.id===t.id)));setReviewed(false);}} /><Box component="span" className="text-body-sm">M{i+1}: {m.title}</Box></Box><Box component="span" className="font-mono text-mono-sm shrink-0">{hours(m.activities.reduce((n,t)=>n+t.minutes,0))}</Box></FormLabel>;})}</Box></Box>
    <Box className="rd-review"><Typography component="p" variant="inherit">Only your enrolled copy changes. Existing work is preserved; added modules start {start}. The selected plan will be pinned to Today.</Typography>{issue&&<Alert severity="error">{issue}</Alert>}<FormLabel component="label"><Checkbox size="small" checked={split} onChange={e=>{setSplit(e.target.checked);setReviewed(false);}} /> Split activities that exceed the daily pace</FormLabel><MuiButton type="submit" onClick={()=>setEditing(!editing)}>Edit activities or exclude optional items</MuiButton>{editing&&<><MuiButton type="submit" onClick={()=>{setSelected(items=>items.filter(t=>!pathActivities(path).find(a=>a.id===t.id)?.optional));setReviewed(false);}}>Exclude optional reflections</MuiButton>{pathActivities(path).map(t=>{const item=selected.find(a=>a.id===t.id);return <Box className="rd-edit" key={t.id}><Checkbox size="small" checked={!!item} onChange={e=>{setSelected(items=>e.target.checked?[...items,{id:t.id,title:t.title,minutes:t.minutes}]:items.filter(a=>a.id!==t.id));setReviewed(false);}} slotProps={{ input: { "aria-label": 'Include '+t.title } }} />{item?<><InputBase value={item.title} onChange={e=>update(t.id,{title:e.target.value})} slotProps={{ input: { "aria-label": 'Title '+t.id } }} /><InputBase type="number" value={item.minutes} onChange={e=>update(t.id,{minutes:Number(e.target.value)})} slotProps={{ input: { "aria-label": 'Minutes '+t.id, "min": "1", "max": "240" } }} /></>:<Box component="span">{t.title} · Excluded</Box>}</Box>;})}</>}<Accordion><AccordionSummary expandIcon={<MuiIcon aria-hidden="true">{'expand_more'}</MuiIcon>}>Review scheduled days</AccordionSummary><AccordionDetails sx={{ p: 0 }}>{days.map((d,i)=><Typography component="p" variant="inherit" key={i}>{addDays(start,i)} · {d.tasks.map(t=>t.title+' ('+t.minutes+'m)').join(' · ')}</Typography>)}</AccordionDetails></Accordion><FormLabel component="label"><Checkbox size="small" checked={reviewed} onChange={e=>setReviewed(e.target.checked)} /> I reviewed the schedule and included / excluded activities.</FormLabel></Box>
    {error&&<Alert severity="error">{error}</Alert>}<Box component="footer" className="flex justify-end gap-3 pt-2 border-t border-dark-outline-variant"><MuiButton type="submit" className="px-4 py-2 rounded border border-dark-outline-variant bg-dark-surface-container text-label-md" onClick={()=>setAdding(false)}>Cancel</MuiButton><MuiButton type="submit" disabled={pending||!!issue||!reviewed||!selected.length} className="px-5 py-2 rounded bg-dark-primary text-dark-on-primary font-label text-label-lg" onClick={confirm}>＋ Add {path.modules.filter(m=>m.activities.some(t=>selected.some(a=>a.id===t.id))).length} modules to plan</MuiButton></Box>
   </MuiDialog>}
 </Box>;
}
