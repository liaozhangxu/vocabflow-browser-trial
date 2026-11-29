"""Run in a release checkout containing an inline const bank=[...] build."""
import hashlib,json,re
from collections import defaultdict
from pathlib import Path
def compact(obj):return json.dumps(obj,ensure_ascii=False,separators=(',',':'))
p=Path('index.html');s=p.read_text();before,tail=s.split('const bank=',1);items,end=json.JSONDecoder().raw_decode(tail)
chunks=defaultdict(list);index=[];paths={};dest=Path('question-bank');dest.mkdir(exist_ok=True)
for q in items:
 key=f"{q['m']}-{q['stage']}";chunks[key].append(q)
 index.append([q[k] for k in ('id','m','t','stage','correct')]+[len(q['options'])])
for key,group in chunks.items():
 rows=[];passages=[]
 for q in group:
  r={k:q[k] for k in ('id','stem','options','why','notes','goal')};article=q['passage']
  if article and article not in passages:passages.append(article)
  r['passage']=passages.index(article) if article else -1;rows.append(r)
 data=compact(dict(rows=rows,passages=passages)).encode()
 f=dest/(key+'-'+hashlib.sha256(data).hexdigest()+'.json');f.write_bytes(data);paths[key]='./'+str(f)
s=before+'const shardPaths='+compact(paths)+';\n'+Path(__file__).with_name('shard-runtime.js').read_text()+'\nconst bank='+compact(index)+'.map(indexedQuestion)'+tail[end:]
s=s.replace('r.choice>=q.options.length','r.choice>=q.count').replace('new Set(bank.filter(q=>q.passage).map(q=>q.passage)).size',str(len({q['passage'] for q in items if q['passage']}))).replace('bank.filter(q=>q.passage)','bank.filter(q=>q.m===3)')
s=s.replace('function render(){','function render(){\n const version=++renderVersion;').replace('app.innerHTML=current[1]();',"""try{app.innerHTML=current[1]();}catch(e){
  if(!(e instanceof MissingShard))throw e;
  app.innerHTML='<p role="status">正在读取本次所需的题目…</p>';
  loadShard(e.url).then(()=>{if(version===renderVersion&&entitlement)render();}).catch(()=>{
   if(version!==renderVersion||!entitlement)return;
   app.innerHTML='<section><p role="status">题目分片尚未缓存或下载中断。请联网后重试；已保存的答题进度仍在。</p>'+btn('重试下载','retryShard')+'</section>';
  });
 }""").replace("if(cmd==='tab')tab=value;","if(cmd==='retryShard'){render();return}\n if(cmd==='tab')tab=value;")
p.write_text(s);sw=Path('sw.js');sw.write_text(re.sub(r'(url:"index.html",revision:")[^"]+',lambda m:m[1]+hashlib.sha256(p.read_bytes()).hexdigest(),sw.read_text(),count=1))
print('old payload',len(tail[:end].encode()),'index',len(compact(index).encode()),'chunks',len(paths),'sizes',sorted(f.stat().st_size for f in dest.glob('*.json'))[::len(paths)-1],'sum',sum(f.stat().st_size for f in dest.glob('*.json')),'html',p.stat().st_size)
