/* Progress sync to the course service launched by the learner. */
(function(){
'use strict';
function openSetup(){let dialog=document.getElementById('study-service-dialog');if(!dialog){dialog=document.createElement('dialog');dialog.id='study-service-dialog';dialog.className='study-setup-dialog';dialog.setAttribute('aria-label','連接 AI 導師與進度同步');const close=document.createElement('button');close.type='button';close.className='small-button';close.textContent='關閉';close.onclick=()=>dialog.close();dialog.append(close,document.getElementById('study-service-guide').content.cloneNode(true));document.body.append(dialog);}const bundle=document.getElementById('learning-bundle-download');if(bundle)dialog.querySelectorAll('[data-study-bundle]').forEach(link=>link.href=bundle.href);dialog.showModal();}
function consumePairing(){
 if(!location.hash.startsWith('#study-connect='))return;
 const values=new URLSearchParams(location.hash.slice(1)),token=values.get('study-connect')||'';
 try{sessionStorage.setItem('study-service-token',token);}catch(_){}
 const target=['learning-hub','learning-progress','study-dialogue'].includes(values.get('to'))?values.get('to'):'learning-hub';
 history.replaceState(null,'',location.pathname+location.search+'#'+target);
}
consumePairing();
function mount(){
 const container=document.getElementById('course-sync-controls');if(!container)return;
 const course=window.CoursePractice.course,key=course+'-service-sync',status=document.createElement('p');status.setAttribute('role','status');status.setAttribute('aria-live','polite');
 const block=document.createElement('div');block.className='course-service';const actions=document.createElement('div');actions.className='training-actions';
 const label=document.createElement('label'),auto=document.createElement('input');auto.type='checkbox';auto.id='service-auto-sync';label.append(auto,document.createTextNode(' 自動同步'));
 const tokenLabel=document.createElement('label');tokenLabel.textContent='連線碼';const token=document.createElement('input');token.type='password';token.id='service-token';token.autocomplete='off';token.placeholder='貼上啟動器的連線碼';tokenLabel.htmlFor=token.id;tokenLabel.append(token);
 let preference=null;
 try{preference=localStorage.getItem(key);auto.checked=preference==='on';token.value=sessionStorage.getItem('study-service-token')||'';}catch(_){}
 const button=(text,fn)=>{const b=document.createElement('button');b.type='button';b.className='small-button';b.textContent=text;b.onclick=fn;return b;};
 let busy=false,timer=null,pending=null,dirty=false,connected=false,service=null;
 const say=text=>status.textContent=text;
 const equal=(a,b)=>{if(a===b)return true;if(!a||!b||typeof a!=='object'||typeof b!=='object')return false;if(Array.isArray(a)!==Array.isArray(b))return false;const keys=Object.keys(a);return keys.length===Object.keys(b).length&&keys.every(key=>Object.prototype.hasOwnProperty.call(b,key)&&equal(a[key],b[key]));};
 const same=(a,b)=>equal(a?.training,b?.training)&&equal(a?.storage,b?.storage);
 const headers=()=>({'Content-Type':'application/json','X-Course-Agent':'1',...(token.value?{'X-Study-Token':token.value}:{})});
 const safe=()=>!document.activeElement?.matches('textarea,input:not([type=checkbox]),[contenteditable=true]')&&(['','#course-home','#learning-hub','#learning-progress'].includes(location.hash)||(document.body.classList.contains('is-reading')&&document.body.dataset.readingView==='unit'));
 function remember(value){preference=value;try{localStorage.setItem(key,value);}catch(_){}}
 async function request(path,options={}){const r=await fetch(path,{...options,headers:headers()});const value=await r.json().catch(()=>null);if(!value){const error=new Error('請先開啟 Windows 學習啟動器。');error.status=r.status;throw error;}if(!r.ok&&r.status!==409){const error=new Error(value.error||'同步暫時未連通。');error.status=r.status;throw error;}return {status:r.status,...value};}
 function apply(){if(!pending)return;const merged=window.CourseTraining.mergeBundle(window.CourseTraining.buildBundle(),pending);pending=null;load.hidden=true;window.CourseTraining.applyBundle(merged,{reload:false});say('已同步並載入另一台裝置的進度。');}
 function ready(value){if(value.sync!==true)throw new Error('這個網址尚未啟動學習服務。');connected=true;service=value;connect.textContent='重新連接';manual.open=false;window.dispatchEvent(new CustomEvent('study:connected',{detail:{tutor:!!value.tutor}}));}
 async function sync(connectNow=false){
  if(busy){dirty=true;return;}busy=true;syncButton.disabled=true;
  try{
   try{sessionStorage.setItem('study-service-token',token.value);}catch(_){}
   if(connectNow||!connected){ready(await request('/api/study-status'));if(connectNow){auto.checked=true;remember('on');}}
   let remote=await request('/api/progress/'+course),merged=null;
   for(let pass=0;pass<4;pass++){
    const local=window.CourseTraining.buildBundle();merged=remote.bundle?window.CourseTraining.mergeBundle(local,remote.bundle):local;
    if(same(merged,remote.bundle))break;
    const saved=await request('/api/progress/'+course,{method:'POST',body:JSON.stringify({revision:remote.revision,bundle:merged})});
    if(saved.status===409){remote=saved;merged=null;continue;}
    break;
   }
   if(!merged)throw new Error('另一台裝置正在儲存；稍後會再合併。');
   const latest=window.CourseTraining.buildBundle();
   if(!same(latest,merged)){pending=window.CourseTraining.mergeBundle(latest,merged);if(safe())apply();else{load.hidden=false;say('已同步；回到今天頁面會載入另一台的更新。');}}
   else say('已同步 · '+new Date().toLocaleTimeString('zh-TW',{hour:'2-digit',minute:'2-digit'})+(service?.tutor?' · AI 導師已連接':''));
  }catch(error){if(error.status===401){manual.open=true;connected=false;}say((error instanceof TypeError?'目前無法連上學習服務。':error.message)+' 本機進度已保留。');}
  finally{busy=false;syncButton.disabled=false;if(dirty){dirty=false;schedule();}}
 }
 function schedule(){if(!auto.checked)return;clearTimeout(timer);timer=setTimeout(()=>sync(),1500);}
 const connect=button('連接學習服務',()=>sync(true)),syncButton=button('立即同步',()=>sync()),load=button('載入另一台的更新',apply);load.hidden=true;
 const manual=document.createElement('details'),manualTitle=document.createElement('summary');manual.className='service-manual';manualTitle.textContent='連線設定';manual.append(manualTitle,tokenLabel,connect);
 const help=document.createElement('a');help.href='docs/study-service.md';help.textContent='AI 與裝置設定';help.onclick=e=>{e.preventDefault();openSetup();};
 actions.append(syncButton,label,load,manual,help);block.append(actions,status);container.append(block);
 auto.onchange=()=>{remember(auto.checked?'on':'off');if(auto.checked)sync(true);else{clearTimeout(timer);say('已暫停自動同步。');}};
 window.addEventListener('course:saved',schedule);
 window.addEventListener('hashchange',()=>{if(pending&&safe())apply();});
 window.addEventListener('online',schedule);
 document.addEventListener('visibilitychange',()=>{if(!document.hidden){if(pending&&safe())apply();schedule();}});
 setInterval(()=>{if(auto.checked&&!document.hidden)sync();},30000);
 async function discover(){
  if(!/^https?:$/.test(location.protocol)){say('進度已保存在此瀏覽器；換裝置可匯出或連接學習服務。');return;}
  try{
   ready(await request('/api/study-status'));
   if(preference!=='off'){auto.checked=true;remember('on');await sync();}
   else say('已連接學習服務 · 自動同步已暫停。');
  }catch(error){
   if(error.status===401){manual.open=true;say('開啟啟動器的完整配對網址，或在連線設定貼上連線碼。');}
   else say('進度已保存在此瀏覽器；啟動學習服務可自動同步。');
  }
 }
 discover();
 window.CourseService={sync,apply,openSetup,headers,status:()=>service};
}
window.CourseService={mount,openSetup};
})();
