(() => {
 const status=document.getElementById('offlineState');
 if(!('serviceWorker' in navigator)){
   status.textContent='此浏览器可在线使用。需要离线使用时，请用 Safari 或 Chrome 打开。';
   return;
 }
 const unavailable=()=>{status.textContent='当前可在线使用。离线副本准备失败，请联网刷新重试。'};
 navigator.serviceWorker.register('./sw.js').then(registration=>{
   const installed=()=>{status.textContent='此浏览器已准备好离线使用。'};
   if(navigator.serviceWorker.controller)installed();
   else status.textContent='正在准备离线副本…';
   if(registration.installing){
     const worker=registration.installing;
     worker.addEventListener('statechange',()=>{if(worker.state==='redundant')unavailable()});
   }
   navigator.serviceWorker.ready.then(installed);
 }).catch(unavailable);
})();
