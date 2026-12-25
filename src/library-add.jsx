import React,{useEffect,useRef,useState} from 'react';
import {ArrowLeft,BookOpen,FileText,Video,Plus,Download,GitFork,Newspaper} from 'lucide-react';
import {api,useApp,useRemote} from './ui.jsx';
import {blankResource,readingStatuses,resourceDraftItem,resourceFormats,savedResourceImports} from '../shared/learning-library.js';
import './library-add.css';
const icons=[BookOpen,FileText,FileText,Video];
export default function AddLibraryResource({onClose}){
 const {state,user,act,pending}=useApp(),[form,setForm]=useState(blankResource),[error,setError]=useState(''),[fetching,setFetching]=useState(false);
 const request=useRef(null);
 const remote=useRemote(user?'/library/imports':null,{revision:user?.id}),imports=user?(remote.data?.items??[]):savedResourceImports(state);
 useEffect(()=>()=>request.current?.abort(),[]);
 const change=(key,value)=>{if(key==='url'){request.current?.abort();setFetching(false);}setForm(f=>({...f,[key]:value}));};
 const fetchDetails=async()=>{
  request.current?.abort();const controller=new AbortController();request.current=controller;const before={...form};setFetching(true);setError('');
  try{const data=await api('/library/metadata?url='+encodeURIComponent(form.url),{signal:controller.signal});if(!controller.signal.aborted)setForm(f=>({...f,...Object.fromEntries(Object.entries(data).filter(([key,value])=>['title','author','type'].includes(key)&&value&&f[key]===before[key]))}));}
  catch(e){if(!controller.signal.aborted)setError(e.message);}finally{if(request.current===controller)setFetching(false);}
 };
 const save=async e=>{e?.preventDefault();if(pending)return;setError('');try{await act({type:'resource',item:resourceDraftItem(form)});onClose();}catch(e){setError(e.message);}};
 const field=(name,label,placeholder,maxLength=150)=><label className={'la-field la-'+name}>{name==='length'?<><span className="la-label-wide">{label}</span><span className="la-label-short">Length</span></>:label}<input name={name} aria-label={label} value={form[name]} required={name==='title'} maxLength={maxLength} type={name==='url'?'url':'text'} placeholder={placeholder} onChange={e=>change(name,e.target.value)}/></label>;
 const importItem=item=>{request.current?.abort();setFetching(false);setForm({...blankResource(),...Object.fromEntries(['title','author','url','type'].map(key=>[key,item[key]||'']))});setError('');};
 return <main className="library-add" aria-label="Add resource to library">
  <header className="la-heading"><button className="la-mobile-back" onClick={onClose} aria-label="Back to library"><ArrowLeft size={20}/></button><div><h1>Add resource <span>to library</span></h1><p>Save a book, engineering paper, or documentation link to track your reading progress and capture notes.</p></div><button className="la-mobile-save" form="library-add-form" disabled={pending}>Save</button></header>
  <div className="la-layout"><form id="library-add-form" className="la-form" onSubmit={save}>
   <fieldset className="la-formats"><legend><span className="la-label-wide">Resource format</span><span className="la-label-short">Format</span></legend><div>{resourceFormats.map((format,i)=>{const Icon=icons[i];return <button type="button" key={format} aria-pressed={form.type===format} onClick={()=>change('type',format)}><Icon size={16}/><span className="la-format-full">{format}</span><span className="la-format-short">{['Book','Docs','Paper','Video'][i]}</span></button>;})}</div></fieldset>
   <div className="la-autofill"><label htmlFor="library-url">Paste URL to auto-fill <span>(optional)</span></label><div><input id="library-url" aria-label="Resource URL" type="url" maxLength={1000} placeholder="https://..." value={form.url} onChange={e=>change('url',e.target.value)}/><button type="button" disabled={fetching||!form.url.trim()} onClick={fetchDetails}><Download size={16}/>{fetching?'Fetching…':'Fetch'}</button></div></div>
   <div className="la-details">{field('title','Title','e.g. Designing Data-Intensive Applications')}{field('author','Author or source','e.g. Martin Kleppmann')}{field('length','Length (chapters or est. time)','e.g. 12 chapters or ~4 hrs',100)}<label className="la-field la-status">Reading status<select value={form.status} onChange={e=>change('status',e.target.value)}>{Object.entries(readingStatuses).map(([value,label])=><option key={value} value={value}>{label}</option>)}</select></label>{field('bookmark','Starting chapter / bookmark','e.g. Ch. 1: Storage Engines')}{field('tags','Topic tags','e.g. system-design, storage, networking',1200)}<p className="la-tag-help">Separate tags with commas.</p></div>
   {error&&<p role="alert" className="la-error">{error}</p>}
   <footer className="la-actions"><button type="button" onClick={onClose}>Cancel</button><button className="la-primary" disabled={pending}><Plus size={16}/>{pending?'Adding…':'Add to library'}</button></footer>
  </form>
  <aside className="la-aside"><section className="la-preview"><h2>Library card preview</h2><article><div><span className="la-preview-icon"><BookOpen size={20}/></span><span>{form.type}</span><span className="la-preview-status">{form.status==='Not started'?'Queued':form.status==='In progress'?'Reading':'Completed'}</span></div><h3>{form.title.trim()||'Your resource title'}</h3><p>{[form.author.trim()||'Author or source',form.length.trim()].filter(Boolean).join(' · ')}</p>{form.bookmark&&<p>{form.bookmark}</p>}</article></section>
  <section className="la-imports"><header><h2><span className="la-label-wide">Quick import from DevOrbit</span><span className="la-label-short">Import from saved</span></h2><span className="la-label-wide">Saved items</span></header><p>Start from something you already saved in Feed or GitHub.</p>{remote.loading&&<p role="status">Loading saved items…</p>}{remote.error&&<div role="alert"><p>{remote.error}</p><button type="button" onClick={remote.refresh}>Retry</button></div>}{!remote.loading&&!remote.error&&!imports.length&&<p>Your saved Feed articles and GitHub repositories will appear here.</p>}{imports.map(item=><button key={item.id} type="button" onClick={()=>importItem(item)}><span className="la-import-icon">{item.source==='GitHub'?<GitFork size={18}/>:<Newspaper size={18}/>}</span><span><strong>{item.title}</strong><small>{item.source} · {item.author}</small></span><Plus size={20}/></button>)}</section></aside></div>
  <div className="la-mobile-dock"><button className="la-primary" form="library-add-form" disabled={pending}><Plus size={18}/>{pending?'Adding…':'Add to Learning Library'}</button></div>
 </main>;
}
