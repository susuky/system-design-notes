// This HTML-only fixture serves the complete single-file edition.
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),http=require('node:http');
const {chromium}=require('playwright');
const root=path.resolve(__dirname,'..'),data=require('../source/practice-data.js'),course=data.course;
const shots=process.env.COURSE_TEST_ARTIFACT_DIR||path.resolve(root,'..','.audit-evidence-3db55f46','upgrade');
fs.mkdirSync(shots,{recursive:true});
async function openProgressTools(page, records=false) {
 const menu=page.locator('.gallery-progress-tools');
 if(!await menu.evaluate(el=>el.open)) await menu.locator(':scope > summary').click();
 if(records){const bulk=page.locator('.gallery-progress-records');if(!await bulk.evaluate(el=>el.open)) await bulk.locator(':scope > summary').click();}
}
(async()=>{
 const server=http.createServer((req,res)=>{res.setHeader('Content-Type','text/html;charset=utf-8');res.end(fs.readFileSync(path.join(root,'offline.html')));});
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 const url='http://127.0.0.1:'+server.address().port+'/index.html';
 const browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{})});
 const errors=[],checks=[];
 const check=async(name,fn)=>{await fn();checks.push(name);console.log('PASS '+name);};
 try {
 for(const width of [1440,390,320]){
  const context=await browser.newContext({viewport:{width,height:900},acceptDownloads:true});
  const page=await context.newPage();page.on('pageerror',e=>errors.push(String(e)));
  const go=async id=>{await page.evaluate(id=>{location.hash=id;},id);await page.locator('#'+(id==='learning-hub'?'learning-today':id)).waitFor({state:'visible'});};
  const load=async s=>{await page.evaluate(s=>localStorage.setItem(CoursePractice.course+'-training-v1',JSON.stringify(s)),s);await page.reload();await page.waitForFunction(()=>!!window.CourseTraining);};
  const selected=()=>page.locator(course==='dsa'?'.arena-select':'#ds-scenario').inputValue();
  const noOverflow=async()=>assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'viewport overflow '+width);
  try{
   await page.goto(url);await page.waitForFunction(()=>!!window.CourseTraining);
   const tasks=await page.evaluate(()=>LearningPath.catalogue());
   await check(width+' daily alternative opens its exact suggested work',async()=>{
    assert(await page.locator('#course-home').isVisible());
    if(await page.locator('#menu-button').isVisible())await page.locator('#menu-button').click();
    await page.locator('#sidebar a[href="#learning-hub"]').click();
    await page.locator('.training-alternative summary').click();
    const action=page.locator('.training-workshop-link'),id=await action.getAttribute('data-work-id');assert(tasks.some(task=>task.id===id));
    await action.click();await page.locator(course==='dsa'?'.arena-select':'#ds-scenario').waitFor({state:'visible'});
    assert.equal(await selected(),course==='dsa'?id:id.replace(/^design-/,''));await noOverflow();
   });
   await check(width+' every chapter has a working engineering entry',async()=>{
    await go('learning-path');
    const rows=page.locator('.path-chapter');const count=await rows.count();assert.equal(count,course==='dsa'?25:24);
    for(let i=0;i<count;i++)assert(await rows.nth(i).locator('.path-work [data-work-id]').count()>0,'missing work in chapter '+(i+1));
    const target=rows.nth(course==='dsa'?15:8);
    await target.locator('xpath=ancestor::details[contains(@class,"path-phase")]').evaluate(el=>{el.open=true;});
    await target.locator('.path-challenges').evaluate(el=>{el.open=true;});
    const action=target.locator('[data-work-id]').first(),id=await action.getAttribute('data-work-id');await action.click();
    assert.equal(await selected(),course==='dsa'?id:id.replace(/^design-/,''));await noOverflow();
   });
   await check(width+' AI dashboard counts and practice use the same scope',async()=>{
    const s=await page.evaluate(()=>{
     const q=CoursePractice.questions.find(q=>!TrainingCore.matchesTrack(q,CoursePractice.course,'ai'));
     let s=TrainingCore.record(TrainingCore.initial(CoursePractice.course),q,{valid:true,correct:false,answer:-1},Date.now()-2*TrainingCore.DAY);
     s.settings.track='ai';return s;
    });
    await load(s);await go('learning-hub');
    assert.equal(await page.locator('#training-metrics .training-metric strong').first().innerText(),'0');
    assert.equal(await page.locator('#training-weak .training-weak-row').count(),0);
    await page.evaluate(()=>CourseTraining.start('daily'));
    assert(await page.evaluate(()=>CourseTraining.snapshot().session.ids.every(id=>TrainingCore.matchesTrack(CoursePractice.questions.find(q=>q.id===id),CoursePractice.course,'ai'))));
   });
   await check(width+' changing track preserves the draft until starting a new group',async()=>{
    const s=await page.evaluate(()=>{
     const q=CoursePractice.questions.find(q=>!TrainingCore.matchesTrack(q,CoursePractice.course,'ai')),s=TrainingCore.initial(CoursePractice.course);
     s.session={ids:[q.id],cursor:0,mode:'daily',started:Date.now(),answers:{},draft:{response:'7',confidence:'sure',hint:false}};return s;
    });
    await load(s);await go('learning-hub');await page.locator('#training-track').selectOption('ai');
    assert.equal(await page.evaluate(()=>CourseTraining.snapshot().session.draft.response),'7');
    await page.locator('#training-start').click();
    assert(await page.evaluate(()=>CourseTraining.snapshot().pausedSessions.some(s=>s.draft?.response==='7')));
    await page.reload();assert(await page.evaluate(()=>CourseTraining.snapshot().pausedSessions.some(s=>s.draft?.response==='7')));
   });
   await check(width+' completing a quiz leads to a matching engineering task',async()=>{
    const q=data.questions[0];
    await page.evaluate(id=>{const s=TrainingCore.initial(CoursePractice.course);localStorage.setItem(CoursePractice.course+'-training-v1',JSON.stringify(s));},q.id);
    await page.reload();await page.evaluate(id=>CourseTraining.startQuestions([id]),q.id);
    if(q.type==='choice')await page.locator('input[name=answer][value="'+q.answer+'"]').check();else await page.locator('#practice-number-answer').fill(String(q.answer));
    await page.getByRole('button',{name:'送出答案',exact:true}).click();
    await page.getByRole('button',{name:'完成這一組',exact:true}).click();
    const action=page.locator('.practice-apply [data-work-id]'),id=await action.getAttribute('data-work-id');
    assert(tasks.find(task=>task.id===id).chapters.includes(q.chapter));
    await action.click();assert.equal(await selected(),course==='dsa'?id:id.replace(/^design-/,''));await noOverflow();
   });
   await check(width+' historical achievements survive a later failed experiment and reload',async()=>{
    const s=await page.evaluate(()=>{
     const t=LearningPath.catalogue()[0],now=Date.now(),d=TrainingCore.DAY;let s=TrainingCore.initial(CoursePractice.course);
     const add=(when,passed,assisted)=>{s=TrainingCore.recordWork(s,{id:t.id,kind:t.kind,chapter:t.chapter,skill:t.title,score:passed?1:.4,passed,assisted},when);};
     add(now-9*d,true,true);add(now-8*d,true,false);add(now-1000,true,false);add(now,false,false);return s;
    });
    await load(s);await go('learning-progress');await openProgressTools(page,true);
    assert.equal(await page.locator('#training-evidence-metrics .training-metric strong').nth(0).innerText(),'1');
    assert.equal(await page.locator('#training-evidence-metrics .training-metric strong').nth(1).innerText(),'1');
    const finalMetric=page.locator('#training-evidence-metrics .training-metric').nth(2);
    assert.match(await finalMetric.innerText(),course==='sd'?/提示後獨立完成/:/延伸題獨立通過/);
    assert.equal(await finalMetric.locator('strong').innerText(),course==='sd'?'1':'0');
    await openProgressTools(page,true);await page.locator('.training-evidence-details summary').click();
    assert.match(await page.locator('#training-evidence-list').innerText(),/最新解法仍有案例要修正/);
    assert.match(await page.locator('#training-evidence-list').innerText(),/從提示走到獨立完成/);
    await noOverflow();await page.screenshot({path:path.join(shots,course+'-evidence-'+width+'.png')});
   });
   if(course==='sd')await check(width+' architecture history survives export and import and reopens its workbench',async()=>{
    await page.evaluate(()=>window.dispatchEvent(new CustomEvent('course:attempt',{detail:{id:'architecture-rag',kind:'design',chapter:'chapter-20',skill:'RAG自由架構回歸',score:1,passed:true,assisted:false}})));
    await page.reload();await go('learning-progress');
    const download=page.waitForEvent('download');await openProgressTools(page);await page.locator('#training-export').click();const file=await download;
    const backup=JSON.parse(fs.readFileSync(await file.path(),'utf8'));assert(backup.training.work['architecture-rag']);
    await openProgressTools(page);await page.locator('#training-import-file').setInputFiles({name:'backup.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(backup))});
    await Promise.all([page.waitForEvent('load'),page.getByRole('button',{name:'匯入這份進度',exact:true}).click()]);
    await page.waitForFunction(()=>!!window.CourseTraining);assert(await page.evaluate(()=>!!CourseTraining.snapshot().work['architecture-rag']));
    await page.locator('#training-work-progress [data-work-id="architecture-rag"]').click();
    assert.equal(await selected(),'rag');await page.waitForFunction(()=>{const r=document.getElementById('ds-open-architecture').getBoundingClientRect();return r.top>=-10&&r.top<innerHeight/2;});
   });

   if(course==='sd')await check(width+' design reasoning survives reload, merge and a complete portfolio export',async()=>{
    await page.evaluate(()=>CourseTraining.openWork('design-chat'));
    await page.locator('#ds-notes').fill('採用每個聊天室獨立序號，允許跨聊天室並行。');
    await page.locator('.ds-reasoning summary').click();
    const values={requirements:'離線七天後補齊訊息，聊天室內維持順序。',estimate:'尖峰每秒一萬筆訊息，每筆一KB。',failure:'斷線重連帶上最後確認的序號，重送時去重。',validation:'模擬重複投遞與切換副本，核對訊息沒有遺漏。'};
    for(const [key,value] of Object.entries(values))await page.locator('[data-ds-reasoning="'+key+'"]').fill(value);
    await page.locator('[data-ds-action="critique"]').click();assert(await page.locator('.ds-critique').isVisible());
    await page.reload();await page.waitForFunction(()=>!!window.CourseTraining);
    assert.equal(await page.locator('#ds-notes').inputValue(),'採用每個聊天室獨立序號，允許跨聊天室並行。');
    for(const [key,value] of Object.entries(values))assert.equal(await page.locator('[data-ds-reasoning="'+key+'"]').inputValue(),value);
    const bundle=await page.evaluate(()=>CourseTraining.buildBundle());
    const key='sd-design-studio-v1';assert.equal(bundle.storage[key].drafts.chat.reasoning.estimate,values.estimate);
    bundle.storage[key].drafts.chat.reasoning.requirements='另一台裝置：新增訊息保留三十天。';
    await go('learning-progress');
    await openProgressTools(page);await page.locator('#training-import-file').setInputFiles({name:'second-device.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(bundle))});
    await Promise.all([page.waitForEvent('load'),page.getByRole('button',{name:'合併兩份進度',exact:true}).click()]);
    await page.waitForFunction(()=>!!window.CourseTraining);
    const merged=await page.evaluate(()=>DesignStudio.snapshot().drafts.chat.reasoning.requirements);
    assert(merged.includes(values.requirements));assert(merged.includes('新增訊息保留三十天'));
    const download=page.waitForEvent('download');await openProgressTools(page);await page.locator('#training-portfolio').click();
    const file=await download,text=fs.readFileSync(await file.path(),'utf8');
    assert(text.includes(values.estimate));assert(text.includes('新增訊息保留三十天'));assert(text.includes('參數與測試結果'));
   });

   await check(width+' readable theme and visible primary action after the full journey',async()=>{
    await go('learning-hub');await page.locator('#theme-select').selectOption(width===390?'dark':'light');await noOverflow();
    await page.screenshot({path:path.join(shots,course+'-today-'+width+'.png')});
    const b=await page.locator('#training-start').boundingBox();assert(b&&b.height>=44);
   });
  }finally{await context.close();}
 }
 assert.deepEqual(errors,[]);
 console.log(JSON.stringify({course,checks:checks.length,errors,shots}));
 }finally{await browser.close();await new Promise(resolve=>server.close(resolve));}
})().catch(e=>{console.error(e);process.exitCode=1;});
