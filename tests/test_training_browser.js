'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const { chromium } = require('playwright');
const http = require('node:http');
const root = path.resolve(__dirname, '..');
const data = require('../source/practice-data.js');
const course = data.course;
let url = process.env.COURSE_URL;
const shots = process.env.COURSE_SCREENSHOTS || path.join(os.tmpdir(), 'learn-cs-training');
fs.mkdirSync(shots,{recursive:true});
(async()=>{
 let server;
 if(!url){
  server=http.createServer((req,res)=>{
   if(req.url.split('?')[0]==='/index.html'){res.setHeader('Content-Type','text/html; charset=utf-8');res.end(fs.readFileSync(path.join(root,'index.html')));}
   else{res.writeHead(404);res.end();}
  });
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  url='http://127.0.0.1:'+server.address().port+'/index.html';
 }
 const origin=new URL(url).origin;
 const browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{})});
 const context=await browser.newContext({viewport:{width:1280,height:900},acceptDownloads:true});
 // Serve the built artifact directly so host traffic filters cannot inject HTML into the fixture.
 await context.route('**/index.html',route=>route.fulfill({status:200,contentType:'text/html; charset=utf-8',body:fs.readFileSync(path.join(root,'index.html'))}));
 const page=await context.newPage(),errors=[],requests=[],checks=[];
 page.on('pageerror',e=>errors.push(String(e)));
 page.on('request',r=>{if(/^https?:/.test(r.url())&&!r.url().startsWith(origin+'/'))requests.push(r.url());});
 const check=async(name,run)=>{await run();checks.push(name);console.log('PASS '+name);};
 const qstate=()=>page.evaluate(()=>{const s=CourseTraining.snapshot();const q=CoursePractice.questions.find(x=>x.id===s.session.ids[s.session.cursor]);return {s,q};});
 async function answer(correct=true) {
  const {q}=await qstate();
  if(q.type==='choice')await page.locator('.practice-form input[name="answer"][value="'+(correct?q.answer:(q.answer+1)%q.choices.length)+'"]').check();
  else await page.locator('#practice-number-answer').fill(String(correct?q.answer:q.answer+99999));
  await page.getByRole('button',{name:'送出答案',exact:true}).click();
 }
 async function noOverflow(){
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'document overflow');
 }
 try{
 await page.goto(url); await page.waitForFunction(()=>!!window.CourseTraining);
 await check('first visit has a direct training entry and empty-state metrics',async()=>{
  assert.equal(await page.locator('#learning-hub').isVisible(),true);
  assert.equal(await page.locator('#training-start').innerText(),'開始今天的訓練');
  assert.equal(await page.locator('#engineering-workshop').isVisible(),false);
  await noOverflow();
  await page.screenshot({path:path.join(shots,course+'-training-desktop.png')});
 });
 await check('diagnostic starts a diverse eight-question session',async()=>{
  await page.locator('#training-diagnostic').click();
  await page.waitForFunction(()=>location.hash==='#practice-session');
  const {s}=await qstate();assert.equal(s.session.ids.length,8);assert.equal(new Set(s.session.ids).size,8);
 });
 await check('blank submission does not create an attempt',async()=>{
  await page.getByRole('button',{name:'送出答案',exact:true}).click();
  assert.equal(await page.locator('.practice-error').isVisible(),true);
  assert.equal((await qstate()).s.history.length,0);
 });
 await check('draft, confidence and shuffled order survive reload',async()=>{
  const {q}=await qstate();
  if(q.type==='choice')await page.locator('.practice-form input[name="answer"][value="'+q.answer+'"]').check();
  else await page.locator('#practice-number-answer').fill('123');
  await page.locator('#practice-confidence').selectOption('sure');
  const before=(await qstate()).s.session;
  await page.reload();await page.waitForFunction(()=>!!window.CourseTraining);
  const after=(await qstate()).s.session;
  assert.equal(after.draft.response,before.draft.response);
  assert.equal(after.draft.confidence,'sure');
  assert.deepEqual(after.orders||{},before.orders||{});
 });
 await check('wrong answer gives actionable feedback and ten-minute review',async()=>{
  await answer(false);
  const {s,q}=await qstate();
  assert.equal(s.cards[q.id].lastScore,0);
  assert(s.cards[q.id].due-s.cards[q.id].last===600000);
  assert.equal(await page.locator('.practice-feedback').isVisible(),true);
  assert((await page.locator('.practice-feedback').innerText()).includes(q.explanation));
  assert.equal(await page.getByRole('button',{name:'送出答案',exact:true}).isDisabled(),true);
  await page.reload();await page.waitForFunction(()=>!!window.CourseTraining);
  assert.equal((await qstate()).s.history.length,1);
 });
 await check('pause, resume and next keep the same session',async()=>{
  await page.locator('#practice-pause').click();
  await page.locator('#training-start').click();
  assert.equal((await qstate()).s.history.length,1);
  await page.locator('.practice-next').click();
  assert.equal((await qstate()).s.session.cursor,1);
 });
 await check('hint-assisted correct answer is scheduled without mastery credit',async()=>{
  const hinted=await page.evaluate(()=>{
   document.querySelector('.practice-hint summary').click();
   return CourseTraining.snapshot().session.draft?.hint;
  });
  assert.equal(hinted,true,'opening a hint must be recorded before toggle is dispatched');
  await answer(true);
  const {s,q}=await qstate();assert.equal(s.cards[q.id].stage,0);assert.equal(s.cards[q.id].assisted,true);
 });
 await check('independent success is due next day and does not duplicate on reload',async()=>{
  await page.locator('.practice-next').click();
  await answer(true);
  const {s,q}=await qstate();assert.equal(s.cards[q.id].stage,1);
  assert.equal(s.cards[q.id].due-s.cards[q.id].last,86400000);
  const length=s.history.length;
  await page.reload();await page.waitForFunction(()=>!!window.CourseTraining);
  assert.equal((await qstate()).s.history.length,length);
 });
 await check('reading unit connects to practice and preserves its own notebook',async()=>{
  const lesson=data.questions[0].lesson;
  await page.goto(url+'#'+lesson);
  await page.locator('#reader-practice summary').click();
  await page.locator('#reader-note').fill('我的反例：空輸入、零與重複值。');
  await page.locator('#bookmark-button').click();
  await page.reload();await page.waitForFunction(()=>!!window.CourseTraining);
  assert.equal(await page.locator('#reader-note').inputValue(),'我的反例：空輸入、零與重複值。');
  await page.locator('#reader-practice-button').click();
  const {s}=await qstate();
  assert(s.session.ids.every(id=>data.questions.find(q=>q.id===id).chapter===data.questions[0].chapter));
 });
 await check('progress export contains graded evidence and notes',async()=>{
  await page.goto(url+'#learning-progress');
  const downloadPromise=page.waitForEvent('download');
  await page.locator('#training-export').click();
  const download=await downloadPromise;
  const file=await download.path(),bundle=JSON.parse(fs.readFileSync(file,'utf8'));
  assert.equal(bundle.course,course);assert.equal(bundle.training.history.length,3);
  const readerKey=course==='sd'?'system-design-textbook-v1':'dsa-course-state-v1';
  assert.equal(bundle.storage[readerKey].bookmarks.length,1);
  assert(Object.values(bundle.training.notes).includes('我的反例：空輸入、零與重複值。'));
  global.bundle=bundle;
 });
 await check('wrong-course import leaves current progress intact',async()=>{
  const wrong={...global.bundle,course:course==='dsa'?'sd':'dsa'};
  await page.locator('#training-import-file').setInputFiles({name:'wrong.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(wrong))});
  await page.waitForFunction(()=>document.getElementById('training-import-status').textContent.includes('匯入失敗'));
  assert.equal(await page.evaluate(()=>CourseTraining.snapshot().history.length),3);
 });
 await check('valid import previews and restores a concrete backup',async()=>{
  await page.locator('#training-import-file').setInputFiles({name:'progress.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(global.bundle))});
  await Promise.all([page.waitForEvent('load'),page.getByRole('button',{name:'匯入這份進度',exact:true}).click()]);
  await page.waitForFunction(()=>!!window.CourseTraining);
  assert.equal(await page.evaluate(()=>CourseTraining.snapshot().history.length),3);
 });
 await check('portfolio downloads actual learning evidence',async()=>{
  const promise=page.waitForEvent('download');await page.locator('#training-portfolio').click();
  const file=await (await promise).path();const content=fs.readFileSync(file,'utf8');
  assert(content.includes('我的反例'));assert(content.includes('待複習'));
 });
 await check('completed diagnostic has a review summary and no dead end',async()=>{
  await page.goto(url+'#learning-hub');await page.locator('#training-diagnostic').click();
  for(let i=0;i<8;i++){await answer(i%2===0);await page.locator('.practice-next').click();}
  assert((await page.locator('#practice-content').innerText()).includes('這一組完成了'));
  assert.equal(await page.getByRole('button',{name:'選其他練習',exact:true}).isVisible(),true);
 });
 await check('sidebar highlights the current workshop, training and course map',async()=>{
  await page.locator('#sidebar a[href="#engineering-workshop"]').click();
  await page.locator('#engineering-workshop').waitFor({state:'visible'});
  assert.equal(await page.locator('#sidebar a[href="#engineering-workshop"]').getAttribute('aria-current'),'page');
  assert.equal(await page.locator('#sidebar a[href="#learning-hub"]').getAttribute('aria-current'),null);
  await page.locator('#sidebar a[href="#learning-hub"]').click();
  await page.locator('#learning-today').waitFor({state:'visible'});
  assert.equal(await page.locator('#sidebar a[href="#learning-hub"]').getAttribute('aria-current'),'page');
  assert.equal(await page.locator('#sidebar a[href="#engineering-workshop"]').getAttribute('aria-current'),null);
  await page.locator('#sidebar a[href="#course-home"]').click();
  await page.locator('#sidebar a[href="#course-home"][aria-current="page"]').waitFor({state:'attached'});
  assert.equal(await page.locator('#sidebar a[href="#course-home"]').getAttribute('aria-current'),'page');
 });
 for(const width of [390,320]){
  await check('mobile '+width+' navigation, quiz, progress and workshop fit viewport',async()=>{
   await page.setViewportSize({width,height:844});
   for(const hash of ['learning-hub','practice-session','learning-progress','engineering-workshop']){
    await page.goto(url+'#'+hash);await page.waitForFunction(()=>!!window.CourseTraining);await noOverflow();
    assert.equal(await page.locator('#learning-hub').isVisible(),true);
    if(hash==='learning-hub'||hash==='engineering-workshop')await page.screenshot({path:path.join(shots,course+'-'+hash+'-'+width+'.png')});
   }
   await page.locator('#menu-button').click();
   assert.equal(await page.locator('#sidebar').getAttribute('role'),'dialog');
   await page.locator('#sidebar a[href="#learning-hub"]').click();
   assert.equal(await page.locator('#main-content').getAttribute('inert'),null);
  });
 }
 await check('dark theme and keyboard navigation retain readable controls',async()=>{
  await page.setViewportSize({width:1280,height:900});await page.goto(url+'#learning-hub');
  await page.locator('#theme-select').selectOption('dark');
  await page.screenshot({path:path.join(shots,course+'-training-dark.png')});
  await page.locator('#training-start').focus();await page.keyboard.press('Enter');
  await page.locator('#practice-session').waitFor({state:'visible'});
  assert.equal(await page.locator('#practice-session').isVisible(),true);
 });
 await check('empty backup replaces stale workshop drafts and reader bookmarks',async()=>{
  await page.goto(url+'#learning-progress');
  const backup=await page.evaluate(()=>{
   const course=CoursePractice.course,key=course==='sd'?'sd-design-studio-v1':'dsa-code-arena-v1';
   localStorage.setItem(key,JSON.stringify({stale:true}));
   return {format:'course-learning-progress',version:1,course,training:TrainingCore.initial(course),storage:{}};
  });
  await page.locator('#training-import-file').setInputFiles({name:'empty.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(backup))});
  await Promise.all([page.waitForEvent('load'),page.getByRole('button',{name:'匯入這份進度',exact:true}).click()]);
  await page.waitForFunction(()=>!!window.CourseTraining);
  const result=await page.evaluate(()=>{
   const c=CoursePractice.course,reader=c==='sd'?'system-design-textbook-v1':'dsa-course-state-v1';
   return {history:CourseTraining.snapshot().history.length,workshop:localStorage.getItem(c==='sd'?'sd-design-studio-v1':'dsa-code-arena-v1'),reader:JSON.parse(localStorage.getItem(reader))};
  });
  assert.equal(result.history,0);assert(!result.workshop||!JSON.parse(result.workshop).stale);assert.equal(result.reader.bookmarks.length,0);
 });
 await check('blocked browser storage keeps the notebook usable with honest status',async()=>{
  const blocked=await browser.newContext({viewport:{width:390,height:844}});
  await blocked.route('**/index.html',route=>route.fulfill({status:200,contentType:'text/html; charset=utf-8',body:fs.readFileSync(path.join(root,'index.html'))}));
  await blocked.addInitScript(()=>{Storage.prototype.setItem=function(){throw new DOMException('Full','QuotaExceededError');};});
  const p=await blocked.newPage();p.on('pageerror',e=>errors.push(String(e)));
  await p.goto(url+'#'+data.questions[0].lesson);await p.waitForFunction(()=>!!window.CourseTraining);
  await p.locator('#reader-practice summary').click();await p.locator('#reader-note').fill('仍可匯出的筆記');
  assert.equal(await p.locator('#reader-note-status').innerText(),'暫存於本頁');
  assert.equal(await p.evaluate(()=>Object.values(CourseTraining.snapshot().notes)[0]),'仍可匯出的筆記');
  await blocked.close();
 });
 assert.deepEqual(errors,[]);assert.deepEqual(requests,[]);
 console.log(JSON.stringify({course,checks:checks.length,errors,requests,screenshots:shots}));
 }finally{await browser.close();if(server)await new Promise(resolve=>server.close(resolve));}
})().catch(error=>{console.error(error);process.exitCode=1;});
