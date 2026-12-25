import {library} from './catalog.js';
export function libraryResources(state){
 const metadata={0:{author:'Martin Kleppmann',chapters:['Ch. 1-2: Foundations','Ch. 3: Storage & Retrieval','Ch. 5: Replication','Ch. 6: Partitioning','Ch. 7: Transactions']},2:{author:'Bryant & O’Hallaron'},4:{author:'react.dev'},5:{author:'PostgreSQL Docs'}};
 return [...library.map(([title,type,url],i)=>({id:'curated-'+i,title,type,url,status:'Not started',notes:'',...(metadata[i]??{}),...state.resources.find(r=>r.id==='curated-'+i)})),...state.resources.filter(r=>!r.id.startsWith('curated-'))];
}
export const resourceEntries=(state,id)=>(state.libraryEntries??[]).filter(e=>e.resourceId===id).sort((a,b)=>b.updatedAt.localeCompare(a.updatedAt));
export const resourceFormats=['Book','Documentation','Engineering Paper','Talk / Course'];
export const readingStatuses={'Not started':'Queued for later','In progress':'Reading now',Completed:'Already completed'};
export const blankResource=()=>({title:'',author:'',url:'',type:'Book',status:'Not started',length:'',bookmark:'',tags:''});
export function resourceDraftItem(form){
 const tags=[...new Set(form.tags.split(',').map(t=>t.trim()).filter(Boolean))];
 return {...form,tags,chapters:[],minutes:0};
}
export function savedResourceImports(state,articles=[]){
 const stories=[...articles,...Object.entries(state.articles??{}).filter(([,flags])=>flags.saved&&flags.story).map(([id,flags])=>({...flags.story,id}))];
 const items=stories.filter(a=>state.articles?.[a.id??a._id]?.saved&&/^https?:\/\//i.test(a.url??'')).map(a=>({id:'feed-'+(a.id??a._id),title:a.title,url:a.url,author:a.author||a.source||'',type:'Documentation',source:'Tech Feed'}));
 for(const name of state.repos??[])if(/^[\w.-]+\/[\w.-]+$/.test(name))items.push({id:'repo-'+name,title:name.split('/')[1],url:'https://github.com/'+name,author:name.split('/')[0],type:'Documentation',source:'GitHub'});
 return items.filter((item,index)=>item.title&&items.findIndex(other=>other.url===item.url)===index).slice(0,20);
}
