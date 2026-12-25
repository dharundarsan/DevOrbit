import {library} from './catalog.js';
export function libraryResources(state){
 const metadata={0:{author:'Martin Kleppmann',chapters:['Ch. 1-2: Foundations','Ch. 3: Storage & Retrieval','Ch. 5: Replication','Ch. 6: Partitioning','Ch. 7: Transactions']},2:{author:'Bryant & O’Hallaron'},4:{author:'react.dev'},5:{author:'PostgreSQL Docs'}};
 return [...library.map(([title,type,url],i)=>({id:'curated-'+i,title,type,url,status:'Not started',notes:'',...(metadata[i]??{}),...state.resources.find(r=>r.id==='curated-'+i)})),...state.resources.filter(r=>!r.id.startsWith('curated-'))];
}
export const resourceEntries=(state,id)=>(state.libraryEntries??[]).filter(e=>e.resourceId===id).sort((a,b)=>b.updatedAt.localeCompare(a.updatedAt));
