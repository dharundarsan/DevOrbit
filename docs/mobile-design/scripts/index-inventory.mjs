// Convert a fresh MCP metadata dump to a minimal download plan input.
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
const dir=process.argv[2];
assert(dir,'Supply the staging directory');
const read=name=>JSON.parse(fs.readFileSync(path.join(dir,name+'.json'),'utf8').replace(/^\uFEFF/,''));
const nodes=read('canvas'), files=read('files');
const {projectId,shared,v2}=JSON.parse(fs.readFileSync(path.join(import.meta.dirname,'selection.json'),'utf8'));
const inventory=[];
for(const {path:source,etag,contentSizeBytes} of files) {
  const match=/^screens\/dir-b-v([23])-([a-z0-9-]+)\/[\w-]+\.html$/.exec(source);
  if(!shared.includes(source)&&(!match||(match[1]==='2'&&!v2.includes(match[2].replace(/-dark$/,'')))))continue;
  const attached=nodes.filter(n=>n.sourceUri===source).map(({name,title,width,height})=>{
    assert(name.startsWith('projects/'+projectId+'/canvasNodes/'));
    return {id:name.split('/').pop(),title,width,height};
  });
  inventory.push({path:source,etag,contentSizeBytes,nodes:attached});
}
for(const node of nodes.filter(n=>/^screens\/dir-b-v3-/.test(n.sourceUri))){
  assert(inventory.some(f=>f.path===node.sourceUri),'Missing metadata '+node.sourceUri);
}
fs.writeFileSync(path.join(dir,'inventory.json'),JSON.stringify(inventory));
console.log(inventory.length,'candidate sources including design system files');
