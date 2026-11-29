class MissingShard extends Error {
 constructor(url){super('题目分片尚未载入');this.url=url;}
}
const bodies=new Map(), pendingShards=new Map();
const contentFields=new Set(['stem','options','notes','why','goal','passage']);
function indexedQuestion([id,m,t,stage,correct,count]){
 const meta={id,m,t,stage,band:Math.floor(stage/3),correct,count};
 return new Proxy(meta,{get(row,field){
  if(!contentFields.has(field))return row[field];
  if(!bodies.has(id))throw new MissingShard(shardPaths[m+'-'+stage]);
  return bodies.get(id)[field];
 }});
}
function loadShard(url){
 if(pendingShards.has(url))return pendingShards.get(url);
 const work=(async()=>{
  const cache=await caches.open('vf-question-files-v1');
  let response=await cache.match(url),fresh=false;
  if(!response){
   const ctl=new AbortController(),timer=setTimeout(()=>ctl.abort(),20000);
   try{
    response=await fetch(url,{signal:ctl.signal,cache:'no-cache'});
    if(!response.ok)throw Error();
    response=new Response(await response.arrayBuffer());fresh=true;
   }finally{clearTimeout(timer);}
  }
  try{
   const bytes=await response.clone().arrayBuffer();
   const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),x=>x.toString(16).padStart(2,'0')).join('');
   if(!url.endsWith(hash+'.json'))throw Error();
   const {rows,passages}=JSON.parse(new TextDecoder().decode(bytes));
   if(fresh)await cache.put(url,response);
   for(const row of rows){row.passage=passages[row.passage]||'';bodies.set(row.id,row);}
  }catch(e){await cache.delete(url);throw e;}
 })().finally(()=>pendingShards.delete(url));
 pendingShards.set(url,work);return work;
}
let renderVersion=0;
