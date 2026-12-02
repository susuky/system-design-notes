'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),{chromium}=require('playwright');
(async()=>{
 const root=path.join(__dirname,'..'),course=path.basename(root).startsWith('system')?'sd':'dsa',storageKey=course==='dsa'?'dsa-code-arena-v1':'sd-design-studio-v1';
 const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH||(process.platform==='win32'?'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe':undefined)});
 try{
  for(const mode of ['read','write','continuous']){
   const page=await browser.newPage();const errors=[];page.on('pageerror',e=>errors.push(e.message));
   try{
    await page.setContent('<div id="course-sync-controls"></div><p id="course-sync-status"></p>');
    await page.addScriptTag({content:fs.readFileSync(path.join(root,'source/progress-transfer.js'),'utf8')});
    await page.evaluate(({course,storageKey,mode})=>{
     window.CoursePractice={course};window.localDraft='initial draft';window.draftAt=1;window.writeCount=0;window.applied=false;
     window.editDraft=text=>{window.localDraft=text;window.draftAt++;};
     window.remoteText=JSON.stringify({format:'course-learning-progress',version:1,course,training:{course},storage:{[storageKey]:{drafts:{other:'second device draft'},draftUpdatedAt:{other:1}}}});
     window.CourseTraining={
      buildBundle:()=>({format:'course-learning-progress',version:1,course,exportedAt:new Date().toISOString(),training:{course},storage:{[storageKey]:{drafts:{current:window.localDraft},draftUpdatedAt:{current:window.draftAt}}}}),
      mergeBundle:(local,remote)=>({...local,storage:{[storageKey]:ProgressTransfer.workshop(local.storage[storageKey],remote.storage?.[storageKey])}}),
      applyBundle:bundle=>{window.appliedBundle=structuredClone(bundle);window.localDraft=bundle.storage[storageKey].drafts.current;window.applied=true;}
     };
     let readCount=0;
     window.testHandle={
      name:'learning-progress.json',queryPermission:async()=>'granted',
      getFile:async()=>{
       readCount++;
       if(mode==='read'&&readCount===1)await new Promise(resolve=>window.releaseRead=resolve);
       return {text:async()=>window.remoteText};
      },
      createWritable:async()=>{
       let buffer='';
       return {
        write:async text=>{
         window.writeCount++;buffer=text;
         if(mode==='write'&&window.writeCount===1)await new Promise(resolve=>window.releaseWrite=resolve);
         if(mode==='continuous')window.editDraft('edit during write '+window.writeCount);
        },
        close:async()=>{window.remoteText=buffer;},
        abort:async()=>{}
       };
      }
     };
     window.showOpenFilePicker=async()=>[window.testHandle];window.showSaveFilePicker=async()=>window.testHandle;
    },{course,storageKey,mode});
    await page.addScriptTag({content:fs.readFileSync(path.join(root,'source/course-sync.js'),'utf8')});
    await page.evaluate(()=>CourseSync.mount());
    await page.getByRole('button',{name:'選擇同步檔',exact:true}).click();
    if(mode==='read'){
     await page.waitForFunction(()=>typeof releaseRead==='function');
     await page.evaluate(()=>{editDraft('edited while reading file');releaseRead();});
    }
    if(mode==='write'){
     await page.waitForFunction(()=>typeof releaseWrite==='function');
     await page.evaluate(()=>{editDraft('edited while writing file');releaseWrite();});
    }
    await page.waitForFunction(()=>!document.querySelector('#course-sync-controls button').disabled);
    const result=await page.evaluate(key=>({local:localDraft,remote:JSON.parse(remoteText).storage[key].drafts,writes:writeCount,status:document.getElementById('course-sync-status').textContent,applied:appliedBundle?.storage[key].drafts}),storageKey);
    if(mode==='read'){
     assert.equal(result.local,'edited while reading file');assert.equal(result.remote.current,result.local);assert.equal(result.remote.other,'second device draft');
    }else if(mode==='write'){
     assert.equal(result.local,'edited while writing file');assert.equal(result.remote.current,result.local);assert.equal(result.remote.other,'second device draft');assert.ok(result.writes>=2,'new edit is actually written back');
    }else{
     assert.ok(result.writes<=3,'continuous typing does not loop forever');
     assert.equal(result.local,'edit during write '+result.writes,'latest typing stays on this device');
     assert.notEqual(result.remote.current,result.local,'last edit happened after the last file write');
     assert.ok(!result.status.startsWith('已同步到'),'status does not claim the last edit reached the file');
     assert.match(result.status,/本機|再同步|未同步/,'status tells learner how to finish sync');
    }
    assert.deepEqual(errors,[]);
    console.log('PASS '+course+' file sync '+mode+': '+result.writes+' writes, '+result.status);
   }finally{await page.close();}
  }
 }finally{await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
