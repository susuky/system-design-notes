'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const {pathToFileURL}=require('node:url'),{chromium}=require('playwright');
const root=path.resolve(__dirname,'..'),course=require('../source/practice-data.js').course;
const career=require('../practice/engineering/career/metadata.json');
const added=career.exercises.find(e=>e.followupAnswers?.length),research=career.exercises.find(e=>e.role==='research'&&e.level==='senior'&&e.followupAnswers?.length);
const shots=process.env.COURSE_TEST_ARTIFACT_DIR||path.join(os.tmpdir(),'learn-cs-interview-review');
fs.mkdirSync(shots,{recursive:true});
(async()=>{
 const browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{})});
 let groups=0;
 try{
  for(const width of [1440,390,320]){
   const context=await browser.newContext({viewport:{width,height:900},offline:true,acceptDownloads:true});
   const page=await context.newPage(),errors=[],requests=[];page.on('pageerror',e=>errors.push(e.message));page.on('request',r=>{if(/^https?:/.test(r.url()))requests.push(r.url());});
   const base=pathToFileURL(path.join(root,'index.html')).href;
   await page.goto(base+'?project=career&projectTab=practice#engineering-path');
   await page.locator('[data-eng-interview="question"]').waitFor();
   const question=()=>page.locator('[data-eng-interview="question"]');
   const role=()=>page.locator('[data-eng-interview="role"]'),level=()=>page.locator('[data-eng-interview="level"]');
   const item=()=>page.locator('.eng-exercise');
   const saved=async id=>page.evaluate(id=>window.EngineeringPath.snapshot().projects.career.exercises[id],id);
   assert.match(await page.title(),/演算法|系統設計/);
   assert.equal(await item().count(),1);
   assert.equal(await question().locator('option').count(),career.exercises.length);
   assert.equal(await question().inputValue(),career.exercises[0].id);groups++;
   await question().selectOption(added.id);
   assert.equal(await item().getAttribute('data-eng-exercise'),added.id);
   assert.equal(new URL(page.url()).searchParams.get('projectExercise'),added.id);
   await page.reload();await question().waitFor();assert.equal(await question().inputValue(),added.id);groups++;
   await role().selectOption('research');await level().selectOption('senior');
   const options=await question().locator('option').evaluateAll(ns=>ns.map(n=>n.value));
   assert(options.includes(research.id));
   assert(options.every(id=>{const e=career.exercises.find(x=>x.id===id);return ['general','research'].includes(e.role)&&['all','senior'].includes(e.level);}));
   await question().selectOption(research.id);
   await item().getByRole('button',{name:'對照推導',exact:true}).click();assert.equal(await item().locator('.eng-answer').isVisible(),false);
   const draft='先推導不變量，再用另一個輸入與單程序參考檢查。';
   await item().locator('[data-eng-answer]').fill(draft);
   await item().getByRole('button',{name:'開始計時',exact:true}).click();
   await page.waitForTimeout(1100);
   await page.reload();await question().waitFor();assert.equal(await question().inputValue(),research.id);
   assert.equal(await item().locator('[data-eng-answer]').inputValue(),draft);
   assert((await saved(research.id)).runningSince>0);groups++;
   await question().selectOption('english-decision');
   const paused=await saved(research.id);assert.equal(paused.runningSince,0);assert(paused.elapsed>=1000);
   await item().locator('[data-eng-answer]').fill('I chose the smallest experiment that could falsify the proposal.');
   await question().selectOption(research.id);
   assert.equal(await item().locator('[data-eng-answer]').inputValue(),draft);
   assert.equal((await saved(research.id)).elapsed,paused.elapsed);
   assert((await item().locator('.eng-timer').innerText()).includes('繼續計時'));
   assert.equal((await saved('english-decision')).answer,'I chose the smallest experiment that could falsify the proposal.');groups++;
   await item().getByRole('button',{name:'面試官追問',exact:true}).click();
   assert.equal(await item().locator('.eng-followups li').count(),1);
   assert.equal((await saved(research.id)).followups,1);
   await item().getByRole('button',{name:'提示',exact:true}).click();
   await item().getByRole('button',{name:'對照推導',exact:true}).click();
   assert.equal(await item().locator('.eng-followup-answer').count(),research.followups.length);
   await item().locator('.eng-followup-answer summary').first().click();
   assert((await item().locator('.eng-followup-answer').first().innerText()).includes(research.followupAnswers[0]));
   await item().locator('textarea').last().fill('補上權重、分母與限制改變後的驗收。');
   await item().getByRole('button',{name:'完成這次練習',exact:true}).click();
   const done=await saved(research.id);assert(done.reviewedAt>0);assert(done.hinted&&done.revealed);
   await item().getByRole('button',{name:'開始新一輪',exact:true}).click();
   assert.equal(await question().inputValue(),research.id);
   const next=await saved(research.id);assert.equal(next.answer,'');assert.equal(next.followups,0);assert.equal(next.hinted,false);assert.equal(next.revealed,false);
   assert(next.history.some(r=>r.answer===draft&&r.hinted&&r.revealed));groups++;
   for(const select of await page.locator('.eng-interview-picker select').all()){
    const box=await select.boundingBox();assert(box.height>=44);assert(box.width>0&&box.x>=0&&box.x+box.width<=width+1);
   }
   await question().focus();assert.equal(await page.evaluate(()=>document.activeElement.dataset.engInterview),'question');
   assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
   await page.locator('#theme-select').selectOption('dark');
   await page.locator('.eng-interview-picker').scrollIntoViewIfNeeded();
   await page.screenshot({path:path.join(shots,course+'-interview-'+width+'-dark.png')});groups++;
   await role().selectOption('all');await level().selectOption('all');
   assert.equal(await question().locator('option').count(),career.exercises.length);
   // Due practice chooses its own scenario even when a different role was being viewed.
   await page.evaluate(id=>{
    const s=window.EngineeringPath.snapshot(),row=s.projects.career.exercises[id],now=Date.now();
    row.answer='待一週後重做的解法';row.reflection='改變限制';row.reviewedAt=now-8*86400000;row.dueAt=now-86400000;row.updatedAt=now;
    localStorage.setItem(window.EngineeringPath.storageKey,JSON.stringify(s));
   },research.id);
   await page.goto(base+'#learning-hub');await page.waitForFunction(()=>!!window.EngineeringPath);
   await page.locator('.training-nav a[href="#practice-library"]').click();
   await page.locator('.practice-recommendations > summary').click();
   const rec=page.locator('#training-growth').getByRole('link',{name:'開始回顧',exact:true});
   await rec.click();await question().waitFor();assert.equal(await question().inputValue(),research.id);
   groups++;
   assert.deepEqual(errors,[]);assert.deepEqual(requests,[]);await context.close();
  }
  console.log(JSON.stringify({suite:'interview-browser',course,groups,questions:career.exercises.length,newQuestions:career.exercises.filter(e=>e.followupAnswers?.length).length,shots}));
 }finally{await browser.close();}
})().catch(error=>{console.error(error);process.exit(1);});
