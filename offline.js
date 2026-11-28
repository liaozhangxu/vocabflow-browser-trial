(() => {
 const status=document.getElementById('offlineState');
 if(!('serviceWorker' in navigator)){
   status.textContent='当前可在线使用。需要离线学习时，请用 Safari 或 Chrome 打开。';
   return;
 }
 let requestedUpdate=false;
 const unavailable=()=>{status.textContent='离线副本准备失败，请联网刷新重试。'};
 navigator.serviceWorker.addEventListener('controllerchange',()=>{
   if(requestedUpdate)location.reload();
 });
 navigator.serviceWorker.register('./sw.js').then(registration=>{
   function showStatus(){
     if(!registration.waiting||!navigator.serviceWorker.controller){
       status.textContent=navigator.serviceWorker.controller?'此浏览器已准备好离线使用。':'正在准备离线副本…';
       return;
     }
     const button=document.createElement('button');
     button.textContent='使用新版';
     button.onclick=()=>{
       if(!registration.waiting){location.reload();return}
       requestedUpdate=true;
       button.disabled=true;
       registration.waiting.postMessage({type:'VF_ACTIVATE_UPDATE'});
     };
     status.replaceChildren('新版已就绪，已保存的进度可接着使用。 ',button);
   }
   function watch(worker){
     if(!worker)return;
     worker.addEventListener('statechange',()=>{
       if(worker.state==='redundant'&&!registration.active)unavailable();
       else showStatus();
     });
   }
   watch(registration.installing);
   registration.addEventListener('updatefound',()=>watch(registration.installing));
   navigator.serviceWorker.addEventListener('controllerchange',showStatus);
   navigator.serviceWorker.ready.then(showStatus);
   showStatus();
 }).catch(unavailable);
})();
