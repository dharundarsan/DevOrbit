import json,re
from html.parser import HTMLParser
from pathlib import Path
root=Path('design/roadmaps/reference')
class Parser(HTMLParser):
 def __init__(self): super().__init__(convert_charrefs=True);self.root={'tag':'root','attrs':{},'children':[]};self.stack=[self.root]
 def handle_starttag(self,tag,attrs):
  node={'tag':tag,'attrs':dict(attrs),'children':[]};self.stack[-1]['children'].append(node)
  if tag not in ['input','img','br','hr','meta','link','area','source','wbr']:self.stack.append(node)
 def handle_endtag(self,tag):
  for i in range(len(self.stack)-1,0,-1):
   if self.stack[i]['tag']==tag:self.stack=self.stack[:i];break
 def handle_data(self,data):self.stack[-1]['children'].append(data)
def find(n,p):
 if isinstance(n,str):return None
 if p(n):return n
 for c in n['children']:
  result=find(c,p)
  if result:return result
def clean(n):
 if isinstance(n,str):return n
 n['attrs']={k:v for k,v in n['attrs'].items() if not k.startswith('on')}
 n['children']=[clean(c) for c in n['children'] if not isinstance(c,dict) or c['tag'] not in ['script','style']]
 return n
out={}
for folder in root.iterdir():
 html=(folder/'code.html').read_text(encoding='utf8');p=Parser();p.feed(html)
 if folder.name=='engineering_path_add_to_plan':node=find(p.root,lambda n:n['attrs'].get('role')=='dialog')
 elif folder.name=='mobile_add_path_to_plan':node=find(p.root,lambda n:n['tag']=='body')['children']
 else:node=find(p.root,lambda n:n['tag']=='main')
 out[folder.name]=clean(node) if isinstance(node,dict) else [clean(n) for n in node if not isinstance(n,str) or n.strip()]
Path('shared/roadmap-templates.json').write_text(json.dumps(out,ensure_ascii=False),encoding='utf8')
def allnodes(node,tag):
 if isinstance(node,str):return []
 return ([node] if node['tag']==tag else [])+sum([allnodes(c,tag) for c in node['children']],[])
def text(node):
 return node if isinstance(node,str) else ''.join(text(c) for c in node['children'])
metadata=[]
for card in allnodes(out['learning_roadmaps_engineering_paths'],'article'):
 title=allnodes(card,'h2')[0]
 spans=allnodes(card,'span')
 metadata.append({'title':text(title).strip(),'description':text(allnodes(card,'p')[0]).strip(),'icon':text(spans[0]).strip(),'effort':text(spans[1]).strip(),'skills':[text(n).strip() for n in spans if 'text-label-sm' in n['attrs'].get('class','')][1:]})
Path('shared/roadmap-design-meta.json').write_text(json.dumps(metadata,ensure_ascii=False),encoding='utf8')
mobilemeta=[]
for card in allnodes(out['mobile_learning_roadmaps_engineering_paths'],'article'):
 mobilemeta.append({'title':text(allnodes(card,'h2')[0]).strip(),'description':text(allnodes(card,'p')[0]).strip()})
Path('shared/roadmap-mobile-meta.json').write_text(json.dumps(mobilemeta,ensure_ascii=False),encoding='utf8')
modules=[]
for card in allnodes(out['engineering_path_view_syllabus'],'article'):
 spans=allnodes(card,'span')
 names=[text(n).strip() for n in spans if 'font-title' in n['attrs'].get('class','')]
 desc=[text(n).strip() for n in spans if 'font-body text-body-sm' in n['attrs'].get('class','')]
 if names:modules.append({'title':names[0],'description':desc[0] if desc else ''})
Path('shared/backend-syllabus-meta.json').write_text(json.dumps(modules,ensure_ascii=False),encoding='utf8')
html=(root/'learning_roadmaps_engineering_paths/code.html').read_text(encoding='utf8')
config=re.search(r'<script id="tailwind-config">([\s\S]*?)</script>',html)[1]
config=config.replace('globalThis.tailwind.config = {','globalThis.tailwind.config = { important: "#roadmap-design", corePlugins: {preflight:false}, content: ["./design/roadmaps/reference/**/*.html", "./src/roadmap-design.jsx"],')
Path('tmp/roadmap-tailwind.cjs').write_text(config,encoding='utf8')
Path('tmp/roadmap-tailwind.css').write_text('@tailwind utilities;',encoding='utf8')
