// Run with Node 22. Reads Stitch exports as data. Never execute downloaded scripts.
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { createRequire } from 'node:module';
import assert from 'node:assert/strict';

const root = path.resolve(import.meta.dirname, '..');
const file = p => path.join(root,p);
const json = p => JSON.parse(fs.readFileSync(p,'utf8').replace(/^\uFEFF/,''));
const save = (p,x) => {
  const data = JSON.stringify(x,null,2)+'\n';
  if (!fs.existsSync(file(p)) || fs.readFileSync(file(p),'utf8') !== data) {
    fs.mkdirSync(path.dirname(file(p)),{recursive:true});
    fs.writeFileSync(file(p),data);
  }
};
const sha = data => createHash('sha256').update(data).digest('hex');
const config = json(file('scripts/selection.json'));
const sync = file('sync-manifest.json');
const old = fs.existsSync(sync) ? json(sync).files : {};
const [mode,dir] = process.argv.slice(2);
const word = c => c.split(/<body[^>]*>/i).at(-1)
  .replace(/<!--[\s\S]*?-->|<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>|<[^>]*>/gi,' ')
  .replace(/\s+/g,' ').replace(/\b(?:dark_mode|light_mode)\b/g,'theme_icon').trim();

function feature(id) {
  const s = id.replace(/^(b\d+|c)-/,'');
  const rules = [
    [/^(workspace-hub|more-sheet)/,'navigation'],
    [/^(today|daily-focus|focus-task|interview-goal)/,'today'],
    [/^(plan|availability|create-|task-editor|supporting-states)/,'plans'],
    [/^(revision|review|daily-read|mixed-queue|problem-reviews|flashcard)/,'revision'],
    [/^(practice|quick-|drill-|problem-|log-reflect|leetcode|sync-)/,'practice'],
    [/^(auth-|signin|signup|welcome|onboarding)/,'auth'],
    [/^(reels|feed-reel)/,'reels'], [/^feed/,'feed'], [/^roadmap/,'roadmaps'],
    [/^library/,'library'], [/^vault/,'vault'], [/^github/,'github'],
    [/^projects/,'projects'], [/^(ai-|mentor)/,'mentor'], [/^intel/,'intelligence'],
    [/^(friends|community)/,'community'], [/^battle/,'arena'],
    [/^leaderboard/,'leaderboard'], [/^analytics/,'analytics'],
    [/^(profile|settings-privacy)/,'profile'], [/^settings/,'settings'],
    [/^notifications/,'notifications'], [/^search/,'search'], [/^state-/,'system']
  ];
  const match=rules.find(([re])=>re.test(s));
  assert(match,'Classify new screen '+id);
  return match[1];
}

function classify(source) {
  if (config.shared.includes(source)) return {local:source};
  const m=/^screens\/dir-b-(v[23])-([a-z0-9-]+)\/[\w-]+\.html$/.exec(source);
  if (!m) return;
  const version=m[1], id=m[2].replace(/-(light|dark)$/,'');
  if (version==='v2'&&!config.v2.includes(id)) return;
  assert(version==='v2'||/-(light|dark)$/.test(m[2]),'Check theme '+source);
  const theme=m[2].endsWith('-dark')?'dark':'light';
  const group=feature(id);
  const role=version==='v2'?'supporting':config.boards.includes(id)?'reference-only':'primary';
  return {version,id,theme,group,role,local:'screens/'+group+'/'+version+'-'+id+'.'+theme+'.html'};
}

// Only literal values from the theme extension are allowed.
function tokens(source) {
  const parse=createRequire(import.meta.url)('@babel/parser').parse;
  const ast=parse(source);
  const literal=n=>{
    if(n.type==='ObjectExpression') return Object.fromEntries(n.properties.map(p=>{
      assert(p.type==='ObjectProperty'&&!p.computed);
      return [p.key.name??p.key.value,literal(p.value)];
    }));
    if(n.type==='ArrayExpression') return n.elements.map(literal);
    assert(['StringLiteral','NumericLiteral','BooleanLiteral'].includes(n.type),n.type);
    return n.value;
  };
  const item=ast.program.body.find(s=>s.expression?.left?.property?.name==='config');
  return literal(item.expression.right).theme.extend;
}

function inspect(records,content,write) {
  const groups={},seen=new Set(),hosts=new Set(),seenNodes=new Set();
  let count=0;
  for(const [source,r] of Object.entries(records)){
    const info=classify(source);
    assert(info&&info.local===r.local,'Path mismatch '+source);
    assert(!seen.has(r.local),'Duplicate path '+r.local);
    seen.add(r.local);
    const c=content(source);
    assert(c?.trim()&&sha(c)===r.sha256&&Buffer.byteLength(c)===r.bytes,'Integrity error '+source);
    if(!info.id) continue;
    count++;
    const {id,theme,version,group,role}=info;
    assert(r.nodeId&&!seenNodes.has(r.nodeId),'Missing or duplicate node '+source);
    seenNodes.add(r.nodeId);
    assert(/<body\b/i.test(c)&&/<\/html>/i.test(c)&&word(c),'Invalid HTML '+source);
    for(const [,u] of c.matchAll(/\b(?:src|href)=["']([^"']+)/gi)){
      if(u.startsWith('#'))continue;
      if(/^https?:/.test(u))hosts.add(new URL(u).hostname);
      else assert(config.shared.includes(path.posix.normalize(path.posix.join(path.posix.dirname(r.local),u))),'Unknown dependency '+u);
    }
    if(version==='v3'){
      assert.equal(/dark/.test(c.match(/<html[^>]*>/i)[0]+c.match(/<body[^>]*>/i)[0]),theme==='dark',source);
    }
    const bucket=groups[group]??={};
    const key=version+'-'+id;
    const pair=bucket[key]??={role,light:null,dark:null};
    assert(!pair[theme],key);
    pair[theme]=r.local;
  }
  const index={},refs={},byLocal=new Map(Object.keys(records).map(s=>[records[s].local,s]));
  for(const [group,bucket] of Object.entries(groups).sort()){
    const sorted=Object.fromEntries(Object.entries(bucket).sort(([a],[b])=>b[1].localeCompare(a[1])||a.localeCompare(b)));
    for(const [key,pair] of Object.entries(sorted)){
      assert(pair.light&&pair.dark,'Incomplete '+key);
      if(key.startsWith('v3-')){
        const l=byLocal.get(pair.light), d=byLocal.get(pair.dark);
        if(word(content(l))!==word(content(d)))pair.review='Theme text differs';
        if(records[l].height!==records[d].height||records[l].width!==records[d].width)pair.review='Frame sizes differ';
      }
      refs[pair.role]=(refs[pair.role]||0)+1;
    }
    const p='screens/'+group+'/index.json';
    index[group]={pairs:Object.keys(bucket).length,index:p};
    if(write)save(p,sorted);else assert.deepEqual(json(file(p)),sorted,p);
  }
  const manifest={projectId:config.projectId,roles:refs,features:index};
  const design={v3:tokens(content('tailwind.config.js')),v2:tokens(content('design-systems/devorbit-mobile/tailwind.config.js')),externalHosts:[...hosts].sort()};
  for(const [p,o] of Object.entries({'screen-manifest.json':manifest,'design-tokens.json':design})){
    if(write)save(p,o);else assert.deepEqual(json(file(p)),o,p);
  }
  console.log({html:count,pairs:refs,features:Object.keys(index).length,external:design.externalHosts});
}

if(mode==='verify'){
  inspect(old,p=>fs.readFileSync(file(old[p].local),'utf8'),false);
  for(const name of ['navigation.json','component-mapping.json','sync-manifest.json'])json(file(name));
  const disk=fs.readdirSync(file('screens'),{recursive:true}).filter(s=>s.endsWith('.html'));
  assert.equal(disk.length,Object.values(old).filter(r=>r.local.endsWith('.html')).length);
  console.log('Verified cached files, theme pairs, indexes and tokens.');
}else{
  assert(['plan','import'].includes(mode)&&dir,'Use plan <stage>, import <stage> or verify');
  const inventory=json(path.join(dir,'inventory.json'));
  const selected=inventory.filter(n=>classify(n.path));
  const paths=new Set(selected.map(n=>n.path));
  assert.equal(paths.size,selected.length);
  for(const s of config.shared)assert(paths.has(s),s);
  for(const id of config.v2)assert(selected.some(n=>n.path.startsWith('screens/dir-b-v2-'+id+'/')),id);
  const removed=Object.keys(old).filter(s=>!paths.has(s));
  assert(!removed.length,'Review removed or renamed sources before proceeding: '+removed.join(', '));
  const needed=[];
  for(const n of selected){
    const prior=old[n.path];
    if(prior){
      assert.equal(prior.local,classify(n.path).local);
      if(fs.existsSync(file(prior.local)))assert.equal(sha(fs.readFileSync(file(prior.local))),prior.sha256,'Local edits: '+prior.local);
    }
    if(!prior||!n.etag||prior.etag!==n.etag||!fs.existsSync(file(prior.local)))needed.push(n.path);
  }
  if(mode==='plan'){
    fs.writeFileSync(path.join(dir,'needed.json'),JSON.stringify(needed,null,2));
    console.log('Files to fetch:',needed.length);
  }else{
    const chunks=fs.readdirSync(dir).filter(n=>/^chunk\d+\.json$/.test(n));
    const fetched=new Map(chunks.flatMap(n=>json(path.join(dir,n))));
    const records={},cache=new Map();
    const now=new Date().toISOString();
    for(const n of selected.sort((a,b)=>a.path.localeCompare(b.path))){
      const s=n.path,info=classify(s),node=n.nodes[0];
      if(info.id)assert.equal(n.nodes.length,1,s);
      const changed=needed.includes(s),target=file(info.local);
      if(!old[s])assert(!fs.existsSync(target),'Unmanaged file '+target);
      const c=changed?fetched.get(s):fs.readFileSync(target,'utf8');
      assert(typeof c==='string','Missing download '+s);
      const digest=sha(c);
      assert.equal(n.etag,'"'+digest+'"','Source hash mismatch '+s);
      assert.equal(Number(n.contentSizeBytes),Buffer.byteLength(c),s);
      records[s]={local:info.local,etag:n.etag,sha256:digest,bytes:Number(n.contentSizeBytes),nodeId:node?.id,title:node?.title,width:node?.width,height:node?.height,downloadedAt:changed?now:old[s].downloadedAt};
      cache.set(s,c);
    }
    inspect(records,s=>cache.get(s),true);
    for(const s of needed){
      const target=file(records[s].local);
      fs.mkdirSync(path.dirname(target),{recursive:true});
      fs.writeFileSync(target,cache.get(s));
    }
    save('sync-manifest.json',{projectId:config.projectId,checkedAt:now,files:records});
    console.log('Imported',needed.length,'source files.');
  }
}
