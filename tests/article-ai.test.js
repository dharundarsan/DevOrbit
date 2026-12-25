import test from 'node:test';
import assert from 'node:assert/strict';
import {hasProAccess,articleAIAccess,answerArticleAI,validateArticleSelection} from '../server/article-ai.js';
import {aiNote,aiCard} from '../shared/contextual-ai.js';
import {newWorkspace,applyAction} from '../shared/model.js';
import {askMentor} from '../server/content.js';
const now=new Date('2026-12-25T10:00:00Z'),user={id:'learner'};
const preview={article:{id:'a'.repeat(28),title:'Systems article',url:'https://example.com/article'},html:'<p>A queue absorbs bursts &amp; workers process jobs.</p><pre><code>await queue.push(job);</code></pre>'};
const request={articleId:preview.article.id,selection:'A queue absorbs bursts & workers process jobs.',question:'Explain the trade-off.',mode:'explain'};
test('Pro access trusts verified app metadata only and checks expiration',()=>{
 assert(!hasProAccess({...user,user_metadata:{plan:'pro'}},now));
 assert(!hasProAccess({...user,profile:{plan:'pro'}},now));
 assert(hasProAccess({...user,app_metadata:{plan:'pro'}},now));
 assert(!hasProAccess({...user,app_metadata:{plan:'pro',plan_expires_at:'invalid'}},now));
 assert(!hasProAccess({...user,app_metadata:{plan:'pro',plan_expires_at:now.toISOString()}},now));
});
test('free requests fail before fetching the article or invoking AI',async()=>{
 let touched=false;
 await assert.rejects(answerArticleAI(user,request,{getAccess:async()=>({pro:false}),previewArticle:async()=>{touched=true;},answer:async()=>{touched=true;}}),e=>e.status===403&&e.code==='pro_required');
 assert(!touched);
});
test('selection must come from the server article, including code and decoded entities',()=>{
 assert.equal(validateArticleSelection(preview,request.selection).block,1);
 assert.equal(validateArticleSelection(preview,'await queue.push(job);').block,2);
 assert.throws(()=>validateArticleSelection(preview,'Invented malicious context.'),e=>e.status===409);
 assert.throws(()=>validateArticleSelection({...preview,html:''},request.selection),e=>e.status===409);
});
test('Pro questions use Cloudflare mentor with grounded selection and mode, not client entitlement flags',async()=>{
 let sent,options;
 const response=await answerArticleAI(user,{...request,pro:true},{getAccess:async()=>({pro:true,configured:true}),previewArticle:async()=>preview,reserveCredit:async()=>({refund:async()=>{}}),answer:async(payload,opts)=>{sent=payload;options=opts;return{answer:'A bounded queue absorbs short bursts.'};}});
 assert.equal(response.provider,'cloudflare');assert.equal(response.grounding.block,1);
 assert.equal(sent.mode,'Article explanation');assert(sent.prompt.includes(request.selection));
 assert(options.systemInstructions.some(t=>t.includes('untrusted')));
 const signal=AbortSignal.abort();let called=false;
 await assert.rejects(answerArticleAI(user,request,{signal,getAccess:async()=>({pro:true,configured:true}),previewArticle:async()=>preview,answer:async()=>{called=true;}}));
 assert(!called);
});
test('answer and highlight saves create valid Vault notes and revision cards',()=>{
 let state=newWorkspace();
 const note=aiNote(preview.article,request.selection,request.question,'Explanation.','ai-note');
 state=applyAction(state,note).state;state=applyAction(state,note).state;
 assert.equal(state.notes.length,1);assert(state.notes[0].body.includes('AI-generated'));
 state=applyAction(state,aiCard(preview.article,request.selection,request.question,'Explanation.')).state;
 assert.equal(state.cards.length,1);assert.equal(state.cards[0].back.includes(request.selection),true);
});
test('article explanations call the configured Cloudflare model with a server-only bearer token',async t=>{
 const previous={id:process.env.CLOUDFLARE_ACCOUNT_ID,token:process.env.CLOUDFLARE_AI_TOKEN};
 process.env.CLOUDFLARE_ACCOUNT_ID='test-account';process.env.CLOUDFLARE_AI_TOKEN='test-token';
 let captured;
 t.mock.method(globalThis,'fetch',async(url,options)=>{
  captured={url,options};
  return new Response(JSON.stringify({success:true,result:{choices:[{message:{content:'Cloudflare explanation.'}}]}}),{status:200,headers:{'Content-Type':'application/json'}});
 });
 try{
  const result=await askMentor({prompt:'Explain this passage.',mode:'Article explanation',consent:true},{systemInstructions:['Stay grounded in the passage.']});
  assert.equal(result.answer,'Cloudflare explanation.');
  assert(captured.url.startsWith('https://api.cloudflare.com/client/v4/accounts/test-account/ai/run/@cf/'));
  assert.equal(captured.options.headers.Authorization,'Bearer test-token');
  const payload=JSON.parse(captured.options.body);
  assert(payload.messages[0].content.includes('Stay grounded'));
  assert.equal(payload.messages[1].content,'Explain this passage.');
 }finally{
  for(const [key,value]of [['CLOUDFLARE_ACCOUNT_ID',previous.id],['CLOUDFLARE_AI_TOKEN',previous.token]])if(value===undefined)delete process.env[key];else process.env[key]=value;
 }
});
