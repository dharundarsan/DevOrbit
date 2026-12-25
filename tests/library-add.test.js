import test from 'node:test';
import assert from 'node:assert/strict';
import {applyAction,newWorkspace} from '../shared/model.js';
import {blankResource,resourceDraftItem,savedResourceImports} from '../shared/learning-library.js';
import {parseResourceMetadata,publicResourceURL,resourceMetadata} from '../server/library-metadata.js';
test('manual library resources accept no URL and retain the new form metadata',()=>{
 const item=resourceDraftItem({...blankResource(),title:'My printed book',length:'14 chapters',tags:'storage, systems, storage',status:'Completed'});
 const {state}=applyAction(newWorkspace(),{type:'resource',item});
 assert.equal(state.resources[0].url,'');assert.equal(state.resources[0].length,'14 chapters');assert.deepEqual(state.resources[0].tags,['storage','systems']);
 assert.throws(()=>applyAction(state,{type:'resource',item:{...item,url:'javascript:alert(1)'}}));
 assert.throws(()=>applyAction(state,{type:'resource',item:{...item,title:'  '}}));
});
test('quick imports contain only the current workspace saved stories and repositories',()=>{
 const state=newWorkspace();state.articles={saved:{saved:true},removed:{saved:false},guest:{saved:true,story:{title:'Guest story',url:'https://example.org/guest'}}};state.repos=['acme/guide','https://bad.invalid/a'];
 const items=savedResourceImports(state,[{_id:'saved',title:'My read',url:'https://example.org/read',author:'A'},{_id:'removed',title:'Removed',url:'https://example.org/no'},{_id:'other-user',title:'Other',url:'https://example.org/other'}]);
 assert.deepEqual(items.map(i=>i.title),['My read','Guest story','guide']);assert.equal(items[2].url,'https://github.com/acme/guide');assert.deepEqual(savedResourceImports(newWorkspace()),[]);
});
test('metadata prefers citation data and decodes text without returning executable HTML',async()=>{
 const result=parseResourceMetadata(`<title>Fallback</title><meta content='A &amp; B' property='og:title'><meta name="citation_title" content="Paper &#x41;"><meta content="Researcher" name="citation_author">`);
 assert.deepEqual(result,{title:'Paper A',author:'Researcher',type:'Engineering Paper'});
 assert.equal(parseResourceMetadata('<title>Readable &amp; useful</title>').title,'Readable & useful');
 await assert.rejects(resourceMetadata('https://example.org',async()=>{throw new Error('403');}),/Please enter them yourself/);
 await assert.rejects(resourceMetadata('https://example.org',async()=>'<html></html>'),/No title was found/);
});
test('metadata requests reject private addresses, mapped private IPv6, credentials and unsafe protocols',async()=>{
 for(const url of ['http://example.org','https://user:password@example.org','https://example.org:8443','https://127.0.0.1','https://[::1]','https://[::ffff:127.0.0.1]'])await assert.rejects(publicResourceURL(url),/public|HTTPS/);
 await assert.rejects(publicResourceURL('https://private.example',async()=>[{address:'10.0.0.1',family:4}]),/public/);
 await assert.rejects(publicResourceURL('https://mixed.example',async()=>[{address:'8.8.8.8',family:4},{address:'192.168.1.1',family:4}]),/public/);
 const result=await publicResourceURL('https://example.org',async()=>[{address:'93.184.216.34',family:4}]);assert.equal(result.address.address,'93.184.216.34');
});
