const DAY=86400000, PERIOD=30*DAY;
const enc=new TextEncoder();
const random=(n=32)=>Array.from(crypto.getRandomValues(new Uint8Array(n)),b=>b.toString(16).padStart(2,'0')).join('');
const b64=b=>btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
const hash=async s=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',enc.encode(s))),b=>b.toString(16).padStart(2,'0')).join('');
const valid=(s,p)=>typeof s==='string'&&p.test(s);
const codeOK=s=>valid(s,/^VF2\.[0-9a-f]{64}$/);
const recoveryOK=s=>valid(s,/^VR2\.[0-9a-f]{64}$/);
const deviceOK=s=>valid(s,/^[0-9a-f]{64}$/);
const fail=(status,message)=>Object.assign(new Error(message),{status});
const equal=async(a,b)=>{const x=await hash(a),y=await hash(b);let d=0;for(let i=0;i<x.length;i++)d|=x.charCodeAt(i)^y.charCodeAt(i);return d===0};
async function lease(env,row,device,now){
 const key=await crypto.subtle.importKey('jwk',JSON.parse(env.LEASE_PRIVATE_JWK),{name:'ECDSA',namedCurve:'P-256'},false,['sign']);
 const payload=b64(enc.encode(JSON.stringify({v:2,id:row.id,device,iat:now,exp:now+PERIOD})));
 const sig=b64(await crypto.subtle.sign({name:'ECDSA',hash:'SHA-256'},key,enc.encode(payload)));
 return {id:row.id,lease:payload+'.'+sig,remaining:row.window_start<=now-PERIOD?2:Math.max(0,2-row.swaps)};
}
async function find(env,h){return env.DB.prepare('SELECT * FROM licenses WHERE code_hash=?').bind(h).first()}
async function active(env,body,transfer){
 if(!codeOK(body.code)||!deviceOK(body.device))throw fail(400,'授权码或设备身份格式有误');
 const h=await hash(body.code),d=await hash(body.device),now=Date.now();
 let row=await find(env,h);
 if(!row||row.revoked)throw fail(403,'授权不存在或已停用');
 if(transfer){
  if(!recoveryOK(body.recovery)||!await equal(await hash(body.recovery),row.recovery_hash))throw fail(403,'恢复密钥不正确');
  if(row.device_hash!==d){
   if(row.device_hash===null){
    await env.DB.prepare('UPDATE licenses SET device_hash=?,updated_at=? WHERE code_hash=? AND revoked=0 AND device_hash IS NULL').bind(d,now,h).run();
   }else{
    const r=await env.DB.prepare('UPDATE licenses SET device_hash=?,updated_at=?,swaps=CASE WHEN window_start<=? THEN 1 ELSE swaps+1 END,window_start=CASE WHEN window_start<=? THEN ? ELSE window_start END WHERE code_hash=? AND revoked=0 AND device_hash=? AND (window_start<=? OR swaps<2)').bind(d,now,now-PERIOD,now-PERIOD,now,h,row.device_hash,now-PERIOD).run();
    if(!r.meta.changes)throw fail(409,'换机次数已用完或绑定已变更，请刷新重试');
   }
  }
 }else{
  await env.DB.prepare('UPDATE licenses SET device_hash=?,updated_at=? WHERE code_hash=? AND revoked=0 AND device_hash IS NULL').bind(d,now,h).run();
 }
 row=await find(env,h);
 if(!row||row.revoked)throw fail(403,'授权已停用');
 if(row.device_hash!==d)throw fail(409,'此授权已绑定其他浏览器，请使用恢复密钥自助换机');
 return lease(env,row,d,now);
}
async function admin(env,request,path,body){
 const provided=request.headers.get('Authorization')||'';
 if(!env.ADMIN_TOKEN||!await equal(provided,'Bearer '+env.ADMIN_TOKEN))throw fail(401,'管理员验证失败');
 if(path==='/admin/generate'){
  const count=body.count;if(!Number.isInteger(count)||count<1||count>100)throw fail(400,'每批1至100个');
  const now=Date.now(),items=Array.from({length:count},()=>({id:crypto.randomUUID(),code:'VF2.'+random(),recovery:'VR2.'+random()}));
  const stmts=await Promise.all(items.map(async i=>env.DB.prepare('INSERT INTO licenses(id,code_hash,recovery_hash,created_at,updated_at) VALUES(?,?,?,?,?)').bind(i.id,await hash(i.code),await hash(i.recovery),now,now)));
  await env.DB.batch(stmts);return {items};
 }
 if(!valid(body.id,/^[0-9a-f-]{36}$/))throw fail(400,'请输入授权ID');
 if(path==='/admin/reset')await env.DB.prepare('UPDATE licenses SET device_hash=NULL,swaps=0,window_start=0,updated_at=? WHERE id=? AND revoked=0').bind(Date.now(),body.id).run();
 else if(path==='/admin/revoke')await env.DB.prepare('UPDATE licenses SET revoked=1,updated_at=? WHERE id=?').bind(Date.now(),body.id).run();
 else if(path!=='/admin/status')throw fail(404,'接口不存在');
 const row=await env.DB.prepare('SELECT id,revoked,device_hash IS NOT NULL AS bound,window_start,swaps,created_at,updated_at FROM licenses WHERE id=?').bind(body.id).first();
 if(!row)throw fail(404,'未找到授权');return {row};
}
export default {async fetch(request,env){
 const origin=request.headers.get('Origin'),allowed=origin===env.APP_ORIGIN;
 const headers={'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','Vary':'Origin',...(allowed?{'Access-Control-Allow-Origin':origin,'Access-Control-Allow-Methods':'POST, OPTIONS','Access-Control-Allow-Headers':'Content-Type, Authorization'}:{})};
 const out=(data,status=200)=>new Response(JSON.stringify(data),{status,headers});
 if(origin&&!allowed)return out({error:'来源不允许'},403);
 if(request.method==='OPTIONS')return new Response(null,{status:204,headers});
 if(request.method!=='POST')return out({error:'仅支持POST'},405);
 try{
  if(!env.DB||!env.LEASE_PRIVATE_JWK)throw fail(503,'授权服务未配置');
  const raw=await request.text();if(raw.length>4096)throw fail(413,'请求过大');
  let body;try{body=JSON.parse(raw)}catch{throw fail(400,'请求格式有误')}
  if(!body||typeof body!=='object'||Array.isArray(body))throw fail(400,'请求格式有误');
  const path=new URL(request.url).pathname;
  if(path==='/activate'||path==='/transfer')return out(await active(env,body,path==='/transfer'));
  if(path.startsWith('/admin/'))return out(await admin(env,request,path,body));
  return out({error:'接口不存在'},404);
 }catch(e){return out({error:e.status?e.message:'授权服务暂不可用'},e.status||503)}
}};
