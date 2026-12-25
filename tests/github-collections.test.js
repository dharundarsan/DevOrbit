import test from 'node:test';
import assert from 'node:assert/strict';
import {applyAction,newWorkspace} from '../shared/model.js';
test('empty collections deduplicate by case and enforce limits',()=>{
 let state=applyAction(newWorkspace(),{type:'repo-collection',name:' Systems '}).state;
 state=applyAction(state,{type:'repo-collection',name:'systems'}).state;
 assert.deepEqual(state.repoCollections,[{name:'Systems',repos:[]}]);
 assert.throws(()=>applyAction(state,{type:'repo-collection',name:' '}));
 state.repoCollections=Array.from({length:30},(_,i)=>({name:'Collection '+i,repos:[]}));
 assert.throws(()=>applyAction(state,{type:'repo-collection',name:'extra'}),/30 collections/);
});
test('repository study notes persist through pin and collection edits and are removed with the repository',()=>{
 const action={type:'repo',name:'facebook/react',saved:true,note:'Study Fiber reconciliation.',addCollections:['Frameworks'],pinned:true};
 let state=applyAction(newWorkspace(),action).state;
 state=applyAction(state,{type:'repo-pin',name:action.name,pinned:false}).state;
 state=applyAction(state,{type:'repo',name:'Facebook/React',saved:true,addCollections:['Runtime']}).state;
 assert.deepEqual(state.repoStudyNotes,[{name:action.name,note:action.note}]);
 state=applyAction(state,{...action,note:'Updated note'}).state;
 assert.equal(state.repoStudyNotes.length,1);
 assert.equal(state.repoStudyNotes[0].note,'Updated note');
 state=applyAction(state,{type:'repo',name:action.name,saved:false}).state;
 assert.deepEqual(state.repoStudyNotes,[]);
});
