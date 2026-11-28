(()=>{'use strict';
 const enc=new TextEncoder();
 const hex=bytes=>Array.from(new Uint8Array(bytes),b=>b.toString(16).padStart(2,'0')).join('');
 const un64=s=>Uint8Array.from(atob(s.replace(/-/g,'+').replace(/_/g,'/').padEnd(Math.ceil(s.length/4)*4,'=')),x=>x.charCodeAt(0));
 const b64=b=>btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
 let pending;
 function openDB(){return new Promise((resolve,reject)=>{const r=indexedDB.open('vf-device-identity-v1',1);r.onupgradeneeded=()=>r.result.createObjectStore('keys');r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);r.onblocked=()=>reject(Error('设备存储被其他窗口占用，请关闭后重试'))})}
 async function storedKey(){
  if(!globalThis.crypto?.subtle||!globalThis.indexedDB)throw Error('请使用支持安全存储的 Safari、Chrome 或 Edge，并允许网站保存数据');
  const db=await openDB();
  try{
   const existing=await new Promise((resolve,reject)=>{const r=db.transaction('keys','readonly').objectStore('keys').get('device');r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error)});
   if(existing)return existing;
   const candidate=await crypto.subtle.generateKey({name:'ECDSA',namedCurve:'P-256'},false,['sign','verify']);
   return await new Promise((resolve,reject)=>{
    const tx=db.transaction('keys','readwrite'),store=tx.objectStore('keys'),get=store.get('device');let pair;
    get.onsuccess=()=>{pair=get.result||candidate;if(!get.result)store.put(candidate,'device')};
    tx.oncomplete=()=>resolve(pair);tx.onerror=()=>reject(tx.error);tx.onabort=()=>reject(tx.error||Error('无法保存设备密钥'));
   });
  }finally{db.close()}
 }
 function identity(){if(!pending)pending=storedKey().catch(e=>{pending=null;throw Error('无法保存设备身份，请关闭无痕模式或检查浏览器存储：'+e.message)});return pending}
 async function fingerprint(pair){const raw=await crypto.subtle.exportKey('raw',pair.publicKey);return hex(await crypto.subtle.digest('SHA-256',raw))}
 async function code(){return 'VFD-'+await fingerprint(await identity())}
 async function verify(input){
  const [version,id,device,sig,...rest]=input.split('.');
  if(rest.length||version!=='VFD1'||!/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(id||'')||!/^[0-9a-f]{64}$/.test(device||'')||!/^[A-Za-z0-9_-]{86}$/.test(sig||''))throw Error('请粘贴卖家为本浏览器签发的完整 VFD1 授权码');
  const pair=await identity();
  if(device!==await fingerprint(pair))throw Error('授权码与当前浏览器不匹配，请联系卖家');
  const bytes=un64(sig),payload=enc.encode([version,id,device].join('.'));
  if(b64(bytes)!==sig)throw Error('授权签名无效，请联系卖家');
  let verified=false;
  for(const jwk of (window.VF_DEVICE_ISSUERS||[window.VF_DEVICE_ISSUER])){try{const issuer=await crypto.subtle.importKey('jwk',jwk,{name:'ECDSA',namedCurve:'P-256'},false,['verify']);if(await crypto.subtle.verify({name:'ECDSA',hash:'SHA-256'},issuer,bytes,payload)){verified=true;break}}catch{}}
  if(!verified)throw Error('授权签名无效，请联系卖家');
  const challenge=crypto.getRandomValues(new Uint8Array(32)),proof=await crypto.subtle.sign({name:'ECDSA',hash:'SHA-256'},pair.privateKey,challenge);
  if(!await crypto.subtle.verify({name:'ECDSA',hash:'SHA-256'},pair.publicKey,proof,challenge))throw Error('本地设备密钥异常');
  return id;
 }
 window.VFDevice=Object.freeze({code,verify});
})();