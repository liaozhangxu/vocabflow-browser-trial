(() => {
 const button=document.getElementById('checkUpdate');
 const info=document.getElementById('updateInfo');
 const status=document.getElementById('offlineState');
 const workers=navigator.serviceWorker;
 const tell=text=>{info.hidden=false;info.textContent=text;};
 if(!workers){
   button.onclick=()=>tell('请联网用 Safari、Chrome 或 Edge 打开原网址检查更新。');
   status.textContent='当前浏览器无法准备离线副本。';
   return;
 }
 let registration;
 let checking=false;
 let applying=false;
 function render(){
   const ready=registration?.waiting && workers.controller;
   button.textContent=ready?'使用新版':'检查更新';
   button.disabled=checking || applying;
   if(ready)tell('新版已下载。点击“使用新版”可保留学习记录并重新打开网页。');
   status.textContent=workers.controller?'此浏览器已准备好离线使用。':'正在准备离线副本…';
 }
 function watch(worker){
   if(!worker)return;
   worker.addEventListener('statechange',()=>{
     if(worker.state==='redundant' && !registration.waiting)tell('更新未完成，请联网重试。');
     render();
   });
 }
 const connect=async()=>{
   registration=await workers.register('./sw.js',{updateViaCache:'none'});
   watch(registration.installing);
   registration.addEventListener('updatefound',()=>{watch(registration.installing);render();});
   render();
 };
 workers.addEventListener('controllerchange',()=>{if(applying)location.reload();else render();});
 button.onclick=async()=>{
   if(registration?.waiting && workers.controller){
     applying=true;
     render();
     registration.waiting.postMessage({type:'VF_ACTIVATE_UPDATE'});
     return;
   }
   if(!navigator.onLine){tell('当前离线。联网后可检查更新。');return;}
   checking=true;
   render();
   tell('正在检查更新…');
   try{
     if(!registration)await connect();
     await registration.update();
     if(!registration.waiting)tell(registration.installing?'正在下载新版…':'已是最新版。');
   }catch{tell('未能检查更新，请确认网络连接后重试。');}
   finally{checking=false;render();}
 };
 connect().catch(()=>{status.textContent='离线副本准备失败，请联网后点击检查更新。';});
})();
