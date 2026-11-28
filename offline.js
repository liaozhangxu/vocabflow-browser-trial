(()=>{
const button=document.getElementById('checkUpdate'),info=document.getElementById('updateInfo'),status=document.getElementById('offlineState'),workers=navigator.serviceWorker;
const tell=t=>{info.hidden=false;info.textContent=t};
button.textContent='监测新版本';
if(!workers){status.textContent='当前浏览器无法准备离线副本。';button.onclick=()=>{if(navigator.onLine)location.reload();else tell('当前离线，请联网后重试。')};return}
let reg,checking=false,applying=false,hadController=!!workers.controller,pendingReload=false;
const busy=()=>{try{return !!window.vfUpdateBusy?.()}catch{return true}};
function reloadWhenSafe(){if(!pendingReload)return;if(busy()){tell('新版已准备好，完成当前测评后自动刷新。');return}pendingReload=false;location.reload()}
function apply(){if(!reg?.waiting||applying)return;if(busy()){tell('新版已下载，完成当前测评后自动更新。');return}applying=true;button.disabled=true;tell('新版已下载，正在自动刷新…');reg.waiting.postMessage({type:'VF_ACTIVATE_UPDATE'});setTimeout(()=>{if(applying){applying=false;button.disabled=false;check(true)}},15000)}
function watch(w){if(!w)return;w.addEventListener('statechange',()=>{if(w.state==='installed')setTimeout(apply,0);if(w.state==='redundant'&&!reg?.waiting)tell('新版下载未完成，将在联网时重试。')})}
workers.addEventListener('controllerchange',()=>{status.textContent='此浏览器已准备好离线使用。';if(hadController||applying){pendingReload=true;applying=false;button.disabled=false;reloadWhenSafe()}hadController=true});
let connecting;
async function connect(){if(reg)return reg;if(!connecting)connecting=workers.register('./sw.js',{updateViaCache:'none'}).then(x=>{reg=x;watch(reg.installing);reg.addEventListener('updatefound',()=>watch(reg.installing));status.textContent=workers.controller?'此浏览器已准备好离线使用。':'正在准备离线副本…';apply();return reg}).finally(()=>connecting=null);return connecting}
async function check(manual=false){if(checking||applying)return;if(!navigator.onLine){if(manual)tell('当前离线，联网后自动监测新版。');return}checking=true;button.disabled=true;if(manual)tell('正在监测新版本…');try{await connect();await reg.update();if(reg.waiting)apply();else if(manual)tell(reg.installing?'正在下载新版，完成后自动刷新。':'暂未检测到新版本。')}catch{if(manual)tell('未能监测新版，请确认网络后重试。')}finally{checking=false;button.disabled=applying}}
button.onclick=()=>check(true);
window.addEventListener('online',()=>check());window.addEventListener('pageshow',()=>check());document.addEventListener('visibilitychange',()=>{if(!document.hidden)check()});
setInterval(()=>{if(!document.hidden)check()},60000);setInterval(()=>{if(!document.hidden){apply();reloadWhenSafe()}},2000);
check();
})();