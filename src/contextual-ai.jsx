import {Suspense,lazy,useEffect,useRef,useState} from 'react';
import {Link} from 'react-router-dom';
import {Sparkles,Lock,X,ArrowUp,Bookmark,Zap} from 'lucide-react';
import {api,useApp,useRemote} from './ui.jsx';
import {aiNote,aiCard} from '../shared/contextual-ai.js';
import {safeURL} from '../shared/model.js';
import './contextual-ai.css';
import {CreditBalance} from './ai-credits.jsx';
const Markdown=lazy(()=>import('react-markdown'));
const markdown={a:({href,children})=>safeURL(href)?<a href={safeURL(href)} target="_blank" rel="noopener noreferrer">{children}</a>:<span>{children}</span>};

export default function ContextualAI({article,prose,content,onPanelChange,takeaways=[],next=[],queue=[]}){
 const {act,user,notify}=useApp(),access=useRemote('/article-ai/access',{revision:user?.id});
 const [open,setOpen]=useState(false),[selection,setSelection]=useState(''),[question,setQuestion]=useState(''),[messages,setMessages]=useState([]),[busy,setBusy]=useState(false),[error,setError]=useState(''),[toolbar,setToolbar]=useState(null);
 const request=useRef(null),scope=useRef(0),marked=useRef(null),panel=useRef(null),chosen=useRef('');
 const [tab,setTab]=useState('ai');
 const show=value=>{if(!value){request.current?.abort();setBusy(false);}setOpen(value);if(value)setTab('ai');onPanelChange?.(value);};
 useEffect(()=>{if(open)access.refresh();},[open,user?.id]);
 useEffect(()=>{if(!open)return;const update=()=>{if(!document.hidden)access.refresh();};window.addEventListener('focus',update);return()=>window.removeEventListener('focus',update);},[open]);
 const select=(value,node,rect)=>{
  value=value.trim().slice(0,3000);if(value.length<3)return;
  if(chosen.current===value){if(rect)setToolbar({top:Math.max(74,rect.top-42),left:Math.max(12,Math.min(innerWidth-320,rect.left))});return;}
  chosen.current=value;
  request.current?.abort();scope.current++;setBusy(false);setError('');setSelection(value);setMessages([]);setQuestion('');
  marked.current?.classList.remove('ar-context-selected');node?.classList.add('ar-context-selected');marked.current=node;
  if(rect)setToolbar({top:Math.max(74,rect.top-42),left:Math.max(12,Math.min(innerWidth-320,rect.left))});
 };
 useEffect(()=>{
  const root=prose.current;if(!root)return;
  const choose=event=>{
   if(event.target.closest('a,button,input,textarea'))return;
   const selected=window.getSelection();const node=event.target.closest('p,pre,blockquote,li,h2,h3');
   if(selected&&!selected.isCollapsed&&root.contains(selected.anchorNode)&&root.contains(selected.focusNode)){
    select(selected.toString(),node,selected.getRangeAt(0).getBoundingClientRect());
   }else if(node&&root.contains(node))select(node.innerText,node,node.getBoundingClientRect());
  };
  const keyboard=event=>{if(event.key==='Enter'&&event.target.matches('[data-context-block]'))choose(event);};
  const selectionChanged=()=>{
   const value=window.getSelection();
   if(!value||value.isCollapsed||!root.contains(value.anchorNode)||!root.contains(value.focusNode))return;
   const anchor=value.anchorNode.nodeType===1?value.anchorNode:value.anchorNode.parentElement;
   select(value.toString(),anchor.closest('p,pre,blockquote,li,h2,h3'),value.getRangeAt(0).getBoundingClientRect());
  };
  root.addEventListener('mouseup',choose);root.addEventListener('touchend',choose);root.addEventListener('keyup',keyboard);document.addEventListener('selectionchange',selectionChanged);
  root.querySelectorAll('p,pre,blockquote,li').forEach(node=>{node.tabIndex=0;node.dataset.contextBlock='true';});
  return()=>{root.removeEventListener('mouseup',choose);root.removeEventListener('touchend',choose);root.removeEventListener('keyup',keyboard);document.removeEventListener('selectionchange',selectionChanged);marked.current?.classList.remove('ar-context-selected');};
 },[article.id,content]);
 useEffect(()=>()=>{request.current?.abort();scope.current++;},[]);
 useEffect(()=>{const close=e=>{if(e.key==='Escape'){show(false);setToolbar(null);}};document.addEventListener('keydown',close);return()=>document.removeEventListener('keydown',close);},[]);
 const ask=async(mode='ask',prompt=question)=>{
  show(true);setToolbar(null);setError('');
  if(!access.data?.pro||busy)return;
  if(!(access.data?.credits?.remaining>0)){setError('No AI credits remaining for this month.');return;}
  if(selection.length<3){setError('Select a passage or click a paragraph first.');return;}
  if(!prompt.trim()){setError('Enter a question about this passage.');return;}
  request.current?.abort();const controller=new AbortController();request.current=controller;const token=scope.current;
  const last=messages.at(-1);setBusy(true);
  try{
   const result=await api('/article-ai',{method:'POST',signal:controller.signal,data:{articleId:article.id,selection,question:prompt,mode,...(last?{previous:{question:last.question.slice(0,400),answer:last.answer.slice(0,1000)}}:{})}});
   if(scope.current!==token||controller.signal.aborted)return;
   setMessages(items=>[...items,{id:crypto.randomUUID(),question:prompt,answer:result.answer,block:result.grounding.block}]);setQuestion('');
  }catch(e){if(!controller.signal.aborted){setError(e.message);access.refresh();}}finally{access.refresh();if(scope.current===token)setBusy(false);}
 };
 const save=async(message,card=false)=>{
  setError('');try{const id='ai-'+article.id+'-'+message.id;const result=await act(card?aiCard(article,selection,message.question,message.answer):aiNote(article,selection,message.question,message.answer,id));setMessages(items=>items.map(m=>m.id===message.id?{...m,[card?'cardId':'noteId']:result.id}:m));notify(card?'Flashcard queued in Smart Revision.':'AI explanation saved to Vault.');}catch(e){setError(e.message);}
 };
 const highlight=async()=>{try{await act(aiNote(article,selection,'',''));notify('Highlight saved to Vault.');}catch(e){setError(e.message);show(true);}};
 const clear=()=>{request.current?.abort();scope.current++;chosen.current='';marked.current?.classList.remove('ar-context-selected');marked.current=null;window.getSelection()?.removeAllRanges();setSelection('');setMessages([]);setBusy(false);setToolbar(null);setError('');};
 return <>
 {!open&&<button className="ca-hanger" onClick={()=>show(true)} aria-label="Ask AI"><Sparkles size={20}/><span>Ask AI</span></button>}
 {toolbar&&selection&&<div className="ca-selection-toolbar" style={toolbar} role="toolbar" aria-label="Selected passage actions"><button onClick={()=>{show(true);setToolbar(null);}}><Sparkles size={13}/>{access.data?.pro?'Ask DevOrbit AI':'Ask AI · PRO'}</button>{access.data?.pro?<><button onClick={()=>ask('explain','Explain this passage in simple terms. Use an example.')}>Explain</button><button onClick={()=>ask('quiz','Quiz me on the selected passage.')}>Quiz me</button></>:<button onClick={highlight}><Bookmark size={13}/>Save highlight</button>}</div>}
 {open&&<section className="ca-panel" ref={panel} aria-label="Ask AI on selection"><nav aria-label="Reading companion views"><button aria-pressed={tab==='ai'} onClick={()=>setTab('ai')}>✧ Ask AI</button><button aria-pressed={tab==='takeaways'} onClick={()=>setTab('takeaways')}>Takeaways</button><button aria-pressed={tab==='next'} onClick={()=>setTab('next')}>Next ({next.length})</button></nav><header><h2>{tab==='ai'?(access.data?.pro?<Sparkles size={17}/>:<Lock size={17}/>):null} {tab==='ai'?(access.data?.pro?'Ask on selection':'Unlock Contextual AI'):tab==='takeaways'?'Key takeaways':'Next in Tech Feed'}</h2><button aria-label="Close AI panel" onClick={()=>show(false)}><X size={18}/></button></header>
 {tab!=='ai'?<div className="ca-scroll">{tab==='takeaways'?<ul>{takeaways.map((t,i)=><li key={i}>{t}</li>)}{!takeaways.length&&<li>No takeaways are available for this article.</li>}</ul>:next.length?next.map(item=><Link key={item.id} to={'/app/feed/'+item.id} state={{article:item,queue,fromFeed:true}}>{item.title}</Link>):<p>You’re up to date with this reading queue.</p>}</div>:<>
 <div className="ca-scroll">
 <CreditBalance credits={access.data?.credits}/>
 <button onClick={access.refresh}>Refresh credits</button>
 {selection&&<button onClick={clear}>Clear</button>}
 {access.loading&&!access.data?<p role="status">Checking Pro access…</p>:access.error?<p role="alert">{access.error}<button onClick={access.refresh}>Retry</button></p>:!access.data?.pro?<><div className="ca-context"><small>Selected passage</small><blockquote>{selection||'Highlight any paragraph or code snippet to ask context-locked questions.'}</blockquote></div><ul><li>Ask questions grounded in your selected passage.</li><li>Turn AI explanations into Smart Revision flashcards.</li><li>Save article Q&amp;A to your Knowledge Vault.</li></ul><p>Contextual AI requires a Pro account with available credits. Contact your administrator for access.</p>{!user&&<Link to="/login">Sign in</Link>}</>:<><div className="ca-context"><small>Selected passage · Context-locked</small><blockquote>{selection||'Click a paragraph, select text, or click a code snippet to begin.'}</blockquote></div>{!access.data.configured&&<p role="alert">Cloudflare AI is not configured on this server.</p>}
 {messages.map(m=><div className="ca-turn" key={m.id}><p className="ca-question">{m.question}</p><article className="ca-answer"><header><small>✧ DevOrbit AI</small><small>{m.block?'Grounded in passage '+m.block:'Grounded in selection'}</small></header><div><Suspense fallback={<p>{m.answer}</p>}><Markdown components={markdown}>{m.answer}</Markdown></Suspense></div><footer><button disabled={!!m.noteId} onClick={()=>save(m)}><Bookmark size={13}/>{m.noteId?'Saved to Vault':'Save to Vault'}</button><button disabled={!!m.cardId} onClick={()=>save(m,true)}><Zap size={13}/>{m.cardId?'In Smart Revision':'Turn into drill'}</button></footer></article></div>)}
 {busy&&<div className="ca-answer" role="status"><p>✧ Generating response…</p><p>Using your selected passage as context.</p><button onClick={()=>{request.current?.abort();setBusy(false);}}>Stop generating</button></div>}
 {!busy&&selection&&<div className="ca-suggestions"><button disabled={!access.data.configured||!(access.data.credits?.remaining>0)} onClick={()=>ask('explain','Explain this passage in simple terms.')}>Explain simply</button><button disabled={!access.data.configured||!(access.data.credits?.remaining>0)} onClick={()=>ask('quiz','Quiz me on this passage.')}>Quiz me</button><button disabled={!access.data.configured||!(access.data.credits?.remaining>0)} onClick={()=>ask('ask','Give an example and explain a trade-off.')}>Example &amp; trade-off</button></div>}
 </>}
 {error&&<p role="alert">{error}</p>}
 </div>
 {access.data?.pro&&<form onSubmit={e=>{e.preventDefault();ask();}}><input aria-label="Ask about the selected passage" placeholder={messages.length?'Ask a follow-up…':'Ask about the selected passage…'} value={question} onChange={e=>setQuestion(e.target.value)} maxLength={1000}/><button className="ca-primary" aria-label="Send question" disabled={busy||!selection||!question.trim()||!access.data.configured||!(access.data.credits?.remaining>0)}><ArrowUp size={18}/></button></form>}
 </>}
 </section>}
 </>;
}
