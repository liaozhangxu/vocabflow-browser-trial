function preferences(){
 const p=db.preferences||{};
 return {size:['small','normal','large'].includes(p.size)?p.size:'normal',dark:p.dark===true,guide:p.guide===true,remind:p.remind!==false,lastBackup:Number.isSafeInteger(p.lastBackup)?p.lastBackup:0,dismissed:p.dismissed===true};
}
function setPreference(part){db.preferences={...preferences(),...part};save();applyDisplay();}
function applyDisplay(){
 const p=preferences();document.documentElement.dataset.size=p.size;
 document.documentElement.dataset.theme=p.dark?'dark':'light';
}
function settings(){
 const p=preferences();
 return '<h1>设置</h1>'+section('显示','<label>字号 <select id="fontSize">'+[['small','小字号'],['normal','标准'],['large','大字号']].map(([v,t])=>'<option value="'+v+'" '+(p.size===v?'selected':'')+'>'+t+'</option>').join('')+'</select></label><p><label><input id="darkMode" type="checkbox" '+(p.dark?'checked':'')+'> 深色模式</label></p>')+section('学习备份','<p>上次发起备份：'+(p.lastBackup?new Date(p.lastBackup).toLocaleString():'尚未备份')+'。请确认文件已保存。</p><label><input id="backupReminder" type="checkbox" '+(p.remind?'checked':'')+'> 超过 7 天提醒备份</label><p>备份包含答题、错题、成长、模考进度、显示设置及备考和词汇检测数据。</p>'+btn('导出学习记录','backup'))+btn('重新查看新手引导','showGuide');
}
function onboarding(){
 return section('开始使用','<ol><li>先备份：在“授权与换机”导出学习记录，保存到文件。</li><li>离线学习：联网打开并加载需要的题目，缓存完成后可离线使用。</li><li>换机：在新浏览器完成授权，再导入原 JSON 备份。</li></ol>'+btn('查看常见问题','openExistingFaq')+' '+btn('我知道了','closeGuide'));
}
function homeNotices(){
 const p=preferences(),old=db.sessions.length?Math.min(...db.sessions.map(x=>x.id)):Date.now();
 return (!p.guide?onboarding():'')+(p.remind&&!p.dismissed&&Date.now()-(p.lastBackup||old)>7*86400000?section('备份提醒','距上次备份已有一段时间，建议保存学习记录。'+btn('现在备份','backup')+btn('关闭本次提醒','dismissBackup')):'');
}
document.addEventListener('change',e=>{
 if(!entitlement)return;
 if(e.target.id==='fontSize')setPreference({size:e.target.value});
 if(e.target.id==='darkMode')setPreference({dark:e.target.checked});
 if(e.target.id==='backupReminder')setPreference({remind:e.target.checked,dismissed:false});
});
document.addEventListener('click',e=>{
 const id=e.target.closest('[data-cmd]')?.dataset.cmd;
 if(id==='openExistingFaq')document.querySelector('#vfFaqButton').click();
 if(!entitlement)return;
 if(id==='closeGuide'){setPreference({guide:true});render();}
 if(id==='showGuide'){setPreference({guide:false});tab='测评中心';render();}
 if(id==='dismissBackup'){setPreference({dismissed:true});render();}
});
function featurePreview(){
 const d=document.createElement('dialog');d.className='feature-preview';
 d.setAttribute('aria-labelledby','previewTitle');
 d.innerHTML='<div class="preview-top"><h1 id="previewTitle">英语研习室能做什么</h1><button type="button" aria-label="关闭展示" autofocus>×</button></div><div class="preview-scroll"><p>当前实际收录 '+bank.length+' 题 · A1–C2 · 18 个内部参考阶段</p><div class="grid">'+vfFeaturePages.filter(([name])=>name!=='设置').map(([name])=>'<article><h2>'+esc(name)+'</h2></article>').join('')+'</div><p>按需缓存题目、离线练习、导出备份换机。已缓存内容可离线使用。</p></div>';
 d.querySelector('button').onclick=()=>d.close();d.onclose=()=>d.remove();document.body.append(d);d.showModal();
}
const previewButton=document.createElement('button');previewButton.id='featurePreview';previewButton.textContent='功能展示';previewButton.onclick=featurePreview;document.body.append(previewButton);
if(/MicroMessenger|\bQQ\//i.test(navigator.userAgent)&&!sessionStorage.getItem('vf.inapp.dismiss')){
 const banner=document.createElement('aside');banner.className='browser-banner noPrint';const text=document.createElement('span');text.textContent='请用 Safari 或系统浏览器打开，离线功能才可靠';const close=document.createElement('button');close.textContent='关闭';close.onclick=()=>{sessionStorage.setItem('vf.inapp.dismiss','1');banner.remove();};banner.append(text,close);document.body.prepend(banner);
}
