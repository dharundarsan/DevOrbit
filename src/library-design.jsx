import { Dialog as MuiDialog, Alert, Box, Checkbox, FormLabel, InputBase, Button as MuiButton, Icon as MuiIcon, Link as MuiLink, NativeSelect, Paper, ToggleButton, Typography } from '@mui/material';
import { useEffect, useState } from 'react';
import {useSearchParams,useNavigate} from 'react-router-dom';
import templates from '../shared/library-templates.json';
import {libraryResources,resourceEntries} from '../shared/learning-library.js';
import { useApp } from './ui.jsx';
import './library-utilities.css';
import './library-design.css';
import AddLibraryResource from './library-add.jsx';
const text=n=>typeof n==='string'?n:(n.children??[]).map(text).join('');
const nodes=(n,test)=>typeof n==='string'?[]:[...(test(n)?[n]:[]),...(n.children??[]).flatMap(c=>nodes(c,test))];
export default function LibraryDesign(){
 const {state,act,pending,confirm}=useApp(),navigate=useNavigate();const [params,setParams]=useSearchParams();
 const [mobile,setMobile]=useState(innerWidth<=800),[query,setQuery]=useState(''),[status,setStatus]=useState('All'),[format,setFormat]=useState('All formats'),[sort,setSort]=useState('Recently studied'),[chapterFilter,setChapterFilter]=useState('all'),[entryKind,setEntryKind]=useState('Highlight'),[chapter,setChapter]=useState('General'),[body,setBody]=useState(''),[tags,setTags]=useState(''),[vault,setVault]=useState(true),[revision,setRevision]=useState(false),[editing,setEditing]=useState(null),[error,setError]=useState(''),[adding,setAdding]=useState(false);
 const all=libraryResources(state),resource=all.find(r=>r.id===params.get('resource')),entries=resource?resourceEntries(state,resource.id):[],allEntries=state.libraryEntries??[];
 const highlights=allEntries.filter(e=>e.kind==='Highlight'&&all.some(r=>r.id===e.resourceId)),syncedHighlights=highlights.filter(e=>e.vault);
 const chapters=[...new Set(['General',...(resource?.chapters??[]),...entries.map(e=>e.chapter)])];
 useEffect(()=>{const change=()=>setMobile(innerWidth<=800);window.addEventListener('resize',change);document.querySelector('.layout')?.classList.add('library-design-page');return()=>{window.removeEventListener('resize',change);document.querySelector('.layout')?.classList.remove('library-design-page');};},[]);
 const run=async action=>{try{setError('');return await act(action);}catch(e){setError(e.message);}};
 const clear=()=>{setBody('');setTags('');setEditing(null);setRevision(false);};
 const save=async()=>{const result=await run({type:'library-entry',...(editing?{id:editing}:{}),resourceId:resource.id,kind:entryKind,chapter,body,tags:tags.split(',').map(t=>t.trim()).filter(Boolean),vault,revision});if(result)clear();};
 const open=r=>{setParams({resource:r.id});setQuery('');setChapterFilter('all');clear();};
 const progress=r=><Box className="lb-resource-actions">
   {r.status!=='Completed'&&<MuiButton type="button" disabled={pending} onClick={()=>run({type:'resource',id:r.id,item:{...r,status:'Completed'}})}>Mark as completed</MuiButton>}
   {r.status!=='In progress'&&<MuiButton type="button" disabled={pending} onClick={()=>run({type:'resource',id:r.id,item:{...r,status:'In progress'}})}>{r.status==='Completed'?'Mark as reading':'Start reading'}</MuiButton>}
   <MuiButton type="button" onClick={()=>setAdding(r)}>Edit progress</MuiButton>
 </Box>;
 const resourceCard=r=>{
  const notes=resourceEntries(state,r.id),synced=notes.filter(e=>e.kind==='Highlight'&&e.vault).length;
  return <Paper component="article" elevation={0} key={r.id} aria-label={r.title} data-testid={'library-resource-'+r.id} className="lb-resource-card p-5 rounded-md bg-dark-surface-container-low border border-dark-outline-variant flex flex-col justify-between gap-4 h-full">
   <Box className="flex items-start justify-between gap-2"><Box className="flex items-center gap-2"><MuiIcon baseClassName="material-symbols-outlined" className="w-9 h-9 rounded bg-dark-secondary-container text-dark-on-secondary-container flex items-center justify-center shrink-0 material-symbols-outlined" aria-hidden="true">{r.type==='Book'?'menu_book':'description'}</MuiIcon><Box component="span" className="px-2 py-0.5 rounded bg-dark-surface-container font-label text-label-sm">{r.type}</Box></Box><Box component="span" className={'px-2.5 py-0.5 rounded font-label text-label-sm '+(r.status==='In progress'?'bg-dark-secondary-container text-dark-on-secondary-container':'bg-dark-surface-container text-dark-on-surface-variant')}>{r.status==='Completed'?'Completed':r.status==='In progress'?'Reading':'Queued'}{r.bookmark?' · '+r.bookmark:''}</Box></Box>
   <Box><Typography component="h2" variant="inherit" className="font-headline text-headline-md">{r.title}</Typography><Typography component="p" variant="inherit" className="font-body text-body-sm text-dark-on-surface-variant">{[r.author||r.type,r.length].filter(Boolean).join(" · ")}</Typography></Box>
   {r.bookmark&&<Box className="p-2.5 rounded bg-dark-surface-container border border-dark-outline-variant font-body text-body-sm">Bookmark: {r.bookmark}</Box>}
   {synced>0&&<Box className="p-2.5 rounded bg-dark-surface-container border border-dark-outline-variant font-body text-body-sm">{synced} {synced===1?'highlight':'highlights'} saved to Vault</Box>}
   {progress(r)}
   <Box component="footer" className="flex items-center justify-between gap-2 pt-3 border-t border-dark-outline-variant"><MuiButton type="button" className="px-3 py-1.5 rounded bg-dark-surface-container border border-dark-outline-variant font-label text-label-sm" onClick={()=>open(r)}>Notes ({notes.length})</MuiButton>{r.url&&<MuiLink underline="none" href={r.url} target="_blank" rel="noopener noreferrer" aria-label="Open resource" className="w-8 h-8 rounded bg-dark-surface-container border border-dark-outline-variant flex items-center justify-center"><MuiIcon aria-hidden="true" className="material-symbols-outlined">{'open_in_new'}</MuiIcon></MuiLink>}</Box>
  </Paper>;
 };
 const filtered=all.filter(r=>(status==='All'||r.status===status)&&(format==='All formats'||r.type===format)&&[r.title,r.author,r.type,...(r.tags??[]),...resourceEntries(state,r.id).map(e=>e.body+' '+e.tags.join(' '))].join(' ').toLowerCase().includes(query.toLowerCase())).sort((a,b)=>sort==='Most highlights'?resourceEntries(state,b.id).length-resourceEntries(state,a.id).length:sort==='Shortest read first'?(a.minutes||Infinity)-(b.minutes||Infinity):(resourceEntries(state,b.id)[0]?.updatedAt??'').localeCompare(resourceEntries(state,a.id)[0]?.updatedAt??''));
 const key=resource?(mobile?'mobile_learning_library_notes':'learning_library_notes_highlights'):(mobile?'mobile_learning_library_redesigned':'learning_library_redesigned'),tree=templates[key];
 const cardTemplates=nodes(tree.main,n=>n.tag==='article'),first=cardTemplates[0];
 const editEntry=e=>{setEditing(e.id);setEntryKind(e.kind);setChapter(e.chapter);setBody(e.body);setTags(e.tags.join(', '));setVault(e.vault);setRevision(e.revision);document.getElementById('composer')?.scrollIntoView();document.getElementById('note-body')?.focus();};
 function render(n,k='root',env={}){
  if(typeof n==='string')return n;
  const {tag,attrs={},children=[]}=n;const content=text(n).trim();let p={key:k},inside;
  for(const [name,value]of Object.entries(attrs)){if(name==='style'||name==='checked'||name.startsWith('on'))continue;p[({class:'className',for:'htmlFor',tabindex:'tabIndex',readonly:'readOnly'})[name]||name]=value===null?true:value;}
  if(resource&&tag==='article'&&!env.e)return null;
  if(tag==='main')p.className+=' lb-main';
  if(resource&&['Book summary','Resource context'].includes(attrs['aria-label'])){p.className+=' lb-resource-context';p['data-testid']='library-resource-context';inside=<>{children.map((c,i)=>render(c,k+'-'+i,env))}{progress(resource)}</>;}
  if(!highlights.length&&tag==='div'&&children.some(c=>typeof c==='object'&&c.attrs?.['aria-label']==='Daily highlight recall'))p.className=(p.className??'').replace('lg:grid-cols-3','lg:grid-cols-1');
  if(['Learning resources','Saved resources'].includes(attrs['aria-label'])){if(!highlights.length)p.className=(p.className??'').replace('lg:col-span-2','lg:col-span-1');inside=filtered.length?filtered.map(resourceCard): <Typography component="p" variant="inherit">No resources match these filters.</Typography>;}
  if(attrs['aria-label']==='Daily highlight recall'){if(!highlights.length)return null;const recall=highlights.slice(0,mobile?1:2);inside=<><Typography component="h3" variant="inherit" className="font-title text-title-md">Daily recall</Typography>{recall.map(e=><MuiButton type="submit" key={e.id} className="p-3 rounded border border-dark-outline-variant font-body text-body-sm text-left" onClick={()=>open(all.find(r=>r.id===e.resourceId))}>{e.chapter} · {e.body}</MuiButton>)}{!mobile&&<MuiButton type="submit" className="p-2 rounded bg-dark-secondary-container font-label text-label-md" onClick={()=>navigate('/app/revision')}>Review in Smart Revision</MuiButton>}</>;}
  if(resource&&!env.e){
   if(tag==='h1'&&content==='DDIA Notes')inside=(resource.id==='curated-0'?'DDIA':resource.title.split(' ').slice(0,2).join(' '))+' Notes';
   if(tag==='span'&&/^7 notes/.test(content))inside=entries.length+' notes · '+entries.filter(e=>e.vault).length+' in Vault';
   if((tag==='h1'||tag==='h2')&&content.includes('Designing Data-Intensive'))inside=resource.title;
   if(tag==='span'&&content==='Designing Data-Intensive Applications')inside=resource.title;
   if(content.startsWith('Martin Kleppmann'))inside=(resource.author||resource.type)+' · Bookmark: '+(resource.bookmark||'Not set');
   if(tag==='span'&&content==='Book')inside=resource.type;
   if(tag==='span'&&content.startsWith('Reading •'))inside=resource.status==='Completed'?'Completed':'Reading'+(resource.bookmark?' · '+resource.bookmark:'');
   if(tag==='span'&&/^\d+ notes$/.test(content))inside=entries.length+' notes';
   if(/^\d+ synced to Knowledge Vault$/.test(content))inside=entries.filter(e=>e.vault).length+' synced to Knowledge Vault';
   if(/^\d+ queued in Smart Revision$/.test(content))inside=entries.filter(e=>e.revision).length+' queued in Smart Revision';
  }
  if(['Saved notes and highlights','Saved notes'].includes(attrs['aria-label'])){
   const articles=entries.filter(e=>(chapterFilter==='all'||e.chapter===chapterFilter)&&[e.body,...e.tags].join(' ').toLowerCase().includes(query.toLowerCase())).map(e=>render(cardTemplates[e.kind==='Note'?1:0]||first,e.id,{e}));
   inside=<>{!mobile&&children.filter(c=>typeof c==='object'&&c.tag!=='article').map((c,i)=>render(c,k+'-filter'+i))}{articles.length?articles:<Typography component="p" variant="inherit">No notes yet. Capture your first highlight above.</Typography>}</>;
  }
  if(env.e){const e=env.e;
   if(tag==='blockquote')inside=e.body;
   if(tag==='p'){if(e.kind==='Note')inside=e.body;else return null;}
   if(tag==='span'&&(/^Ch\./.test(content)))inside=e.chapter+(mobile?' · '+e.kind:'');
   if(tag==='span'&&['Highlight','Note'].includes(content))inside=e.kind;
   if(tag==='span'&&(/ago|Yesterday|days ago/.test(content)))inside=new Date(e.updatedAt).toLocaleDateString();
   if(tag==='div'&&children.some(c=>typeof c==='object'&&text(c).startsWith('#')))inside=e.tags.map(t=><Box component="span" key={t} className="font-mono text-mono-sm">#{t} </Box>);
   if(tag==='button'&&/Vault|Revision/.test(content)){const isVault=/Vault/.test(content);p.onClick=()=>run({type:'library-entry',...e,...(isVault?{vault:true}:{revision:true})});inside=isVault?(e.vault?'Synced to Vault':'Sync to Vault'):(e.revision?'In Smart Revision':'Send to Smart Revision');}
   if(attrs['aria-label']==='Edit note')p.onClick=()=>editEntry(e);
   if(attrs['aria-label']==='Delete note')p.onClick=async()=>await confirm('Delete this note and its synced copies?')&&run({type:'library-entry-delete',id:e.id});
  }
  if(resource&&tag==='div'&&children.some(c=>typeof c==='object'&&c.tag==='button'&&(c.attrs?.['data-chapter-filter']||text(c).trim().startsWith('All (')))){inside=['all',...chapters].map(c=><ToggleButton value="toggle" selected={chapterFilter===c} type="submit" key={c} className="px-3 py-1 rounded-full bg-dark-surface-container border border-dark-outline-variant font-label text-label-sm" onClick={()=>setChapterFilter(c)}>{c==='all'?'All chapters':c} ({c==='all'?entries.length:entries.filter(e=>e.chapter===c).length})</ToggleButton>);}
  if(tag==='input'||tag==='textarea'){
    if(attrs.id==='note-body'||attrs['aria-label']==='Note text'){p.value=body;p.onChange=e=>setBody(e.target.value);p.maxLength=6000;p.required=true;}
    else if(attrs.id==='note-tags'){p.value=tags;p.onChange=e=>setTags(e.target.value);}
    else if(attrs.type==='checkbox'){const rev=attrs.id==='smart-revision-toggle';p.checked=rev?revision:vault;p.onChange=e=>rev?setRevision(e.target.checked):setVault(e.target.checked);}
    else {p.value=query;p.onChange=e=>setQuery(e.target.value);}
  }
  if(tag==='select'){
   if(attrs.id==='note-chapter'||attrs['aria-label']==='Chapter'){p.value=chapter;p.onChange=e=>setChapter(e.target.value);inside=chapters.map(c=><option key={c}>{c}</option>);}
   else if(attrs['aria-label']==='Filter by format'){p.value=format;p.onChange=e=>setFormat(e.target.value);inside=['All formats',...new Set(all.map(r=>r.type))].map(c=><option key={c}>{c}</option>);}
   else {p.value=sort;p.onChange=e=>setSort(e.target.value);}
  }
  if(tag==='form'){p.onSubmit=e=>{e.preventDefault();save();};p.onReset=e=>{e.preventDefault();clear();};p.onKeyDown=e=>{if((e.ctrlKey||e.metaKey)&&e.key==='Enter'){e.preventDefault();save();}};}
  if(tag==='button'&&!env.r&&!env.e){
   if(content==='+ Note')p.onClick=()=>document.getElementById('composer')?.scrollIntoView();
   if(/Add resource|\+ Add/.test(content))p.onClick=()=>setAdding(true);
   if(attrs['data-entry-type']){p.onClick=()=>setEntryKind(attrs['data-entry-type']);p['aria-pressed']=entryKind===attrs['data-entry-type'];}
   if(/Save note/.test(content)){p.disabled=pending;if(mobile)p.onClick=save;}
   if(content.includes('Sync all'))p.onClick=()=>run({type:'library-sync',resourceId:resource.id});
   if(/^(All|Reading now|Reading|Queued|Completed|Done) \(\d+\)$/.test(content)&&!resource){const st=content.startsWith('All')?'All':/Reading/.test(content)?'In progress':content.startsWith('Queued')?'Not started':'Completed';inside=content.replace(/\(\d+\)/,'('+(st==='All'?all.length:all.filter(r=>r.status===st).length)+')');p.onClick=()=>setStatus(st);p['aria-pressed']=status===st;}
   if(attrs['data-chapter-filter']||resource&&/^All \(\d+\)$|^Ch\. .* \(\d+\)$/.test(content)){if(attrs['data-chapter-filter']==='all'||content.startsWith('All')){inside='All chapters ('+entries.length+')';p.onClick=()=>setChapterFilter('all');}else return null;}
  }
  if(tag==='a'&&!env.r&&attrs.href?.startsWith('#')){p.href='#';p.onClick=e=>{e.preventDefault();if(/library|back/.test(attrs.href))setParams({});else document.getElementById('composer')?.scrollIntoView();};}
  if(tag==='span'&&/^\d+ highlights synced to Vault$/.test(content)){if(!syncedHighlights.length)return null;inside=syncedHighlights.length+' highlights synced to Vault';}
  if(tag==='nav')return null;
  const contentNodes = inside ?? children.map((child, index) => render(child, k + '-' + index, env));
  const { key, ...props } = p;
  if (tag === 'button') {
    const { 'aria-pressed': pressed, ...buttonProps } = props;
    return pressed == null
      ? <MuiButton key={key} type={props.type || 'submit'} {...buttonProps}>{contentNodes}</MuiButton>
      : <ToggleButton key={key} value="filter" selected={pressed} {...buttonProps}>{contentNodes}</ToggleButton>;
  }
  if (tag === 'textarea' || tag === 'input') {
    const { 'aria-label': label, maxLength, type, id, ...inputProps } = props;
    const slotProps = { input: { 'aria-label': label, maxLength, id } };
    if (type === 'checkbox') return <Checkbox key={key} size="small" slotProps={slotProps} {...inputProps} />;
    return <InputBase key={key} type={type} multiline={tag === 'textarea'} slotProps={slotProps} {...inputProps} />;
  }
  if (tag === 'select') {
    const { 'aria-label': label, id, ...selectProps } = props;
    return <NativeSelect key={key} disableUnderline inputProps={{ id, 'aria-label': label }} {...selectProps}>{contentNodes}</NativeSelect>;
  }
  if (tag === 'a') return <MuiLink key={key} underline="none" {...props}>{contentNodes}</MuiLink>;
  if (tag === 'label') return <FormLabel key={key} component="label" {...props}>{contentNodes}</FormLabel>;
  if (tag === 'article') return <Paper key={key} component="article" elevation={0} {...props}>{contentNodes}</Paper>;
  if (props.className?.includes('material-symbols-outlined')) return <MuiIcon aria-hidden="true" key={key} {...props}>{contentNodes}</MuiIcon>;
  if (/^h[1-6]$|^p$|^blockquote$/.test(tag)) return <Typography key={key} component={tag} variant="inherit" {...props}>{contentNodes}</Typography>;
  if (tag === 'option') return <option key={key} {...props}>{contentNodes}</option>;
  return <Box key={key} component={tag} {...props}>{contentNodes}</Box>;
 }
 if(adding===true)return <AddLibraryResource onClose={()=>setAdding(false)}/>;
 return <Box id="library-design" className="bg-dark-surface text-dark-on-surface font-body">{error ? <Alert severity="error" className="error">{error}</Alert> : null}{mobile&&render(tree.header,'header')}{render(tree.main,'main')}{adding&&<MuiDialog open disablePortal onClose={() => setAdding(false)} slotProps={{ paper: { "aria-label": "Reading progress", className: "lb-dialog" } }}><Box component="form" onSubmit={async e=>{e.preventDefault();const f=Object.fromEntries(new FormData(e.currentTarget));const result=await run({type:'resource',id:adding.id,item:{...adding,...f,chapters:f.chapters.split(',').map(c=>c.trim()).filter(Boolean)}});if(result)setAdding(false);}}><Typography component="h2" variant="inherit">Reading progress</Typography>{['title','author','type','url','bookmark','chapters'].map(field=><FormLabel component="label" key={field}>{field}<InputBase name={field} required={['title','type'].includes(field)} defaultValue={Array.isArray(adding[field])?adding[field].join(', '):adding[field]||''} /></FormLabel>)}<FormLabel component="label">Status<NativeSelect disableUnderline name="status" defaultValue={adding.status||'Not started'}>{['Not started','In progress','Completed'].map(s=><option key={s}>{s}</option>)}</NativeSelect></FormLabel><MuiButton type="button" onClick={()=>setAdding(false)}>Cancel</MuiButton>{error ? <Alert severity="error" className="error">{error}</Alert> : null}<MuiButton type="submit" disabled={pending}>Save resource</MuiButton></Box></MuiDialog>}</Box>;
}
