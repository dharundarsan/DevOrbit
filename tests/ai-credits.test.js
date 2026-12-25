import test from 'node:test';
import assert from 'node:assert/strict';
import {articleAIAccess,creditAllowance,creditPeriod,readAICredits,reserveAICredit,answerArticleAI} from '../server/article-ai.js';
const now=new Date('2026-12-25T10:00:00Z');
const user={id:'learner',app_metadata:{plan:'pro',ai_monthly_credits:2}};
function memory(){
 const rows=new Map();
 return {rows,collection:()=>({
  findOne:async({_id})=>structuredClone(rows.get(_id)??null),
  updateOne:async({_id},change,{upsert}={})=>{
   let row=rows.get(_id);
   if(!row&&!upsert)return;
   if(!row){row={_id,...change.$setOnInsert};rows.set(_id,row);}
   for(const [key,value]of Object.entries(change.$inc??{}))row[key]=(row[key]??0)+value;
  },
  findOneAndUpdate:async({_id,remaining},change)=>{
   const row=rows.get(_id);
   if(!row||row.remaining<remaining.$gte)return null;
   for(const [key,value]of Object.entries(change.$inc))row[key]+=value;
   return structuredClone(row);
  },
 })};
}
test('credit balances initialize once and only server-owned Pro metadata grants access',async()=>{
 const db=memory(),opts={db,now,configured:true};
 assert.equal((await articleAIAccess(user,opts)).credits.remaining,2);
 await reserveAICredit(user,{db,now});
 const result=await articleAIAccess(user,opts);
 assert.deepEqual([result.credits.total,result.credits.used,result.credits.remaining],[2,1,1]);
 await articleAIAccess(user,opts);assert.equal((await readAICredits(user,{db,now})).remaining,1);
 const free=await articleAIAccess({id:'forged',user_metadata:{plan:'pro',ai_monthly_credits:999},profile:{plan:'pro'}},opts);
 assert.equal(free.pro,false);assert.equal(free.credits.total,0);
 assert.equal(Object.keys(result).some(k=>/price|payment|checkout|trial/i.test(k)),false);
 assert.equal(creditAllowance({...user,app_metadata:{plan:'pro',ai_monthly_credits:-1}}),100);
});
test('concurrent requests cannot exceed credits; refunds are safe to repeat',async()=>{
 const db=memory(),opts={db,now};
 const results=await Promise.allSettled(Array.from({length:10},()=>reserveAICredit(user,opts)));
 const accepted=results.filter(r=>r.status==='fulfilled');
 assert.equal(accepted.length,2);
 assert(results.filter(r=>r.status==='rejected').every(r=>r.reason.code==='ai_credits_exhausted'));
 assert.equal((await readAICredits(user,opts)).remaining,0);
 await Promise.all([accepted[0].value.refund(),accepted[0].value.refund()]);
 assert.deepEqual([(await readAICredits(user,opts)).used,(await readAICredits(user,opts)).remaining],[1,1]);
});
test('credits reset by UTC calendar month and are isolated by account',async()=>{
 const db=memory();await reserveAICredit(user,{db,now});
 assert.equal((await readAICredits({...user,id:'other'},{db,now})).remaining,2);
 assert.deepEqual(creditPeriod(new Date('2026-12-31T23:59:59Z')),{period:'2026-12',resetAt:'2027-01-01T00:00:00.000Z'});
 assert.equal((await readAICredits(user,{db,now:new Date('2027-01-01T00:00:00Z')})).remaining,2);
 assert.equal((await readAICredits(user,{db,now})).remaining,1);
});
test('successful replies consume one credit; errors, empty replies and cancellation refund it',async()=>{
 const db=memory(),opts={db,now};
 const article={id:'a'.repeat(28),title:'Queue',url:'https://example.com'};
 const payload={articleId:article.id,selection:'Queues absorb bursts.',question:'Explain this.'};
 const deps={getAccess:()=>articleAIAccess(user,{...opts,configured:true}),previewArticle:async()=>({article,html:'<p>Queues absorb bursts.</p>'}),reserveCredit:()=>reserveAICredit(user,opts)};
 await answerArticleAI(user,payload,{...deps,answer:async()=>({answer:'Success.'})});
 assert.equal((await readAICredits(user,opts)).remaining,1);
 await assert.rejects(answerArticleAI(user,payload,{...deps,answer:async()=>{throw new Error('upstream failed');}}),/failed/);
 assert.equal((await readAICredits(user,opts)).remaining,1);
 await assert.rejects(answerArticleAI(user,payload,{...deps,answer:async()=>({answer:' '})}),/empty/);
 assert.equal((await readAICredits(user,opts)).remaining,1);
 const controller=new AbortController();
 await assert.rejects(answerArticleAI(user,payload,{...deps,signal:controller.signal,answer:async()=>{controller.abort();return{answer:'Stopped.'};}}));
 assert.equal((await readAICredits(user,opts)).remaining,1);
 await assert.rejects(answerArticleAI(user,{...payload,selection:'Forged passage'},{...deps,answer:async()=>({answer:'unexpected'})}),/no longer/);
 assert.equal((await readAICredits(user,opts)).remaining,1);
 await answerArticleAI(user,payload,{...deps,answer:async()=>({answer:'Last reply.'})});
 let called=false;
 await assert.rejects(answerArticleAI(user,payload,{...deps,answer:async()=>{called=true;}}),e=>e.code==='ai_credits_exhausted');
 assert(!called);
 assert.equal((await readAICredits(user,opts)).remaining,0);
});
