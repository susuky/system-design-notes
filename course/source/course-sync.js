/* A portable progress file can live in the learner's existing synced folder. */
(function () {
  'use strict';
  function mount() {
    const controls=document.getElementById('course-sync-controls'), status=document.getElementById('course-sync-status');
    if(!controls||!window.showOpenFilePicker||!window.showSaveFilePicker)return;
    controls.replaceChildren();
    const course=window.CoursePractice.course;
    let handle=null, busy=false;
    const say=text=>{status.textContent=text;};
    try {const notice=sessionStorage.getItem(course+'-sync-notice');if(notice){say(notice);sessionStorage.removeItem(course+'-sync-notice');}} catch (_) {}
    const actions=document.createElement('div');actions.className='training-actions';
    const add=(name,run)=>{const b=document.createElement('button');b.type='button';b.className='small-button';b.textContent=name;b.addEventListener('click',run);actions.append(b);return b;};
    const types=[{description:'學習進度',accept:{'application/json':['.json']}}];
    async function remember(value) {
      try {
        const db=await new Promise((resolve,reject)=>{const req=indexedDB.open('course-progress-files',1);req.onupgradeneeded=()=>req.result.createObjectStore('files');req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);});
        const tx=db.transaction('files',value?'readwrite':'readonly'), store=tx.objectStore('files');
        const req=value?store.put(value,course):store.get(course);
        const result=await new Promise((resolve,reject)=>{req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);});
        db.close();return result;
      } catch (_) {return null;}
    }
    async function sync(picked) {
      if(busy)return;busy=true;
      [...actions.children].forEach(b=>b.disabled=true);
      try {
        handle=picked||handle;
        if(!handle)return;
        if(handle.queryPermission && await handle.queryPermission({mode:'readwrite'})!=='granted' && await handle.requestPermission({mode:'readwrite'})!=='granted') {say('尚未取得檔案寫入權限。');return;}
        const file=await handle.getFile(), raw=await file.text();
        const local=window.CourseTraining.buildBundle();
        let merged=local;
        if(raw.trim()) {
          const remote=JSON.parse(raw);
          if(remote.format!=='course-learning-progress'||remote.version!==1||remote.course!==course)throw new Error('請選擇這份課程的進度檔。');
          merged=window.CourseTraining.mergeBundle(local,remote);
        }
        const sameWork=(a,b)=>JSON.stringify(a.training)===JSON.stringify(b.training)&&JSON.stringify(a.storage)===JSON.stringify(b.storage);
        let saved=null;
        for(let pass=0;pass<3;pass++) {
          const writable=await handle.createWritable();
          try {await writable.write(JSON.stringify(merged,null,2));await writable.close();}
          catch(error){await writable.abort?.().catch(()=>{});throw error;}
          saved=merged;
          const latest=window.CourseTraining.mergeBundle(window.CourseTraining.buildBundle(),saved);
          if(sameWork(saved,latest)) break;
          merged=latest;
        }
        await remember(handle);
        const latest=window.CourseTraining.mergeBundle(window.CourseTraining.buildBundle(),saved);
        const message=sameWork(saved,latest)?'已同步到 '+handle.name+'。':'同步期間有新的修改，目前已先留在本機；再按一次「同步進度」就能寫入檔案。';
        say(message);
        if(raw.trim()) {try{sessionStorage.setItem(course+'-sync-notice',message);}catch(_){}window.CourseTraining.applyBundle(latest);}
      } catch(error){if(error.name!=='AbortError')say('同步未完成：'+error.message);}
      finally {busy=false;[...actions.children].forEach(b=>b.disabled=false);again.disabled=!handle;}
    }
    add('建立同步檔',async()=>{try{await sync(await showSaveFilePicker({suggestedName:course+'-learning-progress.json',types}));}catch(error){if(error.name!=='AbortError')say(error.message);}});
    add('選擇同步檔',async()=>{try{const [picked]=await showOpenFilePicker({types,multiple:false});await sync(picked);}catch(error){if(error.name!=='AbortError')say(error.message);}});
    const again=add('同步進度',()=>sync());again.disabled=true;
    const explanation=document.createElement('p');explanation.textContent='你也可以把同步檔放在常用的雲端資料夾裡；換台裝置時挑同一份檔案，再按一次「同步進度」就能接上。';
    controls.append(explanation,actions);
    remember().then(saved=>{if(saved){handle=saved;again.disabled=false;if(!status.textContent)say('同步檔：'+saved.name);}});
  }
  window.CourseSync={mount};
})();
