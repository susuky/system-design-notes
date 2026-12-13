'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),http=require('node:http');
const {chromium}=require('playwright');
const root=process.env.COURSE_ROOT?path.resolve(process.env.COURSE_ROOT):path.resolve(__dirname,'..');
const course=require(path.join(root,'source','practice-data.js')).course;
const key=course+'-engineering-path-v1';
let html=fs.readFileSync(path.join(root,'offline.html'),'utf8');
if(process.env.ENGINEERING_CANDIDATE){
  const original=fs.readFileSync(path.join(root,'source','engineering-path.js'),'utf8');
  assert(html.includes(original),'the built page contains its source module');
  html=html.replace(original,()=>fs.readFileSync(process.env.ENGINEERING_CANDIDATE,'utf8'));
}
const ready=page=>page.waitForFunction(()=>window.EngineeringPath&&window.CourseTraining);
async function openCheckpoint(input){
  const section=input.locator('xpath=ancestor::details[1]');
  if(!await section.evaluate(el=>el.open))await section.locator(':scope > summary').click();
}

async function chooseProject(page,id){
 const card=page.locator('#engineering-path-content .gallery-catalog [data-gallery-choice="'+id+'"]');
 const back=page.locator('#engineering-path-content [data-gallery-return="engineering-path"]');
 await card.filter({visible:true}).or(back.filter({visible:true})).first().waitFor();
 if(!await card.isVisible())await back.click();
 await card.click();
}
(async()=>{
  // The actual single-file edition is served on one private loopback origin so the two
  // tabs share browser storage. No product file is changed by this test.
  const server=http.createServer((req,res)=>{res.setHeader('Content-Type','text/html;charset=utf-8');res.end(html);});
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH||undefined});
  const errors=[];let groups=0;
  try{
    const context=await browser.newContext({viewport:{width:1440,height:900}});
    await context.addInitScript(({key})=>{
      // Delay event delivery, as happens while a background tab is suspended.
      // Writes still use the browser's real localStorage implementation.
      window.__holdEngineeringStorage=true;
      window.__pendingEngineeringStorage=[];
      window.__engineeringWrites=0;
      const nativeSet=Storage.prototype.setItem;
      Storage.prototype.setItem=function(name,value){
        if(name===key)window.__engineeringWrites++;
        return nativeSet.call(this,name,value);
      };
      const add=window.addEventListener.bind(window);
      window.addEventListener=(type,handler,options)=>{
        if(type!=='storage')return add(type,handler,options);
        return add(type,event=>{
          if(event.key===key&&window.__holdEngineeringStorage)window.__pendingEngineeringStorage.push(()=>handler(event));
          else handler(event);
        },options);
      };
      window.__flushEngineeringStorage=()=>{
        window.__holdEngineeringStorage=false;
        for(const run of window.__pendingEngineeringStorage.splice(0))run();
      };
    },{key});
    const a=await context.newPage(),b=await context.newPage();
    for(const page of [a,b])page.on('pageerror',error=>errors.push(error.message));
    const url='http://127.0.0.1:'+server.address().port+'/index.html';
    for(const page of [a,b]){
      await page.goto(url);await ready(page);
      await page.locator('.chapter-directory a[href="#practice-library"]').click();
      await page.locator('.practice-catalogue a[href="#engineering-path"]').click();
      await chooseProject(page,await page.evaluate(()=>EngineeringData.modules[0].id));
      await page.locator('[data-eng-tab="build"]').click();
    }
    const ids=await a.evaluate(()=>({
      project:EngineeringData.modules[0].id,
      first:EngineeringData.modules[0].checkpoints[0].id,
      second:EngineeringData.modules[0].checkpoints[1].id,
      exercise:EngineeringData.modules[0].exercises[0].id,
      other:EngineeringData.modules[1].id,
      otherCheckpoint:EngineeringData.modules[1].checkpoints[0].id
    }));
    const first=a.locator('[data-eng-artifact="'+ids.first+'"]');
    const second=b.locator('[data-eng-artifact="'+ids.second+'"]');
    await openCheckpoint(second);
    await first.fill('A: measured outputs and thread schedule');
    await second.fill('B: queue capacity and cancellation outputs');
    await a.evaluate(()=>window.__flushEngineeringStorage());
    await b.evaluate(()=>window.__flushEngineeringStorage());
    await a.reload();await ready(a);
    const persisted=await a.evaluate(ids=>{
      const snapshot=EngineeringPath.snapshot(),disk=JSON.parse(localStorage.getItem(EngineeringPath.storageKey));
      return [snapshot,disk].map(s=>[s.projects[ids.project].checkpoints[ids.first].artifact,s.projects[ids.project].checkpoints[ids.second].artifact]);
    },ids);
    for(const pair of persisted){assert(pair[0].startsWith('A:'));assert(pair[1].startsWith('B:'));}
    groups++;

    await a.evaluate(()=>window.__flushEngineeringStorage());
    await a.locator('[data-eng-tab="practice"]').click();
    const editor=a.locator('[data-eng-answer="'+ids.exercise+'"]');
    await editor.fill('reasoning one');
    await editor.evaluate(el=>{window.__editorProbe=el;el.focus();});
    await chooseProject(b,ids.other);
    await b.locator('[data-eng-tab="build"]').click();
    await b.locator('[data-eng-artifact="'+ids.otherCheckpoint+'"]').fill('other project progress');
    await a.waitForFunction(d=>EngineeringPath.snapshot().projects[d.other]?.checkpoints[d.otherCheckpoint]?.artifact==='other project progress',ids);
    assert(await a.evaluate(()=>document.activeElement===window.__editorProbe&&window.__editorProbe.isConnected),'remote merge preserves the focused editor');
    await editor.pressSequentially(' + reasoning two',{delay:5});
    const answer=await a.evaluate(ids=>({
      model:EngineeringPath.snapshot().projects[ids.project].exercises[ids.exercise].answer,
      disk:JSON.parse(localStorage.getItem(EngineeringPath.storageKey)).projects[ids.project].exercises[ids.exercise].answer
    }),ids);
    assert.equal(answer.model,'reasoning one + reasoning two');assert.equal(answer.disk,answer.model);
    assert.equal(await a.evaluate(()=>EngineeringPath.snapshot().selected),ids.project);
    assert.equal(await b.evaluate(()=>EngineeringPath.snapshot().selected),ids.other);
    await a.waitForTimeout(150);
    const writes1=await Promise.all([a.evaluate(()=>window.__engineeringWrites),b.evaluate(()=>window.__engineeringWrites)]);
    await a.waitForTimeout(150);
    const writes2=await Promise.all([a.evaluate(()=>window.__engineeringWrites),b.evaluate(()=>window.__engineeringWrites)]);
    assert.deepEqual(writes2,writes1,'storage synchronization settles without an echo loop');
    const continuous=await a.evaluate(ids=>EngineeringPath.snapshot().projects[ids.project].exercises[ids.exercise].alternatives,ids);
    assert(!continuous.some(v=>v.answer.startsWith('reasoning one +')),'ordinary typing must not produce one alternative per character');
    groups++;

    await a.reload();await ready(a);await a.evaluate(()=>window.__flushEngineeringStorage());
    assert.equal(await a.evaluate(ids=>EngineeringPath.snapshot().projects[ids.project].exercises[ids.exercise].answer,ids),answer.model);
    const sameEditor=a.locator('[data-eng-answer="'+ids.exercise+'"]');
    await chooseProject(b,ids.project);
    await b.locator('[data-eng-tab="practice"]').click();
    await sameEditor.fill('A same-field draft');
    await b.waitForFunction(ids=>EngineeringPath.snapshot().projects[ids.project]?.exercises[ids.exercise]?.answer==='A same-field draft',ids);
    await b.locator('[data-eng-answer="'+ids.exercise+'"]').fill('B latest same-field draft');
    await a.waitForFunction(ids=>EngineeringPath.snapshot().projects[ids.project]?.exercises[ids.exercise]?.answer==='B latest same-field draft',ids);
    await b.close();
    await sameEditor.pressSequentially(' + continued',{delay:5});
    await a.reload();await ready(a);
    const conflict=await a.evaluate(ids=>EngineeringPath.snapshot().projects[ids.project].exercises[ids.exercise],ids);
    assert.equal(conflict.answer,'A same-field draft + continued');
    assert(conflict.alternatives.some(v=>v.answer==='B latest same-field draft'),'closed peer draft survives subsequent typing and reload');
    groups++;
    assert.deepEqual(errors,[]);
    console.log(JSON.stringify({suite:'engineering-storage-browser',course,groups,artifactsSurviveReload:true,focusPreserved:true,typing:answer.model,writesSettled:writes2,sameFieldConflictPreserved:true,errors}));
    await context.close();
  }finally{await browser.close();server.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
