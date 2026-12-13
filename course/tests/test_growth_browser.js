// This HTML-only fixture serves the complete single-file edition.
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),http=require('node:http');
const {chromium}=require('playwright');
const root=path.resolve(__dirname,'..'),data=require('../source/practice-data.js'),course=data.course;
const shots=process.env.COURSE_TEST_ARTIFACT_DIR||path.join(require('node:os').tmpdir(),'course-growth-review');fs.mkdirSync(shots,{recursive:true});
(async()=>{
 const server=http.createServer((req,res)=>{res.setHeader('Content-Type','text/html; charset=utf-8');res.end(fs.readFileSync(path.join(root,'offline.html')));});await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{})});
 const context=await browser.newContext({acceptDownloads:true}),page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(String(e)));
 const url='http://127.0.0.1:'+server.address().port+'/index.html';let count=0;
 const check=async(name,fn)=>{await fn();count++;console.log('PASS '+name);};
 const go=async hash=>{await page.evaluate(hash=>{location.hash=hash;},hash);await page.locator('#'+hash).waitFor({state:'visible'});};
 const download=async(button,name)=>{const [d]=await Promise.all([page.waitForEvent('download'),button.click()]);const file=path.join(shots,course+'-'+name);await d.saveAs(file);return fs.readFileSync(file,'utf8');};
 try{
  await page.goto(url);await page.waitForFunction(()=>!!window.GrowthPath&&!!window.CourseTraining);
  await check('role and stage selection persists and opens the actual engineering task',async()=>{
   await go('learning-path');await page.locator('#growth-role').focus();await page.locator('#growth-role').selectOption('ml');assert.equal(await page.evaluate(()=>document.activeElement.id),'growth-role');await page.locator('#growth-level').selectOption('2');await page.reload();
   assert.equal(await page.locator('#growth-role').inputValue(),'ml');assert.equal(await page.locator('#growth-level').inputValue(),'2');
   assert.match(await page.locator('.growth-path').innerText(),/對完整服務與實驗負責/);
   const first=page.locator('.growth-tasks a').first();assert.match(await first.getAttribute('href'),/capstone-research-stack/);
   if(course==='sd'){await first.click();assert.equal(await page.locator('#engineering-path [data-eng-project="capstone-research-stack"]').getAttribute('aria-pressed'),'true');}
  });
  await check('desktop and phone paths stay readable with keyboard focus and both themes',async()=>{
   for(const width of [1440,390,320])for(const theme of ['light','dark']){
    await page.setViewportSize({width,height:900});await page.locator('#theme-select').selectOption(theme);await go('learning-path');
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
    for(const id of ['growth-role','growth-level']){const el=page.locator('#'+id);await el.focus();assert.equal(await el.evaluate(e=>e===document.activeElement),true);assert((await el.boundingBox()).height>=44);}
    await page.screenshot({path:path.join(shots,course+'-growth-'+width+'-'+theme+'.jpg'),type:'jpeg',quality:78});
   }
  });
  await check('a genuine mistake changes the primary daily action to a different question',async()=>{
   const id=course==='dsa'?'dsa-lower-bound':'sd-06-backlog';
   await page.evaluate(id=>{const q=CoursePractice.questions.find(q=>q.id===id);if(!q)throw new Error('missing source question '+id);let s=TrainingCore.initial(CoursePractice.course);s=TrainingCore.record(s,q,{valid:true,correct:false,answer:q.type==='choice'?(q.answer+1)%q.choices.length:q.answer+1,assisted:false,confidence:'sure'},Date.now()-100);localStorage.setItem(CoursePractice.course+'-training-v1',JSON.stringify(s));},id);
   await page.reload();await go('learning-hub');assert.equal(await page.locator('#training-start').innerText(),'練一題新情境');
   await page.locator('#training-start').click();await page.locator('#practice-prompt').waitFor({state:'visible'});
   const s=await page.evaluate(()=>CourseTraining.snapshot());assert.notEqual(s.session.ids[0],id);assert.equal(s.session.mode,'transfer-repair');
   const q=data.questions.find(q=>q.id===s.session.ids[0]);assert.equal(await page.locator('#practice-prompt').innerText(),q.prompt);
   if(q.type==='choice')await page.locator('.practice-form input[name="answer"][value="'+q.answer+'"]').check();else await page.locator('#practice-number-answer').fill(String(q.answer));
   await page.getByRole('button',{name:'送出答案',exact:true}).click();await page.locator('.practice-next').click();
   await go('learning-hub');assert.notEqual(await page.locator('#training-start').innerText(),'練一題新情境');
  });
  await check('the named passport link opens and focuses the actual passport',async()=>{
   await go('learning-path');await page.getByRole('link',{name:'兩課學習護照',exact:true}).click();await page.waitForFunction(()=>document.activeElement.id==='growth-passport');
   const box=await page.locator('#growth-passport').boundingBox();assert(box.y>=0&&box.y<page.viewportSize().height/2);
  });
  await check('cross-course passport merges real notes, drafts and shared goals without losing local work',async()=>{
   await page.evaluate(()=>{const s=CourseTraining.snapshot(),q=CoursePractice.questions[0];s.notes[q.lesson]='本機草稿：保留邊界推理';s.session={ids:[q.id],cursor:0,mode:'daily',started:123,answers:{},draft:{response:'17',confidence:'sure',hint:false}};localStorage.setItem(CoursePractice.course+'-training-v1',JSON.stringify(s));});
   await page.reload();await go('learning-progress');
   const other=course==='dsa'?'sd':'dsa';
   const remote={format:'course-learning-progress',version:1,course:other,exportedAt:new Date().toISOString(),training:{version:1,course:other,settings:{minutes:30,track:'all'},cards:{},history:[],work:{},workHistory:[],notes:{remote:'另一課：實驗設計'},session:null,pausedSessions:[]},storage:{[other+'-code-arena-v1']:{drafts:{remote:'def solve(): return 7'}}}};
   const local=await page.evaluate(()=>CourseTraining.buildBundle());local.training.notes[data.questions[0].lesson]='另一台裝置：比較兩個方案';local.training.session=null;
   const packet={format:'course-learning-passport',version:1,goal:{role:'research',level:3,minutes:30},courses:{[other]:[remote],[course]:[local]}};
   await page.locator('#growth-passport-file').setInputFiles({name:'passport.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(packet))});
   await page.locator('.growth-toggle').waitFor({state:'visible'});const toggle=await page.locator('.growth-toggle').boundingBox();assert(toggle.height>=44);assert.equal(await page.getByRole('button',{name:'合併學習護照',exact:true}).evaluate(e=>e.classList.contains('primary')),true);
   await Promise.all([page.waitForEvent('load'),page.getByRole('button',{name:'合併學習護照',exact:true}).click()]);await page.waitForFunction(()=>!!window.CourseTraining&&!!window.GrowthPath);
   const state=await page.evaluate(()=>CourseTraining.snapshot());assert.match(state.notes[data.questions[0].lesson],/本機草稿/);assert.match(state.notes[data.questions[0].lesson],/另一台裝置/);assert.equal(state.settings.minutes,30);assert([state.session,...state.pausedSessions].some(s=>s?.draft?.response==='17'));
   assert.equal(await page.evaluate(()=>GrowthPath.snapshot().role),'research');
   await go('learning-progress');const text=await download(page.getByRole('button',{name:'匯出兩課護照',exact:true}),'passport.json');const saved=JSON.parse(text);
   assert.equal(saved.courses[other][0].training.notes.remote,'另一課：實驗設計');assert.equal(saved.courses[other][0].storage[other+'-code-arena-v1'].drafts.remote,'def solve(): return 7');
   assert.match(saved.courses[course][0].training.notes[data.questions[0].lesson],/本機草稿/);
   assert.equal(saved.courses[course][0].storage[course+'-growth-path-v1'].role,'research');
   await page.reload();assert.match(await page.locator('#growth-passport').innerText(),/匯入於/);
  });
  await check('report import shows reference versus learner and its exact tested stage',async()=>{
   const project=course==='dsa'?'mixed-systems':'research-stack';
   const report={format:'course-capstone-result',version:1,project,course,stage:'primitives',implementation:'reference',passed:true,seed:71,generatedAt:new Date().toISOString(),checks:[{name:'round trip',passed:true,detail:'3 inputs'}],metrics:{checks:3}};
   await page.locator('#growth-passport > details').evaluate(e=>e.open=true);
   await page.locator('#growth-report-file').setInputFiles({name:'result.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(report))});
   await page.waitForFunction(()=>document.getElementById('growth-status').textContent.includes('已匯入'));
   assert.match(await page.locator('#growth-reports').innerText(),/參考實作/);assert.match(await page.locator('#growth-reports').innerText(),/primitives/);
   const saved=await page.evaluate(()=>GrowthPath.snapshot());assert.equal(saved.reports.length,1);
   const exported=await download(page.getByRole('button',{name:'下載作品總覽',exact:true}),'engineering-evidence.md');assert.match(exported,/primitives/);assert.match(exported,/1\/1 項/);
   await page.locator('#growth-report-file').setInputFiles({name:'invalid.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify({...report,passed:false}))});
   await page.waitForFunction(()=>document.getElementById('growth-status').textContent.includes('不一致'));assert.equal((await page.evaluate(()=>GrowthPath.snapshot())).reports.length,1);
  });
  await check('finished daily recall without a career goal leads to a real coding or architecture action',async()=>{
   await page.evaluate(()=>{localStorage.removeItem(CoursePractice.course+'-growth-path-v1');let s=TrainingCore.initial(CoursePractice.course);const now=Date.now();for(const q of CoursePractice.questions)s=TrainingCore.record(s,q,{valid:true,correct:true,answer:q.answer,assisted:false},now);localStorage.setItem(CoursePractice.course+'-training-v1',JSON.stringify(s));});
   await page.reload();await go('learning-hub');assert.equal(await page.locator('#training-start').innerText(),'開始今天的實作');await page.locator('#training-start').click();await page.locator('#engineering-workshop').waitFor({state:'visible'});
  });
  await check('all flows finish without application errors',async()=>assert.deepEqual(errors,[]));
  console.log(JSON.stringify({course,checks:count,errors}));
 }finally{await browser.close();await new Promise(r=>server.close(r));}
})().catch(e=>{console.error(e);process.exitCode=1;});
