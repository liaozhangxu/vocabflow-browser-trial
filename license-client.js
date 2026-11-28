(()=>{'use strict';
 const C=window.VF_LICENSE_CONFIG||{},DAY=86400000,PERIOD=30*DAY;
 const deviceKey='vf.device.v2',leaseKey='vf.lease.v2',clockKey='vf.clock.v2';
 const enc=new TextEncoder(),dec=new TextDecoder();
 const hex=b=>Array.from(new Uint8Array(b),v=>v.toString(16).padStart(2,'0')).join('');
 const hash=async s=>hex(await crypto.subtle.digest('SHA-256',enc.encode(s)));
 const un64=s=>Uint8Array.from(atob(s.replace(/-/g,'+').replace(/_/g,'/').padEnd(Math.ceil(s.length/4)*4,'=')),v=>v.charCodeAt(0));
 const device=()=>{let d=localStorage.getItem(deviceKey);if(!/^[0-9a-f]{64}$/.test(d||'')){d=hex(crypto.getRandomValues(new Uint8Array(32)));localStorage.setItem(deviceKey,d)}return d};
 const configured=()=>typeof C.api==='string'&&C.api.startsWith('https://')&&C.publicJwk?.kty==='EC';
 async function verify(token,id){
  if(!configured()||typeof token!=='string')throw Error('未找到有效离线授权，请联网激活');
  const [p,s,...extra]=token.split('.');if(!p||!s||extra.length)throw Error('离线授权格式错误');
  const pub=await crypto.subtle.importKey('jwk',C.publicJwk,{name:'ECDSA',namedCurve:'P-256'},false,['verify']);
  if(!await crypto.subtle.verify({name:'ECDSA',hash:'SHA-256'},pub,un64(s),enc.encode(p)))throw Error('离线授权签名无效');
  const obj=JSON.parse(dec.decode(un64(p))),now=Date.now(),last=Number(localStorage.getItem(clockKey)||0);
  if(obj.v!==2||typeof obj.id!=='string'||id&&obj.id!==id||obj.device!==await hash(device())||!Number.isSafeInteger(obj.iat)||!Number.isSafeInteger(obj.exp)||obj.exp-obj.iat!==PERIOD||now<obj.iat-300000||now<last-300000||now>=obj.exp)throw Error('离线授权已过期或设备/时间异常，请联网验证');
  localStorage.setItem(clockKey,String(Math.max(now,last,obj.iat)));return obj;
 }
 async function request(path,body){
  let response;try{response=await fetch(C.api.replace(/\/$/,'')+path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body),cache:'no-store',signal:AbortSignal.timeout(10000)})}catch{throw Object.assign(Error('无法连接授权服务，请检查网络'),{offline:true})}
  let data;try{data=await response.json()}catch{throw Error('授权服务响应异常')}
  if(!response.ok)throw Error(data.error||'授权验证失败');return data;
 }
 async function open(code,{recovery='',allowOffline=false}={}){
  if(!configured())throw Error('商业授权服务尚未部署，此分支仅供开发测试');
  if(!/^VF2\.[0-9a-f]{64}$/.test(code))throw Error('请使用正式版 VF2 授权码');
  const codeHash=await hash(code);
  let cached;try{cached=JSON.parse(localStorage.getItem(leaseKey)||'null')}catch{}
  try{
   const data=await request(recovery?'/transfer':'/activate',{code,device:device(),...(recovery?{recovery}:{})});
   const obj=await verify(data.lease,data.id);
   localStorage.setItem(leaseKey,JSON.stringify({codeHash,token:data.lease,remaining:data.remaining}));
   return obj.id;
  }catch(e){
   if(e.offline&&allowOffline&&!recovery&&cached?.codeHash===codeHash)return (await verify(cached.token)).id;
   if(!e.offline&&cached?.codeHash===codeHash)localStorage.removeItem(leaseKey);
   throw e;
  }
 }
 async function check(id){const c=JSON.parse(localStorage.getItem(leaseKey)||'null');return verify(c?.token,id)}
 function status(){try{const c=JSON.parse(localStorage.getItem(leaseKey)||'null');return {remaining:c?.remaining,expires:JSON.parse(dec.decode(un64(c.token.split('.')[0]))).exp}}catch{return {}}}
 window.VFLicense=Object.freeze({open,check,status,clear:()=>localStorage.removeItem(leaseKey)});
})();
